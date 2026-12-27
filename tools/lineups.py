#!/usr/bin/env python3
"""Who plays: the lineup part of the NHL and NBA models (tools/strong.py, tools/strong_nba.py). No gematria in it.

Every player carries his own numbers per minute, older games counting less. A team's lineup is the players expected
tonight, weighted by their usual minutes. NHL adds the expected goalie and the team's shots for and against; NBA
leaves out the players on the injury list. tools/train_models.py learns the weights and tests them.

Box scores: github.com/sportsdataverse/sportsdataverse-data (CC-BY 4.0). Injuries: ESPN's public list.
data/lineups-nhl.json, data/lineups-nba.json   what the model knows about each player and team, updated after every game day
data/model-weights.json                        the learned weights
"""
import collections, csv, datetime as D, io, json, os, re, subprocess

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
REL = 'https://github.com/sportsdataverse/sportsdataverse-data/releases/download/'
day = lambda s: D.date.fromisoformat(s).toordinal()
num = lambda v: float(v) if v not in ('', 'NA', '--', None) else 0.0
add = lambda a, b, k=1: [x * k + y for x, y in zip(a, b)]


def fetch(path):
    r = subprocess.run(['curl', '-sfL', '--compressed', '--max-time', '90', path if path.startswith('http') else REL + path], capture_output=True)
    return r.stdout.decode('utf-8') if r.returncode == 0 else ''


def rate_of(x, mins, base, usual):
    """Usual minutes and per-minute numbers, pulled towards an average player until he has played enough."""
    return (x[2] / x[3] if x[3] else usual), [(s + mins * b) / (x[1] + mins) for s, b in zip(x[0], base)]


def team_line(players, mins, base, usual, total):
    v, tot = [0.0] * len(base), 0.0
    for x, p in players:
        m, r = rate_of(x, mins, base, usual); m *= p; tot += m; v = [a + m * b for a, b in zip(v, r)]
    return [a * total / tot for a in v] if tot > total / 4 else [b * total for b in base]


# ---------- NBA ----------
BOX = ['points', 'field_goals_attempted', 'free_throws_attempted', 'three_point_field_goals_made', 'offensive_rebounds', 'defensive_rebounds', 'assists', 'steals', 'blocks', 'turnovers', 'fouls', 'plus_minus']
NBA_BASE = [.376, .36, .09, .05, .044, .137, .104, .031, .02, .055, .083, 0]


def nba_games(text):
    out = {}
    for r in csv.DictReader(io.StringIO(text)):
        if r['home_away'] not in ('home', 'away'): continue
        g = out.setdefault(r['game_id'], dict(id=r['game_id'], y=int(r['season']), type=int(r['season_type']), d=r['game_date'], home=None, away=None))
        if not g[r['home_away']]: g[r['home_away']] = dict(team=r['team_display_name'].replace('Los Angeles Clippers', 'LA Clippers'), score=num(r['team_score']), p=[])
        g[r['home_away']]['p'].append((r['athlete_id'], r['athlete_display_name'], num(r['minutes']), [num(r[k]) for k in BOX], 'COACH' in (r['reason'] or '').upper()))
    return sorted((g for g in out.values() if g['home'] and g['away'] and g['home']['score'] != g['away']['score']), key=lambda g: (g['d'], g['id']))


def nba_learn(st, g):
    d = day(g['d'])
    for w in ('home', 'away'):
        t = g[w]['team']; last = st['last'].setdefault(t, {}); miss = st['miss'].setdefault(t, {})
        for i, _, m, c, coach in g[w]['p']:
            x = st['pl'].setdefault(i, [[0.0] * 12, 0.0, 0.0, 0.0, None]); x[4] = t
            if m > 0: x[0] = add(x[0], c, .98); x[1] = x[1] * .98 + m; x[2] = x[2] * .8 + m; x[3] = x[3] * .8 + 1; last[i] = d
            elif coach and x[3] > 0: x[2] *= .8; x[3] = x[3] * .8 + 1; last.setdefault(i, d)
            else: miss[i] = d


