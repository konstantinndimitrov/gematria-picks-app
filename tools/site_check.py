#!/usr/bin/env python3
"""Checks that have to pass before anything goes live. Run on every pull request (.github/workflows/checks.yml); the
daily job runs the quick part (--data) before it publishes.

    python tools/site_check.py [--data] [--base origin/main]

1. Saved picks: a game that has started keeps its official pick, its strong winner and its result.
2. The joined files (js/build, css/build.css) match their sources.
3. The rules: a fixed sample of games decodes to the same shares as the current rules version.
4. The site: every page opens without an error in the dark and the light theme, and a game shows the same pick on its card,
   in Setup and on the Decode page.
"""
import datetime as D, json, os, re, subprocess, sys

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
sys.path.insert(0, os.path.join(ROOT, 'tools'))
arg = sys.argv[1:]; base = arg[arg.index('--base') + 1] if '--base' in arg else 'HEAD'
fails = []
fail = lambda what: (fails.append(what), print('  ✗', what))


def parse(s, a='{', b='}'):
    if not s: return None
    i = s.index('const '); return json.loads(s[s.index(a, s.index('=', i)):s.rindex(b) + 1])


def was(p):
    r = subprocess.run(['git', 'show', f'{base}:{p}'], cwd=ROOT, capture_output=True)
    return r.stdout.decode('utf-8') if r.returncode == 0 else ''


# picks the user asked to decode again after the start (30 Dec 2026, rules v10); the old ones are in data/pick-history.json
REDONE = {'coventry-brentford-2026-12-30', 'crystal-palace-bournemouth-2026-12-30', 'fulham-arsenal-2026-12-30', 'manchester-united-sunderland-2026-12-30', 'newcastle-nottingham-forest-2026-12-30'}


def saved():
    now = D.datetime.now(D.timezone.utc).strftime('%Y-%m-%dT%H:%M:%S'); read = lambda p: open(os.path.join(ROOT, p), encoding='utf-8').read()
    old, new = parse(was('js/data/official.js')) or {}, parse(read('js/data/official.js'))
    for k, o in old.items():
        if k not in new: fail(f'{k}: its official pick is gone')
        elif o.get('kick', '9')[:19] < now and new[k] != o and k not in REDONE: fail(f'{k}: its official pick changed after the start')
    for p in ('js/data/strong.js', 'js/data/strong-football.js'):
        a = (parse(was(p)) or {}).get('games', {}); b = parse(read(p))['games']
        for k, x in a.items():
            if b.get(k) != x: fail(f'{k}: its strong winner changed after it was saved')
    p = 'js/data/track-results.js'; a = parse(was(p), '[', ']') or []; b = {r['id'] for r in parse(read(p), '[', ']')}
    for r in a:
        if r['id'] not in b: fail(f"{r['id']}: its result is gone")
    print(f'saved picks: {len(old)} official picks and {len(a)} results compared with {base}')


def built():
    files = ['index.html', 'css/build.css'] + ['js/build/' + f for f in os.listdir(os.path.join(ROOT, 'js', 'build'))]
    rd = lambda: {f: open(os.path.join(ROOT, f), 'rb').read().replace(b'\r\n', b'\n') for f in files}
    a = rd(); subprocess.run([sys.executable, os.path.join(ROOT, 'tools', 'bundle.py')], check=True, capture_output=True); b = rd()
    for f in files:
        if a[f] != b[f]: fail(f'{f} was not rebuilt: run tools/bundle.py')
    print(f'joined files: {len(files)} compared with their sources')


def site():
    import headless
    from rules import moved
    themes = ['dark', 'light']
    r = headless.run([{'job': 'sample', 'threads': 3}] + [{'job': 'site', 'theme': l} for l in themes], timeout=600, at_once=2)
    want = json.load(open(os.path.join(ROOT, 'data', 'rules-sample.json'), encoding='utf-8'))['shares']
    if not r[0] or r[0].get('error'): fail(f'the rules sample did not finish: {r[0]}')
    else:
        m = moved(want, r[0]); print(f'rules: {len(want)} sample games decoded, {len(m)} moved')
        if m: fail(f"the rules changed ({len(m)} of {len(want)} sample games moved, e.g. {', '.join(m[:3])}): run tools/rule_test.py, then tools/rules.py bump")
    for l, x in zip(themes, r[1:]):
        if not x or x.get('error'): fail(f'{l} theme: the check did not finish: {x}'); continue
        print(f"{l} theme: {x['pages']} pages opened, {x['games']} games compared")
        for b in x['bad']: fail(f'{l} theme, {b}')


saved()
if '--data' not in arg: built(); site()
print('\nCHECKS FAILED: ' + str(len(fails)) if fails else '\nALL CHECKS PASSED')
sys.exit(1 if fails else 0)
