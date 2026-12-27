"""Posts the day's frozen picks, and the results of finished games, to a Discord channel through a webhook.
Run by the "Add today's games" workflow after the picks are frozen. Needs the DISCORD_WEBHOOK secret; without it,
it does nothing. data/discord-posted.json remembers what was posted, so nothing goes out twice.
  python3 tools/discord_post.py [--github] [--dry]"""
import json, os, re, glob, subprocess, sys, tempfile, unicodedata
from datetime import datetime, timedelta, timezone
from zoneinfo import ZoneInfo
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
STATE = os.path.join(ROOT, 'data', 'discord-posted.json')
SITE = 'https://konstantinndimitrov.github.io/gematria-picks-app/#today'
TZ = ZoneInfo('Europe/Sofia')
ICON = {'nhl': '🏒', 'nba': '🏀', 'epl': '⚽', 'laliga': '⚽', 'bundesliga': '⚽', 'seriea': '⚽', 'ligue1': '⚽', 'eredivisie': '⚽', 'nfl': '🏈', 'mlb': '⚾'}
NAME = {'nhl': 'NHL', 'nba': 'NBA', 'epl': 'Premier League', 'laliga': 'La Liga', 'bundesliga': 'Bundesliga', 'seriea': 'Serie A', 'ligue1': 'Ligue 1', 'eredivisie': 'Eredivisie', 'nfl': 'NFL', 'mlb': 'MLB'}
DRY = '--dry' in sys.argv

def js_obj(path, a, b):
    s = open(path, encoding='utf-8').read(); return json.loads(s[s.index(a):s.rindex(b) + 1])

def fold(s): return re.sub(r'[^a-z]', '', unicodedata.normalize('NFD', s or '').encode('ascii', 'ignore').decode().lower())

def presets():
    out = {}
    for f in glob.glob(os.path.join(ROOT, 'js', 'matches', '*.js')):
        head = open(f, encoding='utf-8').read(3000)
        i, t, sp = re.search(r'"id": "([^"]+)"', head), re.search(r'"title": "(.+?) vs (.+?) ·', head), re.search(r'"sport": "([a-z0-9]+)"', head)
        if i and t: out[i.group(1)] = {'home': t.group(1), 'away': t.group(2), 'sport': sp.group(1) if sp else 'epl'}
    return out

def top(F):  # same rule as the site: a draw must lead the next result by the draw gap (default 10 points)
    if F.get('lean') and F.get('pass') is False: return F['lean']  # the rested team can be the pick with the smaller share
    r = sorted(F['outs'], key=lambda k: -F['proj'][k])
    return r[1] if r[0] == 'draw' and len(r) > 1 and (F['proj']['draw'] - F['proj'][r[1]]) * 100 < F.get('gap', 10) else r[0]

SINCE, EVEN = '2026-12-27T19:55', 0.52  # the same as js/app/site-pick.js
def model():  # home-team shares saved before the start by tools/strong.py and tools/strong_nba.py
    out = {}
    for f in ('strong.js', 'strong-nba.js'):
        p = os.path.join(ROOT, 'js', 'data', f)
        if os.path.exists(p): out.update({k: x['p'] for k, x in js_obj(p, '{', '}')['games'].items() if x.get('at')})
    return out

def site_pick(k, F, sport, M):  # NHL and NBA: the model leads from 52%, the decode decides the even games -> (result, share)
    t = top(F); q = M.get(k) if sport in ('nhl', 'nba') and F['kick'][:16] >= SINCE else None
    if q is None or max(q, 1 - q) < EVEN: return t, F['proj'][t]
    return ('home', q) if q >= .5 else ('away', 1 - q)

def post(text):
    if DRY: print(text, '\n---'); return True
    url = os.environ.get('DISCORD_WEBHOOK', '').strip()
    if not url: return False
    with tempfile.NamedTemporaryFile('w', suffix='.json', delete=False, encoding='utf-8') as f:
        json.dump({'content': text, 'allowed_mentions': {'parse': []}, 'flags': 4}, f)  # no pings; no link previews
    r = subprocess.run(['curl', '-s', '-o', '/dev/null', '-w', '%{http_code}', '-H', 'Content-Type: application/json', '--data', '@' + f.name, url], capture_output=True, text=True)
    os.unlink(f.name); ok = r.stdout.strip() in ('200', '204')
    if not ok: print('Discord answered', r.stdout.strip())
    return ok

