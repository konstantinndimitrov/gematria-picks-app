/* ---- running a season: prediction rows + a compact index of every connection ---- */
function cfgFor(g) {
  const p = SPORTS[g.sport];
  return g.sport === 'other' || !p ? { draws: !!g.custom?.draws, otl: false, ptsWin: +g.custom?.ptsWin || 0, ptsDraw: +g.custom?.ptsDraw || 0, stat: g.custom?.stat ?? 'goals', scoreCfg: { max: 5, maxTotal: 7 } } : p;
}
function btSettings(g, trials, tuned, starts) {
  const c = cfgFor(g), st = S.set;
  return { ...st, patSide: ptLead(g), library: libUsed(st), bt: null, themes: [...SYMBOLS, ...(st.myThemes || [])], seasonStarts: [...((st.seasonStarts || {})[g.sport] || []), ...(starts || [])], draws: c.draws, otl: !!c.otl, ptsWin: c.ptsWin, ptsDraw: c.ptsDraw, ptsOtl: c.ptsOtl || 0, ptsTie: c.ptsTie || 0, stat: c.stat, scoreCfg: c.scoreCfg || null, learned: tuned ? ruleWeights(g.date) : {}, temp: tuned ? CAL.T : 2.5, trials,
    events: st.useEvents ? (st.events || []).filter(e => e.on !== false && (st.evGroups || {})[e.group] !== false) : [] };
}
function btRow(m, R) {
  const r = m.result, outs = R.outs;
  const res = r.home === r.away ? (outs.includes('draw') ? 'draw' : null) : r.home > r.away ? 'home' : 'away';
  const f = k => Object.fromEntries(outs.map(o => [o, k(R.outcomes[o])]));
  const sp = R.scorePick;
  return { title: m.title, date: m.game.date, home: m.game.home.name, away: m.game.away.name, outs, res, lean: R.lean, top: R.ranked[0], z: f(x => +x.z.toFixed(3)), proj: f(x => +x.proj.toFixed(3)), raw: f(x => x.raw),
    score: `${r.home}-${r.away}`, scorePick: sp ? (Number.isFinite(sp.h) ? `${sp.h}-${sp.a}` : String(sp.label).replace(/\s/g, '')) : null,
    scorer: R.scorerPick?.name || null, scorers: r.scorers, pz: (R.scorers || []).map(s => [s.name, +(+s.z || 0).toFixed(2)]) };
}
const CATK = () => Object.keys(GE.CATS), CKK = () => Object.keys(GE.CIPHERS);
function sigLabel(b) {
  let t = String(b.t).replace(/\s*\([^()]*→[^()]*\)/g, '');
  if (b.ck) t = t.replace(/ = -?\d+ \(/, ' (');
  else if (b.form) t = t.replace(/^(?:exactly )?\d+ (?:full )?[a-z]+(?:, \d+ [a-z]+)*\s+/i, '');
  return t;
}
function sigText(n, label, form, ck) { return form ? `${n} (${FORMN[FORMS[form - 1]] || ''}) ${label}` : ck ? label.replace(/" \(/, `" = ${n} (`) : label; }
function entryGroup(split, player) {
  if (player) return /^vs /i.test(split) ? 'pvs' : /home|road|away/i.test(split) ? 'pvenue' : /season/i.test(split) ? 'pseason' : 'pother';
  return split === 'season' ? 'season' : /^(at home|on the road)$/.test(split) ? 'venue' : /^on \w+days/.test(split) ? 'weekday' : /^vs /.test(split) ? 'h2h' : /^with /.test(split) ? 'coach' : 'other';
}
function idxMatch(R, g, L) {
  const lab = s => { let i = L.m.get(s); if (i === undefined) { i = L.a.length; L.a.push(s); L.m.set(s, i); } return i; };
  const catI = Object.fromEntries(CATK().map((k, i) => [k, i])), ckI = Object.fromEntries(CKK().map((k, i) => [k, i + 1])), formI = Object.fromEntries(FORMS.map((k, i) => [k, i + 1]));
  const tw = new Map(); for (const b of R.base) if (b.ck && b.ph) { const k = b.ph + '|' + b.n; if (!tw.has(k)) tw.set(k, new Set()); tw.get(k).add(b.ck); }
  const baseBy = new Map(); for (const b of R.base) if (!baseBy.has(b.t)) baseBy.set(b.t, b);
  const sideOf = new Map(); for (const r of g.records || []) sideOf.set(r.who, r.side); sideOf.set(g.home.name, 'home'); sideOf.set(g.away.name, 'away');
  const own = o => o === 'home' ? 1 : o === 'away' ? 2 : 0;
  const S = [], sM = new Map(), E = [], eM = new Map(), C = [], P = [], PC = [];
  const sid = h => { let i = sM.get(h.t); if (i !== undefined) return i; const b = baseBy.get(h.t) || h; i = S.length / 3; sM.set(h.t, i);
    const twin = b.ck && b.ph && (tw.get(b.ph + '|' + b.n)?.size || 0) > 1 ? 1 : 0;
    S.push(b.n, lab(sigLabel(b)), (catI[b.cat] ?? 255) | own(b.owner) << 8 | (formI[b.form] || 0) << 10 | (ckI[b.ck] || 0) << 14 | (b.person ? 1 : 0) << 20 | twin << 21); return i; };
  const eid = (e, side, player) => { const k = (player ? 'P:' : '') + e.key; let i = eM.get(k); if (i !== undefined) return i; i = E.length / 5; eM.set(k, i);
    let label, kind = 0, grp;
    if (player) { label = String(e.t).replace(/\d+/g, '#'); grp = entryGroup(e.kind || '', true); kind = 8; }
    else { const m = /^(.*?) \((.*)\) can /.exec(e.t) || /^(.*?) \(([^)]*)\)/.exec(e.t) || [null, '', '']; const kd = String(e.key).split('|')[1] || ''; kind = Math.max(0, KINDS.indexOf(kd)); grp = entryGroup(m[2], false);
      side = sideOf.get(m[1]) || side; label = `${m[1]} (${m[2]}) ${KINDN[KINDS[kind]] || ''}`; }
    E.push(e.n, lab(label), kind, GRPI[grp] ?? 5, own(side)); return i; };
  R.outs.forEach((o, oi) => { for (const m of R.outcomes[o].matches) { const ei = eid(m.e, null, false); for (const h of m.sc.hits) C.push(oi, ei, sid(h), h.hop || 0, h.hop ? lab(h.chain.join(' → ')) : -1); } });
  (R.scorers || []).forEach((p, pi) => { P.push(lab(p.name), own(p.side)); for (const m of p.matches || []) { const ei = eid(m.e, p.side, true); for (const h of m.sc.hits) PC.push(pi, ei, sid(h), h.hop || 0, h.hop ? lab(h.chain.join(' → ')) : -1); } });
  const small = arr => arr.every(v => v >= -1 && v < 65535) ? Uint16Array.from(arr, v => v < 0 ? 65535 : v) : Int32Array.from(arr);
  return { v: 2, outs: R.outs.join(','), S: Int32Array.from(S), E: Int32Array.from(E), C: small(C), P: small(P), PC: small(PC) };
}
let RUN = null;
function seasonRun(s) {
  if (RUN || !s?.matches?.length) return;
  const trials = Math.max(50, Math.min(300, +RS.trials || 300)), tuned = !!RS.tuned;
  RUN = { s, i: 0, rows: [], idx: [], L: { a: [], m: new Map() }, trials, tuned, chain: !!RS.chain, t0: performance.now(), cancel: false };
  const first = new Map(); let open = '';
  for (const m of s.matches) { const dt = m.game.date; if (!open || dt < open) open = dt; for (const sd of ['home', 'away']) { const n = m.game[sd].name; if (!first.has(n) || dt < first.get(n)) first.set(n, dt); } }
  const games = new Map(); for (const m of s.matches) for (const [sd, os] of [['home', 'away'], ['away', 'home']]) { const n = m.game[sd].name; if (!games.has(n)) games.set(n, []); games.get(n).push({ date: m.game.date, opp: m.game[os].name, venue: sd }); }
  for (const l of games.values()) l.sort((a, b) => a.date.localeCompare(b.date));
  const nextOf = (n, dt, own) => own?.date ? own : (games.get(n) || []).find(x => x.date > dt) || {};
  const withFirst = g => ({ ...g, home: { ...g.home, firstGame: g.home.firstGame || first.get(g.home.name) || '', next: nextOf(g.home.name, g.date, g.home.next) }, away: { ...g.away, firstGame: g.away.firstGame || first.get(g.away.name) || '', next: nextOf(g.away.name, g.date, g.away.next) } });
  renderResearch();
  const step = () => {
    if (!RUN) return;
    if (RUN.cancel) { RUN = null; renderResearch(); return; }
    const end = performance.now() + 50;
    while (RUN.i < s.matches.length && performance.now() < end) {
      const m = s.matches[RUN.i++];
      try { const g = withFirst(m.game), st0 = btSettings(g, trials, tuned, open ? [open] : []), R = GE.analyze(g, st0), row = btRow(m, R);
        if (RUN.chain) { const cst = { ...st0, trials: 60 }, c = cfgFor(g), find = (dt, a, b) => s.matches.find(x => x.game.date === dt && [x.game.home.name, x.game.away.name].includes(a) && (!b || [x.game.home.name, x.game.away.name].includes(b)))?.game || null;
          const out = ['home', 'away'].filter(sd => g[sd].next?.date).map(sd => chainSide(g, R, sd, cst, c, find(g[sd].next.date, g[sd].name, g[sd].next.opp), find(g.date, g[sd].next.opp)));
          if (out.length) row.chain = chainVerdict(R, out).best; }
        RUN.rows.push(row); RUN.idx.push(idxMatch(R, g, RUN.L)); }
      catch (e) { RUN.rows.push({ err: true, title: m.title }); RUN.idx.push(null); }
    }
    runProgress();
    if (RUN.i < s.matches.length) setTimeout(step, 0);
    else {
      const r = RUN; RUN = null;
      s.report = btReport(r.rows); s.rows = r.rows.map(({ raw, ...x }) => x); s.idx = r.idx; s.labels = r.L.a; s.at = new Date().toISOString().slice(0, 10); s.trials = trials; s.tuned = tuned;
      delete s._L; seasonSave(s); renderResearch(); toast(`${s.name} decoded`);
    }
  };
  setTimeout(step, 40);
}
function runProgress() {
  const bar = $('rsBar'), txt = $('rsTxt'); if (!bar || !RUN) return;
  const n = RUN.s.matches.length, k = RUN.i / n, el = (performance.now() - RUN.t0) / 1000, left = RUN.i ? el / RUN.i * (n - RUN.i) : 0;
  bar.style.setProperty('--p', k.toFixed(3));
  txt.textContent = `${RUN.i} of ${n} matches${RUN.i > 3 ? ` · about ${left > 90 ? Math.round(left / 60) + ' min' : Math.max(1, Math.round(left)) + ' s'} left` : ''}`;
}
