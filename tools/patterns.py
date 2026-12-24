#!/usr/bin/env python3
"""Pattern recognition: learn which signs came together in past games, and prove it on seasons the search never saw.

    python tools/patterns.py games.json     # {sport: [[date, home, away, home score, away score, overtime?, season, home aliases, away aliases]]}

1. Every past game is rebuilt as it stood before the start (records, last results) and read into signs by js/app/patterns.js.
2. Every game gets a fair chance for each team from ratings, form and home ice or ground, so a strong team's wins don't pass for a pattern.
3. A pattern (one sign or two together) counts when it came true in most of its games, not in all of them.
4. It is learnt on the older seasons and tested on two seasons it never saw. A sport is shown only when it does better there
   than its fair chance both times and luck rarely matches it (under 10%). That earns a trial, not proof. js/data/patterns.js holds those patterns; games after its `since` date are the live trial.
"""
import json, math, os, random, sys
from collections import defaultdict
from itertools import combinations

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
sys.path.insert(0, os.path.join(ROOT, 'tools'))
import headless

US = ('nhl', 'nba')


def rebuild(sp, rows):
    """Each game with only what was known before it, in the shape of a match file, plus the inputs of its fair chance."""
    draws = sp not in US; S, last, vs, E, out = {}, {}, {}, defaultdict(float), []
    seas = None
    for r in rows:
        d, h, a, hs, as_, ot, y = r[:7]
        if y != seas: seas, S = y, {}; E = defaultdict(float, {t: v * .7 for t, v in E.items()})
        for t in (h, a): S.setdefault(t, {'w': 0, 'd': 0, 'l': 0, 'o': 0, 'hw': 0, 'hl': 0, 'aw': 0, 'al': 0, 'first': d, 'gd': [], 'prev': ''})
        H, A = S[h], S[a]
        team = lambda t, o, al: {'name': t, 'aliases': al, 'firstGame': S[t]['first'], 'lastWin': last.get((t, 'w'), ''), 'lastLoss': last.get((t, 'l'), ''), 'lastWinVs': vs.get((t, o), ''), 'lastLossVs': vs.get((o, t), '')}
        rec = lambda t, s, x, k: [{'side': s, 'split': 'season', 'w': x['w'], 'd': x['d'], 'l': x['l'], 'o': x['o']}, {'side': s, 'split': 'at home' if k == 'h' else 'on the road', 'w': x[k + 'w'], 'l': x[k + 'l']}]
        g = {'sport': sp, 'date': d, 'home': team(h, a, r[7]), 'away': team(a, h, r[8]), 'records': rec(h, 'home', H, 'h') + rec(a, 'away', A, 'a')}
        gd = lambda x: sum(x['gd']) / (len(x['gd']) + 10)
        rest = lambda x: 1 if x['prev'] and (days(d) - days(x['prev'])) == 1 else 0
        res = 0 if hs > as_ else 1 if hs == as_ else 2
        out.append({'g': g, 'x': [1, (E[h] - E[a]) / 100, gd(H) - gd(A), rest(A) - rest(H)], 'res': res, 'y': y, 'd': d, 'h': h, 'a': a, 's': f'{hs}-{as_}'})
        m = {'nba': 90, 'nhl': 30}.get(sp, 60); e = 1 / (1 + 10 ** (-(E[h] - E[a] + m) / 400)); s = 1 - res / 2
        k = {'nba': 9, 'nhl': 6}.get(sp, 15) * math.log(abs(hs - as_) + 1.7) * (s - e); E[h] += k; E[a] -= k
        cap = 20 if sp == 'nba' else 4; c = max(-cap, min(cap, hs - as_)) / (6 if sp == 'nba' else 1); H['gd'].append(c); A['gd'].append(-c); H['prev'] = A['prev'] = d
        if res == 1: H['d'] += 1; A['d'] += 1; continue
        W, L, wk, lk, wn, ln = (H, A, 'hw', 'al', h, a) if res == 0 else (A, H, 'aw', 'hl', a, h)
        W['w'] += 1; W[wk] += 1
        if ot and sp == 'nhl': L['o'] += 1
        else: L['l'] += 1; L[lk] += 1
        last[wn, 'w'] = d; last[ln, 'l'] = d; vs[wn, ln] = d
    return out


def days(d):
    import datetime as D
    return D.date.fromisoformat(d).toordinal()


def fair(G, fit):
    """Home, draw and away chances from a plain logistic fit on the seasons given."""
    import numpy as np
    X = np.array([g['x'] for g in G], float); y = np.array([g['res'] for g in G]); m = np.array([g['y'] in fit for g in G]); k = X.shape[1]; two = not (y == 1).any(); w = np.zeros((2, k))
    soft = lambda X: (lambda Z: np.exp(Z) / np.exp(Z).sum(1, keepdims=True))(np.column_stack([X @ w[0], np.full(len(X), -50. if two else 0.), X @ w[1]]))
    for _ in range(400 if two else 15):
        P = soft(X[m]); g = np.stack([X[m].T @ ((y[m] == 0) - P[:, 0]), X[m].T @ ((y[m] == 2) - P[:, 2])])
        if two: w[1] = 0; q = P[:, 0]; w[0] += np.linalg.solve((X[m] * (q * (1 - q))[:, None]).T @ X[m] + 1e-3 * np.eye(k), g[0])
        else:
            a, b = P[:, 0], P[:, 2]; Hh = np.block([[(X[m] * (a * (1 - a))[:, None]).T @ X[m], -(X[m] * (a * b)[:, None]).T @ X[m]], [-(X[m] * (a * b)[:, None]).T @ X[m], (X[m] * (b * (1 - b))[:, None]).T @ X[m]]])
            w += np.linalg.solve(Hh + 1e-3 * np.eye(2 * k), g.ravel()).reshape(2, k)
    return soft(X)


