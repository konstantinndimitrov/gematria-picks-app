#!/usr/bin/env python3
"""Add one day's NHL, NBA and football games to the site as match files.

    python tools/add_games.py                      # today (UTC), both leagues
    python tools/add_games.py --date 2026-12-14 --leagues epl

- Skips a game that already has a match file.


- Adds the new files to index.html and bumps the ?v= cache number.
- Prints the ids it wrote; with --github also hands them to the workflow.

Data: NHL from api-web.nhle.com, NBA and football from ESPN. Coaches, nicknames and
cities come from the newest match file for each team, then js/data/leagues.js
(NHL) and tools/teams.json. Finished games and past seasons are cached in .cache/.
"""
import argparse, concurrent.futures as cf, datetime as dt, glob, hashlib, json, os, re, subprocess, sys, unicodedata
import matchups

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
CACHE = os.path.join(ROOT, '.cache', 'api')
fold = lambda s: unicodedata.normalize('NFKD', s or '').encode('ascii', 'ignore').decode()
key = lambda s: re.sub(r'[^a-z]', '', fold(s).lower())
ordn = lambda n: f"{n}{'th' if 10 <= n % 100 <= 20 else {1: 'st', 2: 'nd', 3: 'rd'}.get(n % 10, 'th')}"


def get(u, keep=False):
    """JSON from a URL via curl. keep=True stores it in .cache for good (finished games, past seasons)."""
    f = os.path.join(CACHE, hashlib.sha1(u.encode()).hexdigest() + '.json')
    if keep and os.path.exists(f):
        return json.load(open(f, encoding='utf8'))
    err = None
    for _ in range(3):
        try:
            d = json.loads(subprocess.run(['curl', '-sL', '--compressed', '--max-time', '40', u], capture_output=True, check=True).stdout.decode('utf8'))
            break
        except Exception as e:
            err = e
    else:
        raise RuntimeError(f'{u}: {err}')
    if keep:
        os.makedirs(CACHE, exist_ok=True)
        json.dump(d, open(f, 'w', encoding='utf8'))
    return d



_FT = None
def nhl_franchise(abbrev):
    """All-time regular-season totals of the franchise the team belongs to (every city and name it has had)."""
    global _FT
    if _FT is None:
        try:
            rows = get('https://records.nhl.com/site/api/franchise-team-totals?cayenneExp=gameTypeId=2%20and%20activeFranchise=1')['data']
        except Exception:
            rows = []
        by = {}
        for r in rows:
            f = by.setdefault(r['franchiseId'], {'wins': 0, 'losses': 0, 'otl': 0, 'ties': 0, 'points': 0, 'codes': set()})
            f['wins'] += r.get('wins') or 0; f['losses'] += r.get('losses') or 0; f['otl'] += r.get('overtimeLosses') or 0; f['ties'] += r.get('ties') or 0; f['points'] += r.get('points') or 0
            if r.get('lastSeasonId') is None: f['codes'].add(r.get('triCode'))
        _FT = {c: f for f in by.values() for c in f['codes']}
    return _FT.get(abbrev)

def pmap(fn, items, n=10):
    with cf.ThreadPoolExecutor(n) as ex:
        return list(ex.map(fn, items))


# ---------- time zones (no tzdata needed) ----------
def sunday(y, m, n):  # n-th Sunday of the month, n=-1 for the last
    if n > 0:
        d = dt.date(y, m, 1)
        return d + dt.timedelta((6 - d.weekday()) % 7 + 7 * (n - 1))
    d = dt.date(y, m + 1, 1) - dt.timedelta(1)
    return d - dt.timedelta((d.weekday() + 1) % 7)


def local(utc, zone):
    """UTC datetime -> (local datetime, offset) for 'et' (US Eastern), 'uk' or 'cet' (central Europe)."""
    y = utc.year
    if zone == 'et':
        on = dt.datetime.combine(sunday(y, 3, 2), dt.time(7)) <= utc < dt.datetime.combine(sunday(y, 11, 1), dt.time(6))
        off = -4 if on else -5
    else:
        on = dt.datetime.combine(sunday(y, 3, -1), dt.time(1)) <= utc < dt.datetime.combine(sunday(y, 10, -1), dt.time(1))
        off = (2 if on else 1) if zone == 'cet' else (1 if on else 0)
    return utc + dt.timedelta(hours=off), off


def utc_of(s):
    return dt.datetime.strptime(s.replace('Z', '')[:16], '%Y-%m-%dT%H:%M')


def clock(hhmm):  # '19:30' -> '7:30pm', '20:00' -> '8pm'
    h, m = map(int, hhmm.split(':'))
    return f"{h % 12 or 12}{'' if m == 0 else f':{m:02d}'}{'am' if h < 12 else 'pm'}"


def dayname(d):
    x = dt.date.fromisoformat(d)
    return f"{x.strftime('%a')} {x.day} {x.strftime('%b %Y')}"


# ---------- the repo ----------
def load_presets():
    out = []
    for f in glob.glob(os.path.join(ROOT, 'js', 'matches', '*.js')):
        s = open(f, encoding='utf8').read()
        try:
            j = json.loads(s[s.index('{'):s.rindex('}') + 1])
        except Exception:
            continue
        out.append(j)
    return sorted(out, key=lambda j: (j['game'].get('date', ''), j['game'].get('time', '')))


PRESETS = load_presets()
TEAMS = json.load(open(os.path.join(ROOT, 'tools', 'teams.json'), encoding='utf8'))


def team_info(sport, name):
    """Nicknames and city: newest match file first, then tools/teams.json."""
    info = dict(TEAMS.get(sport, {}).get(name, {'aliases': '', 'city': ''}))
    for p in PRESETS:
        g = p['game']
        for sd in ('home', 'away'):
            if g.get('sport') == sport and g[sd]['name'] == name:
                info.update({k: g[sd][k] for k in ('aliases', 'city') if g[sd].get(k)})
    return info


def last_coach(sport, name):
    """(coach person, match date) from the newest match file with this team."""
    for p in reversed(PRESETS):
        g = p['game']
        for sd in ('home', 'away'):
            if g.get('sport') == sport and g[sd]['name'] == name:
                c = next((x for x in g['people'] if x['role'] == 'coach' and x['side'] == sd and x.get('name')), None)
                if c:
                    return c, g['date']
    return None, None


def existing(sport, date, home, away):
    return next((p for p in PRESETS if p['game'].get('sport') == sport and p['game'].get('date') == date
                 and key(p['game']['home']['name']) == key(home) and key(p['game']['away']['name']) == key(away)), None)


def write(pid, title, notes, game):
    with open(os.path.join(ROOT, 'js', 'matches', pid + '.js'), 'w', encoding='utf8', newline='\n') as f:
        f.write('PRESETS.push(' + json.dumps({'id': pid, 'title': title, 'notes': notes, 'game': game}, ensure_ascii=False, indent=1) + ');\n')


