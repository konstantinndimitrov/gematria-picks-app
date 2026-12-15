#!/usr/bin/env python3
"""Build a whole past season as one Research file: every game with the match data known
before it started, plus its final score and scorers.

    python tools/build_season.py --league nhl --season 2025      # NHL 2025-26
    python tools/build_season.py --league epl --season 2025      # Premier League 2025-26
    python tools/build_season.py --league nhl --season 2025 --limit 20   # first 20 games, to test

Writes data/seasons/<league>-<yyyy>-<yy>.json (the Research tab's season format) and
lists it in data/seasons/index.json, which the Research tab offers as a one-click load.

Before-the-game only: records and standings are the day before, player numbers are
counted from game logs dated before the game, line-ups are the players who dressed
(NHL game sheet) or the match-day squad (ESPN). Finished games are cached in .cache/.
"""
import argparse, datetime as dt, json, os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import add_games as A  # shared fetch, cache, time zones and team info

ROOT, get, pmap, fold, key, ordn = A.ROOT, A.get, A.pmap, A.fold, A.key, A.ordn
OUT = os.path.join(ROOT, 'data', 'seasons')
NHL = A.NHL
BT_FORMAT = 'gematria-picks-backtest'


def day_before(d):
    return (dt.date.fromisoformat(d) - dt.timedelta(1)).isoformat()


