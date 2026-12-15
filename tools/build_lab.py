#!/usr/bin/env python3
"""Build the Rule Lab files: decode every match of the prepared seasons with the site's default settings.

    python tools/build_lab.py                         # every season in data/seasons/index.json
    python tools/build_lab.py nhl-2025-26.json        # one season

Serves the repo locally and opens tools/lab.html in headless Chrome (a fresh profile, so the
default settings), which posts one <season>.lab.json per season back here. Without Chrome on
the PATH it prints the page address to open in any browser and waits.
"""
import functools, http.server, json, os, re, shutil, subprocess, sys, threading

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SEAS = os.path.join(ROOT, 'data', 'seasons')
IDX = os.path.join(SEAS, 'index.json')
files = sys.argv[1:] or [x['file'] for x in json.load(open(IDX, encoding='utf8'))]
left = set(files)
done = threading.Event()


class H(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *a):
        pass

    def do_POST(self):
        from urllib.parse import urlparse, parse_qs
        q = parse_qs(urlparse(self.path).query)
        fn, src = q.get('file', [''])[0], q.get('src', [''])[0]
        if not self.path.startswith('/save') or not re.fullmatch(r'[a-z0-9-]+\.lab\.json', fn) or src not in left:
            self.send_response(400); self.end_headers(); return
        body = self.rfile.read(int(self.headers['Content-Length']))
        data = json.loads(body)
        with open(os.path.join(SEAS, fn), 'w', encoding='utf8', newline='\n') as f:
            json.dump(data, f, ensure_ascii=False, separators=(',', ':'))
        idx = json.load(open(IDX, encoding='utf8'))
        for x in idx:
            if x['file'] == src:
                x['lab'] = fn
        json.dump(idx, open(IDX, 'w', encoding='utf8', newline='\n'), ensure_ascii=False, indent=1)
        print(f"wrote data/seasons/{fn}: {len(data['feats'])} of {data['games']} games", flush=True)
        left.discard(src)
        self.send_response(200); self.end_headers(); self.wfile.write(b'ok')
        if not left:
            done.set()


srv = http.server.ThreadingHTTPServer(('127.0.0.1', 0), functools.partial(H, directory=ROOT))
threading.Thread(target=srv.serve_forever, daemon=True).start()
url = f'http://127.0.0.1:{srv.server_address[1]}/tools/lab.html?files={",".join(files)}'
chrome = next((c for c in ('google-chrome', 'chromium', 'chromium-browser', 'chrome', 'msedge') if shutil.which(c)), None)
if chrome:
    subprocess.Popen([chrome, '--headless=new', '--no-sandbox', '--disable-gpu', f'--user-data-dir={os.path.join(ROOT, ".cache", "lab-profile")}', url], stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
    print('decoding in headless Chrome…', flush=True)
else:
    print('open this page in a browser and leave it open until it says LAB OK:\n' + url, flush=True)
if not done.wait(3 * 3600):
    sys.exit('timed out')
