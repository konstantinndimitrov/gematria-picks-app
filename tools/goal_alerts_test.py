"""python tools/goal_alerts_test.py: every NHL goal once, late names, corrections, goals taken back."""
import os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from goal_alerts import nhl_goals

def goal(pid, name, h, a, t, period=1, kind='REG', **more):
    first, last = name.split(' ')
    return {'playerId': pid, 'firstName': {'default': first}, 'lastName': {'default': last}, 'homeScore': h, 'awayScore': a, 'timeInPeriod': t, 'period': period, 'periodDescriptor': {'periodType': kind}, 'teamAbbrev': 'CGY', 'goalsToDate': 11, **more}
def run(goals, seen, stars=()):
    out = nhl_goals({'homeTeam': {'abbrev': 'CGY', 'name': {'default': 'Flames'}}, 'awayTeam': {'abbrev': 'WPG', 'name': {'default': 'Jets'}}, 'goals': goals}, stars, seen)
    seen.update({k: v for k, v, _ in out}); return [t for _, _, t in out]

seen = {}; A = goal(1, 'Matt Coronato', 1, 0, '00:47')
late = {k: v for k, v in A.items() if k not in ('firstName', 'lastName')}
assert run([late], seen) == []                                             # no name yet: wait, don't crash
assert run([A], seen, ['Matt Coronato']) == ['🏒 GOAL! Matt Coronato (Flames)\nFlames 1–0 Jets · period 1, 00:47\nGoal 11 this season\n⭐ Scorer pick']
assert run([{**A, 'timeInPeriod': '00:49'}], seen) == []                   # only the clock changed
B = goal(2, 'Yegor Sharangovich', 1, 0, '00:49')
assert run([B], seen)[0].startswith('✏️ CORRECTION: Yegor Sharangovich (Flames), not Matt Coronato')
assert run([B], seen) == []
C = goal(3, 'Mikael Backlund', 1, 0, '09:10')                              # the first goal was taken back
assert run([C], seen)[0].startswith('🏒 GOAL! Mikael Backlund')
D = [C, goal(3, 'Mikael Backlund', 2, 0, '10:00'), goal(3, 'Mikael Backlund', 3, 0, '02:00', 4, 'OT'), goal(4, 'Shoot Out', 4, 0, '00:00', 5, 'SO')]
t = run(D, seen); assert len(t) == 2 and ': 2 goals' in t[0] and 'HAT TRICK!' in t[1] and 'overtime' in t[1]
print('goal alerts: ok')
