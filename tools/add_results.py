"""Adds final scores and goalscorers of finished prepared matches to js/data/track-results.js.
NHL from the NHL score feed (shootout goals left out); football from ESPN. Every browser then adds them to its
Track record on the next visit. Run by the "Add today's games" workflow; safe to run again (it skips what it has).
  python3 tools/add_results.py [--github]"""
import json, re, subprocess, sys, unicodedata, os, glob
from datetime import datetime, timedelta, timezone
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
RES = os.path.join(ROOT, 'js', 'data', 'track-results.js')
SOCCER = ['eng.1', 'ita.1', 'ger.1', 'esp.1', 'fra.1', 'ned.1', 'uefa.champions', 'uefa.europa', 'eng.fa', 'eng.league_cup']

def get(url):
    # curl, not urllib: the NHL feed refuses Python's default client
    r = subprocess.run(['curl', '-sL', '--compressed', '--max-time', '30', url], capture_output=True, text=True, encoding='utf-8')
    try: return json.loads(r.stdout)
    except Exception: return {}

def fold(s):
    s = unicodedata.normalize('NFD', s).encode('ascii', 'ignore').decode().lower()
    return re.sub(r'[^a-z]', '', s.replace('&', 'and'))

ALIAS = {'manutd': 'manchesterunited', 'mancity': 'manchestercity', 'spurs': 'tottenhamhotspur', 'forest': 'nottinghamforest', 'wolves': 'wolverhamptonwanderers', 'inter': 'internazionale'}
def same(a, b):  # one full name contains the other ("Leeds" / "Leeds United"); never just a shared start (Manchester City ≠ Manchester United)
    a, b = fold(a), fold(b); a, b = ALIAS.get(a, a), ALIAS.get(b, b)
    return bool(a and b) and (a in b or b in a)

def presets():
    out = []
    for f in glob.glob(os.path.join(ROOT, 'js', 'matches', '*.js')):
        head = open(f, encoding='utf-8').read(3000)
        i, t, sp = re.search(r'"id": "([^"]+)"', head), re.search(r'"title": "(.+?) vs (.+?) ·', head), re.search(r'"sport": "([a-z0-9]+)"', head)
        if i and t and sp: out.append({'id': i.group(1), 'home': t.group(1), 'away': t.group(2), 'sport': sp.group(1), 'date': i.group(1)[-10:]})
    return out

def nhl(p, cache):
    d = p['date']
    if d not in cache: cache[d] = get(f'https://api-web.nhle.com/v1/score/{d}').get('games', [])
    for g in cache[d]:
        if fold(g['homeTeam']['name']['default']) in fold(p['home']) and fold(g['awayTeam']['name']['default']) in fold(p['away']):  # "Senators" in "Ottawa Senators"
            if g.get('gameState') not in ('OFF', 'FINAL'): return None
            L, sc = get(f"https://api-web.nhle.com/v1/gamecenter/{g['id']}/landing"), []
            for per in (L.get('summary') or {}).get('scoring', []):
                if per['periodDescriptor'].get('periodType') == 'SO': continue
                for gl in per['goals']:
                    n = gl['firstName']['default'] + ' ' + gl['lastName']['default']
                    if n not in sc: sc.append(n)
            return {'id': p['id'], 'h': g['homeTeam']['score'], 'a': g['awayTeam']['score'], 'scorers': sc}
    return None

def nba(p, cache):
    k = ('nba', p['date'])
    if k not in cache: cache[k] = get(f"https://site.api.espn.com/apis/site/v2/sports/basketball/nba/scoreboard?dates={p['date'].replace('-', '')}").get('events', [])
    for e in cache[k]:
        c = e['competitions'][0]; t = {x['homeAway']: x for x in c['competitors']}
        if not (same(t['home']['team']['displayName'], p['home']) and same(t['away']['team']['displayName'], p['away'])): continue
        if not c['status']['type'].get('completed') or c['status']['type'].get('state') != 'post': return None
        # everyone scores in basketball, so the "scorer" of a game is whoever had the most points in it
        L = [(float(x['value']), x['athlete']['displayName']) for s in t.values() for l in s.get('leaders', []) if l['name'] == 'points' for x in l['leaders']]
        return {'id': p['id'], 'h': int(t['home']['score']), 'a': int(t['away']['score']), 'scorers': [n for v, n in L if v == max(q[0] for q in L)]}
    return None

def soccer(p, cache):
    for lg in SOCCER:
        k = (lg, p['date'])
        if k not in cache: cache[k] = get(f"https://site.api.espn.com/apis/site/v2/sports/soccer/{lg}/scoreboard?dates={p['date'].replace('-', '')}").get('events', [])
        for e in cache[k]:
            c = e['competitions'][0]; t = {x['homeAway']: x for x in c['competitors']}
            if not (same(t['home']['team']['displayName'], p['home']) and same(t['away']['team']['displayName'], p['away'])): continue
            if not c['status']['type'].get('completed'): return None
            sc = []
            for d in c.get('details', []):
                if not d.get('scoringPlay') or d.get('ownGoal') or d.get('shootout'): continue
                n = ((d.get('athletesInvolved') or [{}])[0]).get('displayName')
                if n and n not in sc: sc.append(n)
            return {'id': p['id'], 'h': int(t['home']['score']), 'a': int(t['away']['score']), 'scorers': sc}
    return None

def main():
    src = open(RES, encoding='utf-8').read()
    have = set(re.findall(r'"id": "([^"]+)"', src))
    today = (datetime.now(timezone.utc) + timedelta(hours=2)).strftime('%Y-%m-%d')  # Sofia
    todo = [p for p in presets() if p['id'] not in have and p['date'] < today and p['sport'] in ('nhl', 'nba', 'epl', 'laliga', 'bundesliga', 'seriea', 'ligue1', 'eredivisie')]
    cache, new, wait = {}, [], []
    for p in sorted(todo, key=lambda p: (p['date'], p['id'])):
        r = nhl(p, cache) if p['sport'] == 'nhl' else nba(p, cache) if p['sport'] == 'nba' else soccer(p, cache)
        (new if r else wait).append(r or p['id'])
    if new:
        i = src.rindex(']'); body = src[:i].rstrip()
        if not body.endswith(','): body += ','
        src = body + '\n' + ',\n'.join('  ' + json.dumps(o, ensure_ascii=False) for o in new) + '\n' + src[i:]
        open(RES, 'w', encoding='utf-8', newline='\n').write(src)
        # new file name for browsers' caches
        idx = os.path.join(ROOT, 'index.html'); h = open(idx, encoding='utf-8').read()
        h = re.sub(r'track-results\.js\?v=[^"]*', 'track-results.js?v=r' + datetime.now(timezone.utc).strftime('%Y%m%d%H%M'), h)
        open(idx, 'w', encoding='utf-8', newline='\n').write(h)
    print(f'{len(new)} results added' + (f"; not finished or not found: {', '.join(wait)}" if wait else ''))
    for o in new: print(' ', o['id'], f"{o['h']}-{o['a']}", ', '.join(o['scorers']))
    if '--github' in sys.argv and os.environ.get('GITHUB_OUTPUT'):
        with open(os.environ['GITHUB_OUTPUT'], 'a') as f: f.write(f"results={len(new)}\n")

if __name__ == '__main__': main()
