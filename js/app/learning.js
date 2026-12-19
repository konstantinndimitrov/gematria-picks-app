/* ---------- learned weights + projection calibration from the tracker ---------- */
function learn(list) { // list: only these picks (Track record by sport); none = every pick, plus the back-test
  const st = {}, bt = !list && S.set.useBt && S.set.bt;
  if (bt?.cats) for (const c in bt.cats) st[c] = { ...bt.cats[c] };
  for (const p of (list || S.picks)) {
    if (!p.result || !p.raw) continue;
    for (const c of Object.keys(GE.CATS)) {
      const vals = p.outs.map(o => p.raw[o]?.[c] || 0), mx = Math.max(...vals);
      if (mx <= 0 || vals.filter(v => v === mx).length > 1) continue;
      st[c] = st[c] || { n: 0, w: 0, base: 0 }; st[c].n++; st[c].base += 1 / p.outs.length; if (p.outs[vals.indexOf(mx)] === p.result) st[c].w++;
    }
  }
  LW = {}; for (const c in st) LW[c] = Math.min(2, Math.max(0.25, (st[c].w + 3) / (st[c].base + 3)));
  return st;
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
