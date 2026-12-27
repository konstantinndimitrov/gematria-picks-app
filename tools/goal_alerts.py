"""Sends a Telegram message when a scorer pick scores. Run by the "Goal alerts" workflow.
Watched players: the saved scorer pick of each NHL game (js/data/official.js) and the extra names per match in
data/goal-watch.json (NHL and football). NHL goals come from the NHL score feed, football goals from ESPN.
Needs the secrets TELEGRAM_TOKEN (from @BotFather) and TELEGRAM_CHAT (your chat number).
  python3 tools/goal_alerts.py            watch until the games near now are over
  python3 tools/goal_alerts.py --setup    answer everyone who wrote to the bot in the last day with their chat number,
                                          and send a test message when TELEGRAM_CHAT is set
  python3 tools/goal_alerts.py --dry DATE print the alerts of a finished day (nothing is sent)"""
import json, os, re, subprocess, sys, time, unicodedata
from datetime import datetime, timedelta, timezone
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
STATE = os.path.join(ROOT, '.goal-alerts', 'sent.json')
FOOT = {'epl': 'eng.1', 'laliga': 'esp.1', 'bundesliga': 'ger.1', 'seriea': 'ita.1', 'ligue1': 'fra.1', 'eredivisie': 'ned.1'}
MAX_MINUTES = 330

def fold(s): return re.sub(r'[^a-z]', '', unicodedata.normalize('NFD', s or '').encode('ascii', 'ignore').decode().lower())

def curl(url, data=None):
    """JSON or None. The address goes in through stdin, so the bot token never shows in a command line or an error."""
    cfg = f'url = "{url}"\n' + ''.join(f'data-urlencode = {json.dumps(k + "=" + str(v), ensure_ascii=False)}\n' for k, v in (data or {}).items())
    r = subprocess.run(['curl', '-sL', '--compressed', '--max-time', '20', '-K', '-'], input=cfg.encode('utf-8'), capture_output=True)
    try: return json.loads(r.stdout)
    except ValueError: return None

def tg(method, **data):
    tok = os.environ.get('TELEGRAM_TOKEN', '').strip()
    return (curl(f'https://api.telegram.org/bot{tok}/{method}', data) or {}) if tok else {}

def send(text, chat=None):
    r = tg('sendMessage', chat_id=chat or os.environ.get('TELEGRAM_CHAT', '').strip(), text=text)
    if not r.get('ok'): print('Telegram refused the message:', r.get('description', 'no answer'))
    return bool(r.get('ok'))

def watched():
    """{match id: {home, away, sport, kick, names}} for every match with a player to watch"""
    s = open(os.path.join(ROOT, 'js', 'data', 'official.js'), encoding='utf-8').read(); off = json.loads(s[s.index('{'):s.rindex('}') + 1])
    p = os.path.join(ROOT, 'data', 'goal-watch.json'); extra = json.load(open(p, encoding='utf-8')) if os.path.exists(p) else {}
    out = {}
    for k, F in off.items():
        names = list(extra.get(k, [])); f = os.path.join(ROOT, 'js', 'matches', k + '.js')
        if not F.get('kick') or not (names or F.get('scorer')) or not os.path.exists(f): continue
        head = open(f, encoding='utf-8').read(3000)
        t, sp = re.search(r'"title": "(.+?) vs (.+?) ·', head), re.search(r'"sport": "([a-z0-9]+)"', head)
        if not t or not sp or (sp.group(1) != 'nhl' and sp.group(1) not in FOOT): continue
        if F.get('scorer') and fold(F['scorer']) not in map(fold, names): names.insert(0, F['scorer'])
        out[k] = {'home': t.group(1), 'away': t.group(2), 'sport': sp.group(1), 'kick': datetime.fromisoformat(F['kick'].replace('Z', '+00:00')), 'names': names}
    return out

def same(a, b): a, b = fold(a), fold(b); return bool(a and b) and (a.endswith(b) or b.endswith(a) or a.startswith(b) or b.startswith(a))

def nhl(day):
    """[(home, away, finished, [(player, text)])], None when the feed did not answer"""
    d = curl(f'https://api-web.nhle.com/v1/score/{day}')
    if d is None: return None
    out = []
    for g in d.get('games', []):
        h, a = g['homeTeam'], g['awayTeam']; goals = []
        for x in g.get('goals', []):
            pd = x.get('periodDescriptor', {})
            if pd.get('periodType') == 'SO': continue
            when = 'overtime' if pd.get('periodType') == 'OT' else f"period {x['period']}"
            season = f"\nGoal {x['goalsToDate']} this season" if x.get('goalsToDate') else ''
            goals.append((x['firstName']['default'] + ' ' + x['lastName']['default'], f"{h['name']['default']} {x['homeScore']}–{x['awayScore']} {a['name']['default']} · {when}, {x['timeInPeriod']}{season}"))
        out.append((h['name']['default'], a['name']['default'], g['gameState'] in ('OFF', 'FINAL'), goals))
    return out