def update_index(new_ids):
    p = os.path.join(ROOT, 'index.html')
    ih = open(p, encoding='utf8').read()
    v = int(re.search(r'\?v=(\d+)"', ih).group(1)) + 1
    ih = re.sub(r'\?v=\d+"', f'?v={v}"', ih)
    anchor = re.search(r'<script src="js/matches/[^"]+"></script>', ih).group(0)
    add = ''.join(f'<script src="js/matches/{i}.js?v={v}"></script>\n' for i in new_ids if f'js/matches/{i}.js' not in ih)
    ih = ih.replace(anchor, add + anchor, 1)
    open(p, 'w', encoding='utf8', newline='\n').write(ih)
    return v


# ---------- NHL ----------
NHL = 'https://api-web.nhle.com/v1'


NHL_PENDING = 'lineup changes for this game were not checked'


def hand_sheet(t, nums, season_stats):
    # a line-up given by hand: jersey numbers, goalie first -> the same shape as an NHL game sheet
    r = get(f'{NHL}/roster/{t}/current'); by = {}
    for k in ('forwards', 'defensemen', 'goalies'):
        for p in r.get(k, []):
            if p.get('sweaterNumber') is not None:  # a new arrival can be listed before his number is
                by[p['sweaterNumber']] = (p['id'], k)
    out = {'forwards': [], 'defense': [], 'goalies': []}
    for i, n in enumerate(nums):
        if n not in by:  # new arrivals can be missing from the roster list for a day or two: check this season's team stats
            known = {v[0] for v in by.values()}
            for k, rows in (('skaters', season_stats['skaters']), ('goalies', season_stats['goalies'])):
                for row in rows:
                    if row['playerId'] in known:
                        continue
                    pl = get(f"{NHL}/player/{row['playerId']}/landing")
                    if pl.get('sweaterNumber') == n and pl.get('currentTeamAbbrev') == t:
                        by[n] = (row['playerId'], 'goalies' if k == 'goalies' else 'defensemen' if pl.get('position') == 'D' else 'forwards')
            if n not in by:
                raise SystemExit(f'{t} #{n}: not found')
        pid, k = by[n]
        if i == 0:
            out['goalies'].append({'playerId': pid, 'starter': True})
        else:
            out['defense' if k == 'defensemen' else 'forwards'].append({'playerId': pid})
    return out


def nhl_totals(logs, cs, t):  # points this season and in his career; points, goals and games for the team he plays for now
    mine = [x for x in logs if x['teamAbbrev'] == t]
    return {'pts': sum(x['points'] for x in cs), 'ptsC': sum(x['points'] for x in logs), 'ptsT': sum(x['points'] for x in mine), 'gT': sum(x['goals'] for x in mine), 'gpT': len(mine)}


def nhl_season_end(date):  # last day of the regular season
    try:
        return get(f'{NHL}/schedule/{date}').get('regularSeasonEndDate') or ''
    except Exception:
        return ''


