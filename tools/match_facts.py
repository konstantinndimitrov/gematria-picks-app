#!/usr/bin/env python3
"""Extra facts for the Plot, the number dossier and the after-match read. Display only: the decode never reads them.

    python tools/match_facts.py [--github]

js/data/match-facts.js
  MATCH_FACTS  per prepared match: no = the league's own game number (NHL), goals = [time, side, scorer, shirt, goal of his season]
               in order (time is "period mm:ss" in the NHL, the minute in football)
  CLUB_PEOPLE  per NHL team: captain and general manager with the day they started, and the retired numbers
Each finished match is asked for once; club people are read again on every run (one request).
"""
import datetime as D, html, json, os, re, sys, unicodedata
from concurrent.futures import ThreadPoolExecutor
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from strong import ROOT, full, get
from add_games import ESPN_SOCCER, FOOTBALL, fold
from officials import matches

OUT = os.path.join(ROOT, 'js', 'data', 'match-facts.js')
plain = lambda s: ''.join(c for c in unicodedata.normalize('NFD', s) if not unicodedata.combining(c))
MON = {m: i + 1 for i, m in enumerate(('jan', 'feb', 'mar', 'apr', 'may', 'jun', 'jul', 'aug', 'sep', 'oct', 'nov', 'dec'))}

def items(s):
    return [re.sub(r'\s+', ' ', html.unescape(re.sub(r'<[^>]+>', '', x))).strip() for x in re.findall(r'<li>(.*?)</li>', s or '', re.S)]

def current(s):
    """'Jim Nill: April 29, 2013 – Present' -> ['Jim Nill', '2013-04-29']; nobody in the post now -> None"""
    for x in items(s)[:3]:
        m = re.match(r'(.+?): (\w{3})\w*\.? (\d{1,2}), (\d{4}) – Present', x)
        if m and 'No Captain' not in x and ' and ' not in m[1] and m[2].lower() in MON: return [plain(m[1]), f'{m[4]}-{MON[m[2].lower()]:02d}-{int(m[3]):02d}']
    return None

def clubs():
    out = {}
    for t in get('https://records.nhl.com/site/api/franchise-detail')['data']:
        if not t.get('active'): continue
        ret = [[int(m[1]), plain(m[2]).strip()] for m in (re.match(r'(\d{1,2}) – ?(.+?) ?\(', x) for x in items(t.get('retiredNumbersSummary'))) if m]
        out[plain(t['teamFullName'])] = {'captain': current(t.get('captainHistory')), 'gm': current(t.get('generalManagerHistory')), 'retired': ret}
    return dict(sorted(out.items()))

def nhl_goals(gid, g):
    d = get(f'https://api-web.nhle.com/v1/gamecenter/{gid}/landing'); num = {}
    home, out = d['homeTeam']['abbrev'], []
    for per in d.get('summary', {}).get('scoring', []):
        p = per['periodDescriptor']
        if p.get('periodType') == 'SO': continue
        for x in per['goals']:
            out.append([f"{p['number']} {x['timeInPeriod']}", 'home' if x['teamAbbrev']['default'] == home else 'away', plain(f"{x['firstName']['default']} {x['lastName']['default']}"), None, x.get('goalsToDate')])
    if out:
        b = get(f'https://api-web.nhle.com/v1/gamecenter/{gid}/boxscore').get('playerByGameStats', {})
        ids = {x['playerId']: x.get('sweaterNumber') for s in b.values() for k in s.values() for x in k}
        flat = [x['playerId'] for per in d['summary']['scoring'] if per['periodDescriptor'].get('periodType') != 'SO' for x in per['goals']]
        for r, i in zip(out, flat): r[3] = ids.get(i)
    return out

