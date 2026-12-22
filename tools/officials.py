#!/usr/bin/env python3
"""Referees and linesmen of the prepared matches, for the Plot on the Decode page.

    python tools/officials.py [--github] [--all]

NHL: names and shirt numbers from the NHL game page, listed shortly before the start. Football: the referee from ESPN,
if it lists one. Only matches without officials are asked for, from a few hours before the start until a while after it
(--all: every NHL match that has started, to fill in older ones). Display only: the decode never reads js/data/officials.js.
"""
import datetime as D, json, os, re, sys
from concurrent.futures import ThreadPoolExecutor
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from strong import ROOT, full, get
from add_games import ESPN_SOCCER, FOOTBALL, fold

OUT = os.path.join(ROOT, 'js', 'data', 'officials.js')

def matches():
    out = []
    for f in sorted(os.listdir(os.path.join(ROOT, 'js', 'matches'))):
        s = open(os.path.join(ROOT, 'js', 'matches', f), encoding='utf-8').read()
        v = lambda k, t=r'"([^"]*)"': (re.search(rf'"{k}": {t}', s) or [None, ''])[1]
        t = re.search(r'"title": "(.+?) vs (.+?) ·', s)
        if not t or not re.match(r'\d\d:\d\d$', v('time')): continue
        kick = D.datetime.fromisoformat(f"{v('date')}T{v('time')}") - D.timedelta(hours=float(v('tz', r'(-?[\d.]+)') or 0))
        out.append({'id': v('id'), 'sport': v('sport'), 'date': v('date'), 'home': t[1], 'away': t[2], 'kick': kick})
    return out

def nhl(day, L):
    ids = {(full(g['homeTeam']), full(g['awayTeam'])): g['id'] for d in get(f'https://api-web.nhle.com/v1/schedule/{day}')['gameWeek'] if d['date'] == day for g in d['games']}
    def one(m):
        gid = ids.get((m['home'], m['away']))
        i = get(f'https://api-web.nhle.com/v1/gamecenter/{gid}/right-rail').get('gameInfo', {}) if gid else {}
        return m['id'], [[p['fullName']['default'], r, p.get('sweaterNumber')] for k, r in (('referees', 'Referee'), ('linesmen', 'Linesman')) for p in i.get(k, [])]
    with ThreadPoolExecutor(4) as ex: return list(ex.map(one, L))

def football(sp, day, L):
    base, out = f'{ESPN_SOCCER}/{FOOTBALL[sp][0]}', []
    for e in get(f"{base}/scoreboard?dates={day.replace('-', '')}").get('events', []):
        c = {x['homeAway']: fold(x['team']['displayName']) for x in e['competitions'][0]['competitors']}
        m = next((m for m in L if (m['home'], m['away']) == (c['home'], c['away'])), None)
        if m: out.append((m['id'], [[o.get('fullName') or o['displayName'], 'Referee', None] for o in get(f"{base}/summary?event={e['id']}").get('gameInfo', {}).get('officials', []) if (o.get('position') or {}).get('name', 'Referee') == 'Referee'][:1]))
    return out

def main():
    now = D.datetime.now(D.timezone.utc).replace(tzinfo=None); h = lambda n: D.timedelta(hours=n)
    old = open(OUT, encoding='utf-8').read() if os.path.exists(OUT) else ''
    have = json.loads(old[old.index('{'):old.rindex('}') + 1]) if old else {}
    want = {}
    for m in matches():
        if m['id'] in have: continue
        k = m['kick']
        if m['sport'] == 'nhl' and (k - h(3) <= now <= k + h(36) or ('--all' in sys.argv and k < now)) or m['sport'] in FOOTBALL and k - h(1.25) <= now <= k + h(4):
            want.setdefault((m['sport'], m['date']), []).append(m)
    n = 0
    for (sp, day), L in sorted(want.items()):
        try:
            for i, o in (nhl(day, L) if sp == 'nhl' else football(sp, day, L)):
                if o: have[i] = o; n += 1
        except (Exception, SystemExit) as e: print(f'{sp} {day}: {e}')  # one league failing never stops the others
    if n:
        with open(OUT, 'w', encoding='utf-8', newline='\n') as f:
            f.write('/* Referees and linesmen by match, written by tools/officials.py: [name, role, shirt number] */\nconst OFFICIALS = {\n' + ',\n'.join(f'{json.dumps(k)}: {json.dumps(v, ensure_ascii=False)}' for k, v in sorted(have.items())) + '\n};\n')
    print(f'officials: {sum(map(len, want.values()))} matches asked, {n} found, {len(have)} in all')
    gh = os.environ.get('GITHUB_OUTPUT')
    if '--github' in sys.argv and gh: open(gh, 'a').write(f"changed={'1' if n else '0'}\n")

if __name__ == '__main__':
    main()