def nhl_day(DATE, force, no_new=False, lineup=None):
    games = [g for g in get(f'{NHL}/score/{DATE}').get('games', []) if g.get('gameType') in (2, 3) and g.get('gameDate') == DATE]
    if not games:
        return []
    y = int(DATE[:4]); y = y if int(DATE[5:7]) >= 9 else y - 1
    SEASON = f'{y}{y + 1}'
    lg = open(os.path.join(ROOT, 'js', 'data', 'leagues.js'), encoding='utf8').read()
    LG = json.loads(lg[lg.index('{'):lg.index(';\n')])['nhl']['teams']
    stand = {x['teamAbbrev']['default']: x for x in get(f'{NHL}/standings/now')['standings']}
    AB = {a: fold(s['teamName']['default']) for a, s in stand.items()}
    prev = (dt.date.fromisoformat(DATE) - dt.timedelta(1)).isoformat()
    busy = {x[s]['abbrev'] for x in get(f'{NHL}/score/{prev}').get('games', []) if x.get('gameState') != 'OFF' for s in ('homeTeam', 'awayTeam')}  # OFF = official: right after the final horn the player logs still miss the game
    todo, sheet, byhand = [], {}, set()
    for g in games:
        h, a = g['homeTeam']['abbrev'], g['awayTeam']['abbrev']
        old = existing('nhl', DATE, AB[h], AB[a])
        if lineup and h in lineup and a in lineup:
            sheet[g['id']] = {'homeTeam': hand_sheet(h, lineup[h], get(f'{NHL}/club-stats/{h}/{SEASON}/2')), 'awayTeam': hand_sheet(a, lineup[a], get(f'{NHL}/club-stats/{a}/{SEASON}/2'))}
            byhand.add(g['id']); todo.append(g)
            continue
        started = g.get('gameState') not in ('FUT', 'PRE') or g.get('startTimeUTC', '') <= dt.datetime.now(dt.timezone.utc).strftime('%Y-%m-%dT%H:%M:%SZ')
        if old and started:  # not even with --force: the records would already include this game
            continue
        if old and not force:
            # rebuild once the NHL game sheet lists who dressed, but only before puck drop:
            # after that the official pick is frozen, so the page must keep the frozen version
            if NHL_PENDING not in old.get('notes', ''):
                continue
            pg = get(f"{NHL}/gamecenter/{g['id']}/boxscore").get('playerByGameStats') or {}
            if all(pg.get(s, {}).get('forwards') and pg.get(s, {}).get('goalies') for s in ('homeTeam', 'awayTeam')):
                sheet[g['id']] = pg; todo.append(g)
            continue
        if not old and no_new:
            continue
        if busy & {h, a}:  # last night's game not final yet: its result and lineup would be missing
            print(f'{AB[a]} at {AB[h]}: waiting, {", ".join(sorted(busy & {h, a}))} still playing {prev}')
            continue
        todo.append(g)
    if not todo:
        return []
    teams = sorted({g[s]['abbrev'] for g in todo for s in ('homeTeam', 'awayTeam')})
    seasons = [f'{y - i}{y - i + 1}' for i in range(5)]

    def sched(t):
        out = []
        for se in seasons:
            try:
                out += get(f'{NHL}/club-schedule-season/{t}/{se}', keep=se != SEASON)['games']
            except Exception:
                pass
        return t, out
    SCH = dict(pmap(sched, teams, 8))
    STATS = dict(pmap(lambda t: (t, get(f'{NHL}/club-stats/{t}/{SEASON}/2')), teams, 8))
    pick, gconf = [], {}
    tgame = {g[s]['abbrev']: g for g in todo for s in ('homeTeam', 'awayTeam')}
    for t in teams:
        gs = sorted(STATS[t]['goalies'], key=lambda g: (-g.get('gamesStarted', 0), -g['gamesPlayed']))[0]
        now = tgame[t]
        if now['id'] in sheet:  # tonight's game sheet
            bx, side = sheet[now['id']], 'homeTeam' if now['homeTeam']['abbrev'] == t else 'awayTeam'
            st = [x['playerId'] for x in bx[side]['goalies'] if x.get('starter')]
            row = next((r for r in STATS[t]['goalies'] if st and r['playerId'] == st[0]), None)
            gs, gconf[t] = (row, True) if row else (gs, False)
        else:
            # no game sheet yet: everyone who dressed in the team's last three games and is still on its roster
            # (one game alone misses a player who sat out that night)
            lasts = sorted([g for g in SCH[t] if str(g['season']) == SEASON and g['gameType'] == 2 and g['gameState'] in ('OFF', 'FINAL') and g['gameDate'] < DATE], key=lambda g: g['gameDate'])[-3:]
            roster = {p['id'] for k in ('forwards', 'defensemen') for p in get(f'{NHL}/roster/{t}/current').get(k, [])}
            ids = []
            for last in reversed(lasts):
                bx0 = get(f"{NHL}/gamecenter/{last['id']}/boxscore", keep=True)['playerByGameStats']
                sd0 = 'homeTeam' if last['homeTeam']['abbrev'] == t else 'awayTeam'
                ids += [p['playerId'] for p in bx0[sd0]['forwards'] + bx0[sd0]['defense'] if p['playerId'] not in ids and (p['playerId'] in roster or last is lasts[-1])]
        if now['id'] in sheet:
            ids = [p['playerId'] for p in bx[side]['forwards'] + bx[side]['defense']]
        rows = {p['playerId']: p for p in STATS[t]['skaters']}
        sk = sorted([rows[i] for i in ids if i in rows], key=lambda p: (-p['goals'], -p['points']))
        pick += [(t, gs['playerId'], 'G')] + [(t, p['playerId'], 'S') for p in sk]

    def plog(item):
        t, pid, kind = item
        L = get(f'{NHL}/player/{pid}/landing')
        ss = sorted({str(x['season']) for x in L.get('seasonTotals', []) if x.get('leagueAbbrev') == 'NHL' and x.get('gameTypeId') == 2})
        logs = []
        for se in ss:
            try:
                logs += get(f'{NHL}/player/{pid}/game-log/{se}/2', keep=se != SEASON).get('gameLog', [])
            except Exception:
                pass
        return pid, (L, [x for x in logs if x['gameDate'] < DATE])
    P = dict(pmap(plog, pick))
    end = nhl_season_end(DATE)

    def played(t):
        out = {}
        for g in SCH[t]:
            if g['gameType'] in (2, 3) and g['gameState'] in ('OFF', 'FINAL') and g['gameDate'] < DATE:
                out[g['id']] = g
        return sorted(out.values(), key=lambda g: g['gameDate'])

    def res(g, t):
        me, op = (g['homeTeam'], g['awayTeam']) if g['homeTeam']['abbrev'] == t else (g['awayTeam'], g['homeTeam'])
        return 'W' if me['score'] > op['score'] else 'L', op['abbrev'], g['homeTeam']['abbrev']

    def lastd(gl, t, want, opp=None, venue=None):
        d = ''
        for g in gl:
            r, o, hh = res(g, t)
            if r == want and (opp is None or o == opp) and (venue is None or hh == venue):
                d = g['gameDate']
        return d

    def coach(t, side):
        n = AB[t]; li = LG[n]
        c = {'name': li['coach'], 'role': 'coach', 'side': side, 'born': li.get('born', ''), 'signed': li.get('hired', '')}
        old, d0 = last_coach('nhl', n)
        if old and key(old['name']) == key(li['coach']) and old.get('cg') not in (None, ''):
            gl = [g for g in played(t) if g['gameType'] == 2 and d0 <= g['gameDate'] < DATE]
            c.update(cg=old['cg'] + len(gl), cw=old['cw'] + sum(res(g, t)[0] == 'W' for g in gl))
        return c

    PK = ['name', 'role', 'aliases', 'side', 'jersey', 'born', 'gs', 'ga', 'gsVs', 'gaVs', 'gsVenue', 'gaVenue', 'gp', 'gpVs', 'tallies', 'lastGoal', 'lastVs', 'lastHome', 'lastAway', 'lastOther', 'signed', 'debut', 'firstGoal', 'gpClub', 'gsClub', 'careerDebut', 'careerFirstGoal', 'draft']
    made = []
    for g in todo:
        h, a = g['homeTeam']['abbrev'], g['awayTeam']['abbrev']; hn, an = AB[h], AB[a]
        lt, tz = local(utc_of(g['startTimeUTC']), 'et'); tm = lt.strftime('%H:%M')
        people, goalie, coaches_ok = [coach(h, 'home'), coach(a, 'away')], {}, True
        coaches_ok = all(c.get('cg') not in (None, '') for c in people)
        for side, t, o in (('home', h, a), ('away', a, h)):
            ven = 'H' if side == 'home' else 'R'
            for tt, pid, kind in pick:
                if tt != t:
                    continue
                Ld, logs = P[pid]
                row = next(x for x in STATS[t]['goalies' if kind == 'G' else 'skaters'] if x['playerId'] == pid)
                name = f"{Ld['firstName']['default']} {Ld['lastName']['default']}"
                cs = [x for x in logs if str(x['gameId']).startswith(SEASON[:4])]
                vs = [x for x in logs if x['opponentAbbrev'] == o]
                p = {x: '' for x in PK}
                p.update(name=name, role='player', side=side, jersey=Ld.get('sweaterNumber') or '', born=Ld.get('birthDate', ''), draft=(Ld.get('draftDetails') or {}).get('overallPick') or '', gp=len(cs), careerDebut=min((x['gameDate'] for x in logs), default=''),
                         cg=len(logs), cgVs=len(vs), cgVenue=sum(x['homeRoadFlag'] == ven for x in logs))
                if kind == 'G':
                    p.update(gs=0, gsVs=0, gaVs=0, gw=sum(x.get('decision') == 'W' for x in logs))
                    goalie[side] = (name, row)
                else:
                    gl = [x['gameDate'] for x in logs if x['goals'] > 0]; glv = [x['gameDate'] for x in vs if x['goals'] > 0]
                    p.update(gs=sum(x['goals'] for x in cs), ga=sum(x['goals'] for x in logs), gsVs=sum(x['goals'] for x in cs if x['opponentAbbrev'] == o),
                             gaVs=sum(x['goals'] for x in vs), gaHR=sum(x['goals'] for x in logs if x['homeRoadFlag'] == ven),
                             lastGoal=max(gl) if gl else '', lastVs=max(glv) if glv else '', careerFirstGoal=min(gl) if gl else '',
                             tot=nhl_totals(logs, cs, t))  # shown on the player page only (js/app/same-number.js); the decode does not read it
                people.append(p)
        hs, as_ = stand[h], stand[a]
        gh, ga = played(h), played(a)

        def team(t, gl, o):
            n = AB[t]; cur = [x for x in gl if str(x['season']) == SEASON and x['gameType'] == 2]; ti = team_info('nhl', n)
            return {'name': n, 'aliases': ti['aliases'], 'city': ti['city'], 'firstGame': cur[0]['gameDate'] if cur else '', 'lastWin': lastd(gl, t, 'W'), 'lastLoss': lastd(gl, t, 'L'), 'lastDraw': '',
                    'lastWinVs': lastd(gl, t, 'W', o), 'lastLossVs': lastd(gl, t, 'L', o), 'lastDrawVs': '', 'lastWinVsVenue': lastd(gl, t, 'W', o, h), 'lastLossVsVenue': lastd(gl, t, 'L', o, h)}
        rec = lambda sd, who, sp, w, l, o, pts: {'side': sd, 'who': who, 'split': sp, 'w': w, 'd': '', 'l': l, 'o': o, 't': '', 'pts': pts}
        recs = [rec('home', hn, 'season', hs['wins'], hs['losses'], hs['otLosses'], hs['points']), rec('away', an, 'season', as_['wins'], as_['losses'], as_['otLosses'], as_['points']),
                rec('home', hn, 'at home', hs['homeWins'], hs['homeLosses'], hs['homeOtLosses'], ''), rec('away', an, 'on the road', as_['roadWins'], as_['roadLosses'], as_['roadOtLosses'], '')]
        for sd, t, who in (('home', h, hn), ('away', a, an)):  # franchise all-time regular-season record, as published before the game
            ft = nhl_franchise(t)
            if ft:
                recs.append({**rec(sd, who, 'all-time', ft['wins'], ft['losses'], ft['otl'], ft['points'] or ''), 't': ft['ties']})
        h2h = [x for x in gh if res(x, h)[1] == a]; lm = h2h[-1] if h2h else None
        if lm:
            lp = lm.get('gameOutcome', {}).get('lastPeriodType')
            lmt = f" Last meeting: {AB.get(lm['homeTeam']['abbrev'], lm['homeTeam']['abbrev'])} {lm['homeTeam']['score']}-{lm['awayTeam']['score']} {AB.get(lm['awayTeam']['abbrev'], lm['awayTeam']['abbrev'])} on {dayname(lm['gameDate'])[4:]}{' (OT)' if lp == 'OT' else ' (shootout)' if lp == 'SO' else ''}."
        else:
            lmt = f" No meeting found since {seasons[-1][:4]}-{seasons[-1][6:]}."

        def tw(s):
            sc, n = s['streakCode'], s['streakCount']
            streak = f"{'won' if sc == 'W' else 'lost'} {n} straight" if sc in ('W', 'L') else f"{n} overtime/shootout loss{'es' if n > 1 else ''} in a row"
            return f"{s['wins']}-{s['losses']}-{s['otLosses']} ({s['points']} pts, {ordn(s['divisionSequence'])} {s['divisionName']}), {s['l10Wins']}-{s['l10Losses']}-{s['l10OtLosses']} in the last 10, {streak}"
        gs_ = lambda sd: (lambda nm, r: f"{nm} ({r['wins']}-{r['losses']}-{r['overtimeLosses']}, {('%.3f' % r['savePercentage']).lstrip('0')} save %)")(*goalie[sd])
        venue = fold(g.get('venue', {}).get('default')) or LG[hn]['venue']
        notes = (f"NHL, {dayname(DATE)} {clock(tm)} ET at {venue}. {hn} {tw(hs)}; {an} {tw(as_)}.{lmt} "
                 + (f"Line-ups as posted before the game (Flashscore), entered by hand: skaters as listed; starting goalies {gs_('home')}{'' if gconf.get(h) else ' (not found in this season\'s stats, most starts used)'} for {hn} and {gs_('away')}{'' if gconf.get(a) else ' (not found in this season\'s stats, most starts used)'} for {an}. "
                    if g['id'] in byhand else
                    f"Line-ups from the NHL game sheet for this game: skaters as dressed; starting goalies {gs_('home')}{'' if gconf.get(h) else ' (not marked as starter, most starts)'} for {hn} and {gs_('away')}{'' if gconf.get(a) else ' (not marked as starter, most starts)'} for {an}. "
                    if g['id'] in sheet else
                    f"Goalies not confirmed: listed the goalie with the most starts this season, {gs_('home')} for {hn} and {gs_('away')} for {an}. "
                    f"Skaters are everyone each team dressed in its last three games and still has on its roster (forwards and defence); {NHL_PENDING}; the file is rebuilt when the NHL game sheet lists who dressed. ")
                 + f"Records, standings, schedules, rosters, birth dates and every player number (season and career goals and games, vs the opponent, at home/on the road, last goal dates) are counted from the official NHL API game logs before this game; "
                 f"head-to-head dates cover {seasons[-1][:4]}-{seasons[-1][6:]} onward. "
                 + ("Coach career games and wins carried over from the previous match file, brought up to date with this season's NHL results." if coaches_ok else "Coach career numbers not filled for a coach with no earlier match file.")
                 + " Added automatically by the daily job.")
        pid = re.sub(r'[^a-z0-9]+', '-', f'{hn} {an}'.lower()).strip('-') + '-' + DATE
        old = existing('nhl', DATE, hn, an); pid = old['id'] if old else pid
        runs = [{'side': sd, 'who': who, 'wins': s['streakCount'] if s.get('streakCode') == 'W' else 0, 'losses': s['streakCount'] if s.get('streakCode') == 'L' else 0}
                for sd, who, s in (('home', hn, hs), ('away', an, as_))]
        game = {'sport': 'nhl', 'date': DATE, 'time': tm, 'tz': tz, 'custom': {'draws': False, 'ptsWin': 2, 'ptsDraw': 0, 'stat': 'goals'}, 'meet': matchups.meet(h, a, DATE, gh),
                'home': team(h, gh, a), 'away': team(a, ga, h), 'phrases': [venue], 'people': people, 'records': recs, 'streaks': runs, 'keyDates': [], 'numbers': [], 'seasonEnd': end}
        write(pid, f'{hn} vs {an} · {dayname(DATE)}', notes, game)
        made.append(pid)
    return made


