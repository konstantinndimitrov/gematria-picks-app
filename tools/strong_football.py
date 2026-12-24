#!/usr/bin/env python3
"""Strong winner (football): rate every team of the six leagues from final scores and name a winner only when one side
is clearly stronger. The football sister of tools/strong.py, with no gematria in it.

    python tools/strong_football.py [--github]

Three inputs, all known before the start: a team rating (moves after every game, 70% of it carries over the summer,
promoted teams start at -80), goal difference per game and points per game, plus the home ground. The weights in FIT
were learned on 10,432 league games of 2021-22 to 2025-26. A game counts as a strong winner from 65%
(js/app/strong.js): 1,355 of 1,863 in those seasons, each one tested with weights learned from the other four.
A draw counts as a miss.

data/strong-football.json    last season's ratings and this season's final scores, per league
js/data/strong-football.js   home / draw / away shares per prepared match, written once before the start, never changed after
"""
import datetime as D, json, math, os, re, sys

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
sys.path.insert(0, os.path.join(ROOT, 'tools'))
from add_results import fold, get, presets

STORE, OUT = os.path.join(ROOT, 'data', 'strong-football.json'), os.path.join(ROOT, 'js', 'data', 'strong-football.js')
LEAGUES = {'epl': 'eng.1', 'laliga': 'esp.1', 'bundesliga': 'ger.1', 'seriea': 'ita.1', 'ligue1': 'fra.1', 'eredivisie': 'ned.1'}
FIT = [[0.44651, 0.50681, 0.14824, -0.26539], [0.04634, -0.46809, -0.21763, 0.27757]]  # home and away against the draw: base, rating gap / 100, goal difference gap, points gap
SURE, K, CARRY, NEW, HOME = 0.65, 15, 0.7, -80, 60
OFF = ('STATUS_POSTPONED', 'STATUS_CANCELED', 'STATUS_ABANDONED', 'STATUS_SUSPENDED')


def rate(st, ask=()):
    """Walk the season day by day; every share uses only games of earlier days. ask = [(date, home id, away id)]."""
    E = {t: v * CARRY for t, v in st['seed'].items()}; gd, pt, out, days = {}, {}, {}, {}
    for g in st['games']: days.setdefault(g[0], [[], []])[0].append(g)
    for a in ask: days.setdefault(a[0], [[], []])[1].append(a)
    r = lambda t: E.get(t, NEW)
    mean = lambda t: sum(gd.get(t, [])) / (len(gd.get(t, [])) + 6)
    pts = lambda t: (sum(pt.get(t, [])) + 4 * 1.35) / (len(pt.get(t, [])) + 4)
    for d in sorted(days):
        fin, want = days[d]
        for h, a in {(g[1], g[2]) for g in fin} | {(w[1], w[2]) for w in want}:
            x = [1, (r(h) - r(a)) / 100, mean(h) - mean(a), pts(h) - pts(a)]
            e = [math.exp(sum(u * v for u, v in zip(FIT[0], x))), 1, math.exp(sum(u * v for u, v in zip(FIT[1], x)))]
            out[(d, h, a)] = [v / sum(e) for v in e]
        for _, h, a, hs, as_ in fin:
            e = 1 / (1 + 10 ** (-(r(h) - r(a) + HOME) / 400)); s = 1 if hs > as_ else .5 if hs == as_ else 0
            k = K * math.log(abs(hs - as_) + 1.7) * (s - e); E[h], E[a] = r(h) + k, r(a) - k
            c = max(-3, min(3, hs - as_)); gd.setdefault(h, []).append(c); gd.setdefault(a, []).append(-c)
            p = 3 if s == 1 else 1 if s == .5 else 0; pt.setdefault(h, []).append(p); pt.setdefault(a, []).append(3 if p == 0 else 1 if p == 1 else 0)
    return E, out


