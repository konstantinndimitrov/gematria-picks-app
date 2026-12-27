#!/usr/bin/env python3
"""Learn and test the weights of the NHL and NBA winner models. Run by hand, never in the daily job.

    python tools/train_models.py BOX_DIR [--write]

BOX_DIR holds the season files of github.com/sportsdataverse/sportsdataverse-data: nba/YEAR.csv (espn_nba_player_boxscores),
nhl/info-YEAR.csv, nhl/skater-YEAR.csv, nhl/goalie-YEAR.csv, and injuries.pkl (nba_stats_injury_report: the last report
an hour before each game). The seasons are replayed in order with the same code the site uses, so a game is only ever read
with what was known before it. Each season is tested with weights learned from the others. --write saves weights learned
without the running season, and the players, teams and shares of this season.
"""
import datetime as D, json, math, os, pickle, re, sys, unicodedata
from concurrent.futures import ProcessPoolExecutor
import numpy as np
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import lineups, strong, strong_nba

DIR = os.path.abspath(sys.argv[1]) if len(sys.argv) > 1 else ''; NOW = 2027
SET = dict(nba=dict(first=2019, learn=2022, cap=30, scale=1, pull=50, mod=strong_nba), nhl=dict(first=2017, learn=2018, cap=4, scale=5, pull=300, mod=strong))
CHANCE = {'Out': 0, 'Doubtful': .05, 'Questionable': .55, 'Probable': .92, 'Available': 1}
rd = lambda p: open(os.path.join(DIR, p), encoding='utf-8').read()


def plain(s):
    s = re.sub(r"[.'’`]", '', ''.join(c for c in unicodedata.normalize('NFD', s) if not unicodedata.combining(c)).lower())
    return re.sub(r'[^a-z]+', ' ', re.sub(r'\b(jr|sr|ii|iii|iv|v)\b', '', s)).strip()


def replay(sport):
    o = SET[sport]; L = lineups.NEW[sport](); seed = {}; rows = []; inj = pickle.load(open(os.path.join(DIR, 'injuries.pkl'), 'rb')) if sport == 'nba' else {}; names = {}
    for y in range(o['first'], NOW + 1):
        G = lineups.nba_games(rd(f'nba/{y}.csv')) if sport == 'nba' else lineups.nhl_games(*(rd(f'nhl/{k}-{y}.csv') for k in ('info', 'skater', 'goalie')))
        G = [g for g in G if all(g[w]['team'] in KNOWN[sport] for w in ('home', 'away'))]; reg = [g for g in G if g['type'] == 2]
        st = dict(seed=seed, games=sorted([g['d'], g['home']['team'], g['away']['team'], g['home']['score'], g['away']['score'], 0] if sport == 'nhl' else [g['d'], g['home']['team'], g['away']['team'], g['home']['score'], g['away']['score']] for g in reg))
        seed, X = o['mod'].rate(st); played = {}
        for g in G:
            k = (g['d'], g['home']['team'], g['away']['team']); line = []
            for t in k[1:]:
                if sport == 'nhl': line.append(lineups.nhl_line(L, t, g['d'], played.get(t) == lineups.day(g['d']) - 1))
                else: rep = inj.get((g['d'], t, 'late')); line.append(lineups.nba_line(L, t, g['d'], {names[n]: CHANCE.get(s, 1) for n, s in rep[1].items() if n in names} if rep else {}))
            if g['type'] == 2: rows.append((y, k, g['home']['score'] - g['away']['score'], X[k] + [a - b for a, b in zip(*line)]))
            for t in k[1:]: played[t] = lineups.day(g['d'])
            if sport == 'nba': names.update({plain(p[1]): p[0] for w in ('home', 'away') for p in g[w]['p']})
            lineups.LEARN[sport](L, g)
    L['done'] = sorted(g['id'] for g in G); return sport, rows, L


def learn(X, m, o):
    """Weights from the final difference, then one step that turns the expected difference into a share."""
    mu, sd = X[:, 1:].mean(0), X[:, 1:].std(0); Z = np.column_stack([np.ones(len(X)), (X[:, 1:] - mu) / sd]); R = np.eye(Z.shape[1]) * o['pull']; R[0, 0] = 0
    w = np.linalg.solve(Z.T @ Z + R, Z.T @ (np.clip(m, -o['cap'], o['cap']) * o['scale'])); f = Z @ w / 10; a = np.zeros(2); F = np.column_stack([np.ones(len(f)), f]); y = m > 0
    for _ in range(12): q = 1 / (1 + np.exp(-F @ a)); a += np.linalg.solve((F * (q * (1 - q))[:, None]).T @ F, F.T @ (y - q))
    b = w[1:] / sd * a[1] / 10; return np.concatenate([[a[0] + a[1] * w[0] / 10 - b @ mu], b])


def report(sport, rows):
    o = SET[sport]; Y = np.array([r[0] for r in rows]); X = np.array([r[3] for r in rows], float); m = np.array([r[2] for r in rows], float); use = Y >= o['learn']
    for name, S, cols in (('2023-24 on', range(2024, NOW + 1), None), ('2023-24 on, without lineups', range(2024, NOW + 1), 5), ('seasons before that', range(o['learn'], 2024), None), ('seasons before that, without lineups', range(o['learn'], 2024), 5)):
        p = np.concatenate([1 / (1 + np.exp(-X[Y == s][:, :cols] @ learn(X[use & (Y != s)][:, :cols], m[use & (Y != s)], o))) for s in S]); y = np.concatenate([m[Y == s] > 0 for s in S]); ok = (p > .5) == y; c = np.maximum(p, 1 - p) >= .65
        print(f'{sport} {name:38s} {ok.sum()} of {len(ok)} {ok.mean():.1%} | 65%+ {ok[c].sum()} of {c.sum()} {ok[c].mean():.1%} | error {-np.log(np.where(y, p, 1 - p)).mean():.4f}')
    return learn(X[use & (Y < NOW)], m[use & (Y < NOW)], o)


KNOWN = dict(nba=set(), nhl=set(lineups.NAMES.values()))
KNOWN['nba'] = {t for g in json.load(open(strong_nba.STORE, encoding='utf-8'))['games'] for t in g[1:3]}
if __name__ == '__main__':
    W = {}
    with ProcessPoolExecutor(2) as pool:
        for sport, rows, L in pool.map(replay, ('nhl', 'nba')):
            w = report(sport, rows); W[sport] = [round(float(x), 6) for x in w]
            if '--write' in sys.argv:
                lineups.save(sport, L, D.date.today().toordinal()); P = {'|'.join(k): round(float(1 / (1 + math.exp(-np.dot(w, x)))), 4) for y, k, _, x in rows if y == NOW}
                f = SET[sport]['mod'].STORE; st = json.load(open(f, encoding='utf-8')); st['shares'] = P; open(f, 'w', encoding='utf-8', newline='\n').write(json.dumps(st, ensure_ascii=False, separators=(',', ':')))
    if '--write' in sys.argv: open(strong.WEIGHTS, 'w', encoding='utf-8', newline='\n').write(json.dumps(W) + '\n')