# ---------- Premier League ----------
ESPN_SOCCER = 'https://site.api.espn.com/apis/site/v2/sports/soccer'
# football leagues: site key -> (ESPN league, name, local time zone)
FOOTBALL = {'epl': ('eng.1', 'Premier League', 'uk'), 'laliga': ('esp.1', 'La Liga', 'cet'), 'bundesliga': ('ger.1', 'Bundesliga', 'cet'),
            'seriea': ('ita.1', 'Serie A', 'cet'), 'ligue1': ('fra.1', 'Ligue 1', 'cet'), 'eredivisie': ('ned.1', 'Eredivisie', 'cet')}
ESPN = f'{ESPN_SOCCER}/eng.1'
PENDING = 'Line-ups not announced yet'
SHORT = {'Brighton & Hove Albion': 'brighton', 'AFC Bournemouth': 'bournemouth', 'Wolverhampton Wanderers': 'wolves', 'West Ham United': 'west-ham'}


def short(n):
    if n in SHORT:
        return SHORT[n]
    if not n.startswith('Manchester'):
        n = re.sub(r' (City|Hotspur|Town|United)$', '', n)
    return re.sub(r'[^a-z0-9]+', '-', fold(n).lower()).strip('-')


ALLTIME = json.load(open(os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'data', 'alltime.json'), encoding='utf-8'))


