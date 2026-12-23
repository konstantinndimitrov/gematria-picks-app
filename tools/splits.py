"""Betting splits for the "Follow the money" card on the decode page.

Reads DraftKings Network's public splits page (bets % = share of bets placed, handle % = share of money wagered)
for each sport and writes data/splits.json. Run by the add-games workflow; prints changed=1 to GITHUB_OUTPUT when
the file changed. With --dry it prints what it found and writes nothing.
"""
import html, json, os, re, subprocess, sys, time
from datetime import datetime, timezone

BASE = 'https://dknetwork.draftkings.com/draftkings-sportsbook-betting-splits/'
GROUPS = {'nhl': 42133, 'nba': 42648, 'epl': 40253, 'nfl': 88808, 'mlb': 84240}  # DraftKings event groups
OUT = 'data/splits.json'


def get(url):
    r = subprocess.run(['curl', '-sL', '--compressed', '--max-time', '30', url], capture_output=True)
    return r.stdout.decode('utf-8', 'replace') if r.returncode == 0 else ''


def text(s):
    s = re.sub(r'<script.*?</script>|<style.*?</style>', '', s, flags=re.S)
    s = html.unescape(re.sub(r'<[^>]+>', '|', s))
    s = re.sub(r'\s+', ' ', s)
    return [p.strip() for p in s.split('|') if p.strip()]


def pct(s):
    m = re.fullmatch(r'(\d{1,3})%', s)
    return int(m.group(1)) if m else None


def parse(page):
    events = []
    for blk in re.split(r'class="tb-se rounded', page)[1:]:
        t = text('<x ' + blk)
        if len(t) < 8 or 'tb-se-title' not in blk: continue
        head = text('<x ' + blk[blk.index('tb-se-title'):blk.rfind('<', 0, blk.index('tb-se-head'))] if 'tb-se-head' in blk else '')
        title = ' '.join(p for p in head if not re.search(r'\d{1,2}/\d{1,2}', p))  # the two teams can come in separate pieces
        if not re.search(r' (@|vs\.?) ', title): continue
        m = re.match(r'(.+?) (@|vs\.?) (.+)', title)
        a, sep, b = m.group(1).strip(), m.group(2), m.group(3).strip()
        away, home = (a, b) if sep == '@' else (b, a)  # "A @ B": B at home; "A vs B": A at home
        when = next((p for p in t if re.search(r'\d{1,2}/\d{1,2}', p)), '')
        markets, cur = [], None
        i = t.index('Bets') + 1 if 'Bets' in t else 0
        while i < len(t):
            p = t[i]
            if p in ('Moneyline', 'Puck Line', 'Spread', 'Run Line', 'Total', 'Draw No Bet', 'Point Spread'):
                cur = {'name': p, 'rows': []}; markets.append(cur); i += 1; continue
            # a row: selection, odds, handle %, bets %
            if cur is not None and i + 3 < len(t) and pct(t[i + 2]) is not None and pct(t[i + 3]) is not None:
                cur['rows'].append({'sel': p, 'odds': t[i + 1].replace('\u2212', '-'), 'money': pct(t[i + 2]), 'bets': pct(t[i + 3])})
                i += 4; continue
            i += 1
        markets = [m for m in markets if len(m['rows']) == 2 and sum(r['bets'] for r in m['rows']) > 0]  # a list of alternate lines has no real split
        if markets: events.append({'home': home, 'away': away, 'when': when, 'markets': markets})
    return events


def main():
    dry = '--dry' in sys.argv
    out = {'source': 'DraftKings Network betting splits', 'sports': {}}
    for sp, eg in GROUPS.items():
        seen, evs = set(), []
        for page in range(1, 6):
            url = f'{BASE}?tb_eg={eg}&tb_edate=n7days' + (f'&tb_page={page}' if page > 1 else '')
            got = parse(get(url))
            new = [e for e in got if (e['home'], e['away'], e['when']) not in seen]
            if not new: break
            for e in new: seen.add((e['home'], e['away'], e['when']))
            evs += new
            time.sleep(1)
        out['sports'][sp] = evs
        print(sp, len(evs), 'games')
    if not any(out['sports'].values()):
        print('nothing found; keeping the old file'); return
    if dry:
        print(json.dumps(out, indent=1)[:3000]); return
    old = None
    try: old = json.load(open(OUT, encoding='utf-8'))
    except Exception: pass
    # DraftKings drops a game once it starts: keep its last splits for 3 days, marked closed
    now = datetime.now(timezone.utc)
    for sp, evs in out['sports'].items():
        have = {(e['home'], e['away'], e['when']) for e in evs}
        for e in (old or {}).get('sports', {}).get(sp, []):
            if (e['home'], e['away'], e['when']) in have: continue
            e.setdefault('closed', now.strftime('%Y-%m-%dT%H:%M:%SZ'))
            if (now - datetime.strptime(e['closed'], '%Y-%m-%dT%H:%M:%SZ').replace(tzinfo=timezone.utc)).days < 3: evs.append(e)
    changed = not old or old.get('sports') != out['sports']
    if changed:
        out['updated'] = datetime.now(timezone.utc).strftime('%Y-%m-%dT%H:%M:%SZ')
        os.makedirs('data', exist_ok=True)
        json.dump(out, open(OUT, 'w', encoding='utf-8'), ensure_ascii=False, separators=(',', ':'))
    print('changed' if changed else 'unchanged')
    if '--github' in sys.argv and os.environ.get('GITHUB_OUTPUT'):
        with open(os.environ['GITHUB_OUTPUT'], 'a') as f: f.write(f'changed={1 if changed else 0}\n')


if __name__ == '__main__':
    main()