def update(st, lg, today):
    """Add the final scores the store lacks. Returns the games still to finish: (date, home id, away id, start)."""
    month, last, open_, seen = D.date.fromisoformat(st['next']).replace(day=1), today + D.timedelta(2), [], False
    while month <= last:
        ev = get(f'https://site.api.espn.com/apis/site/v2/sports/soccer/{lg}/scoreboard?dates={month:%Y%m}&limit=400').get('events')
        if ev is None: return None  # no answer: leave this league for the next run
        for e in sorted(ev, key=lambda e: e['date']):
            c = e['competitions'][0]; t = {x['homeAway']: x for x in c['competitors']}; kind = c['status']['type']
            if 'play' in e['season'].get('slug', ''): continue
            h, a, d = t['home']['team']['id'], t['away']['team']['id'], e['date'][:10]
            if e['season']['year'] > st['season'] and kind['name'] == 'STATUS_FULL_TIME':  # a new season: last season's final ratings become the start
                st.update(season=e['season']['year'], seed=rate(st)[0], games=[], names={})
            if e['season']['year'] == st['season']:
                for x in t.values(): st['names'][fold(x['team']['displayName'])] = x['team']['id']
            if kind['name'] == 'STATUS_FULL_TIME' and e['season']['year'] == st['season']:
                row = [d, h, a, int(t['home']['score']), int(t['away']['score'])]
                if row[:3] not in [g[:3] for g in st['games']]: st['games'].append(row)
            elif kind['name'] not in OFF and d >= str(today - D.timedelta(4)):
                open_.append((d, h, a, e['date']))
        month = (month + D.timedelta(32)).replace(day=1)
    st['games'].sort(); st['next'] = str(today)
    return open_


def main():
    now = D.datetime.now(D.timezone.utc); today, stamp = now.date(), now.strftime('%Y-%m-%dT%H:%M:%SZ')
    all_ = json.load(open(STORE, encoding='utf-8')); before = json.dumps(all_)
    old = open(OUT, encoding='utf-8').read() if os.path.exists(OUT) else ''
    keep = json.loads(re.search(r'const SWF_DATA = (\{.*\});', old, re.S).group(1))['games'] if old else {}
    tot, new_ = [0, 0, 0], 0
    for sp, lg in LEAGUES.items():
        st = all_[sp]; L = [p for p in presets() if p['sport'] == sp and p['id'] not in keep]
        open_ = []
        if st['next'] < str(today) or any(p['date'] >= str(today) for p in L):  # once a day, or when a new match file waits for its share
            open_ = update(st, lg, today)
            if open_ is None: print(sp, 'no data, next run'); open_ = []; L = []
        start = {o[:3]: o[3] for o in open_}; first = min((g[0] for g in st['games']), default='9')
        ask = [(p['id'], (p['date'], st['names'].get(fold(p['home'])), st['names'].get(fold(p['away'])))) for p in L if p['date'] >= first]
        for i, k in ask:
            if None in k: print('no rating for', i)
        _, p = rate(st, [k for _, k in ask if None not in k])
        final = {tuple(g[:3]) for g in st['games']}
        for i, k in ask:
            if None in k: continue
            row = [round(v, 4) for v in p[k]]
            if k in final: keep[i] = {'p': row, 'at': None}  # already played: worked out from earlier days only, not saved before the start
            elif k in start and not any(o[0] < k[0] and {o[1], o[2]} & {k[1], k[2]} for o in open_):  # both teams' earlier games are final
                keep[i] = {'p': row, 'at': stamp if stamp[:16] < start[k][:16] else None}
            else: continue
            new_ += 1
        for g in st['games']:
            q = p[tuple(g[:3])]; tot[2] += 1
            if max(q) >= SURE: tot[0] += 1; tot[1] += q.index(max(q)) == (0 if g[3] > g[4] else 1 if g[3] == g[4] else 2)
    data = {'season': {'n': tot[0], 'k': tot[1], 'games': tot[2]}, 'games': dict(sorted(keep.items()))}
    new = ('/* Strong winner (football), written by tools/strong_football.py: p = home, draw and away shares, at = when it was saved (null: worked out later). */\n'
           'const SWF_DATA = ' + json.dumps(data, ensure_ascii=False, indent=1) + ';\n')
    changed = new != old or json.dumps(all_) != before
    if new != old: open(OUT, 'w', encoding='utf-8', newline='\n').write(new)
    if json.dumps(all_) != before: open(STORE, 'w', encoding='utf-8', newline='\n').write(json.dumps(all_, ensure_ascii=False, separators=(',', ':')))
    print(f"strong winner, football: {tot[1]} of {tot[0]} this season, {new_} new matches, {tot[2]} final scores")
    gh = os.environ.get('GITHUB_OUTPUT')
    if '--github' in sys.argv and gh: open(gh, 'a').write(f"changed={'1' if changed else '0'}\n")


if __name__ == '__main__':
    main()
