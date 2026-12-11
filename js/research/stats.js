/* ---- statistics ---- */
function erfc(x) { const t = 1 / (1 + 0.5 * Math.abs(x)), y = t * Math.exp(-x * x - 1.26551223 + t * (1.00002368 + t * (0.37409196 + t * (0.09678418 + t * (-0.18628806 + t * (0.27886807 + t * (-1.13520398 + t * (1.48851587 + t * (-0.82215223 + t * 0.17087277))))))))); return x >= 0 ? y : 2 - y; }
function sig(k, ps) { const mu = ps.reduce((a, b) => a + b, 0), v = ps.reduce((a, p) => a + p * (1 - p), 0), z = v ? (k - mu) / Math.sqrt(v) : 0; return { k, n: ps.length, mu, z, p: 0.5 * erfc(z / Math.SQRT2) }; }
function bestT(rows) {
  let best = null;
  for (const T of [0.75, 1, 1.5, 2, 2.5, 3, 4, 6, 8, 12, 20, 50]) {
    let nll = 0; for (const r of rows) { const ex = r.outs.map(o => Math.exp(r.z[o] / T)), tot = ex.reduce((a, b) => a + b, 0); nll -= Math.log(ex[r.outs.indexOf(r.res)] / tot); }
    if (!best || nll < best.nll) best = { T, nll };
  }
  return { T: best.T, gain: rows.reduce((a, r) => a + Math.log(r.outs.length), 0) - best.nll };
}
function btReport(all) {
  const rows = all.filter(r => !r.err && r.res && r.outs.every(o => Number.isFinite(r.z[o])));
  const n = rows.length, cnt = o => rows.filter(r => r.res === o).length;
  const outs = [...new Set(rows.flatMap(r => r.outs))];
  const rate = Object.fromEntries(outs.map(o => [o, n ? cnt(o) / n : 0]));
  const L = rows.filter(r => r.lean), lean = sig(L.filter(r => r.lean === r.res).length, L.map(r => 1 / r.outs.length));
  const leanBase = sig(L.filter(r => r.lean === r.res).length, L.map(r => rate[r.lean]));
  const top = sig(rows.filter(r => r.top === r.res).length, rows.map(r => 1 / r.outs.length));
  const topBase = sig(rows.filter(r => r.top === r.res).length, rows.map(r => rate[r.top]));
  const fav = outs.slice().sort((a, b) => rate[b] - rate[a])[0];
  const byOut = outs.map(o => { const x = L.filter(r => r.lean === o); return { o, n: x.length, w: x.filter(r => r.res === o).length, base: rate[o] }; });
  const byZ = [0, 0.5, 1, 1.5, 2, 2.5].map(t => { const x = rows.filter(r => r.z[r.top] >= t); return { t, ...sig(x.filter(r => r.top === r.res).length, x.map(r => 1 / r.outs.length)), base: sig(x.filter(r => r.top === r.res).length, x.map(r => rate[r.top])) }; });
  const cats = {};
  for (const r of all) {
    if (r.err || !r.res || !r.raw) continue;
    for (const c of Object.keys(GE.CATS)) {
      const v = r.outs.map(o => r.raw[o]?.[c] || 0), mx = Math.max(...v);
      if (mx <= 0 || v.filter(x => x === mx).length > 1) continue;
      const C = cats[c] = cats[c] || { n: 0, w: 0, base: 0, var: 0 }; const p = 1 / r.outs.length;
      C.n++; C.base += p; C.var += p * (1 - p); if (r.outs[v.indexOf(mx)] === r.res) C.w++;
    }
  }
  for (const c in cats) { const C = cats[c]; C.z = C.var ? (C.w - C.base) / Math.sqrt(C.var) : 0; delete C.var; }
  const scoreFreq = {}; for (const r of rows) scoreFreq[r.score] = (scoreFreq[r.score] || 0) + 1;
  const common = Object.entries(scoreFreq).sort((a, b) => b[1] - a[1])[0] || ['–', 0];
  const SP = rows.filter(r => r.scorePick), spHit = SP.filter(r => r.scorePick === r.score).length;
  const SC = rows.filter(r => r.scorer), scHit = SC.filter(r => r.scorers.includes(r.scorer)).length;
  const cand = rows.flatMap(r => r.pz.map(([nm_, z]) => ({ z, hit: r.scorers.includes(nm_) })));
  const candRate = cand.length ? cand.filter(c => c.hit).length / cand.length : 0;
  const pzBy = [-99, 0, 1, 1.5, 2].map(t => { const x = cand.filter(c => c.z >= t); return { t, n: x.length, w: x.filter(c => c.hit).length }; });
  const cal = n >= 15 ? bestT(rows) : null;
  return { n, skipped: all.length - n, rate, fav, lean, leanBase, top, topBase, byOut, byZ, cats, common, sp: { n: SP.length, w: spHit }, sc: { n: SC.length, w: scHit, rate: candRate }, pzBy, cal, ncats: Object.keys(cats).length };
}
