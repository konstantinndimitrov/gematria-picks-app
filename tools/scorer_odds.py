#!/usr/bin/env python3
"""Win odds for the next games and anytime goalscorer odds for their players (DraftKings, listed by ESPN) -> data/scorer-odds.json

    python tools/scorer_odds.py [--github] [--dry]

One request per game that starts within 30 hours, plus each team's roster once a day to turn ESPN's player ids into names.
The win odds count in the pick (no long shots, js/engine/analyze.js): tools/check.py saves them with it. --github also lists
the unstarted games whose saved pick has no odds yet, so they are decoded again. A started game keeps its last odds. Scorer odds: NHL and football only, there is no such bet in the NBA. Win odds: every league in BOARD.
"""
import datetime as D, json, os, sys
from concurrent.futures import ThreadPoolExecutor
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from strong import ROOT, get
from add_games import CACHE, FOOTBALL, fold, key
from officials import matches

OUT = os.path.join(ROOT, 'data', 'scorer-odds.json')
SITE, CORE = 'https://site.api.espn.com/apis/site/v2/sports', 'https://sports.core.api.espn.com/v2/sports'
LEAGUE = {'nhl': ('hockey', 'nhl'), **{k: ('soccer', v[0]) for k, v in FOOTBALL.items()}}
BOARD = {**LEAGUE, 'nba': ('basketball', 'nba'), 'nfl': ('football', 'nfl')}


def pair(players, ours):
    """{our player name: odds} from [(ESPN name, shirt, side, odds)]: the same full name, else the same side, surname and shirt."""
    out, last = {}, lambda n: key(fold(n).split(' ')[-1])
    full = {(p['side'], key(p['name'])): p['name'] for p in ours}
    shirt = {(p['side'], last(p['name']), str(p.get('jersey', ''))): p['name'] for p in ours}
    for name, num, side, odds in players:
        n = full.get((side, key(name))) or (num and shirt.get((side, last(name), str(num))))
        if n: out[n] = odds
    return out


def decimal(us):
    """American odds as decimal ones, None when the market is closed."""
    try: n = 100 if us == 'EVEN' else int(us)
    except (TypeError, ValueError): return None
    return round(1 + (n / 100 if n > 0 else 100 / -n), 2) if n else None


def line(e):
    """{home, away, draw (football)}: the win odds of one ESPN game, None unless both teams have them."""
    ml = ((e['competitions'][0].get('odds') or [None])[0] or {}).get('moneyline') or {}
    o = {k: decimal((ml[k].get('close') or {}).get('odds')) for k in ('home', 'draw', 'away') if ml.get(k)}
    return {k: v for k, v in o.items() if v} if o.get('home') and o.get('away') else None


def roster(sport, lg, tid):
    f = os.path.join(CACHE, f'roster-{lg}-{tid}-{D.date.today()}.json')
    if os.path.exists(f): return json.load(open(f, encoding='utf-8'))
    d = get(f'{SITE}/{sport}/{lg}/teams/{tid}/roster').get('athletes', [])
    r = {a['id']: [a.get('fullName') or a['displayName'], a.get('jersey')] for g in d for a in g.get('items', [g]) if a.get('id')}
    if r: os.makedirs(CACHE, exist_ok=True); json.dump(r, open(f, 'w', encoding='utf-8'))
    return r


