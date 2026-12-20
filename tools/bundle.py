"""Joins the site's scripts and styles into a few files, so a visit downloads 4 files instead of ~200.
The list of source files stays in index.html inside <!--SRC ... SRC--> comments (tools/add_games.py and
add_results.py keep editing it as before); this script reads the list and rewrites the js/build and
css/build files plus their <script>/<link> tags. Run it after editing any script or style:
  python3 tools/bundle.py
Scripts are joined in their page order into runs: code before the match files, the match files (they change
daily, so they get their own file and the code stays cached), and code after them."""
import hashlib, os, re, sys
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
IDX = os.path.join(ROOT, 'index.html')

def rd(p): return open(os.path.join(ROOT, p), encoding='utf-8').read()

def write(rel, body):
    full = os.path.join(ROOT, rel); os.makedirs(os.path.dirname(full), exist_ok=True)
    old = open(full, encoding='utf-8').read() if os.path.exists(full) else None
    if old != body: open(full, 'w', encoding='utf-8', newline='\n').write(body)
    return 'b' + hashlib.sha1(body.encode('utf-8')).hexdigest()[:10]

def section(ih, kind, tag_re, first_marker):
    """returns (start, end, source_lines) of the block: either the existing SRC comment with the built tags
    before it, or (first run) the raw run of tags"""
    m = re.search(rf'<!--BUILT-{kind}-->.*?<!--{kind}-SRC\n(.*?)\n{kind}-SRC-->', ih, re.S)
    if m: return m.start(), m.end(), m.group(1).split('\n')
    tags = [x for x in re.finditer(tag_re, ih)]
    s, e = tags[0].start(), tags[-1].end()
    return s, e, [l.strip() for l in ih[s:e].split('\n') if l.strip()]

def matches_json(files):
    # every match file is PRESETS.push({...}) with plain JSON inside; parse them all from one string literal
    import json
    objs = []
    for f in files:
        t = rd(f).strip(); a, b = t.index('('), t.rindex(')')
        assert t.startswith('PRESETS.push(') and t[b + 1:].strip() in ('', ';'), f
        objs.append(json.loads(t[a + 1:b]))
    s = json.dumps(objs, ensure_ascii=False, separators=(',', ':'))
    return 'PRESETS.push(...JSON.parse(' + json.dumps(s, ensure_ascii=False).replace('</', '<\\/') + '));\n'

def main():
    ih = open(IDX, encoding='utf-8').read()
    # ---- scripts
    s, e, lines = section(ih, 'JS', r'<script src="js/[^"]+"></script>', None)
    lines = [l.replace('<!-- ', '[ ').replace(' -->', ' ]') for l in lines]  # no nested comments inside the SRC comment
    # every match file on disk is listed (newest first), so the list can be rebuilt from the files alone
    listed = set(re.findall(r'js/matches/([^".?]+)\.js', '\n'.join(lines)))
    import glob
    miss = sorted((os.path.basename(f)[:-3] for f in glob.glob(os.path.join(ROOT, 'js', 'matches', '*.js')) if os.path.basename(f)[:-3] not in listed), key=lambda i: i[-10:], reverse=True)
    if miss:
        at = next(i for i, l in enumerate(lines) if 'js/matches/' in l)
        lines[at:at] = [f'<script src="js/matches/{i}.js"></script>' for i in miss]
    runs, cur, kind = [], [], None
    for l in lines:
        m = re.match(r'<script src="(js/[^"?]+)', l)
        if not m: continue
        k = 'matches' if m.group(1).startswith('js/matches/') else 'code'
        if k != kind and cur: runs.append((kind, cur)); cur = []
        kind = k; cur.append(m.group(1))
    if cur: runs.append((kind, cur))
    tags, n = [], {'code': 0, 'matches': 0}
    for k, files in runs:
        n[k] += 1; name = f'js/build/{k}{n[k] if k == "code" else ""}.js'
        if k == 'matches': body = matches_json(files)
        else: body = ''.join(f'/* {f} */\n{rd(f).rstrip()}\n;\n' for f in files)
        tags.append(f'<script src="{name}?v={write(name, body)}"></script>')
    block = '<!--BUILT-JS-->\n' + '\n'.join(tags) + '\n<!--JS-SRC\n' + '\n'.join(lines) + '\nJS-SRC-->'
    ih = ih[:s] + block + ih[e:]
    # ---- styles
    s, e, lines = section(ih, 'CSS', r'<link rel="stylesheet" href="css/(?!build)[^"]+">', None)
    files = [re.match(r'<link rel="stylesheet" href="(css/[^"?]+)', l).group(1) for l in lines if l.startswith('<link')]
    body = ''.join(f'/* {f} */\n{rd(f).rstrip()}\n' for f in files)
    block = f'<!--BUILT-CSS-->\n<link rel="stylesheet" href="css/build.css?v={write("css/build.css", body)}">\n<!--CSS-SRC\n' + '\n'.join(lines) + '\nCSS-SRC-->'
    ih = ih[:s] + block + ih[e:]
    open(IDX, 'w', encoding='utf-8', newline='\n').write(ih)
    print('bundled', sum(len(f) for _, f in runs), 'scripts into', len(runs), 'files and', len(files), 'styles into 1')

if __name__ == '__main__': sys.exit(main())
