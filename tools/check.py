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
print(table)
if os.environ.get('GITHUB_STEP_SUMMARY'):
    with open(os.environ['GITHUB_STEP_SUMMARY'], 'a', encoding='utf8') as f:
        f.write(('### Decoded\n\n' if out['ok'] else '### Decode FAILED, nothing published\n\n') + table + '\n')
sys.exit(0 if out['ok'] else 1)