def nba_line(st, t, date, inj):
    """inj: player id -> chance that he plays (0 = out)."""
    d, miss, L = day(date), st['miss'].get(t, {}), []
    for i, dd in st['last'].get(t, {}).items():
        x = st['pl'][i]
        if x[4] == t and x[3] > 0 and (i in inj or d - dd <= 12 or miss.get(i, 0) >= d - 12): L.append((x, inj.get(i, 1.0)))
    return team_line(L, 800, NBA_BASE, 0, 240)


def nba_injuries():
    try: teams = json.loads(fetch('https://site.api.espn.com/apis/site/v2/sports/basketball/nba/injuries'))['injuries']
    except (ValueError, KeyError): return None
    out = {}
    for t in teams:
        for x in t.get('injuries', []):
            i = re.search(r'/id/(\d+)', json.dumps(x.get('athlete', {}).get('links', [])))
            if i: out[i.group(1)] = 0.0 if x.get('status') == 'Out' else .05 if x.get('status') == 'Doubtful' else .55
    return out


# ---------- NHL ----------
NHL_BASE = [.0085, .0145, .085, 0, .04, 0]  # goals, assists, shots, plus-minus, blocks, takeaways minus giveaways, per minute
NAMES = dict(ANA='Anaheim Ducks', ARI='Arizona Coyotes', BOS='Boston Bruins', BUF='Buffalo Sabres', CGY='Calgary Flames', CAR='Carolina Hurricanes', CHI='Chicago Blackhawks', COL='Colorado Avalanche', CBJ='Columbus Blue Jackets', DAL='Dallas Stars', DET='Detroit Red Wings', EDM='Edmonton Oilers', FLA='Florida Panthers', LAK='Los Angeles Kings', MIN='Minnesota Wild', MTL='Montreal Canadiens', NSH='Nashville Predators', NJD='New Jersey Devils', NYI='New York Islanders', NYR='New York Rangers', OTT='Ottawa Senators', PHI='Philadelphia Flyers', PIT='Pittsburgh Penguins', SJS='San Jose Sharks', SEA='Seattle Kraken', STL='St. Louis Blues', TBL='Tampa Bay Lightning', TOR='Toronto Maple Leafs', UTA='Utah Mammoth', VAN='Vancouver Canucks', VGK='Vegas Golden Knights', WSH='Washington Capitals', WPG='Winnipeg Jets')


def clock(t):
    a = (t or '0:0').split(':'); return int(a[0] or 0) + int(a[1]) / 60 if len(a) > 1 else 0.0


def nhl_games(info, skater, goalie):
    out = {}; rows = lambda t: csv.DictReader(io.StringIO(t))
    for r in rows(info):
        if r['game_type'] in ('R', 'P', '2', '3') and r['home_score'] not in ('', 'NA') and r['home_score'] != r['away_score'] and r['game_state'] in ('OFF', 'FINAL'):
            out[r['game_id']] = dict(id=r['game_id'], y=int(r['season'][-4:]), type=2 if r['game_type'] in ('R', '2') else 3, d=r['game_date'], **{w: dict(team=NAMES.get(r[f'{w}_team_abbr'], r[f'{w}_team_abbr']), score=num(r[f'{w}_score']), p=[], k=[]) for w in ('home', 'away')})
    for r in rows(skater):
        if r['game_id'] in out: out[r['game_id']][r['home_away']]['p'].append((r['player_id'], clock(r['toi']), [num(r['goals']), num(r['assists']), num(r['shots_on_goal']), num(r['plus_minus']), num(r['blocked_shots']), num(r['takeaways']) - num(r['giveaways'])]))
    for r in rows(goalie):
        if r['game_id'] in out: out[r['game_id']][r['home_away']]['k'].append((r['player_id'], num(r['shots_against']), num(r['goals_against']), str(r['starter']).lower() == 'true'))
    return sorted((g for g in out.values() if all(g[w]['p'] and g[w]['k'] for w in ('home', 'away'))), key=lambda g: (g['d'], g['id']))