def at_norm(x):
    return ' '.join(w for w in re.sub(r'[^a-z0-9]+', ' ', fold(x).lower()).split() if w not in ('fc', 'afc'))


def alltime_row(sp, name, aliases=''):
    # the club's row in the all-time table (to the end of last season), matched on its name or one of its aliases
    T = ALLTIME.get(sp)
    if not T:
        return None
    want = {at_norm(n) for n in [name, *str(aliases or '').split(',')] if n.strip()}
    for r in T['clubs']:
        if at_norm(r[0]) in want:
            return r
    return None


def streaks(L):
    # current runs from the season's results, oldest first: games without a win, without a loss, wins and losses in a row
    def run(ok):
        n = 0
        for x in reversed(L):
            if not ok(x['r']):
                break
            n += 1
        return n
    return {'winless': run(lambda r: r != 'W'), 'unbeaten': run(lambda r: r != 'L'), 'wins': run(lambda r: r == 'W'), 'losses': run(lambda r: r == 'L')}


def coach_at_club(sp, tid, signed, DATE, cur):
    # a coach's league record at his current club since he was appointed: earlier seasons from ESPN, this one from cur
    if not signed:
        return None
    ESPN = f'{ESPN_SOCCER}/{FOOTBALL[sp][0]}'
    y0, y1 = int(signed[:4]) - (1 if int(signed[5:7]) < 7 else 0), int(DATE[:4]) - (1 if int(DATE[5:7]) < 7 else 0)
    w = d = l = 0
    for y in range(y0, y1):
        for x in get(f'{ESPN}/teams/{tid}/schedule?season={y}').get('events', []):
            c = x['competitions'][0]
            if not c['status']['type']['completed'] or x['date'][:10] < signed:
                continue
            sc = lambda q: float(q['score']['value'] if isinstance(q.get('score'), dict) else q.get('score'))
            me = [q for q in c['competitors'] if q['team']['id'] == tid]; op = [q for q in c['competitors'] if q['team']['id'] != tid]
            if not me or not op:
                continue
            a, b = sc(me[0]), sc(op[0]); w += a > b; d += a == b; l += a < b
    for x in cur:
        if x['date'] >= signed:
            w += x['r'] == 'W'; d += x['r'] == 'D'; l += x['r'] == 'L'
    return (w, d, l) if w + d + l else None


_SCHED = {}


def h2h_last(sp, tid, oid, DATE, seasons=8):
    # the team's last league win / draw / loss against this opponent before DATE, from ESPN schedules of this and earlier seasons
    ESPN = f'{ESPN_SOCCER}/{FOOTBALL[sp][0]}'
    y1 = int(DATE[:4]) - (1 if int(DATE[5:7]) < 7 else 0); out = []
    for y in range(y1 - seasons, y1 + 1):
        k = (sp, tid, y)
        if k not in _SCHED:
            try:
                _SCHED[k] = get(f'{ESPN}/teams/{tid}/schedule?season={y}').get('events', [])
            except Exception:
                _SCHED[k] = []
        for x in _SCHED[k]:
            c = x['competitions'][0]
            if not c['status']['type']['completed'] or x['date'][:10] >= DATE:
                continue
            me = [q for q in c['competitors'] if q['team']['id'] == tid]; op = [q for q in c['competitors'] if q['team']['id'] == oid]
            if not me or not op:
                continue
            sc = lambda q: float(q['score']['value'] if isinstance(q.get('score'), dict) else q.get('score'))
            a, b = sc(me[0]), sc(op[0]); out.append((x['date'][:10], 'W' if a > b else 'D' if a == b else 'L', me[0].get('homeAway') == 'home'))
    out.sort()
    last = lambda r, home=None: next((d for d, rr, h in reversed(out) if rr == r and (home is None or h == home)), '')
    return {'W': last('W'), 'D': last('D'), 'L': last('L'), 'Wh': last('W', True), 'Lh': last('L', True)}


def epl_day(DATE, force, no_new=False, sp='epl'):
    ESPN = f'{ESPN_SOCCER}/{FOOTBALL[sp][0]}'
    evs = [e for e in get(f"{ESPN}/scoreboard?dates={DATE.replace('-', '')}").get('events', []) if e['date'][:10] == DATE]
    made = []
    for e in evs:
        comp = {c['homeAway']: c['team'] for c in e['competitions'][0]['competitors']}
        hn, an = fold(comp['home']['displayName']), fold(comp['away']['displayName'])
        old = existing(sp, DATE, hn, an)
        if old and e['status']['type']['state'] != 'pre':  # not even with --force: the table would already include this game
            continue
        if (old and not force) or (not old and no_new):  # football files carry no players, so there are no line-ups to swap in
            continue
        S = get(f"{ESPN}/summary?event={e['id']}")
        made.append(epl_game(DATE, e, S, comp, False, old, sp))
    return made


