#!/usr/bin/env python3
"""Decode match files in headless Chrome and fail if any errors.

    python tools/check.py id1,id2,...

Serves the repo locally, opens tools/check.html in headless Chrome, prints a table
of picks (also to the GitHub job summary) and exits 1 when a decode fails.
"""
import functools, html, http.server, json, os, re, shutil, subprocess, sys, threading

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
ids = sys.argv[1] if len(sys.argv) > 1 else ''
srv = http.server.ThreadingHTTPServer(('127.0.0.1', 0), functools.partial(http.server.SimpleHTTPRequestHandler, directory=ROOT))
threading.Thread(target=srv.serve_forever, daemon=True).start()
chrome = next(c for c in ('google-chrome', 'chromium', 'chromium-browser', 'chrome') if shutil.which(c))
url = f'http://127.0.0.1:{srv.server_address[1]}/tools/check.html?ids={ids}'
dom = subprocess.run([chrome, '--headless=new', '--no-sandbox', '--disable-gpu', '--virtual-time-budget=120000', '--dump-dom', url],
                     capture_output=True, text=True, timeout=600).stdout
m = re.search(r'<pre id="out">(.*?)</pre>', dom, re.S)
try:
    out = json.loads(html.unescape(m.group(1)))
except Exception:
    print('check page did not finish:', (m.group(1)[:200] if m else dom[:500]))
    sys.exit(1)
rows = ['| Match | Shares | Pick | Score | Scorer | Also Solid |', '|---|---|---|---|---|---|']
for pid, r in out['res'].items():
    if isinstance(r, str):
        rows.append(f'| {pid} | **{r}** | | | | |')
    else:
        pick = r['pick'] + (f" ⚠ {r['flag']}" if r['flag'] else '')
        rows.append(f"| {r['title']} | {r['shares']} | {pick} | {r['score']} | {r['scorer']} | {r['solid']} |")
table = '\n'.join(rows)
# freeze the official decode of every game that has not started yet (js/data/official.js); a started game keeps its frozen one
if out['ok']:
    import datetime as dt
    op = os.path.join(ROOT, 'js', 'data', 'official.js')
    s = open(op, encoding='utf8').read() if os.path.exists(op) else ''
    off = json.loads(s[s.index('{'):s.rindex('}') + 1]) if '{' in s else {}
    now = dt.datetime.now(dt.timezone.utc).strftime('%Y-%m-%dT%H:%M:%S')
    frozen = []
    hp = os.path.join(ROOT, 'data', 'pick-history.json'); hist = json.load(open(hp, encoding='utf8')) if os.path.exists(hp) else {}
    for pid, r in out['res'].items():
        if isinstance(r, dict) and r.get('off') and r['kick'][:19] > now:
            o = off.get(pid)  # a pick made again before the start: the earlier one is kept in data/pick-history.json
            if o and (o['proj'] != r['off']['proj'] or o.get('v') != r['off'].get('v')): hist.setdefault(pid, []).append({k: o.get(k) for k in ('v', 'at', 'proj', 'lean', 'pass')})
            off[pid] = {**r['off'], 'at': now + 'Z', 'kick': r['kick']}; frozen.append(pid)
    if frozen:
        with open(op, 'w', encoding='utf8', newline='\n') as f:
            f.write('/* The official decode of each prepared match: default settings, frozen before kickoff by tools/check.py.\n'
                    '   The Track record and the Misses page use these, so every browser shows the same picks. */\n'
                    'const OFFICIAL = ' + json.dumps(dict(sorted(off.items())), ensure_ascii=False, indent=1) + ';\n')
        if hist: json.dump(dict(sorted(hist.items())), open(hp, 'w', encoding='utf8', newline='\n'), ensure_ascii=False, indent=0)
        print('froze the official decode of', ', '.join(frozen))
print(table)
if os.environ.get('GITHUB_STEP_SUMMARY'):
    with open(os.environ['GITHUB_STEP_SUMMARY'], 'a', encoding='utf8') as f:
        f.write(('### Decoded\n\n' if out['ok'] else '### Decode FAILED, nothing published\n\n') + table + '\n')
sys.exit(0 if out['ok'] else 1)
