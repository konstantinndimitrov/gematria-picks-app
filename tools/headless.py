"""Runs jobs from tools/harness.html in a headless browser (Chrome on GitHub, Chrome or Firefox at home) and returns their answers.
Every job gets its own browser with a fresh, temporary profile; only the browsers started here are closed again."""
import functools, http.server, json, os, shutil, subprocess, tempfile, threading, time, urllib.parse

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
# errors are collected from the very first script on
CATCH = ('<script>window.__errs=[];addEventListener("error",e=>{if(e.message)__errs.push(e.message+" @"+(e.filename||"").split("/").pop()+":"+e.lineno)});'
         'addEventListener("unhandledrejection",e=>__errs.push("promise: "+(e.reason&&e.reason.message||e.reason)));</script>')


def browser():
    for c in ('google-chrome', 'chromium', 'chromium-browser', 'chrome', 'msedge'):
        if shutil.which(c): return shutil.which(c), 'chrome'
    for c in (shutil.which('firefox'), r'C:\Program Files\Mozilla Firefox\firefox.exe'):
        if c and os.path.exists(c): return c, 'firefox'
    raise SystemExit('no Chrome or Firefox found')


def run(jobs, timeout=900, at_once=4):
    """jobs = [{'job': name, ...}]; returns the answers in the same order (None when a job never answered)."""
    ans, lock = {}, threading.Lock()

    class H(http.server.SimpleHTTPRequestHandler):
        def log_message(self, *a): pass

        def do_POST(self):
            q = urllib.parse.parse_qs(urllib.parse.urlparse(self.path).query)
            body = json.loads(self.rfile.read(int(self.headers['Content-Length'])))
            with lock: ans[int(q['n'][0])] = body
            self.send_response(200); self.end_headers(); self.wfile.write(b'ok')

        def do_GET(self):
            u = urllib.parse.urlparse(self.path)
            if u.path == '/index.html':
                b = open(os.path.join(ROOT, 'index.html'), encoding='utf-8').read().replace('<head>', '<head>' + CATCH, 1).encode('utf-8')
                self.send_response(200); self.send_header('Content-Type', 'text/html; charset=utf-8'); self.send_header('Content-Length', str(len(b))); self.end_headers(); self.wfile.write(b)
            else: super().do_GET()

    srv = http.server.ThreadingHTTPServer(('127.0.0.1', 0), functools.partial(H, directory=ROOT))
    threading.Thread(target=srv.serve_forever, daemon=True).start()
    exe, kind = browser(); wait = list(enumerate(jobs)); live = {}; end = time.time() + timeout
    try:
        while (wait or live) and time.time() < end:
            while wait and len(live) < at_once:
                n, j = wait.pop(0); prof = tempfile.mkdtemp(prefix='gp-check-')
                url = f'http://127.0.0.1:{srv.server_address[1]}/tools/harness.html?' + urllib.parse.urlencode({**j, 'n': n})
                cmd = [exe, '--headless=new', '--no-sandbox', '--disable-gpu', '--mute-audio', '--window-size=1280,900', f'--user-data-dir={prof}', url] if kind == 'chrome' \
                    else [exe, '--headless', '--no-remote', '--profile', prof, '--window-size=1280,900', url]
                live[n] = (subprocess.Popen(cmd, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL), prof)
            time.sleep(.3)
            for n in [n for n in live if n in ans]: stop(live.pop(n))
    finally:
        for x in live.values(): stop(x)
        srv.shutdown()
    return [ans.get(i) for i in range(len(jobs))]


def stop(x):
    p, prof = x
    if os.name == 'nt': subprocess.run(['taskkill', '/PID', str(p.pid), '/T', '/F'], capture_output=True)
    else: p.terminate()
    try: p.wait(10)
    except subprocess.TimeoutExpired: p.kill()
    shutil.rmtree(prof, ignore_errors=True)