def epl_game(DATE, e, S, comp, confirmed, old, sp='epl'):
    LG, LNAME, ZONE = FOOTBALL[sp]; ESPN = f'{ESPN_SOCCER}/{LG}'
    TID = {comp['home']['id']: 'home', comp['away']['id']: 'away'}
    NAME = {comp['home']['id']: fold(comp['home']['displayName']), comp['away']['id']: fold(comp['away']['displayName'])}
    hid, aid = comp['home']['id'], comp['away']['id']
    teams = {}
    for tid in (hid, aid):
        evs = []
        for x in get(f'{ESPN}/teams/{tid}/schedule')['events']:
            c = x['competitions'][0]
            if c['status']['type']['completed'] and x['date'][:10] < DATE:
                sc = lambda y: y.get('score', {}).get('value') if isinstance(y.get('score'), dict) else y.get('score')
                evs.append({'id': x['id'], 'date': x['date'], 'comp': [(y['team']['id'], y['team']['displayName'], y['homeAway'], sc(y)) for y in c['competitors']]})
        teams[tid] = sorted(evs, key=lambda x: x['date'])
    res = {}
    for tid, L in teams.items():
        out = []
        for x in L:
            me = [c for c in x['comp'] if c[0] == tid][0]; op = [c for c in x['comp'] if c[0] != tid][0]
            a, b = float(me[3]), float(op[3])
            out.append({'id': x['id'], 'date': x['date'][:10], 'r': 'W' if a > b else 'D' if a == b else 'L', 'ha': me[2], 'opp': fold(op[1]), 'score': f'{int(a)}-{int(b)}'})
        res[tid] = out
    people, cnote = [], []
    for tid in (hid, aid):
        c, _ = last_coach(sp, NAME[tid])
        if c:
            people.append({'name': c['name'], 'role': 'coach', 'side': TID[tid], 'born': c.get('born', ''), 'signed': c.get('signed', '')})
        else:
            cnote.append(NAME[tid])
    st = {}
    for grp in S.get('standings', {}).get('groups', []):
        for x in grp['standings']['entries']:
            st[fold(x['team'])] = {s['name']: s.get('displayValue') for s in x['stats']}
    pos = lambda n: int(st[n]['rank']); pts = lambda n: int(st[n]['points'])
    rec = lambda L: (sum(x['r'] == 'W' for x in L), sum(x['r'] == 'D' for x in L), sum(x['r'] == 'L' for x in L))
    lastr = lambda L, r: ([x['date'] for x in L if x['r'] == r] or [''])[-1]
    H, A = res[hid], res[aid]; hn, an = NAME[hid], NAME[aid]
    hw, hd, hl = rec(H); aw, ad, al = rec(A)
    recs = [{'side': 'home', 'who': hn, 'split': 'season', 'w': hw, 'd': hd, 'l': hl, 'o': '', 'pts': ''}, {'side': 'away', 'who': an, 'split': 'season', 'w': aw, 'd': ad, 'l': al, 'o': '', 'pts': ''},
            dict(zip(('side', 'who', 'split', 'w', 'd', 'l', 'o', 'pts'), ('home', hn, 'at home', *rec([x for x in H if x['ha'] == 'home']), '', ''))),
            dict(zip(('side', 'who', 'split', 'w', 'd', 'l', 'o', 'pts'), ('away', an, 'on the road', *rec([x for x in A if x['ha'] == 'away']), '', '')))]
    nums = [{'label': f'{hn} league position', 'value': pos(hn)}, {'label': f'{an} league position', 'value': pos(an)}, {'label': f'{hn} points', 'value': pts(hn)}, {'label': f'{an} points', 'value': pts(an)}]
    gf = lambda L: sum(int(x['score'].split('-')[0]) for x in L)
    hist = []
    for sd, n, L in (('home', hn, H), ('away', an, A)):  # all-time league record: the table to the end of last season plus this season
        r = alltime_row(sp, n, team_info(sp, n)['aliases'])
        if not r:
            continue
        w, dd, ll = rec(L); tw_, td, tl = r[2] + w, r[3] + dd, r[4] + ll
        recs.append({'side': sd, 'who': n, 'split': f"{LNAME} history", 'w': tw_, 'd': td, 'l': tl, 'o': '', 'pts': r[7] + 3 * w + dd})
        nums.append({'label': f"{n} {LNAME} goals all-time", 'value': r[5] + gf(L)})
        nums.append({'label': f"{n}'s {ordn(r[1] + len(L) + 1)} {LNAME} game", 'value': r[1] + len(L) + 1})
        hist.append(n)
    for c in people:  # each coach's league record at his club since he was appointed
        tid = hid if c['side'] == 'home' else aid
        cr = coach_at_club(sp, tid, c.get('signed', ''), DATE, res[tid])
        if cr and cr != rec(res[tid]):  # a coach appointed this season has the team's own record: not counted twice
            recs.append({'side': c['side'], 'who': c['name'], 'split': f"league record at {NAME[tid]}", 'w': cr[0], 'd': cr[1], 'l': cr[2], 'o': '', 'pts': '', 'noPts': True})
    runs = [{'side': sd, 'who': n, **streaks(L)} for sd, n, L in (('home', hn, H), ('away', an, A))]

    hh = h2h_last(sp, hid, aid, DATE)  # from the home side; the away side is its mirror (venue = this ground, where home was at home)

    def team(n, L):
        ti = team_info(sp, n); home = n == hn
        vs = {'lastWinVs': hh['W'] if home else hh['L'], 'lastLossVs': hh['L'] if home else hh['W'], 'lastDrawVs': hh['D'],
              'lastWinVsVenue': hh['Wh'] if home else hh['Lh'], 'lastLossVsVenue': hh['Lh'] if home else hh['Wh']}
        return {'name': n, 'aliases': ti['aliases'], 'city': ti['city'], 'firstGame': L[0]['date'] if L else '', 'lastWin': lastr(L, 'W'), 'lastLoss': lastr(L, 'L'), 'lastDraw': lastr(L, 'D'), **vs}
    form = lambda L: ', '.join(f"{x['r']} {x['score']} {'vs' if x['ha'] == 'home' else 'at'} {x['opp']} ({x['date'][8:]}/{x['date'][5:7]})" for x in L[-3:])
    lt, tz = local(utc_of(e['date']), ZONE); tm = lt.strftime('%H:%M')
    venue = re.sub(r'^The ', '', fold(S.get('gameInfo', {}).get('venue', {}).get('fullName') or ''))
    sq = 'No players: football games are built from team data only. '
    notes = (f"{LNAME}, {dayname(DATE)} {clock(tm)}{(' (UK)' if tz else '') if ZONE == 'uk' else ' (CET)'} at the {venue}. {hn} {ordn(pos(hn))} ({pts(hn)} pts, {hw}-{hd}-{hl}); last three: {form(H)}. "
             f"{an} {ordn(pos(an))} ({pts(an)} pts, {aw}-{ad}-{al}); last three: {form(A)}. " + sq +
             "Records, positions, runs and last win/draw/loss dates are counted from ESPN's results this season. "
             + (f"All-time {LNAME} records ({', '.join(hist)}) are Wikipedia's all-time table to the end of 2025-26 plus this season. " if hist else '')
             + "Coach league records at the club count ESPN's league results since the appointment date. Head-to-head dates not filled. "
             + (f"Coach not filled for {', '.join(cnote)} (no earlier match file). " if cnote else "Coaches carried over from each team's previous match file. ")
             + "Added automatically by the daily job.")
    game = {'sport': sp, 'date': DATE, 'time': tm, 'tz': tz, 'custom': {'draws': True, 'ptsWin': 3, 'ptsDraw': 1, 'stat': 'goals'},
            'home': team(hn, H), 'away': team(an, A), 'phrases': [venue] if venue else [], 'people': people, 'records': recs, 'streaks': runs,
            'keyDates': [{'label': f"{c['name']} appointed at {NAME[hid] if c['side'] == 'home' else NAME[aid]}", 'date': c['signed']} for c in people if c['role'] == 'coach' and c.get('signed')],
            'numbers': nums}
    pid = old['id'] if old else f'{short(hn)}-{short(an)}-{DATE}'
    write(pid, f'{hn} vs {an} · {dayname(DATE)}', notes, game)
    return pid