def chunks(lines, head):  # Discord allows 2000 characters a message
    out, cur = [], head
    for l in lines:
        if len(cur) + len(l) + 1 > 1900: out.append(cur); cur = head + ' (cont.)'
        cur += '\n' + l
    out.append(cur); return out

def main():
    if not DRY and not os.environ.get('DISCORD_WEBHOOK', '').strip(): print('no DISCORD_WEBHOOK secret: nothing posted'); return 0
    off, P = js_obj(os.path.join(ROOT, 'js', 'data', 'official.js'), '{', '}'), presets()
    res = {r['id']: r for r in js_obj(os.path.join(ROOT, 'js', 'data', 'track-results.js'), '[', ']')}
    now, M = datetime.now(timezone.utc), model()
    kick = lambda F: datetime.fromisoformat(F['kick'].replace('Z', '+00:00'))
    first = not os.path.exists(STATE)
    st = json.load(open(STATE, encoding='utf-8')) if not first else {'picks': [], 'results': []}
    if first:  # start from now: don't post the whole history
        st['results'] = sorted(res); st['picks'] = sorted(k for k, F in off.items() if F.get('kick') and kick(F) <= now)
    posted = 0
    # 1) picks of games starting in the next 24 h, once each
    new = sorted((k for k, F in off.items() if k in P and F.get('kick') and k not in st['picks'] and now < kick(F) < now + timedelta(hours=24)), key=lambda k: off[k]['kick'])
    # NHL and NBA wait for the model's share, at most until 3 hours before the start
    new = [k for k in new if P[k]['sport'] not in ('nhl', 'nba') or off[k]['kick'][:16] < SINCE or k in M or kick(off[k]) < now + timedelta(hours=3)]
    by = {}
    for k in new: by.setdefault(P[k]['sport'], []).append(k)
    for sp, ks in by.items():
        day = kick(off[ks[0]]).astimezone(TZ).strftime('%a %d %b')
        lines = []
        for k in ks:
            F, g = off[k], P[k]; t, share = site_pick(k, F, g['sport'], M); lab = F['labels'][t].replace(' win', '')
            extra = ' · '.join(x for x in [F.get('scorePick') if t == top(F) else None, F.get('scorer')] if x)
            lines.append(f"`{kick(F).astimezone(TZ).strftime('%H:%M')}` {g['home']} vs {g['away']} → **{lab}** {round(share * 100)}%{' · ' + extra if extra else ''}")
        msgs = chunks(lines, f"{ICON.get(sp, '')} **{NAME.get(sp, sp.upper())} picks · {day}** (Sofia time)")
        msgs[-1] += f'\n<{SITE}>'
        if all(post(m) for m in msgs): st['picks'] += ks; posted += len(ks)
    # 2) results of finished games that had a frozen pick
    done = [k for k in res if k not in st['results']]
    lines = []
    for k in sorted(done, key=lambda k: off.get(k, {}).get('kick', '')):
        r, F, g = res[k], off.get(k), P.get(k)
        if not F or not g or not F.get('proj'): st['results'].append(k); continue
        h, a = r['h'], r['a']; out = 'home' if h > a else 'away' if a > h else 'draw'
        if out not in F['outs']: out = 'home' if h > a else 'away'
        t = site_pick(k, F, g['sport'], M)[0]; ok = out == t; lab = F['labels'][t].replace(' win', '')
        sc = F.get('scorer'); scd = sc and any(fold(sc) == fold(x) for x in r.get('scorers', []))
        lines.append(f"{'✅' if ok else '❌'} {g['home']} **{h}–{a}** {g['away']} · pick {lab}{' · ' + sc + (' ⚽' if scd else ' ✗') if sc else ''}")
        st['results'].append(k)
    if lines:
        msgs = chunks(lines, '📊 **Results**')
        if not all(post(m) for m in msgs): st['results'] = [k for k in st['results'] if k not in done]
        else: posted += len(lines)
    json.dump(st, open(STATE, 'w', encoding='utf-8'), indent=0)
    print(f'posted {posted} items')
    if '--github' in sys.argv and os.environ.get('GITHUB_OUTPUT'):
        with open(os.environ['GITHUB_OUTPUT'], 'a') as f: f.write(f"posted={1 if (posted or first) else 0}\n")
    return 0

if __name__ == '__main__': sys.exit(main())
