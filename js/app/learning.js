/* ---------- learned weights + projection calibration from the tracker ---------- */
// Rule record: for every graded match, which result each rule type favoured (the one with the most points from it).
// A rule type needs RULE_MIN graded matches; then its hit rate against guessing sets its weight in the decode:
// above guessing it counts more, below it counts less. Small samples are pulled towards x1 and the weight stays 0.5-1.5.
const RULE_MIN = 20, RULE_PULL = 20, RULE_LOW = 0.5, RULE_HIGH = 1.5;
// {home: [rule types], away: [...]} from the rule points of one decode (ties favour nobody)
function favOfRaw(raw, outs) {
  const f = {};
  for (const c of Object.keys(GE.CATS)) {
    const vals = outs.map(o => raw[o]?.[c] || 0), mx = Math.max(...vals);
    if (mx > 0 && vals.filter(v => v === mx).length === 1) (f[outs[vals.indexOf(mx)]] ||= []).push(c);
  }
  return f;
}
const favById = id => (typeof OFFICIAL === 'object' && OFFICIAL[id]?.fav) || (typeof RULE_FAV === 'object' && RULE_FAV[id]) || null;
let FAV_IDS = null; // "date|home|away" -> match id, for picks saved by hand
function favOfPick(p) {
  if (p.raw) return favOfRaw(p.raw, p.outs);
  if (String(p.id).startsWith('seed-')) return favById(String(p.id).slice(5));
  if (!FAV_IDS || FAV_IDS.n !== PRESETS.length) { FAV_IDS = { n: PRESETS.length, m: new Map(PRESETS.map(x => [`${x.game.date}|${x.game.home?.name}|${x.game.away?.name}`, x.id])) }; }
  return favById(FAV_IDS.m.get(`${p.date}|${p.home}|${p.away}`));
}
function ruleStats(rows, st = {}) { // rows: { outs, result, fav }
  for (const p of rows) {
    if (!p.result || !p.fav || !p.outs.includes(p.result)) continue;
    for (const o of p.outs) for (const c of p.fav[o] || []) { st[c] = st[c] || { n: 0, w: 0, base: 0 }; st[c].n++; st[c].base += 1 / p.outs.length; if (o === p.result) st[c].w++; }
  }
  return st;
}
function ruleWeightsOf(st, min = RULE_MIN) {
  const W = {};
  for (const c in st) { const { n, w, base } = st[c], g = base / n; if (n >= min) W[c] = Math.min(RULE_HIGH, Math.max(RULE_LOW, (w + RULE_PULL * g) / (n + RULE_PULL) / g)); }
  return W;
}
function learn(list) { // list: only these picks (Track record by sport); none = every pick, plus the back-test
  const st = {}, bt = !list && S.set.useBt && S.set.bt;
  if (bt?.cats) for (const c in bt.cats) st[c] = { ...bt.cats[c] };
  return ruleStats((list || S.picks).filter(p => p.result && p.outs).map(p => ({ outs: p.outs, result: p.result, fav: favOfPick(p) })), st);
}
// the weights a decode uses: only matches played before its own date, so a result never helps to decode itself.
// official = the frozen picks everybody sees: read from the site's own results, not from this browser's picks
function ruleWeights(before, official) {
  const old = d => !before || String(d) < String(before);
  if (!official) return ruleWeightsOf(ruleStats(S.picks.filter(p => p.result && p.outs && old(p.date)).map(p => ({ outs: p.outs, result: p.result, fav: favOfPick(p) }))));
  return ruleWeightsOf(ruleStats(TRACK_RESULTS.filter(r => old(r.id.slice(-10))).map(r => {
    const fav = favById(r.id), sp = PRESETS.find(p => p.id === r.id)?.game.sport; if (!fav || !sp) return {};
    return { outs: SPORTS[sp]?.draws ? ['home', 'draw', 'away'] : ['home', 'away'], result: r.h > r.a ? 'home' : r.h < r.a ? 'away' : 'draw', fav };
  })));
}
function calibrate() {
  const ps = S.picks.filter(p => p.result && p.z && p.outs.every(o => Number.isFinite(p.z[o])));
  const bt = S.set.useBt && S.set.bt; if (bt?.cal) for (const [o, z, i] of bt.cal) { const outs = o.split(','); if (outs[i]) ps.push({ outs, z: Object.fromEntries(outs.map((k, j) => [k, z[j]])), result: outs[i] }); }
  if (ps.length < 15) { CAL = { T: 2.5, n: ps.length, cal: false }; return; }
  let best = null;
  for (const T of [0.75, 1, 1.5, 2, 2.5, 3, 4, 6, 8, 12, 20, 50]) {
    let nll = 0;
    for (const p of ps) { const ex = p.outs.map(o => Math.exp(p.z[o] / T)), tot = ex.reduce((a, b) => a + b, 0); nll -= Math.log(ex[p.outs.indexOf(p.result)] / tot); }
    if (!best || nll < best.nll) best = { T, nll };
  }
  CAL = { T: best.T, n: ps.length, cal: true, gain: ps.reduce((a, p) => a + Math.log(p.outs.length), 0) - best.nll };
}