# ---------- NBA ----------
ESPN_NBA = 'https://site.api.espn.com/apis/site/v2/sports/basketball/nba'
NBA_STATS = ('https://site.web.api.espn.com/apis/common/v3/sports/basketball/nba/statistics/byathlete?region=us&lang=en&contentorigin=espn'
             '&isqualified=false&page=1&limit=700&sort=offensive.avgPoints%3Adesc&season={}&seasontype=2')
NBA_PLAYERS = 8  # per team: the healthy players with the highest scoring average


def nba_day(DATE, force, no_new=False):
    """One day's NBA games. ESPN files a game under its US Eastern date; its timestamps are UTC, so every date is converted."""
    y = int(DATE[:4]) + (int(DATE[5:7]) >= 9)  # ESPN names a season by the year it ends in
    et = lambda u: local(utc_of(u), 'et')[0].strftime('%Y-%m-%d')
    day = lambda d: get(f"{ESPN_NBA}/scoreboard?dates={d.replace('-', '')}").get('events', [])
    evs = [e for e in day(DATE) if e['season']['type'] in (2, 3) and et(e['date']) == DATE and e['competitions'][0].get('timeValid', True)]
    sides = lambda e: {c['homeAway']: c for c in e['competitions'][0]['competitors']}
    todo = []
    for e in evs:
        c = sides(e); old = existing('nba', DATE, c['home']['team']['displayName'], c['away']['team']['displayName'])
        if (old and not force) or (not old and no_new) or e['competitions'][0]['status']['type']['state'] != 'pre':
            continue
        todo.append(e)
    if not todo:
        return []
    prev = (dt.date.fromisoformat(DATE) - dt.timedelta(1)).isoformat()
    busy = {c['team']['id'] for e in day(prev) if e['competitions'][0]['status']['type']['state'] in ('pre', 'in') and et(e['date']) == prev
            and e['competitions'][0]['status']['type'].get('name') not in ('STATUS_POSTPONED', 'STATUS_CANCELED') for c in e['competitions'][0]['competitors']}
    lg = open(os.path.join(ROOT, 'js', 'data', 'leagues.js'), encoding='utf8').read()
    LG = json.loads(lg[lg.index('{'):lg.index(';\n')])['nba']['teams']
    ready = []
    for e in todo:
        c = sides(e); late = [c[s]['team']['displayName'] for s in ('home', 'away') if c[s]['team']['id'] in busy]
        if late:  # last night's game not final yet: its result would be missing from the records
            print(f"{e['name']}: waiting, {', '.join(late)} still playing {prev}")
        elif any(c[s]['team']['displayName'] not in LG for s in c):
            print(f"{e['name']}: not two NBA teams, skipped")
        else:
            ready.append(e)
    if not ready:
        return []
    ids = sorted({c['team']['id'] for e in ready for c in e['competitions'][0]['competitors']})

    def sched(tid):  # finished regular-season games, oldest first (the NBA Cup final does not count in the standings)
        out = []
        for se in (y - 2, y - 1, y):
            for x in get(f'{ESPN_NBA}/teams/{tid}/schedule?season={se}&seasontype=2', keep=se != y)['events']:
                c = x['competitions'][0]
                if not c['status']['type'].get('completed') or any('Cup Championship' in (n.get('headline') or '') for n in c.get('notes', [])):
                    continue
                me = next(q for q in c['competitors'] if q['team']['id'] == tid); op = next(q for q in c['competitors'] if q['team']['id'] != tid)
                sc = lambda q: int(q['score']['value'])
                if sc(me) != sc(op) and et(x['date']) < DATE:
                    out.append({'date': et(x['date']), 'se': se, 'r': 'W' if sc(me) > sc(op) else 'L', 'ha': me['homeAway'], 'opp': op['team']['id'], 'oppName': fold(op['team']['displayName']),
                                'score': f'{sc(me)}-{sc(op)}', 'neutral': bool(c.get('neutralSite'))})
        return tid, sorted(out, key=lambda x: x['date'])
    SCH = dict(pmap(sched, ids, 4))
    ROS = dict(pmap(lambda t: (t, get(f'{ESPN_NBA}/teams/{t}/roster')['athletes']), ids, 4))
    st = get(NBA_STATS.format(y)); names = {c['name']: c['names'] for c in st['categories']}; STAT = {}
    for r in st['athletes']:
        v = {k: x for c in r['categories'] for k, x in zip(names[c['name']], c['values'])}
        STAT[r['athlete']['id']] = (int(v['points']), int(v['gamesPlayed']), v['avgPoints'])
    AT = {r[0]: r for r in ALLTIME['nba']['clubs']}; CO = ALLTIME['nba']['coaches']
    PK = ['name', 'role', 'aliases', 'side', 'jersey', 'born', 'gs', 'ga', 'gsVs', 'gaVs', 'gsVenue', 'gaVenue', 'gp', 'gpVs', 'tallies', 'lastGoal', 'lastVs', 'lastHome', 'lastAway', 'lastOther', 'signed', 'debut', 'firstGoal', 'gpClub', 'gsClub', 'careerDebut']
    made = []
    for e in ready:
        cp = e['competitions'][0]; c = sides(e); hid, aid = c['home']['team']['id'], c['away']['team']['id']
        NAME = {t: fold(c[s]['team']['displayName']) for s, t in (('home', hid), ('away', aid))}; hn, an = NAME[hid], NAME[aid]
        wl = lambda L: (sum(x['r'] == 'W' for x in L), sum(x['r'] == 'L' for x in L))
        cur = {t: [x for x in SCH[t] if x['se'] == y] for t in (hid, aid)}
        espn = lambda sd, k: next((r['summary'] for r in c[sd].get('records', []) if r.get('type') == k), '')
        # counted results must agree with ESPN's own standings, or the game waits for the next run
        off = [NAME[t] for sd, t in (('home', hid), ('away', aid)) if e['season']['type'] == 2 and espn(sd, 'total') and '%d-%d' % wl(cur[t]) != espn(sd, 'total')]
        if off:
            print(f"{e['name']}: waiting, counted record differs from ESPN's for {', '.join(off)}")
            continue
        lt, tz = local(utc_of(e['date']), 'et'); tm = lt.strftime('%H:%M')
        venue = fold(cp.get('venue', {}).get('fullName') or '') or LG[hn]['venue']
        if key(venue) == key(LG[hn]['venue']):
            venue = LG[hn]['venue']
        lastd = lambda t, r, opp=None, ha=None: next((x['date'] for x in reversed(SCH[t]) if x['r'] == r and (opp is None or x['opp'] == opp) and (ha is None or (x['ha'] == ha and not x['neutral']))), '')
        people, recs, runs, chosen = [], [], [], {}
        for sd, t in (('home', hid), ('away', aid)):
            li = LG[NAME[t]]; base = CO.get(li['coach']); since = [x for x in cur[t] if x['date'] >= li['hired']]
            p = {'name': li['coach'], 'role': 'coach', 'side': sd, 'born': li['born'], 'signed': li['hired']}
            if base:
                p.update(cg=base[0] + len(since), cw=base[1] + wl(since)[0])
            people.append(p)
        for sd, t in (('home', hid), ('away', aid)):
            out = lambda a: any((i.get('status') or '').lower() == 'out' for i in a.get('injuries', []))
            sq = sorted([a for a in ROS[t] if a['id'] in STAT and a.get('dateOfBirth') and not out(a)], key=lambda a: -STAT[a['id']][2])[:NBA_PLAYERS]
            chosen[sd] = sq
            for a in sq:
                p = {x: '' for x in PK}; pts, gp, _ = STAT[a['id']]
                p.update(name=fold(a['displayName']), role='player', side=sd, jersey=int(a['jersey']) if str(a.get('jersey', '')).isdigit() else '', born=a['dateOfBirth'][:10], gs=pts, gp='')
                people.append(p)
        rec = lambda sd, who, sp, w, l: {'side': sd, 'who': who, 'split': sp, 'w': w, 'd': '', 'l': l, 'o': '', 't': '', 'pts': ''}
        rows = (('home', hid, 'at home'), ('away', aid, 'on the road'))
        recs = [rec(sd, NAME[t], 'season', *wl(cur[t])) for sd, t, _ in rows]
        for sd, t, sp in rows:
            v = espn(sd, 'home' if sd == 'home' else 'road')
            if re.fullmatch(r'\d+-\d+', v):
                recs.append(rec(sd, NAME[t], sp, *map(int, v.split('-'))))
        for sd, t, _ in rows:  # franchise all-time regular-season record: the table to the end of last season plus this season
            r = AT[NAME[t]]; w, l = wl(cur[t]); recs.append(rec(sd, NAME[t], 'all-time', r[1] + w, r[2] + l))
        for sd, t, _ in rows:
            k = streaks(cur[t]); runs.append({'side': sd, 'who': NAME[t], 'wins': k['wins'], 'losses': k['losses']})

        def team(t, o):
            ti = team_info('nba', NAME[t]); L = cur[t]; ha = 'home' if t == hid else 'away'
            return {'name': NAME[t], 'aliases': ti['aliases'], 'city': ti['city'], 'firstGame': L[0]['date'] if L else '', 'lastWin': lastd(t, 'W'), 'lastLoss': lastd(t, 'L'), 'lastDraw': '',
                    'lastWinVs': lastd(t, 'W', o), 'lastLossVs': lastd(t, 'L', o), 'lastDrawVs': '', 'lastWinVsVenue': lastd(t, 'W', o, ha), 'lastLossVsVenue': lastd(t, 'L', o, ha)}
        form = lambda t: ', '.join(f"{x['r']} {x['score']} {'vs' if x['ha'] == 'home' else 'at'} {x['oppName']}" for x in cur[t][-3:])
        lm = next((x for x in reversed(SCH[hid]) if x['opp'] == aid), None)
        notes = (f"NBA, {dayname(DATE)} {clock(tm)} ET at {venue}. {hn} {'%d-%d' % wl(cur[hid])}; last three: {form(hid)}. {an} {'%d-%d' % wl(cur[aid])}; last three: {form(aid)}. "
                 + (f"Last meeting: {hn} {'won' if lm['r'] == 'W' else 'lost'} {lm['score']} on {dayname(lm['date'])[4:]}. " if lm else f"No regular-season meeting found since {y - 3}-{(y - 2) % 100:02d}. ")
                 + f"Players are each team's {NBA_PLAYERS} best scorers by average who are on the roster and not listed as out; the starting line-ups were not checked. "
                 f"Season points, shirts and birthdays are from ESPN; career points are not filled. Records and result dates are counted from ESPN's regular-season results (head-to-head dates cover {y - 3}-{(y - 2) % 100:02d} onward; the NBA Cup final does not count). "
                 "All-time franchise records and coach career records are Wikipedia's to the end of 2025-26 plus this season. Added automatically by the daily job.")
        old = existing('nba', DATE, hn, an); pid = old['id'] if old else re.sub(r'[^a-z0-9]+', '-', f'{hn} {an}'.lower()).strip('-') + '-' + DATE
        game = {'sport': 'nba', 'date': DATE, 'time': tm, 'tz': tz, 'custom': {'draws': False, 'ptsWin': 0, 'ptsDraw': 0, 'stat': 'points'},
                'home': team(hid, aid), 'away': team(aid, hid), 'phrases': [venue], 'people': people, 'records': recs, 'streaks': runs, 'keyDates': [], 'numbers': []}
        write(pid, f'{hn} vs {an} · {dayname(DATE)}', notes, game)
        made.append(pid)
    return made


