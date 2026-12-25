/* ---------- Special dates and team counts (Decode; display only, never changes the pick) ----------
   Dates: the days, or exact weeks, from the match to the anniversary of a special date (js/data/anchors.js), when that number is
   exactly a team's name or the number of its next win. Counts: all-time wins and losses, days without a new win and wins against
   this opponent, when the number is a famous one, a name in the match or the match day. Every link has a team's own number or name in it. */
function anSpans(md, date) { // [{n, t}] from the last and to the next anniversary; 12 and up
  const G = stD(date), Y = G.getUTCFullYear(), at = y => stD(`${y}-${md}`), a = at(Y) > G ? at(Y - 1) : at(Y), b = at(a.getUTCFullYear() + 1), out = [];
  for (const [d, w] of [[Math.round((G - a) / ST_DAY), 'after'], [Math.round((b - G) / ST_DAY), 'before']]) {
    if (d >= 12) out.push({ n: d, t: `${d} days ${w}` }); if (d % 7 === 0 && d / 7 >= 12) out.push({ n: d / 7, t: `exactly ${d / 7} weeks ${w}` });
  }
  return out;
}
const anSeason = (g, side) => (g.records || []).find(r => r.side === side && r.split === 'season' && r.w !== '' && r.w != null);
const anUS = g => ['nhl', 'nba', 'nfl', 'mlb'].includes(g.sport);
function anHits(g, side, kind, spans) { // the spans that are this team's name ("name") or its next win ("win")
  const r = anSeason(g, side), w = r ? +r.w + 1 : 0, V = ptNames(g[side], anUS(g));
  return spans.filter(s => kind === 'win' ? s.n === w : V.has(s.n));
}
function anName(g, side, n) { // which of the team's names has the value
  const t = g[side], nick = anUS(g) ? String(t.aliases || '').split(',')[0].trim() : '', city = nick && t.name.endsWith(nick) ? t.name.slice(0, -nick.length).trim() : '';
  for (const ph of [t.name, nick, city].filter(Boolean)) for (const k of ['ord', 'rev', 'red', 'rred']) if (GE.gem(ph, k) === n) return `"${ph}" (${cn(k)})`;
  return 'its name';
}
// every special date that lands on a team; dates on the same day of the year are one entry
function anLinks(g, side) {
  const by = new Map(); for (const a of ANCHORS) { const k = a.date.slice(5); by.set(k, [...(by.get(k) || []), a.name]); }
  const out = [];
  for (const [md, names] of by) { const S = anSpans(md, g.date), who = names.join(' and ');
    for (const s of anHits(g, side, 'win', S)) out.push({ n: s.n, w: 1, t: `${cap1(s.t)} the anniversary of ${who}. A win is number ${s.n}` });
    for (const s of anHits(g, side, 'name', S)) out.push({ n: s.n, w: 0, t: `${cap1(s.t)} the anniversary of ${who}. ${anName(g, side, s.n)} = ${s.n}` }); }
  return out.sort((a, b) => b.w - a.w || b.n - a.n);
}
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
  const g = S.game, li = f => ['home', 'away'].map(sd => [sd, f(sd)]).filter(([, L]) => L.length), D = li(sd => [...new Set(anLinks(g, sd).map(x => x.t))].slice(0, 3)), C = li(sd => anCounts(g, sd).slice(0, 4));
  const box = (h, k, X) => X.length ? `<h3 class="pl-h">${h}</h3><ul class="pl-list">${X.map(([sd, L]) => gmLi(k, nm(sd), L, 4)).join('')}</ul>` : '';
  return box('Team counts', 'Count', C) + box('Special dates', 'Date', D);
}

/* ---- the live trial: three dates, each with one kind of link. A date counts only when it lands on one team and not the other ---- */
function anTrialFind(g) {
  if (!g?.home?.name || !g.away?.name || !g.date) return [];
  return ANCHORS.filter(a => a.trial).flatMap(a => { const S = anSpans(a.date.slice(5), g.date), h = anHits(g, 'home', a.trial, S), w = anHits(g, 'away', a.trial, S); return !h.length === !w.length ? [] : [{ a, to: h.length ? 'home' : 'away', s: (h[0] || w[0]) }]; });
}
let AN_TRIAL = null;
function anTrial() { // every date link in finished games after the start; a draw is a miss
  if (AN_TRIAL) return AN_TRIAL; const res = new Map((typeof TRACK_RESULTS !== 'undefined' ? TRACK_RESULTS : []).map(r => [r.id, r])); let n = 0, k = 0;
  for (const p of PRESETS) { const r = res.get(p.id), g = p.game; if (!r || g.date <= ANCHORS_SINCE) continue; for (const x of anTrialFind(g)) { n++; k += x.to === (r.h > r.a ? 'home' : r.h < r.a ? 'away' : ''); } }
  return AN_TRIAL = { n, k };
}
function anchorTrialHTML() {
  const g = S.game, L = anTrialFind(g); if (!L.length) return ''; const T = anTrial(), to = ptSide(L);
  return `<section class="pt" aria-label="Special date"><h2>Special date</h2><p>${to ? `Points to <b style="--c:${OC[to]}">${esc(g[to].name)}</b>` : 'Points both ways'}</p>
    <ul>${L.map(x => `<li><div><span class="sg-n num">${x.s.n}</span><b>${esc(cap1(x.s.t))} the anniversary of ${esc(x.a.name)}</b></div><small>${esc(g[x.to].name)}: ${x.a.trial === 'win' ? `a win is number ${x.s.n}` : `${esc(anName(g, x.to, x.s.n))} = ${x.s.n}`}</small></li>`).join('')}</ul>
    <p>On trial, so it doesn’t change the pick.${T.n ? ` Right in ${T.k} of ${T.n} so far.` : ''}</p></section>`;
}
