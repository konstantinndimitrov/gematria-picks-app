#!/usr/bin/env python3
"""Strong winner (NBA): the basketball sister of tools/strong.py, with no gematria in it.

    python tools/strong_nba.py [--github]

The same inputs, all known before the start: a team rating (moves after every game, 70% of it carries over the summer),
point difference per game, the season record, who played the day before, plus home court. The weights in FIT were
learned on 4,142 games from 2023-24 to 23 Dec 2026. Each season tested with weights learned from the others:
67% right on every game, 1,576 of 2,069 (76%) from 65%.

data/strong-nba.json    last season's ratings and this season's final scores
js/data/strong-nba.js   home-win share per prepared match, written once before the start and never changed after
"""
import datetime as D, json, math, os, re, sys

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
sys.path.insert(0, os.path.join(ROOT, 'tools'))
from add_results import get
from strong import SURE, groups, prepared

STORE, OUT = os.path.join(ROOT, 'data', 'strong-nba.json'), os.path.join(ROOT, 'js', 'data', 'strong-nba.js')
FIT = [0.20137, 0.30647, 0.55796, -0.97233, 0.31194]  # base (home court), rating gap / 100, point difference gap / 5, record gap, played yesterday (away minus home)
K, HOME, CARRY = 9, 60, 0.7


def rate(st, ask=()):
    """Walk the season day by day. Every share uses only games of earlier days. ask = [(date, home, away)]."""
    E = {t: v * CARRY for t, v in st['seed'].items()}; pd, rec, played, out, days = {}, {}, {}, {}, {}
    for g in st['games']: days.setdefault(g[0], [[], []])[0].append(g)
    for a in ask: days.setdefault(a[0], [[], []])[1].append(a)
    mean = lambda t: sum(pd.get(t, [])) / (len(pd.get(t, [])) + 10) / 5
    pct = lambda t: (lambda w, l: (w + 5) / (w + l + 10))(*rec.get(t, (0, 0)))
    for d in sorted(days):
        y = str(D.date.fromisoformat(d) - D.timedelta(1)); fin, want = days[d]
        for h, a in {(g[1], g[2]) for g in fin} | {(w[1], w[2]) for w in want}:
            x = [1, (E.get(h, 0) - E.get(a, 0)) / 100, mean(h) - mean(a), pct(h) - pct(a), (played.get(a) == y) - (played.get(h) == y)]
            out[(d, h, a)] = 1 / (1 + math.exp(-sum(u * v for u, v in zip(FIT, x))))
        for _, h, a, hs, as_ in fin:
            won = hs > as_; k = K * math.log(abs(hs - as_) + 1.7) * (won - 1 / (1 + 10 ** (-(E.get(h, 0) - E.get(a, 0) + HOME) / 400)))
            E[h] = E.get(h, 0) + k; E[a] = E.get(a, 0) - k; c = max(-25, min(25, hs - as_))
            for t, w, m in ((h, won, c), (a, not won, -c)):
                pd.setdefault(t, []).append(m); rec.setdefault(t, [0, 0])[0 if w else 1] += 1; played[t] = d
    return E, out


def update(st, today):
    """Add the final scores the store lacks. Returns the regular-season games still to finish: (date, home, away, start)."""
    day, last, open_ = D.date.fromisoformat(st['next']), today + D.timedelta(1), []
    while day <= last:
        ev = get(f'https://site.api.espn.com/apis/site/v2/sports/basketball/nba/scoreboard?dates={day:%Y%m%d}').get('events')
        if ev is None: return None  # no answer: the next run asks again
        for e in ev:
            if e['season']['type'] != 2: continue
            c = e['competitions'][0]; t = {x['homeAway']: x for x in c['competitors']}; kind = c['status']['type']
            row = [str(day), t['home']['team']['displayName'], t['away']['team']['displayName']]
            if e['season']['year'] > st['season']:  # a new season: last season's final ratings become the start
                st.update(season=e['season']['year'], seed=rate(st)[0], games=[])
            if kind['state'] == 'post' and kind['completed']:
                if row not in [g[:3] for g in st['games']]: st['games'].append(row + [int(t['home']['score']), int(t['away']['score'])])
            elif kind['name'] not in ('STATUS_POSTPONED', 'STATUS_CANCELED'): open_.append((*row, e['date'][:16]))
        day += D.timedelta(1)
    st['games'].sort(); st['next'] = min([o[0] for o in open_] + [str(today)])
    return open_


def main():
    now = D.datetime.now(D.timezone.utc); today, stamp = (now - D.timedelta(hours=8)).date(), now.strftime('%Y-%m-%dT%H:%M:%SZ')
    st = json.load(open(STORE, encoding='utf-8')); before = json.dumps(st)
    old = open(OUT, encoding='utf-8').read() if os.path.exists(OUT) else ''
    keep = json.loads(re.search(r'const SWN_DATA = (\{.*\});', old, re.S).group(1))['games'] if old else {}
    open_ = update(st, today)
    if open_ is None: print('strong winner, NBA: no data, next run'); return
    start = {o[:3]: o[3] for o in open_}; first = st['games'][0][0] if st['games'] else str(today); final = {tuple(g[:3]) for g in st['games']}
    ask = [m for m in prepared('nba') if m[0] not in keep and m[1] >= first]; _, p = rate(st, [m[1:] for m in ask])
    for i, *k in ask:
        k = tuple(k); row = round(p[k], 4)
        if k in final: keep[i] = {'p': row, 'at': None}  # already played: worked out from earlier days only, but not saved before the start
        elif k in start and not any(o[0] < k[0] and {o[1], o[2]} & {k[1], k[2]} for o in open_):  # both teams' earlier games are final
            keep[i] = {'p': row, 'at': stamp if stamp[:16] < start[k] else None}
    sure = [(max(q, 1 - q) >= SURE, (q > .5) == (g[3] > g[4])) for g in st['games'] for q in [p[tuple(g[:3])]]]
    data = {'season': {'n': sum(s for s, _ in sure), 'k': sum(s and r for s, r in sure), 'games': len(sure), 'groups': groups(st['games'], p)}, 'games': dict(sorted(keep.items()))}
    new = ('/* Strong winner (NBA), written by tools/strong_nba.py: p = the home team\'s share, at = when it was saved (null: worked out later). */\n'
           'const SWN_DATA = ' + json.dumps(data, ensure_ascii=False, indent=1) + ';\n')
    changed = new != old or json.dumps(st) != before
    if new != old: open(OUT, 'w', encoding='utf-8', newline='\n').write(new)
    if json.dumps(st) != before: open(STORE, 'w', encoding='utf-8', newline='\n').write(json.dumps(st, ensure_ascii=False, separators=(',', ':')))
    print(f"strong winner, NBA: {data['season']['k']} of {data['season']['n']} this season, {len(ask)} matches looked at, {len(st['games'])} final scores")
    gh = os.environ.get('GITHUB_OUTPUT')
    if '--github' in sys.argv and gh: open(gh, 'a').write(f"changed={'1' if changed else '0'}\n")


if __name__ == '__main__':
    main()
