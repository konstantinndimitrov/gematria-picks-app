/* ---------- the same number again and again (NHL player page, display only) ----------
   One number that a player can reach tonight with a goal or a point, that is also an exact day count or the matchup number,
   and that comes back at least once more: his shirt, a game number, his name, a team name. Nothing here changes a ranking.
   sameNumbers(game, player, engine, season start) -> [{ n, items: [text] }], the number that comes back most first */
function playerReach(g, p) { // what he can reach tonight: [number, text, kind]
  const t = p.tot, has = v => v !== '' && v != null, me = g[p.side].name, nick = nickOf(g[p.side]), opp = nickOf(g[p.side === 'home' ? 'away' : 'home']), at = p.side === 'home' ? 'home' : 'road', L = [];
  const add = (v, f, kind) => { if (has(v)) L.push([+v + 1, f(ordTh(+v + 1)), kind]); }, moved = t && t.gpT < +p.cg; // his team's numbers only when he has played for another one
  add(p.gs, n => `${n} goal this season`, 'goal'); add(p.ga, n => `${n} career goal`, 'goal'); if (moved) add(t.gT, n => `${n} goal for the ${nick}`, 'goal');
  add(p.gaHR, n => `${n} career ${at} goal`, 'goal'); add(p.gaVs, n => `${n} career goal vs the ${opp}`, 'goal');
  if (t) { add(t.pts, n => `${n} point this season`, 'point'); add(t.ptsC, n => `${n} career point`, 'point'); if (moved) add(t.ptsT, n => `${n} point for the ${nick}`, 'point'); }
  add(p.gp, n => `${n} game this season`, 'game'); add(p.cg, n => `${n} career game`, 'game'); if (moved) add(t.gpT, n => `${n} game for the ${nick}`, 'game');
  return L;
}
const ordTh = n => n + (n % 100 > 10 && n % 100 < 14 ? 'th' : ['th', 'st', 'nd', 'rd'][n % 10] || 'th');
const nickOf = t => String(t.aliases || '').split(',')[0].trim() || t.name;
function playerDays(g, p, start) { // exact day counts to the match, and the matchup numbers
  const D = s => Date.parse(s + 'T00:00Z') / 864e5, day = D(g.date), L = [], add = (n, t) => { if (Number.isInteger(n) && n > 0) L.push([n, t, 'day']); };
  const since = (d, t) => { if (d) add(day - D(d), `${(day - D(d)).toLocaleString('en-US')} days since ${t}`); };
  since(start, 'the season started'); if (g.seasonEnd) add(D(g.seasonEnd) - day, `${D(g.seasonEnd) - day} days before the season ends`);
  since(p.lastGoal, 'his last goal'); since(p.careerDebut, 'his NHL debut'); since(p.careerFirstGoal, 'his first NHL goal');
  if (/^\d{4}-/.test(p.born || '')) {
    const y = +g.date.slice(0, 4), b = [y - 1, y, y + 1].map(k => D(k + p.born.slice(4))).filter(Number.isFinite), last = b.filter(x => x < day).pop(), next = b.find(x => x > day);
    if (last) add(day - last, `${day - last} days after his birthday`); if (next) add(next - day, `${next - day} days before his birthday`);
  }
  if (g.meet) { add(g.meet[0], `${ordTh(g.meet[0])} matchup of these teams`); add(g.meet[1], `their ${ordTh(g.meet[1])} matchup on this weekday`); }
  return L;
}
function sameNumbers(g, p, E, start) {
  if (g.sport !== 'nhl' || p.role !== 'player' || p.gaHR == null) return [];
  const opp = g[p.side === 'home' ? 'away' : 'home'], sur = E.nameForms(p.name).find(f => f.form === 'surname')?.t || p.name;
  const words = [['me', [p.name, sur, `${p.name} Goal`, `${sur} Goal`]], ['team', [g[p.side].name, nickOf(g[p.side])]], ['opp', [opp.name, nickOf(opp)]], ['goal', ['Goal']]];
  const all = [...playerReach(g, p), ...playerDays(g, p, start)]; if (p.jersey) all.push([+p.jersey, `he wears #${p.jersey}`, 'shirt']);
  for (const [k, W] of words) for (const w of new Set(W)) for (const c of ['ord', 'red', 'rev', 'rred']) all.push([E.gem(w, c), `${w} = ${E.gem(w, c)}`, 'w-' + k]);
  const by = new Map();
  for (const [n, t, kind] of all) { if (n < 10) continue; const x = by.get(n) || by.set(n, { n, items: [], kinds: new Set() }).get(n); // small numbers match too easily
    if (kind !== 'day' && x.kinds.has(kind)) continue; /* his 21st point this season and for his team is one point, not two */ x.kinds.add(kind); if (!x.items.includes(t)) x.items.push(t); }
  return [...by.values()].filter(x => x.items.length > 2 && x.kinds.has('day') && (x.kinds.has('goal') || x.kinds.has('point'))).sort((a, b) => b.items.length - a.items.length || b.n - a.n).map(({ n, items }) => ({ n, items }));
}
