#!/usr/bin/env python3
"""Strong winner (NHL): rate every team from final scores and name a winner only when one side is clearly stronger.

    python tools/strong.py [--github]

No gematria in it. Four inputs, all known before the start: a team rating (moves after every game, 70% of it carries
over the summer), goal difference per game, the season record and who played the day before, plus home ice. The
weights in FIT were learned on all 3,936 NHL games of 2023-24 to 2025-26. A game counts as a strong winner from
65% (js/app/strong.js): 347 of 495 in those seasons, each one tested with weights learned from the other two.

data/strong-ratings.json  last season's ratings and this season's final scores (the feed is only asked for new days)
js/data/strong.js         home-win share per prepared match, written once before the start and never changed after
"""
import datetime as D, json, math, os, re, subprocess, sys, unicodedata

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
STORE, OUT = os.path.join(ROOT, 'data', 'strong-ratings.json'), os.path.join(ROOT, 'js', 'data', 'strong.js')
FIT = [0.14406, 0.43300, 0.23679, -0.29659, 0.30005]  # base (home ice), rating gap / 100, goal difference gap, record gap, played yesterday (away minus home)
SURE = 0.65
DONE = ('OFF', 'FINAL')

def get(url):
    for _ in range(3):
        r = subprocess.run(['curl', '-sL', '--compressed', '--max-time', '30', url], capture_output=True)
        try: return json.loads(r.stdout.decode('utf-8'))
        except ValueError: pass
    raise SystemExit(f'no data from {url}')

def full(t):
    n = f"{t['placeName']['default']} {t['commonName']['default']}"
    return ''.join(c for c in unicodedata.normalize('NFD', n) if not unicodedata.combining(c))

def update(st, today):
    """Add the final scores the store lacks. Returns the games that are not final yet, from the same answers."""
    day, last, open_ = D.date.fromisoformat(st['next']), today + D.timedelta(1), []
    while day <= last:
        w = get(f'https://api-web.nhle.com/v1/schedule/{day}')
        for d in w['gameWeek']:
            for g in d['games']:
                if g['gameType'] != 2: continue
                if g['season'] != st['season']:  # a new season: last season's final ratings become the start
                    st.update(season=g['season'], seed=rate(st)[0], games=[])
                if g['gameState'] in DONE:
                    ot = g.get('gameOutcome', {}).get('lastPeriodType', 'REG') != 'REG'
                    row = [d['date'], full(g['homeTeam']), full(g['awayTeam']), g['homeTeam']['score'], g['awayTeam']['score'], int(ot)]
                    if row not in st['games']: st['games'].append(row)
                elif g.get('gameScheduleState', 'OK') == 'OK' and d['date'] <= str(last):
                    open_.append((d['date'], full(g['homeTeam']), full(g['awayTeam']), g['startTimeUTC']))
        day += D.timedelta(7)
    st['games'].sort()
    st['next'] = min([o[0] for o in open_] + [str(today)])  # ask again from the first day with a game still open
    return open_

def rate(st, ask=()):
    """Walk the season day by day. Every share uses only games of earlier days. ask = [(date, home, away)]."""
    E = {t: v * .7 for t, v in st['seed'].items()}; gd, rec, played, out = {}, {}, {}, {}
    days = {}
    for g in st['games']: days.setdefault(g[0], [[], []])[0].append(g)
    for a in ask: days.setdefault(a[0], [[], []])[1].append(a)
    mean = lambda t: sum(gd.get(t, [])) / (len(gd.get(t, [])) + 12)
    pct = lambda t: (lambda w, l, o: (w + o / 2 + 5) / (w + l + o + 10))(*rec.get(t, (0, 0, 0)))
    for d in sorted(days):
        y = str(D.date.fromisoformat(d) - D.timedelta(1)); fin, want = days[d]
        for h, a in {(g[1], g[2]) for g in fin} | {(w[1], w[2]) for w in want}:
            x = [1, (E.get(h, 0) - E.get(a, 0)) / 100, mean(h) - mean(a), pct(h) - pct(a), (played.get(a) == y) - (played.get(h) == y)]
            out[(d, h, a)] = 1 / (1 + math.exp(-sum(u * v for u, v in zip(FIT, x))))
        for _, h, a, hs, as_, ot in fin:
            e = 1 / (1 + 10 ** (-(E.get(h, 0) - E.get(a, 0) + 25) / 400)); won = hs > as_
            k = 6 * math.log(abs(hs - as_) + 1.7) * (won - e); E[h] = E.get(h, 0) + k; E[a] = E.get(a, 0) - k
            c = max(-4, min(4, hs - as_)); gd.setdefault(h, []).append(c); gd.setdefault(a, []).append(-c)
            for t, w in ((h, won), (a, not won)):
                r = rec.setdefault(t, [0, 0, 0]); r[0 if w else 2 if ot else 1] += 1; played[t] = d
    return E, out

