/* ---- tuning the live picks from a season ---- */
function btApply(s, on) {
  if (on && s?.report) {
    const rows = (s.rows || []).filter(r => !r.err && r.res);
    S.set.bt = { name: s.name, n: s.report.n, at: new Date().toISOString().slice(0, 10), cats: Object.fromEntries(Object.entries(s.report.cats).map(([c, x]) => [c, { n: x.n, w: x.w, base: +x.base.toFixed(3) }])),
      cal: rows.map(r => [r.outs.join(','), r.outs.map(o => r.z[o]), r.outs.indexOf(r.res)]) };
    S.set.useBt = true; toast(`Live picks now use weights tuned on ${s.name}`);
  } else { S.set.useBt = false; toast('Live picks no longer use tuned weights'); }
  persist(); run(); renderResearch();
}
