#!/usr/bin/env python3
"""Read every finished match for the Misses page in headless Chrome and write data/misses.json.

    python tools/build_misses.py

Opens tools/misses.html, which keeps the reads already in data/misses.json for the same engine build and
reads only the new matches. Prints how many were read; exits 1 if the page did not finish.
"""
import functools, html, http.server, json, os, re, shutil, subprocess, sys, threading

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
srv = http.server.ThreadingHTTPServer(('127.0.0.1', 0), functools.partial(http.server.SimpleHTTPRequestHandler, directory=ROOT))
threading.Thread(target=srv.serve_forever, daemon=True).start()
chrome = next(c for c in ('google-chrome', 'chromium', 'chromium-browser', 'chrome') if shutil.which(c))
url = f'http://127.0.0.1:{srv.server_address[1]}/tools/misses.html'
dom = subprocess.run([chrome, '--headless=new', '--no-sandbox', '--disable-gpu', '--virtual-time-budget=900000', '--dump-dom', url],
                     capture_output=True, text=True, timeout=1500).stdout
m = re.search(r'<pre id="out">(.*?)</pre>', dom, re.S)
try:
    out = json.loads(html.unescape(m.group(1)))
    assert 'items' in out
except Exception:
    print('misses page did not finish:', (m.group(1)[:200] if m else dom[:500]))
    sys.exit(1)
made = out.pop('made', 0)
learn = out.pop('learn', None)  # what the decode learns from the numbers (js/app/number-record.js, numWeights)
if learn:
    with open(os.path.join(ROOT, 'js', 'data', 'number-learn.js'), 'w', encoding='utf-8', newline='\n') as f:
        f.write('/* Which numbers hit and missed in each finished match: [date, how many results, hit, missed]. Written by tools/build_misses.py. */\nconst NUMBER_LEARN = [\n'
                + ',\n'.join(json.dumps(r, separators=(',', ':')) for r in learn) + '\n];\n')
p = os.path.join(ROOT, 'data', 'misses.json')
old = open(p, encoding='utf-8').read() if os.path.exists(p) else ''
new = json.dumps(out, ensure_ascii=False, separators=(',', ':'))
if new != old:
    open(p, 'w', encoding='utf-8', newline='\n').write(new)
print(f"misses: {len(out['items'])} matches, {made} read now")
gh = os.environ.get('GITHUB_OUTPUT')
if gh:
    open(gh, 'a').write(f"changed={'1' if new != old else '0'}\n")
