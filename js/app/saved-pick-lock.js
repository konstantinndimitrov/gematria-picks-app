/* ---------- Finished games keep their pick ----------
   Once a game has started, every page shows the pick saved before kickoff: yours if this browser made one in time, else the
   official one. The links are still read with today's rules; R.now keeps today's own percentages for the tools menu. */
function savedPick(p) {
  if (!p || !(todayKick(p) <= Date.now())) return null;
  const M = typeof MY === 'object' ? MY[p.id] : null, O = typeof OFFICIAL === 'object' ? OFFICIAL[p.id] : null;
  if (M?.proj && !M.late) return { ...M, gap: M.gap ?? S.set.drawGap ?? 10 };
  return O?.proj ? { ...O, gap: O.gap ?? 10 } : null;
}
const savedFor = g => savedPick(allPresets().find(p => p.game?.date === g.date && p.game.home?.name === g.home?.name && p.game.away?.name === g.away?.name));
function lockR(X, g) { // the decode of g with its saved pick in place of a new one
  const v = X && !X.error && X.outs ? savedFor(g) : null; if (!v || !X.outs.every(o => v.proj[o] != null)) return X;
  const outcomes = {}; for (const o of X.outs) outcomes[o] = { ...X.outcomes[o], proj: v.proj[o], z: v.z?.[o] ?? X.outcomes[o].z };
  const top = pickTop(v, 10), ranked = [top, ...X.outs.filter(o => o !== top).sort((a, b) => v.proj[b] - v.proj[a])];
  const gap = ranked.length > 1 ? (v.proj[top] - v.proj[ranked[1]]) * 100 : 0, lean = v.lean || null;
  const odds = pickOdds(g), long = lean && odds ? X.outs.find(o => o !== lean && v.proj[o] > v.proj[lean] && odds[o] >= GE.LONG_ODDS) || null : null;
  const moved = long || (lean && v.pass === false && g.sport === 'nhl' ? X.outs.find(o => o !== lean && v.proj[o] > v.proj[lean]) || null : null); // the pick went to the rested team, to the patterns' side or away from a long shot
  const y = GE.playedYesterday(g), tired = !long && moved && y[moved] && !y[lean] ? moved : null;
  const doubts = long ? [GE.longText(g, long, lean, odds)] : tired ? [`${g[tired].name} played yesterday, so the pick goes to the rested team`] : moved ? [`the patterns point to ${g[lean].name}, so the pick goes there`] : lean ? [] : [gap < 10 ? 'share lead under 10 points' : 'it did not pass every check before kickoff']; // saved as a Pass before 27 Dec 2026: stays one
  return { ...X, outcomes, ranked, gap, lean, clear: null, tired, long, moved, pass: !lean, doubts, saved: true, now: X,
    scorePick: v.scorePick ? (X.scoresAll || []).find(s => s.label === v.scorePick) || { label: v.scorePick } : null,
    scorerPick: v.scorer ? (X.scorers || []).find(s => s.name === v.scorer) || null : null };
}
const decNow = () => R?.now || R;