def football(sport, day):
    d = curl(f"https://site.api.espn.com/apis/site/v2/sports/soccer/{FOOT[sport]}/scoreboard?dates={day.replace('-', '')}")
    if d is None or 'events' not in d: return None
    out = []
    for e in d['events']:
        c = e['competitions'][0]; T = {x['homeAway']: x for x in c['competitors']}; h, a = T['home'], T['away']; goals = []; n = {h['team']['id']: 0, a['team']['id']: 0}
        for x in c.get('details', []):
            if not x.get('scoringPlay') or x.get('shootout'): continue
            tid = x.get('team', {}).get('id')
            if tid in n: n[tid] += 1
            if x.get('ownGoal') or not x.get('athletesInvolved'): continue
            goals.append((x['athletesInvolved'][0]['displayName'], f"{h['team']['displayName']} {n[h['team']['id']]}–{n[a['team']['id']]} {a['team']['displayName']} · {x['clock']['displayValue']}{' (penalty)' if x.get('penaltyKick') else ''}"))
        out.append((h['team']['displayName'], a['team']['displayName'], e['status']['type'].get('completed', False), goals))
    return out

def alerts(W, feeds):
    """[(key, nth goal, message)] for every goal by a watched player, and the ids of finished matches"""
    out, over = [], set()
    for k, m in W.items():
        for h, a, done, goals in feeds.get((m['sport'], k[-10:])) or []:
            if not (same(m['home'], h) and same(m['away'], a)): continue
            if done: over.add(k)
            for name in m['names']:
                for i, (who, text) in enumerate([x for x in goals if fold(x[0]) == fold(name)], 1):
                    head = {1: f'GOAL! {name}', 2: f'{name} again: 2 goals'}.get(i, f'HAT TRICK! {name}' if i == 3 else f'{name}: {i} goals')
                    out.append((f'{k}|{fold(name)}', i, f"{'🏒' if m['sport'] == 'nhl' else '⚽'} {head}\n{text}"))
    return out, over

def setup():
    me = tg('getMe')
    if not me.get('ok'): print('Telegram does not accept TELEGRAM_TOKEN:', me.get('description', 'no answer')); sys.exit(1)
    print('token works, bot @' + me['result']['username'])
    up = tg('getUpdates'); seen, last = {}, None
    if not up.get('ok'): print('could not read messages:', up.get('description', 'no answer')); sys.exit(1)
    for u in up['result']:
        c = u.get('message', {}).get('chat', {}); last = u['update_id']
        if c.get('type') == 'private': seen[c['id']] = 1
    for c in seen: send(f'Your chat number is {c}\nSave it on GitHub as the secret TELEGRAM_CHAT.', c)
    if last is not None: tg('getUpdates', offset=last + 1)
    print(f'answered {len(seen)} chat(s)')
    if os.environ.get('TELEGRAM_CHAT', '').strip(): print('test message', 'sent' if send('Goal alerts are on. You get a message here when a scorer pick scores.') else 'failed')

def main():
    if '--dry' in sys.argv:
        day = sys.argv[sys.argv.index('--dry') + 1]; W = {k: m for k, m in watched().items() if k.endswith(day)}
        feeds = {(s, day): nhl(day) if s == 'nhl' else football(s, day) for s in {m['sport'] for m in W.values()}}
        out, over = alerts(W, feeds); print(f'{len(W)} matches, {sum(len(m["names"]) for m in W.values())} players, {len(over)} finished, {len(out)} alerts')
        for _, _, t in out: print(t, '\n---')
        return
    if not os.environ.get('TELEGRAM_TOKEN', '').strip(): print('no TELEGRAM_TOKEN secret: nothing to do'); return
    if '--setup' in sys.argv: setup(); return
    if not os.environ.get('TELEGRAM_CHAT', '').strip(): print('no TELEGRAM_CHAT secret: nothing to do'); return
    fresh = not os.path.exists(STATE)  # the very first run doesn't announce goals that are already old
    sent = {} if fresh else json.load(open(STATE, encoding='utf-8'))
    start, over, turn, W = time.time(), set(), 0, watched()
    while time.time() - start < MAX_MINUTES * 60:
        if turn and turn % 10 == 0:  # picks can still change until the game starts
            subprocess.run(['git', 'pull', '-q', '--ff-only'], cwd=ROOT); W = watched()
        now = datetime.now(timezone.utc)
        live = {k: m for k, m in W.items() if k not in over and m['kick'] - timedelta(minutes=40) < now < m['kick'] + timedelta(hours=4)}
        if not live: break
        feeds = {}
        for s, day in {(m['sport'], k[-10:]) for k, m in live.items() if m['kick'] <= now}:
            if s == 'nhl': feeds[(s, day)] = nhl(day)
            elif turn % 2 == 0: feeds[(s, day)] = football(s, day)  # ESPN once a minute
        out, done = alerts(live, feeds)
        for key, n, text in out:
            if n <= sent.get(key, 0): continue
            if fresh or send(text): sent[key] = n
            else: done.discard(key.split('|')[0])  # try again next time
        over |= done; fresh = fresh and bool(feeds) and not any(feeds.values()); turn += 1
        os.makedirs(os.path.dirname(STATE), exist_ok=True)
        json.dump(sent, open(STATE, 'w', encoding='utf-8'))
        time.sleep(30)
    print(f'checked {turn} times, {len(over)} games finished')

if __name__ == '__main__': main()
