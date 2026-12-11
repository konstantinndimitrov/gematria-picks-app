/* ---- evaluating a rule or a search over the index ---- */
const RES_OUT = ['home', 'draw', 'away'];
const sMeta = (ix, si) => ix.S[si * 3 + 2], mCat = m => m & 255, mOwn = m => (m >> 8) & 3, mForm = m => (m >> 10) & 15, mCk = m => (m >> 14) & 63, mTwin = m => (m >> 21) & 1;
function sigOK(f, ix, si) {
  const m = sMeta(ix, si);
  if (f.cat !== '' && f.cat != null && mCat(m) !== +f.cat) return false;
  if (f.ck && mCk(m) !== +f.ck) return false;
  if (f.twin && !mTwin(m)) return false;
  return true;
}
function matchQuery(f, s, ix, ci, arr) {
  // arr = C or PC; ci = start index of a 5-tuple
  const si = arr[ci + 2], ei = arr[ci + 1], hop = arr[ci + 3];
  if (hop > (f.hop ?? 1)) return false;
  if (!sigOK(f, ix, si)) return false;
  const e5 = ei * 5;
  if (f.grp !== '' && f.grp != null && ix.E[e5 + 3] !== +f.grp) return false;
  if (f.kind !== '' && f.kind != null && ix.E[e5 + 2] !== +f.kind) return false;
  if (f.num !== '' && f.num != null) { const n = +f.num; if (ix.S[si * 3] !== n && ix.E[e5] !== n) return false; }
  if (f.text && !String(s.labels[ix.S[si * 3 + 1]]).toLowerCase().includes(f.text)) return false;
  return true;
}
function teamRates(s) {
  if (s._tr) return s._tr;
  const t = {}, add = (k, w) => { (t[k] = t[k] || { n: 0, w: 0 }).n++; if (w) t[k].w++; };
  let n = 0, dr = 0;
  for (const r of s.rows || []) { if (r.err || !r.res) continue; n++; if (r.res === 'draw') dr++; add(r.home, r.res === 'home'); add(r.away, r.res === 'away'); }
  return (s._tr = { t, draw: n ? dr / n : 0 });
}
// the fair yardstick: how often that team won that season (or how often draws happened)
function expOf(s, row, pick) { const tr = teamRates(s); if (pick === 'draw') return tr.draw; const x = tr.t[pick === 'home' ? row.home : row.away]; return x?.n ? x.w / x.n : 1 / 3; }
function evalSeason(s, f, wantList) {
  const rate = s.report?.rate || {}, out = { name: s.name, fired: 0, picks: 0, right: 0, ps: [], pg: [], list: [], players: 0, scored: 0, pbase: [] };
  s.idx.forEach((ix, mi) => {
    if (!ix) return; const row = s.rows[mi]; if (!row || row.err) return;
    const outs = ix.outs.split(',');
    if (f.target === 'scorer') {
      const P = ix.P, PC = ix.PC, fired = new Set(), det = new Map();
      for (let ci = 0; ci < PC.length; ci += 5) {
        if (!matchQuery(f, s, ix, ci, PC)) continue;
        if (f.whose && f.whose !== 'any') { const so = mOwn(sMeta(ix, PC[ci + 2])), po = P[PC[ci] * 2 + 1]; if (f.whose === 'own' ? so !== po : (so === 0 || so === po)) continue; }
        fired.add(PC[ci]); if (wantList && !det.has(PC[ci])) det.set(PC[ci], ci);
      }
      const nP = P.length / 2, scorers = new Set(row.scorers);
      for (let pi = 0; pi < nP; pi++) { const sc = scorers.has(s.labels[P[pi * 2]]); out.pbase.push(sc); if (fired.has(pi)) { out.players++; if (sc) out.scored++; if (wantList && out.list.length < 400) out.list.push({ mi, pi, ci: det.get(pi), sc }); } }
      if (fired.size) out.fired++;
      return;
    }
    const C = ix.C, hit = new Map(), det = [];
    for (let ci = 0; ci < C.length; ci += 5) {
      if (!matchQuery(f, s, ix, ci, C)) continue;
      const o = outs[C[ci]];
      if (f.whose && f.whose !== 'any') { const so = mOwn(sMeta(ix, C[ci + 2])), oo = o === 'home' ? 1 : o === 'away' ? 2 : 0; if (!oo) continue; if (f.whose === 'own' ? so !== oo : (so === 0 || so === oo)) continue; }
      hit.set(o, (hit.get(o) || 0) + 1); if (wantList && det.length < 4) det.push(ci);
    }
    if (!hit.size) return;
    out.fired++;
    let pick = null;
    const mx = Math.max(...hit.values()), tops = [...hit].filter(([, c]) => c === mx);
    if (tops.length === 1) { pick = tops[0][0]; out.picks++; out.ps.push(expOf(s, row, pick)); out.pg.push(1 / outs.length); if (pick === row.res) out.right++; }
    if (wantList && out.list.length < 400) out.list.push({ mi, pick, hit: [...hit.keys()], det });
  });
  out.base = sig(out.right, out.ps); out.guess = sig(out.right, out.pg);
  if (f.target === 'scorer') { const br = out.pbase.length ? out.pbase.filter(Boolean).length / out.pbase.length : 0; out.prate = br; out.pz = sig(out.scored, Array(out.players).fill(br)); }
  return out;
}
const ranSeasons = sel => SEAS.filter(s => s.idx && (sel === 'all' || !sel || s.id === sel));
function evalAll(f, sel, wantList) { const per = ranSeasons(sel).map(s => ({ s, r: evalSeason(s, f, wantList) })); return per; }