# ---------- NHL ----------
def nhl_season(y, limit=0):
    SEASON = f'{y}{y + 1}'
    lg = open(os.path.join(ROOT, 'js', 'data', 'leagues.js'), encoding='utf8').read()
    LG = json.loads(lg[lg.index('{'):lg.index(';\n')])['nhl']['teams']
    end = get(f'{NHL}/standings/{y + 1}-04-01', keep=True)['standings']  # mid-season: every team listed
    AB = {x['teamAbbrev']['default']: fold(x['teamName']['default']) for x in end}
    teams = sorted(AB)
    seasons = [f'{y - i}{y - i + 1}' for i in range(5)]

    def sched(t):
        out = []
        for se in seasons:
            try:
                out += get(f'{NHL}/club-schedule-season/{t}/{se}', keep=True)['games']
            except Exception:
                pass
        return t, out
    SCH = dict(pmap(sched, teams, 8))
    games = sorted({g['id']: g for t in teams for g in SCH[t] if str(g['season']) == SEASON and g['gameType'] == 2 and g.get('gameState') in ('OFF', 'FINAL')}.values(),
                   key=lambda g: (g['gameDate'], g.get('startTimeUTC', '')))
    first = games[0]['gameDate']
    if limit:
        games = games[:limit]
    print(f'NHL {y}-{str(y + 1)[2:]}: {len(games)} games', flush=True)
    BOX = dict(pmap(lambda g: (g['id'], get(f"{NHL}/gamecenter/{g['id']}/boxscore", keep=True)), games, 10))
    RR = dict(pmap(lambda g: (g['id'], get(f"{NHL}/gamecenter/{g['id']}/right-rail", keep=True)), games, 10))
    print('  game sheets read', flush=True)
    STAND = dict(pmap(lambda d: (d, {x['teamAbbrev']['default']: x for x in get(f'{NHL}/standings/{d}', keep=True)['standings']}),
                      sorted({day_before(g['gameDate']) for g in games if day_before(g['gameDate']) >= first}), 8))
    print('  standings read', flush=True)

    def dressed(b, side):
        pg = b['playerByGameStats'][side]
        gl = [p for p in pg['goalies'] if p.get('starter')] or pg['goalies'][:1]
        return gl[:1], pg['forwards'] + pg['defense']
    pids = sorted({p['playerId'] for b in BOX.values() for s in ('homeTeam', 'awayTeam') for grp in dressed(b, s) for p in grp})
    print(f'  {len(pids)} players', flush=True)

    def plog(pid):
        L = get(f'{NHL}/player/{pid}/landing', keep=True)
        ss = sorted({str(x['season']) for x in L.get('seasonTotals', []) if x.get('leagueAbbrev') == 'NHL' and x.get('gameTypeId') == 2 and str(x['season']) <= SEASON})
        logs = []
        for se in ss:
            try:
                logs += get(f'{NHL}/player/{pid}/game-log/{se}/2', keep=True).get('gameLog', [])
            except Exception:
                pass
        return pid, (L, sorted(logs, key=lambda x: x['gameDate']))
    P = dict(pmap(plog, pids, 10))
    print('  player logs read', flush=True)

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
    PK = ['name', 'role', 'aliases', 'side', 'jersey', 'born', 'gs', 'ga', 'gsVs', 'gaVs', 'gsVenue', 'gaVenue', 'gp', 'gpVs', 'tallies', 'lastGoal', 'lastVs', 'lastHome', 'lastAway', 'lastOther', 'signed', 'debut', 'firstGame', 'gpClub', 'gsClub']
    matches = []
    for g in games:
        DATE, b, gi = g['gameDate'], BOX[g['id']], RR[g['id']].get('gameInfo', {})
        h, a = g['homeTeam']['abbrev'], g['awayTeam']['abbrev']; hn, an = AB[h], AB[a]
        lt, tz = A.local(A.utc_of(g['startTimeUTC']), 'et'); tm = lt.strftime('%H:%M')
        people = []
        for side, t in (('home', h), ('away', a)):
            n = AB[t]; li = LG.get(n, {}); c = (gi.get(side + 'Team', {}).get('headCoach') or {}).get('default', '')
            if c:
                same = key(c) == key(li.get('coach', ''))
                people.append({'name': c, 'role': 'coach', 'side': side, 'born': li.get('born', '') if same else '', 'signed': li.get('hired', '') if same else ''})
        for side, t, o, bs in (('home', h, a, 'homeTeam'), ('away', a, h, 'awayTeam')):
            ven = 'H' if side == 'home' else 'R'
            gls, sks = dressed(b, bs)
            for kind, grp in (('G', gls), ('S', sks)):
                for bp in grp:
                    Ld, all_logs = P[bp['playerId']]
                    logs = [x for x in all_logs if x['gameDate'] < DATE]
                    cs = [x for x in logs if str(x['gameId']).startswith(SEASON[:4])]
                    vs = [x for x in logs if x['opponentAbbrev'] == o]
                    p = {x: '' for x in PK}
                    p.update(name=f"{Ld['firstName']['default']} {Ld['lastName']['default']}", role='player', side=side, jersey=bp.get('sweaterNumber') or '',
                             born=Ld.get('birthDate', ''), gp=len(cs), cg=len(logs), cgVs=len(vs), cgVenue=sum(x['homeRoadFlag'] == ven for x in logs))
                    if kind == 'G':
                        p.update(gs=0, gsVs=0, gaVs=0, gw=sum(x.get('decision') == 'W' for x in logs))
                    else:
                        gl = [x['gameDate'] for x in logs if x['goals'] > 0]; glv = [x['gameDate'] for x in vs if x['goals'] > 0]
                        p.update(gs=sum(x['goals'] for x in cs), ga=sum(x['goals'] for x in logs), gsVs=sum(x['goals'] for x in cs if x['opponentAbbrev'] == o),
                                 gaVs=sum(x['goals'] for x in vs), gaHR=sum(x['goals'] for x in logs if x['homeRoadFlag'] == ven),
                                 lastGoal=max(gl) if gl else '', lastVs=max(glv) if glv else '')
                    people.append(p)

        def played(t):
            return sorted({x['id']: x for x in SCH[t] if x['gameType'] in (2, 3) and x.get('gameState') in ('OFF', 'FINAL') and x['gameDate'] < DATE}.values(), key=lambda x: x['gameDate'])
        gh, ga = played(h), played(a)

        def team(t, gl, o):
            n = AB[t]; cur = [x for x in gl if str(x['season']) == SEASON and x['gameType'] == 2]; ti = A.team_info('nhl', n)
            return {'name': n, 'aliases': ti['aliases'], 'city': ti['city'], 'firstGame': cur[0]['gameDate'] if cur else DATE, 'lastWin': lastd(gl, t, 'W'), 'lastLoss': lastd(gl, t, 'L'), 'lastDraw': '',
                    'lastWinVs': lastd(gl, t, 'W', o), 'lastLossVs': lastd(gl, t, 'L', o), 'lastDrawVs': '', 'lastWinVsVenue': lastd(gl, t, 'W', o, h), 'lastLossVsVenue': lastd(gl, t, 'L', o, h)}
        S = STAND.get(day_before(DATE), {})
        z = {'wins': 0, 'losses': 0, 'otLosses': 0, 'points': 0, 'homeWins': 0, 'homeLosses': 0, 'homeOtLosses': 0, 'roadWins': 0, 'roadLosses': 0, 'roadOtLosses': 0, 'divisionSequence': '', 'conferenceSequence': ''}
        hs, as_ = S.get(h, z), S.get(a, z)
        rec = lambda sd, who, sp, w, l, o, pts: {'side': sd, 'who': who, 'split': sp, 'w': w, 'd': '', 'l': l, 'o': o, 't': '', 'pts': pts}
        recs = [rec('home', hn, 'season', hs['wins'], hs['losses'], hs['otLosses'], hs['points']), rec('away', an, 'season', as_['wins'], as_['losses'], as_['otLosses'], as_['points']),
                rec('home', hn, 'at home', hs['homeWins'], hs['homeLosses'], hs['homeOtLosses'], ''), rec('away', an, 'on the road', as_['roadWins'], as_['roadLosses'], as_['roadOtLosses'], '')]
        nums = [x for x in ({'label': f'{hn} division position', 'value': hs['divisionSequence']}, {'label': f'{an} division position', 'value': as_['divisionSequence']},
                            {'label': f'{hn} conference position', 'value': hs['conferenceSequence']}, {'label': f'{an} conference position', 'value': as_['conferenceSequence']}) if x['value'] != '']
        venue = fold((g.get('venue') or {}).get('default')) or LG.get(hn, {}).get('venue', '')
        game = {'sport': 'nhl', 'date': DATE, 'time': tm, 'tz': tz, 'moonOverride': '', 'custom': {'draws': False, 'ptsWin': 2, 'ptsDraw': 0, 'stat': 'goals'},
                'home': team(h, gh, a), 'away': team(a, ga, h), 'phrases': [venue] if venue else [], 'people': people, 'records': recs, 'keyDates': [], 'numbers': nums}
        name = {p['playerId']: f"{P[p['playerId']][0]['firstName']['default']} {P[p['playerId']][0]['lastName']['default']}" for s in ('homeTeam', 'awayTeam') for grp in dressed(b, s) for p in grp}
        sc = [name.get(p['playerId']) or p['name']['default'] for s in ('homeTeam', 'awayTeam') for p in b['playerByGameStats'][s]['forwards'] + b['playerByGameStats'][s]['defense'] for _ in range(p.get('goals') or 0)]
        matches.append({'title': f'{hn} vs {an} · {A.dayname(DATE)}', 'game': game, 'result': {'home': b['homeTeam']['score'], 'away': b['awayTeam']['score'], 'scorers': sc}})
    notes = (f'Every NHL {y}-{str(y + 1)[2:]} regular-season game, built from the official NHL API with only what was known before each game: records and standings from the day before, '
             'the players who dressed (game sheet, starting goalie), and every player number counted from game logs dated before the game. Coaches from each game sheet; coach career numbers not filled. '
             'Final scores include the shootout winner; shootout goals are not counted as scorers.')
    return {'format': BT_FORMAT, 'league': f'NHL {y}-{str(y + 1)[2:]}', 'sport': 'nhl', 'notes': notes, 'matches': matches}


