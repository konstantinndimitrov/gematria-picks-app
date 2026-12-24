#!/usr/bin/env python3
"""The one test every rule change has to pass: decode whole past seasons with the code as it is now and compare the
picks, game by game, with the current rules version, with luck and with always picking the home team.

    python tools/rule_test.py                  # the whole test on this computer (about half an hour)
    python tools/rule_test.py --part 3 DIR     # one part of it, saved in DIR (GitHub runs all parts side by side:
    python tools/rule_test.py --join DIR       #  .github/workflows/rule-test.yml), then the verdict from all parts

It writes data/rule-tests/pending.json and prints the verdict:

BETTER      more right than the current version, by more than luck explains (one-sided sign test on the games that
            changed, under 5%), and not behind in most seasons
NO PROOF    anything in between: keep the idea display only
WORSE       fewer right, by more than luck explains
"""
import json, math, os, re, sys, time

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
sys.path.insert(0, os.path.join(ROOT, 'tools'))
import headless

DIR = os.path.join(ROOT, 'data', 'rule-tests')
SEASONS = {'nhl-2023-24.json': 1312, 'nhl-2024-25.json': 1312, 'nhl-2025-26.json': 1312, 'epl-2025-26.json': 380}
STEP = 330


def version():
    s = open(os.path.join(ROOT, 'js', 'data', 'rules.js'), encoding='utf-8').read()
    return json.loads(re.search(r'const RULES = (\{.*\});', s, re.S).group(1))


def sign(up, down):
    """Chance of at least this many games going the better way if each changed game were a coin flip."""
    n = up + down
    return sum(math.comb(n, i) for i in range(up, n + 1)) / 2 ** n if n else 1.0


def compare(new, old):
    out = {'up': 0, 'down': 0, 'ahead': 0, 'behind': 0, 'rows': []}
    for f, r in new.items():
        k = [x[0] == x[1] for x in r]; o = [x[0] == x[1] for x in old[f]] if old else k
        up, down = sum(a and not b for a, b in zip(k, o)), sum(b and not a for a, b in zip(k, o))
        out['up'] += up; out['down'] += down; out['ahead'] += up > down; out['behind'] += down > up
        out['rows'].append((f[:-5], len(r), sum(k), sum(o), sum(x[0] == 'h' for x in r), len(r) / (3 if f.startswith('epl') else 2)))
    u, d = out['up'], out['down']
    out['verdict'] = 'SAME PICKS' if not u + d and (not old or new == old) else 'BETTER' if u > d and sign(u, d) < .05 and out['ahead'] >= out['behind'] else 'WORSE' if d > u and sign(d, u) < .05 else 'NO PROOF'
    return out


def show(c, v):
    print(f"\n{'season':<14}{'games':>7}{'now':>8}{'v' + str(v):>8}{'home':>8}{'luck':>8}")
    for f, n, k, o, h, l in c['rows']: print(f'{f:<14}{n:>7}{k / n:>8.1%}{o / n:>8.1%}{h / n:>8.1%}{l / n:>8.1%}')
    print(f"\ngames won back {c['up']}, games lost {c['down']}: {c['verdict']}")


JOBS = [{'job': 'season', 'file': f, 'from': a, 'to': a + STEP, 'threads': max(2, min(5, (os.cpu_count() or 4) - (os.name == 'nt')))} for f, n in SEASONS.items() for a in range(0, n, STEP)]
JOBS.append({'job': 'sample', 'threads': JOBS[0]['threads']})


def main():
    t, arg = time.time(), sys.argv[1:]
    if arg[:1] == ['--part']:
        i = int(arg[1]); a = headless.run([JOBS[i]], timeout=1500)[0]
        if not a or a.get('error'): raise SystemExit(f'part {i} did not finish: {a}')
        os.makedirs(arg[2], exist_ok=True); json.dump(a, open(os.path.join(arg[2], f'{i}.json'), 'w', encoding='utf-8'))
        print(f"part {i} of {len(JOBS)}: {a.get('ms')} ms a game, {time.time() - t:.0f} s"); return
    if arg[:1] == ['--join']:
        ans = [json.load(open(os.path.join(arg[1], f'{i}.json'), encoding='utf-8')) for i in range(len(JOBS))]
    else:
        ans = headless.run(JOBS, timeout=5400, at_once=1)  # one browser at a time, each already uses most of the processor
        bad = [j for j, a in zip(JOBS, ans) if not a or a.get('error')]
        if bad: raise SystemExit(f'these parts did not finish: {bad}')
    new = {}
    for j, a in zip(JOBS[:-1], ans): new.setdefault(j['file'], []).extend(a['rows'])
    if {f: len(r) for f, r in new.items()} != SEASONS or any('--' == x[1:] for r in new.values() for x in r): print('note: some games could not be decoded and count as wrong')
    v = version()['v']; cur = os.path.join(DIR, f'v{v}.json')
    old = {f: r.split() for f, r in json.load(open(cur, encoding='utf-8'))['seasons'].items()} if os.path.exists(cur) else None
    os.makedirs(DIR, exist_ok=True); c = compare(new, old)
    json.dump({'against': v if old else None, 'verdict': c['verdict'], 'up': c['up'], 'down': c['down'], 'sample': ans[-1], 'seasons': {f: ' '.join(r) for f, r in new.items()}},
              open(os.path.join(DIR, 'pending.json'), 'w', encoding='utf-8', newline='\n'), separators=(',', ':'))
    show(c, v)


if __name__ == '__main__':
    main()