def one(job):
    m, e = job; sport, lg = LEAGUE[m['sport']]
    side = {}
    for c in e['competitions'][0]['competitors']:
        for i, (n, num) in roster(sport, lg, c['team']['id']).items(): side[i] = (n, num, c['homeAway'])
    url = f"{CORE}/{sport}/leagues/{lg}/events/{e['id']}/competitions/{e['id']}/odds/100/propBets?limit=1000"  # 1000 is ESPN's most per page
    first = get(url); bets = first.get('items', []) + [b for n in range(2, first.get('pageCount', 1) + 1) for b in get(f'{url}&page={n}').get('items', [])]
    got = []
    for b in bets:
        if b.get('type', {}).get('name') != 'Anytime Goalscorer' or 'athlete' not in b: continue
        i, v = b['athlete']['$ref'].split('/athletes/')[1].split('?')[0], b.get('odds', {}).get('decimal', {}).get('value')
        if i in side and v: got.append((*side[i], float(v)))
    s = open(os.path.join(ROOT, 'js', 'matches', m['id'] + '.js'), encoding='utf-8').read()
    ours = [p for p in json.loads(s[s.index('{'):s.rindex('}') + 1])['game'].get('people', []) if p.get('role') != 'coach']
    odds = pair(got, ours); print(m['id'], len(odds), 'of', len(got), 'odds matched')
    return m['id'], odds


def main():
    now = D.datetime.now(D.timezone.utc).replace(tzinfo=None)
    todo = [m for m in matches() if m['sport'] in BOARD and now < m['kick'] < now + D.timedelta(hours=30)]
    boards = {k: get(f"{SITE}/{'/'.join(BOARD[k[0]])}/scoreboard?dates={k[1].replace('-', '')}").get('events', []) for k in {(m['sport'], m['date']) for m in todo}}
    jobs = []
    for m in todo:
        for e in boards[m['sport'], m['date']]:
            c = {x['homeAway']: key(x['team']['displayName']) for x in e['competitions'][0]['competitors']}
            if (c['home'], c['away']) == (key(m['home']), key(m['away'])): jobs.append((m, e))
    print(len(todo), 'games ahead,', len(jobs), 'found on ESPN')
    old = json.load(open(OUT, encoding='utf-8')) if os.path.exists(OUT) else {'games': {}}
    with ThreadPoolExecutor(4) as ex: new = {i: o for i, o in ex.map(one, [j for j in jobs if j[0]['sport'] in LEAGUE]) if o}
    lines = {m['id']: o for m, e in jobs if (o := line(e))}; print(len(lines), 'with win odds')
    since = str(now.date() - D.timedelta(days=14))
    games = {i: o for i, o in {**old['games'], **new}.items() if i[-10:] >= since}
    lines = {i: o for i, o in {**old.get('lines', {}), **lines}.items() if i[-10:] >= since}
    changed = games != old['games'] or lines != old.get('lines')
    if changed and '--dry' not in sys.argv:
        json.dump({'source': 'DraftKings via ESPN', 'updated': now.strftime('%Y-%m-%dT%H:%M:%SZ'), 'lines': lines, 'games': games}, open(OUT, 'w', encoding='utf-8', newline='\n'), ensure_ascii=False, separators=(',', ':'))
    print('changed' if changed else 'unchanged')
    s = open(os.path.join(ROOT, 'js', 'data', 'official.js'), encoding='utf-8').read(); off = json.loads(s[s.index('{'):s.rindex('}') + 1])
    late = [m['id'] for m in todo if m['id'] in lines and m['id'] in off and not off[m['id']].get('odds')]; print(len(late), 'saved picks without odds')
    if '--github' in sys.argv and os.environ.get('GITHUB_OUTPUT'):
        with open(os.environ['GITHUB_OUTPUT'], 'a') as f: f.write(f'changed={int(changed)}\nlate={",".join(late)}\n')


if __name__ == '__main__':
    assert [decimal(x) for x in ('+105', '-125', 'EVEN', 'OFF', None)] == [2.05, 1.8, 2.0, None, None]
    assert pair([('Mitchell Marner', '16', 'home', 3.0), ('Tim Stutzle', '18', 'away', 2.5), ('Al Marner', '9', 'home', 9.0)],
                [{'name': 'Mitch Marner', 'side': 'home', 'jersey': 16}, {'name': 'Tim Stützle', 'side': 'away', 'jersey': 18}]) == {'Mitch Marner': 3.0, 'Tim Stützle': 2.5}
    main()
