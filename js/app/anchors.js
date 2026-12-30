/* ---------- Team counts (Plot; display only, never changes the pick) ----------
   All-time wins and losses, days without a new win and wins against this opponent, when the number is a famous one,
   a name in the match or the match day. */
const anSeason = (g, side) => (g.records || []).find(r => r.side === side && r.split === 'season' && r.w !== '' && r.w != null);
// counts of a team: each number, the result it needs and what it lands on
function anCounts(g, side) {
  const op = side === 'home' ? 'away' : 'home', me = g[side], ks = storyCiphers(), R0 = (g.records || []).filter(r => r.side === side && (!r.who || r.who === me.name) && r.w !== '' && r.w != null), C = [], num = v => v !== '' && v != null;
  const all = R0.find(r => r.split === 'all-time'), vs = R0.find(r => /^vs .+(all-time|\()/.test(r.split || '')), sea = anSeason(g, side);
  if (all) { C.push([+all.w + 1, `a win is all-time number ${+all.w + 1}`]); if (num(all.l)) C.push([+all.l + 1, `a loss is all-time number ${+all.l + 1}`]); }
  if (vs) C.push([+vs.w + 1, `a win is number ${+vs.w + 1} against ${g[op].name}`]);
  if (sea && num(sea.l)) C.push([+sea.l + 1, `a loss is number ${+sea.l + 1} of the season`]);
  const d = me.lastWin ? Math.round((stD(g.date) - stD(me.lastWin)) / ST_DAY) : 0; if (d >= 12) C.push([d, `${d} days ${all ? `on ${+all.w} all-time wins` : 'without a new win'}`]);
  const day = gmDay(g.date), V = gmVals([...gcTeam(g, side), ...gcTeam(g, op)], ks);
  return C.filter(([n]) => n >= 12).flatMap(([n, t]) => { const h = sgFamous(n) || day.get(n) || (n >= 20 && V.find(v => v.n === n)?.t); return h ? [`${cap1(t)}: ${h}`] : []; });
}
function anchorsHTML() { // Plot, Teams
  const g = S.game, C = ['home', 'away'].map(sd => [sd, anCounts(g, sd).slice(0, 4)]).filter(([, L]) => L.length);
  return C.length ? `<h3 class="pl-h">Team counts</h3><ul class="pl-list">${C.map(([sd, L]) => gmLi('Count', nm(sd), L, 4)).join('')}</ul>` : '';
}
