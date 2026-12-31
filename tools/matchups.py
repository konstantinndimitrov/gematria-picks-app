#!/usr/bin/env python3
"""How often two NHL franchises have met in the regular season, by weekday. For the player decodes: "the 165th matchup", "the 40th on a Wednesday".

    python tools/matchups.py        builds data/matchups.json from the NHL's own schedules, up to the last finished season (run once a summer)

data/matchups.json  {"through": "20252026", "pairs": {"LAK-TOR": [games on a Monday, ..., on a Sunday]}}
Franchises count with every city and name they have had, as in the all-time records.
"""
import collections, datetime as dt, json, os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

OUT = os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), 'data', 'matchups.json')
_T = None
key = lambda a, b: '-'.join(sorted((a, b)))

def meet(h, a, date, games):
    """[number of this matchup, number of it on this weekday]; games = this season's schedule of one of the two teams. None when the table is not up to last season."""
    global _T
    if _T is None: _T = json.load(open(OUT, encoding='utf-8'))
    d = dt.date.fromisoformat(date); y = d.year - (d.month < 8)
    if _T['through'] != f'{y - 1}{y}': print('data/matchups.json is not up to last season: run tools/matchups.py'); return None
    now = [dt.date.fromisoformat(g['gameDate']).weekday() for g in {g['id']: g for g in games}.values()
           if str(g['season']) == f'{y}{y + 1}' and g['gameType'] == 2 and g['gameDate'] < date and {g['homeTeam']['abbrev'], g['awayTeam']['abbrev']} == {h, a}]
    past = _T['pairs'].get(key(h, a), [0] * 7)
    return [sum(past) + len(now) + 1, past[d.weekday()] + now.count(d.weekday()) + 1]

def main():
    from add_games import NHL, get, pmap
    t0 = dt.date.today(); y0 = t0.year - (t0.month < 8); SEASON = f"{y0}{y0 + 1}"
    last = f'{int(SEASON[:4]) - 1}{SEASON[:4]}'
    tot = get('https://records.nhl.com/site/api/franchise-team-totals?cayenneExp=gameTypeId=2%20and%20activeFranchise=1')['data']
    fr = {r['triCode']: r['franchiseId'] for r in tot}; now = {r['franchiseId']: r['triCode'] for r in tot if r.get('lastSeasonId') is None}
    jobs = [(r['triCode'], f'{y}{y + 1}') for r in tot for y in range(int(str(r['firstSeasonId'])[:4]), min(int(str(r.get('lastSeasonId') or last)[:4]), int(last[:4])) + 1) if y != 2004]
    print(len(jobs), 'team seasons', flush=True)
    seen, unknown = {}, collections.Counter()
    for gs in pmap(lambda j: get(f'{NHL}/club-schedule-season/{j[0]}/{j[1]}', keep=True)['games'], jobs, 5):
        for g in gs:
            if g['gameType'] == 2 and g['gameState'] in ('OFF', 'FINAL'): seen[g['id']] = (g['gameDate'], g['homeTeam']['abbrev'], g['awayTeam']['abbrev'])
    pairs, n = {}, collections.Counter()
    for d, h, a in seen.values():
        for t in (h, a):
            if t in fr: n[fr[t]] += 1
            else: unknown[t] += 1
        if h in fr and a in fr: pairs.setdefault(key(now[fr[h]], now[fr[a]]), [0] * 7)[dt.date.fromisoformat(d).weekday()] += 1
    want = collections.Counter()  # the published totals include this season
    for r in tot: want[r['franchiseId']] += r['gamesPlayed']
    for t in now.values(): n[fr[t]] += sum(g['gameType'] == 2 and g['gameState'] in ('OFF', 'FINAL') for g in get(f'{NHL}/club-schedule-season/{t}/{SEASON}')['games'])
    off = {now[f]: n[f] - want[f] for f in now if n[f] != want[f]}
    print(len(seen), 'games,', len(pairs), 'pairs; teams that no longer exist:', dict(unknown), "; franchises whose game total differs from the NHL's own:", off or 'none')
    json.dump({'through': last, 'pairs': dict(sorted(pairs.items()))}, open(OUT, 'w', encoding='utf-8', newline='\n'), separators=(',', ':'))

if __name__ == '__main__': main()