def nhl_learn(st, g):
    shots = {w: sum(p[2][2] for p in g[w]['p']) for w in ('home', 'away')}
    for w, o in (('home', 'away'), ('away', 'home')):
        q = st['team'].setdefault(g[w]['team'], dict(sf=0.0, sa=0.0, n=0.0, starts=[], last=[], d=''))
        q['sf'], q['sa'], q['n'] = q['sf'] * .88 + shots[w], q['sa'] * .88 + shots[o], q['n'] * .88 + 1
        for i, s, ga, start in g[w]['k']:
            x = st['goalie'].setdefault(i, [0.0, 0.0]); x[0] = x[0] * .995 + s - ga - .9 * s; x[1] = x[1] * .995 + s
            if start: q['starts'] = (q['starts'] + [i])[-12:]
        for i, m, c in g[w]['p']:
            x = st['pl'].setdefault(i, [[0.0] * 6, 0.0, 0.0, 0.0]); x[0] = add(x[0], c, .985); x[1] = x[1] * .985 + m; x[2] = x[2] * .9 + m; x[3] = x[3] * .9 + 1
        q['last'], q['d'] = [i for i, *_ in g[w]['p']], g['d']


def nhl_line(st, t, date, yesterday=None):
    """Expected goalie, shot difference and the skaters of the last game. A goalie who started yesterday rarely starts again."""
    q = st['team'].get(t)
    if not q: return [0.0, 0.0] + [b * 300 for b in NHL_BASE]
    if yesterday is None: yesterday = day(q['d']) == day(date) - 1
    go = collections.Counter(); R = q['starts']
    for j, i in enumerate(R): go[i] += .85 ** (len(R) - 1 - j)
    if yesterday and len(set(R)) > 1: go[R[-1]] *= .25
    z = sum(go.values()) or 1; save = sum(v / z * st['goalie'][i][0] / (st['goalie'][i][1] + 1500) * 30 for i, v in go.items())
    return [save, (q['sf'] - q['sa']) / (q['n'] + 6)] + team_line([(st['pl'][i], 1.0) for i in q['last']], 400, NHL_BASE, 12.0, 300)


NEW = dict(nba=lambda: dict(done=[], stamp='', pl={}, last={}, miss={}), nhl=lambda: dict(done=[], stamp='', pl={}, team={}, goalie={}))
LEARN = dict(nba=nba_learn, nhl=nhl_learn)
store = lambda sport: os.path.join(ROOT, 'data', f'lineups-{sport}.json')


def games_of(sport, year):
    if sport == 'nba': return nba_games(fetch(f'espn_nba_player_boxscores/player_box_{year}.csv'))
    T = [fetch(f'nhl_{a}/{b}_{year}.csv') for a, b in (('game_info', 'game_info'), ('skater_boxscores', 'skater_box'), ('goalie_boxscores', 'goalie_box'))]
    return nhl_games(*T) if all(T) else []


def save(sport, st, today):
    """Forget players nobody has seen for over a year, round the rest."""
    r = lambda o: round(o, 3) if isinstance(o, float) else [r(x) for x in o] if isinstance(o, list) else {k: r(v) for k, v in o.items()} if isinstance(o, dict) else o
    if sport == 'nba':
        for k in ('last', 'miss'): st[k] = {t: {i: d for i, d in v.items() if today - d < 400} for t, v in st[k].items()}
        seen = {i for v in st['last'].values() for i in v} | {i for v in st['miss'].values() for i in v}; st['pl'] = {i: x for i, x in st['pl'].items() if i in seen}
    open(store(sport), 'w', encoding='utf-8', newline='\n').write(json.dumps(r(st), ensure_ascii=False, separators=(',', ':')))


def current(sport, year):
    """The stored knowledge plus every new box score. The file with box scores is only asked for when it has changed."""
    st = json.load(open(store(sport), encoding='utf-8')); stamp = fetch(('espn_nba_player_boxscores' if sport == 'nba' else 'nhl_skater_boxscores') + '/timestamp.json').strip()
    if not stamp or stamp == st['stamp']: return st
    done = set(st['done']); games = games_of(sport, year); fresh = [g for g in games if g['id'] not in done]
    if not games: return st
    for g in fresh: LEARN[sport](st, g)
    st['stamp'] = stamp; st['done'] = sorted(g['id'] for g in games); save(sport, st, D.date.today().toordinal())
    print(f'lineups, {sport.upper()}: {len(fresh)} new box scores'); return st