def groups(games, p):
    """Where the model does better or worse than its own shares say: name -> [picks, right, expected]. Shown on the Track record page."""
    out, played = {}, {}; last = max([g[0] for g in games], default='')
    for g in games:
        q = p[tuple(g[:3])]; share, home = max(q, 1 - q), q > .5; pick, opp = (g[1], g[2]) if home else (g[2], g[1])
        y = str(D.date.fromisoformat(g[0]) - D.timedelta(1)); tp, to = played.get(pick) == y, played.get(opp) == y
        for k, on in (('All games', True), ('Strong picks, 65% or more', share >= SURE), ('Picks at 52 to 65%', .52 <= share < SURE), ('Even games, under 52%', share < .52), ('Home picks', home), ('Away picks', not home),
                      ('Picks that played the day before', tp and not to), ('Picks against a team that played the day before', to and not tp), ('Last 30 days', g[0] >= str(D.date.fromisoformat(last) - D.timedelta(30)))):
            if on: x = out.setdefault(k, [0, 0, 0]); x[0] += 1; x[1] += home == (g[3] > g[4]); x[2] += share
        for t in g[1:3]: played[t] = g[0]
    return {k: [n, k_, round(e, 1)] for k, (n, k_, e) in out.items()}

def prepared(sport='nhl'):
    out = []
    for f in sorted(os.listdir(os.path.join(ROOT, 'js', 'matches'))):
        head = open(os.path.join(ROOT, 'js', 'matches', f), encoding='utf-8').read(3000)
        i, t, sp = re.search(r'"id": "([^"]+)"', head), re.search(r'"title": "(.+?) vs (.+?) ·', head), re.search(r'"sport": "([a-z0-9]+)"', head)
        if i and t and sp and sp.group(1) == sport: out.append((i.group(1), i.group(1)[-10:], t.group(1), t.group(2)))
    return out

def main():
    now = D.datetime.now(D.timezone.utc); today = (now - D.timedelta(hours=8)).date()  # the NHL day, once the late games are over
    st = json.load(open(STORE, encoding='utf-8')); before = json.dumps(st)
    open_ = update(st, today); start = {o[:3]: o[3] for o in open_}
    old = open(OUT, encoding='utf-8').read() if os.path.exists(OUT) else ''
    keep = json.loads(re.search(r'const SW_DATA = (\{.*\});', old, re.S).group(1))['games'] if old else {}
    first = st['games'][0][0] if st['games'] else str(today); final = {tuple(g[:3]) for g in st['games']}
    ask = [m for m in prepared() if m[0] not in keep and m[1] >= first]
    _, p = rate(st, [m[1:] for m in ask]); waiting = min([o[0] for o in open_], default='9')
    for i, d, h, a in ask:
        k = (d, h, a); t = start.get(k)
        if k in final: keep[i] = {'p': round(p[k], 4), 'at': None}  # already played: worked out from earlier days only, but not saved before the start
        elif t and waiting >= d:  # every earlier game is final
            keep[i] = {'p': round(p[k], 4), 'at': now.strftime('%Y-%m-%dT%H:%M:%SZ') if now.strftime('%Y-%m-%dT%H:%M:%SZ') < t else None}
    sure = [(max(q, 1 - q) >= SURE, (q > .5) == (g[3] > g[4])) for g in st['games'] for q in [p[tuple(g[:3])]]]
    data = {'season': {'n': sum(s for s, _ in sure), 'k': sum(s and r for s, r in sure), 'games': len(sure), 'groups': groups(st['games'], p)}, 'games': dict(sorted(keep.items()))}
    new = ('/* Strong winner (NHL), written by tools/strong.py: p = the home team\'s share, at = when it was saved (null: worked out later). */\n'
           'const SW_DATA = ' + json.dumps(data, ensure_ascii=False, indent=1) + ';\n')
    changed = new != old or json.dumps(st) != before
    if new != old: open(OUT, 'w', encoding='utf-8', newline='\n').write(new)
    if json.dumps(st) != before: open(STORE, 'w', encoding='utf-8', newline='\n').write(json.dumps(st, ensure_ascii=False, separators=(',', ':')))
    print(f"strong winner: {data['season']['k']} of {data['season']['n']} this season, {len(ask)} matches looked at, {len(st['games'])} final scores")
    gh = os.environ.get('GITHUB_OUTPUT')
    if '--github' in sys.argv and gh: open(gh, 'a').write(f"changed={'1' if changed else '0'}\n")

if __name__ == '__main__':
    main()