def main():
    now = D.datetime.now(D.timezone.utc).replace(tzinfo=None)
    old = open(OUT, encoding='utf-8').read() if os.path.exists(OUT) else ''
    grab = lambda n: json.loads(re.search(rf'const {n} = (\{{.*?\n\}});', old, re.S)[1]) if old else {}
    facts, people = grab('MATCH_FACTS'), grab('CLUB_PEOPLE')
    try: people = clubs() or people
    except (Exception, SystemExit) as e: print('club people:', e)
    M = matches(); L = [m for m in M if m['sport'] == 'nhl']; need = [m for m in L if 'no' not in facts.get(m['id'], {}) or ('goals' not in facts[m['id']] and m['kick'] + D.timedelta(hours=2) < now)]
    ids, asked = {}, set()
    for m in sorted(need, key=lambda m: m['date']):
        if m['date'] in asked: continue
        for d in get(f"https://api-web.nhle.com/v1/schedule/{m['date']}")['gameWeek']:
            asked.add(d['date'])
            for g in d['games']: ids[(d['date'], full(g['homeTeam']), full(g['awayTeam']))] = g
    def one(m):
        g = ids.get((m['date'], m['home'], m['away']))
        if not g: return
        f = facts.setdefault(m['id'], {}); f['no'] = g['id'] % 10000
        if g['gameState'] in ('OFF', 'FINAL') and 'goals' not in f: f['goals'] = nhl_goals(g['id'], g)
    def safe(m):
        try: one(m)
        except (Exception, SystemExit) as e: print(m['id'], e)
    with ThreadPoolExecutor(4) as ex: list(ex.map(safe, need))
    # football: goal minutes from the ESPN day page, one request per league and day, at most 40 a run
    want = {}
    for m in M:
        if m['sport'] in FOOTBALL and 'goals' not in facts.get(m['id'], {}) and m['kick'] + D.timedelta(hours=2) < now < m['kick'] + D.timedelta(days=40): want.setdefault((m['date'], m['sport']), []).append(m)
    for (day, sp), ms in sorted(want.items(), reverse=True)[:40] if '--github' in sys.argv else []:
        try:
            for e in get(f"{ESPN_SOCCER}/{FOOTBALL[sp][0]}/scoreboard?dates={day.replace('-', '')}").get('events', []):
                c = e['competitions'][0]; t = {x['homeAway']: x['team'] for x in c['competitors']}
                m = next((m for m in ms if (m['home'], m['away']) == (fold(t['home']['displayName']), fold(t['away']['displayName']))), None)
                if not m or not c['status']['type'].get('completed'): continue
                out = []
                for x in c.get('details', []):
                    if not x.get('scoringPlay') or x.get('shootout'): continue
                    a = (x.get('athletesInvolved') or [{}])[0]
                    out.append([x['clock']['displayValue'].strip("'"), 'home' if x.get('team', {}).get('id') == t['home']['id'] else 'away', fold(a.get('displayName', '')) + (' (own goal)' if x.get('ownGoal') else ''), int(a['jersey']) if str(a.get('jersey', '')).isdigit() else None, None])
                facts.setdefault(m['id'], {})['goals'] = out
        except (Exception, SystemExit) as e: print(f'{sp} {day}: {e}')
    dump = lambda d: '{\n' + ',\n'.join(f'{json.dumps(k, ensure_ascii=False)}: {json.dumps(v, ensure_ascii=False)}' for k, v in sorted(d.items())) + '\n}'
    new = f'/* Written by tools/match_facts.py (what each field means is explained there) */\nconst MATCH_FACTS = {dump(facts)};\nconst CLUB_PEOPLE = {dump(people)};\n'
    if new != old: open(OUT, 'w', encoding='utf-8', newline='\n').write(new)
    print(f"match facts: {sum('no' in f for f in facts.values())} game numbers, {sum('goals' in f for f in facts.values())} matches with goals, {len(people)} clubs")
    gh = os.environ.get('GITHUB_OUTPUT')
    if '--github' in sys.argv and gh: open(gh, 'a').write(f"changed={'1' if new != old else '0'}\n")

if __name__ == '__main__':
    main()