def main():
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument('--date', default='', help='YYYY-MM-DD, default today (UTC)')
    ap.add_argument('--leagues', default='nhl,nba,' + ','.join(FOOTBALL))
    ap.add_argument('--force', action='store_true', help='rebuild games that already have a file')
    ap.add_argument('--github', action='store_true', help='write the ids to $GITHUB_OUTPUT')
    ap.add_argument('--refresh-only', action='store_true', help='only swap in line-ups, add no new games')
    ap.add_argument('--lineup', default='', help='NHL line-up by hand, jerseys with the goalie first: "OTT=30,85,2;BUF=92,26,8"')
    a = ap.parse_args()
    DATE = a.date or dt.datetime.now(dt.timezone.utc).strftime('%Y-%m-%d')
    made, failed = [], []
    for lg in a.leagues.split(','):
        try:
            hand = {k.strip(): [int(x) for x in v.split(',')] for k, v in (p.split('=') for p in a.lineup.split(';') if '=' in p)}
            made += nhl_day(DATE, a.force, a.refresh_only, hand) if lg == 'nhl' else nba_day(DATE, a.force, a.refresh_only) if lg == 'nba' else epl_day(DATE, a.force, a.refresh_only, lg) if lg in FOOTBALL else []
            if lg == 'nhl' and not a.date:  # games after midnight UTC belong to yesterday's NHL date
                made += nhl_day((dt.date.fromisoformat(DATE) - dt.timedelta(1)).isoformat(), False, True)
        except Exception as e:  # one league failing must not block the other
            failed.append(lg)
            print(f'::warning::{lg} failed: {e!r}', file=sys.stderr)
    if made:
        v = update_index(made)
        print(f'{DATE}: wrote {len(made)} match file(s), cache v={v}')
    else:
        print(f'{DATE}: nothing new')
    for m in made:
        print(' ', m)
    if a.github and os.environ.get('GITHUB_OUTPUT'):
        with open(os.environ['GITHUB_OUTPUT'], 'a') as f:
            f.write(f"date={DATE}\nadded={','.join(made)}\n")
    if failed and not made:
        sys.exit(1)


if __name__ == '__main__':
    main()
