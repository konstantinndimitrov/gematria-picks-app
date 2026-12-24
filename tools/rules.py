#!/usr/bin/env python3
"""The rules version (js/data/rules.js). Every official pick is stamped with it, so each set of rules has its own record.

    python tools/rules.py                                  # which version is on, since when
    python tools/rules.py bump "what changed" [--why "…"]  # make the tested change a new version

A bump needs a finished rule test of the code as it is now (tools/rule_test.py). It is refused when the test does not
say BETTER, or when the last version is younger than 14 days, unless --why gives the reason; the reason is kept in the log.
"""
import datetime as D, json, os, sys

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
sys.path.insert(0, os.path.join(ROOT, 'tools'))
import headless
from rule_test import DIR, version

RULES, SAMPLE, DAYS = os.path.join(ROOT, 'js', 'data', 'rules.js'), os.path.join(ROOT, 'data', 'rules-sample.json'), 14


def moved(a, b, tol=0.002):
    """Games of the sample whose pick or shares differ (a hair of rounding between browsers is fine)."""
    out = []
    for k, x in a.items():
        y = b.get(k)
        if (x is None) != (y is None) or (x and (x['top'] != y['top'] or x['lean'] != y['lean'] or any(abs(v - y['proj'].get(o, 9)) > tol for o, v in x['proj'].items()))): out.append(k)
    return out


def save_sample(shares):
    s = json.load(open(SAMPLE, encoding='utf-8')); s['shares'] = shares
    json.dump(s, open(SAMPLE, 'w', encoding='utf-8', newline='\n'), indent=0)


def main():
    R = version(); last = R['log'][-1]; arg = sys.argv[1:]
    if arg[:1] != ['bump']:
        print(f"version {R['v']} since {last['date']}: {last['what']}"); return
    why = arg[arg.index('--why') + 1] if '--why' in arg else ''
    p = os.path.join(DIR, 'pending.json')
    if not os.path.exists(p): sys.exit('no rule test yet: run tools/rule_test.py first')
    T = json.load(open(p, encoding='utf-8')); now = headless.run([{'job': 'sample', 'threads': 4}], timeout=400)[0]
    if not now or moved(T['sample'], now): sys.exit('the code changed after that test: run tools/rule_test.py again')
    age = (D.date.today() - D.date.fromisoformat(last['date'])).days
    if not why and T['verdict'] != 'BETTER': sys.exit(f"the test says {T['verdict']}: keep it display only, or give --why")
    if not why and age < DAYS: sys.exit(f"version {R['v']} is only {age} days old, the next one can come after {DAYS}; or give --why")
    R['v'] += 1; R['log'].append({'v': R['v'], 'date': str(D.date.today()), 'what': arg[1], 'test': T['verdict'], 'won': T['up'], 'lost': T['down'], **({'why': why} if why else {})})
    s = open(RULES, encoding='utf-8').read(); i = s.index('const RULES = ')
    open(RULES, 'w', encoding='utf-8', newline='\n').write(s[:i] + 'const RULES = ' + json.dumps(R, ensure_ascii=False, indent=1) + ';\n')
    os.replace(p, os.path.join(DIR, f"v{R['v']}.json")); save_sample(now)
    print(f"now version {R['v']}; run tools/bundle.py")


if __name__ == '__main__':
    main()
