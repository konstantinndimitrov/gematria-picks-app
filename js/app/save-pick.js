/* ---------- save pick / write-up ---------- */
function savePick() {
  if (!R || R.error || !ready()) return toast('Pick both teams first');
  const o = R.outcomes, f = k => Object.fromEntries(R.outs.map(x => [x, k(o[x])]));
  S.picks.unshift({ v: 2, id: Date.now().toString(36), sport: S.game.sport, date: S.game.date, home: nm('home'), away: nm('away'), outs: R.outs, labels: f(x => x.label), scores: f(x => +x.score.toFixed(2)), edges: f(x => +x.edge.toFixed(2)),
    raw: f(x => x.raw), z: f(x => +x.z.toFixed(3)), proj: f(x => +x.proj.toFixed(3)), lean: R.lean, pass: !!R.pass, scorer: R.scorerPick?.name || null, scorePick: R.scorePick?.label || null, chain: CHAIN.data && !CHAIN.busy ? CHAIN.data.best : null, finalScore: '', result: null, scored: null });
  persist(true); renderTracker(); toast('Saved. Mark the result in Tracker after the match');
}
function writeup() {
  const top = R.outcomes[R.ranked[0]];
  const L = [`${R.dateLabel}: ${nm('home')} vs ${nm('away')}`, `${R.weekday} · Moon in ${S.game.moonOverride || R.sky.moon} · Sun in ${R.sky.sun}`, R.lean ? `Strongest connection: ${top.label} (${pc(top.proj)} of the connection strength)` : `Pass: ${(R.passWhy || []).join(', ')}`, R.outs.map(o => `${R.outcomes[o].label} ${pc(R.outcomes[o].proj)}`).join(' · '), ''];
  for (const o of R.outs) { const x = R.outcomes[o]; L.push(`${x.label}: ${pc(x.proj)}, ${sword(x.z)[0].toLowerCase()}`); for (const m of x.matches.slice(0, 6)) { L.push(`• ${m.e.t}`); for (const h of m.sc.hits.slice(0, 3)) L.push(`   ${h.t}${h.chain.length ? ' → ' + h.chain.join(' → ') : ''}`); } L.push(''); }
  if (R.scorePick) L.push(`Score pick: ${R.scorePick.label}`, '');
  if (R.findings.length) { L.push('Key findings:'); for (const f of R.findings.slice(0, 6)) L.push(`• ${f.text}`); L.push(''); }
  if (R.scorerPick) { L.push(`Scorer pick: ${R.scorerPick.name}`); for (const m of R.scorerPick.matches) { L.push(`• ${m.e.t}`); for (const h of m.sc.hits.slice(0, 3)) L.push(`   ${h.t}${h.chain.length ? ' → ' + h.chain.join(' → ') : ''}`); } }
  return L.join('\n');
}
async function copyWriteup() { try { await navigator.clipboard.writeText(writeup()); toast('Write-up copied'); } catch (e) { toast('Copy was blocked by the browser'); } }
