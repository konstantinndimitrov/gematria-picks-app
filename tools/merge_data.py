#!/usr/bin/env python3
"""Merge this run's frozen picks and results into main's copies (used when two daily runs publish at once).

    python tools/merge_data.py KEEP_DIR

KEEP_DIR holds this run's official.js and track-results.js. js/data/ holds main's. Nothing main has is lost:
official picks keep whichever freeze is newer per match, results are the union by match id.
"""
import json, os, sys

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
keep = sys.argv[1]


def body(path, a, b):
    s = open(path, encoding='utf8').read()
    return s[:s.index(a)], json.loads(s[s.index(a):s.rindex(b) + 1])


op = os.path.join(ROOT, 'js', 'data', 'official.js')
head, main = body(op, '{', '}')
_, mine = body(os.path.join(keep, 'official.js'), '{', '}')
for k, v in mine.items():
    if k not in main or str(v.get('at', '')) > str(main[k].get('at', '')):
        main[k] = v
open(op, 'w', encoding='utf8', newline='\n').write(head + json.dumps(dict(sorted(main.items())), ensure_ascii=False, indent=1) + ';\n')

hp, kp = os.path.join(ROOT, 'data', 'pick-history.json'), os.path.join(keep, 'pick-history.json')  # earlier picks: both runs' lists
if os.path.exists(kp):
    hist = json.load(open(hp, encoding='utf8')) if os.path.exists(hp) else {}
    for k, v in json.load(open(kp, encoding='utf8')).items():
        have = {x['at'] for x in hist.get(k, [])}; hist[k] = sorted(hist.get(k, []) + [x for x in v if x['at'] not in have], key=lambda x: x['at'])
    json.dump(dict(sorted(hist.items())), open(hp, 'w', encoding='utf8', newline='\n'), ensure_ascii=False, indent=0)

tp = os.path.join(ROOT, 'js', 'data', 'track-results.js')
head, rows = body(tp, '[', ']')
_, mine = body(os.path.join(keep, 'track-results.js'), '[', ']')
have = {r['id'] for r in rows}
rows += [r for r in mine if r['id'] not in have]
open(tp, 'w', encoding='utf8', newline='\n').write(head + '[\n' + ',\n'.join('  ' + json.dumps(r, ensure_ascii=False) for r in rows) + '\n];\n')
print('merged', len(main), 'official picks,', len(rows), 'results')