# ---------- Premier League ----------
ESPN = A.ESPN


def epl_season(y, limit=0):
    # ESPN's soccer scoreboard takes one day at a time
    days, d = [], dt.date(y, 8, 1)
    while d <= dt.date(y + 1, 6, 1):
        days.append(d.strftime('%Y%m%d')); d += dt.timedelta(1)
    sbs = pmap(lambda x: get(f"{ESPN}/scoreboard?dates={x}", keep=True), days, 10)
    sb = {'events': list({e['id']: e for b in sbs for e in b.get('events', [])}.values())}
    evs = sorted([e for e in sb.get('events', []) if e['status']['type']['completed']], key=lambda e: e['date'])
    if limit:
        evs = evs[:limit]
    print(f'Premier League {y}-{str(y + 1)[2:]}: {len(evs)} games', flush=True)
    allev = sorted([e for e in sb.get('events', []) if e['status']['type']['completed']], key=lambda e: e['date'])
    SUM = dict(pmap(lambda e: (e['id'], get(f"{ESPN}/summary?event={e['id']}", keep=True)), allev, 10))
    print('  match pages read', flush=True)
    games = []
    for e in allev:
        c = {x['homeAway']: x for x in e['competitions'][0]['competitors']}
        sc = lambda x: int(float(x['score']['value'] if isinstance(x.get('score'), dict) else x.get('score')))
        d = SUM[e['id']]
        goals = [(p['athlete']['id'], k.get('team', {}).get('id'), p['athlete'].get('displayName', '')) for k in d.get('keyEvents', [])
                 if k.get('scoringPlay') and 'own goal' not in k.get('type', {}).get('text', '').lower() for p in k.get('participants', [])[:1]]
        ro = {r['team']['id']: [{'id': p['athlete']['id'], 'name': p['athlete']['displayName'], 'jersey': p.get('jersey')} for p in r.get('roster', [])] for r in d.get('rosters', [])}
        games.append({'id': e['id'], 'date': e['date'], 'day': e['date'][:10], 'h': c['home']['team'], 'a': c['away']['team'], 'hs': sc(c['home']), 'as': sc(c['away']), 'goals': goals, 'ro': ro, 'venue': fold(d.get('gameInfo', {}).get('venue', {}).get('fullName') or '')})
    ath = sorted({p['id'] for g in games[:len(evs)] for v in g['ro'].values() for p in v})
    ATH = dict(pmap(lambda i: (i, (lambda a: {k: a.get(k) for k in ('fullName', 'dateOfBirth')})(get(f'https://sports.core.api.espn.com/v2/sports/soccer/leagues/eng.1/athletes/{i}', keep=True))), ath, 10))
    print(f'  {len(ath)} players', flush=True)
    matches = []
    for g in games[:len(evs)]:
        before = [x for x in games if x['date'] < g['date']]
        hid, aid = g['h']['id'], g['a']['id']; hn, an = fold(g['h']['displayName']), fold(g['a']['displayName'])

        def results(tid):
            out = []
            for x in before:
                if tid not in (x['h']['id'], x['a']['id']):
                    continue
                home = x['h']['id'] == tid; me, op = (x['hs'], x['as']) if home else (x['as'], x['hs'])
                out.append({'date': x['day'], 'r': 'W' if me > op else 'D' if me == op else 'L', 'ha': 'home' if home else 'away', 'opp': x['a'] if home else x['h'], 'gf': me, 'ga': op})
            return out
        # league table the day before: points, then goal difference, then goals scored
        tbl = {}
        for x in before:
            for tid, me, op in ((x['h']['id'], x['hs'], x['as']), (x['a']['id'], x['as'], x['hs'])):
                r = tbl.setdefault(tid, [0, 0, 0]); r[0] += 3 if me > op else 1 if me == op else 0; r[1] += me - op; r[2] += me
        order = sorted(tbl, key=lambda t: (-tbl[t][0], -tbl[t][1], -tbl[t][2]))
        pos = lambda t: order.index(t) + 1 if t in tbl else ''
        pts = lambda t: tbl.get(t, [0])[0]
        H, Aw = results(hid), results(aid)
        rec = lambda L: (sum(x['r'] == 'W' for x in L), sum(x['r'] == 'D' for x in L), sum(x['r'] == 'L' for x in L))
        lastr = lambda L, r: ([x['date'] for x in L if x['r'] == r] or [''])[-1]
        goals = {}
        for x in before:
            for ath_id, tid, _ in x['goals']:
                goals.setdefault(ath_id, []).append((x['day'], 'home' if x['h']['id'] == tid else 'away'))
        people = []
        for tid, side in ((hid, 'home'), (aid, 'away')):
            for p in g['ro'].get(tid, []):
                At = ATH.get(p['id'], {}); nm = fold(p['name']); gl = sorted(goals.get(p['id'], [])); full = fold(At.get('fullName') or '')
                people.append({'name': nm, 'role': 'player', 'side': side, 'jersey': int(p['jersey']) if str(p.get('jersey') or '').isdigit() else '', 'born': (At.get('dateOfBirth') or '')[:10], 'gs': len(gl),
                               'lastGoal': gl[-1][0] if gl else '', 'lastHome': ([d for d, s in gl if s == 'home'] or [''])[-1], 'lastAway': ([d for d, s in gl if s == 'away'] or [''])[-1],
                               'aliases': full if full and key(full) != key(nm) else '', 'signed': ''})
        hw, hd, hl = rec(H); aw, ad, al = rec(Aw)
        recs = [{'side': 'home', 'who': hn, 'split': 'season', 'w': hw, 'd': hd, 'l': hl, 'o': '', 'pts': ''}, {'side': 'away', 'who': an, 'split': 'season', 'w': aw, 'd': ad, 'l': al, 'o': '', 'pts': ''},
                dict(zip(('side', 'who', 'split', 'w', 'd', 'l', 'o', 'pts'), ('home', hn, 'at home', *rec([x for x in H if x['ha'] == 'home']), '', ''))),
                dict(zip(('side', 'who', 'split', 'w', 'd', 'l', 'o', 'pts'), ('away', an, 'on the road', *rec([x for x in Aw if x['ha'] == 'away']), '', '')))]
        nums = [x for x in ({'label': f'{hn} league position', 'value': pos(hid)}, {'label': f'{an} league position', 'value': pos(aid)}) if x['value'] != ''] + \
               [{'label': f'{hn} points', 'value': pts(hid)}, {'label': f'{an} points', 'value': pts(aid)}]

        def team(n, L):
            ti = A.team_info('epl', n)
            return {'name': n, 'aliases': ti['aliases'], 'city': ti['city'], 'firstGame': L[0]['date'] if L else g['day'], 'lastWin': lastr(L, 'W'), 'lastLoss': lastr(L, 'L'), 'lastDraw': lastr(L, 'D'),
                    'lastWinVs': '', 'lastLossVs': '', 'lastDrawVs': '', 'lastWinVsVenue': '', 'lastLossVsVenue': ''}
        lt, tz = A.local(A.utc_of(g['date']), 'uk'); tm = lt.strftime('%H:%M')
        venue = g['venue'].removeprefix('The ')
        game = {'sport': 'epl', 'date': g['day'], 'time': tm, 'tz': tz, 'moonOverride': '', 'custom': {'draws': True, 'ptsWin': 3, 'ptsDraw': 1, 'stat': 'goals'},
                'home': team(hn, H), 'away': team(an, Aw), 'phrases': [venue] if venue else [], 'people': people, 'records': recs, 'keyDates': [], 'numbers': nums}
        name = {p['id']: fold(p['name']) for v in g['ro'].values() for p in v}
        sc = [name.get(i) or fold(n) for i, _, n in g['goals']]
        matches.append({'title': f'{hn} vs {an} · {A.dayname(g["day"])}', 'game': game, 'result': {'home': g['hs'], 'away': g['as'], 'scorers': sc}})
    notes = (f'Every Premier League {y}-{str(y + 1)[2:]} match, built from ESPN with only what was known before each match: the table, records and last win/draw/loss dates '
             'from the results before it, the match-day squad (starting XI and substitutes), and every player\'s season league goals and last goal dates before it (own goals not counted). '
             'Coaches and head-to-head dates not filled.')
    return {'format': BT_FORMAT, 'league': f'Premier League {y}-{str(y + 1)[2:]}', 'sport': 'epl', 'notes': notes, 'matches': matches}