FIRST, NEXT, NOW = 2024, 2025, 2026   # learn up to the season that starts in FIRST, test on NEXT and NOW
MIN, MOST, SIMS = 40, .55, 200        # a pattern counts when it was seen 40+ times and came true in most of those games


def patterns(L):
    """pattern -> [(game, side)]: one sign or two together; "~" marks a sign of the other team."""
    P = defaultdict(list)
    for i, g in enumerate(L):
        for s in (0, 1):
            S = sorted(g['signs'][s] + ['~' + x for x in g['signs'][1 - s]])
            for x in S: P[(x,)].append((i, s))
            for c in combinations(S, 2):
                if not all(x[0] == '~' for x in c): P[c].append((i, s))  # two signs of the other team are that team's own pattern
    return {k: v for k, v in P.items() if any(x[0] != '~' for x in k)}


def learn(L, A, res, y, upto):
    """pattern -> +1 (that team usually won) or -1 (the other team usually won)"""
    out = {}
    for k, a in A:
        s = a[y[a[:, 0]] <= upto]
        if len(s) < MIN: continue
        side = (s[:, 1] * 2); r = res[s[:, 0]]
        if (r == side).mean() >= MOST: out[k] = 1
        elif (r == 2 - side).mean() >= MOST: out[k] = -1
    return out


def search(name, L):
    """Patterns need not work every time, only in most games. In each game the learnt ones vote for a side."""
    import numpy as np
    A = [(k, np.array(v)) for k, v in patterns(L).items() if len(v) >= MIN]; res = np.array([g['res'] for g in L]); y = np.array([g['y'] for g in L]); p = np.array([g['p'] for g in L]); q = p.cumsum(1)
    def vote(r):
        U, V = learn(L, A, r, y, FIRST), np.zeros(len(L)); out = []
        for k, a in A:
            if k in U: b = a[y[a[:, 0]] > FIRST]; np.add.at(V, b[:, 0], np.where(b[:, 1] == 0, U[k], -U[k]))
        for Y in (NEXT, NOW): m = (V != 0) & (y == Y); s = np.where(V[m] > 0, 0, 2); out.append((int(m.sum()), int((r[m] == s).sum()), float(p[m][np.arange(m.sum()), s].sum())))
        return out
    real = vote(res); rng = np.random.default_rng(7); gain = lambda o: sum(x[1] - x[2] for x in o)
    luck = np.mean([gain(vote((rng.random(len(L))[:, None] > q[:, :2]).sum(1))) >= gain(real) for _ in range(SIMS)]); ok = bool(luck < .10 and all(x[1] > x[2] for x in real))
    print(f"{name}: {len(L)} games; " + '; '.join(f'season {Y}: {w} of {n} right, fair chance {f:.0f}' for Y, (n, w, f) in zip((NEXT, NOW), real)) + f"; luck does as well {luck:.1%} of the time -> {'ON TRIAL' if ok else 'not shown'}")
    if not ok: return None
    U = learn(L, A, res, y, NOW); return {' + '.join(k): [len(a), int((res[a[:, 0]] == (a[:, 1] * 2 if U[k] > 0 else 2 - a[:, 1] * 2)).sum()), U[k]] for k, a in A if k in U}


def load():
    ALL = json.load(open(os.path.join(ROOT, '.cache', 'pattern-signs.json'), encoding='utf-8')); G = {'nhl': ALL['nhl'], 'nba': ALL['nba'], 'football': []}
    for sp, L in ALL.items():
        for g, q in zip(L, fair(L, [g for g in range(2021, NOW)] if sp not in US else list(range(2023, NOW)))): g['p'] = q.tolist(); g['sp'] = sp
        if sp not in US: G['football'] += [g for g in L if g['y'] >= 2021]
    return G


def main():
    raw = json.load(open(sys.argv[1], encoding='utf-8')); ALL = {}
    for sp, rows in raw.items(): ALL[sp] = rebuild(sp, sorted(rows))
    flat = [g for L in ALL.values() for g in L]; os.makedirs(os.path.join(ROOT, '.cache'), exist_ok=True)
    json.dump([g['g'] for g in flat], open(os.path.join(ROOT, '.cache', 'pattern-games.json'), 'w', encoding='utf-8'), ensure_ascii=False)
    r = headless.run([{'job': 'signs'}], timeout=300)[0]
    if not r or r.get('error'): raise SystemExit(f'signs did not finish: {r}')
    for g, s in zip(flat, r['signs']): g['signs'] = s; del g['g']
    json.dump(ALL, open(os.path.join(ROOT, '.cache', 'pattern-signs.json'), 'w', encoding='utf-8'))
    out = {k: v for k, v in ((name, search(name, L)) for name, L in load().items()) if v}; out['since'] = max(g['d'] for g in flat)
    with open(os.path.join(ROOT, 'js', 'data', 'patterns.js'), 'w', encoding='utf-8', newline='\n') as f:
        f.write('/* Patterns in past games, made by tools/patterns.py: pattern -> [times seen, times it came true, 1: that team won, -1: the other team won]. Do not edit by hand. */\nconst PATTERNS = ' + json.dumps(out, separators=(',', ':')) + ';\n')
    print({sp: len(L) for sp, L in ALL.items()}, 'signs per team', round(sum(len(s) for g in flat for s in g['signs']) / 2 / len(flat), 2))


if __name__ == '__main__':
    main()