def main():
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument('--league', required=True, choices=['nhl', 'epl'])
    ap.add_argument('--season', type=int, required=True, help='first year of the season, 2025 for 2025-26')
    ap.add_argument('--limit', type=int, default=0, help='only the first N games (testing)')
    a = ap.parse_args()
    data = (nhl_season if a.league == 'nhl' else epl_season)(a.season, a.limit)
    # empty fields are left out to keep the file small; the site fills them back in when it loads a season
    for m in data['matches']:
        g = m['game']
        g['people'] = [{k: v for k, v in p.items() if v != ''} for p in g['people']]
        for sd in ('home', 'away'):
            g[sd] = {k: v for k, v in g[sd].items() if v != ''}
        g['records'] = [{k: v for k, v in r.items() if v != ''} for r in g['records']]
    os.makedirs(OUT, exist_ok=True)
    fn = f"{a.league}-{a.season}-{str(a.season + 1)[2:]}{'-test' if a.limit else ''}.json"
    with open(os.path.join(OUT, fn), 'w', encoding='utf8', newline='\n') as f:
        json.dump(data, f, ensure_ascii=False, separators=(',', ':'))
    if not a.limit:
        ip = os.path.join(OUT, 'index.json')
        idx = json.load(open(ip, encoding='utf8')) if os.path.exists(ip) else []
        idx = [x for x in idx if x['file'] != fn] + [{'file': fn, 'name': data['league'], 'sport': data['sport'], 'games': len(data['matches'])}]
        json.dump(sorted(idx, key=lambda x: x['name']), open(ip, 'w', encoding='utf8', newline='\n'), ensure_ascii=False, indent=1)
    print(f"wrote data/seasons/{fn}: {len(data['matches'])} games, {os.path.getsize(os.path.join(OUT, fn)) // 1024} KB")


if __name__ == '__main__':
    main()
