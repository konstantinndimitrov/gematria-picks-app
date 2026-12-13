/* ---------- storage ---------- */
function migrate(p) {
  if (p.v === 2) return p;
  const m = { A: 'home', B: 'away' };
  return { v: 2, id: p.id, sport: 'mlb', date: p.date, home: p.a, away: p.b, outs: ['home', 'away'], labels: { home: `${p.a} win`, away: `${p.b} win` },
    scores: { home: p.sa, away: p.sb }, edges: { home: p.sa, away: p.sb }, lean: m[p.lean] || null, raw: { home: p.ca || {}, away: p.cb || {} }, scorer: null, result: m[p.result] || null, scored: null };
}
const loadGame = g => { const b = blank(g.sport || 'epl'); return { ...b, ...g, home: { ...b.home, ...g.home }, away: { ...b.away, ...g.away } }; };
let col = null, saveT = null, pickChain = Promise.resolve();
const LS = 'gematria-picks-v2';
try {
  const raw = localStorage.getItem(LS);
  const rawSet = localStorage.getItem(LS + '-set');
  if (raw) { const o = JSON.parse(raw); if (o.game?.sport) S.game = loadGame(o.game); if (o.set) S.set = { ...clone(DEF_SET), ...o.set }; if (o.dc) S.dc = { ...clone(DEF_DC), ...o.dc }; if (Array.isArray(o.picks)) S.picks = o.picks.map(migrate); }
  else { const old = JSON.parse(localStorage.getItem('gematria-picks-v1') || '{}'); if (Array.isArray(old.picks)) S.picks = old.picks.map(migrate); }
  // settings and library live in their own key too, so they survive even if the larger save fails
  if (rawSet) { const st = JSON.parse(rawSet); if (st && typeof st === 'object') S.set = { ...clone(DEF_SET), ...st }; }
} catch (e) {}
let saveWarned = false;
function persist(withPicks) {
  let ok = true;
  try { localStorage.setItem(LS + '-set', JSON.stringify(S.set)); } catch (e) { ok = false; }
  try { const { imported, ...rest } = S; localStorage.setItem(LS, JSON.stringify(rest)); } catch (e) { ok = false; }
  if (!ok && !saveWarned && typeof toast === 'function') { saveWarned = true; toast('Could not save in this browser. Download a backup in Settings.'); }
  if (!col) return;
  clearTimeout(saveT);
  saveT = setTimeout(() => { col.doc('state2').set({ game: S.game, set: S.set, dc: S.dc }).catch(() => {}); }, 1200);
  if (withPicks) pickChain = pickChain.then(() => col.doc('picks').set({ list: S.picks })).catch(e => { if (e && e.code === 'quota_exceeded') toast('Tracker storage is full'); });
}
// save whatever is pending when the page is closed or hidden
addEventListener('pagehide', () => { if (dirty) persist(); });
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden' && dirty) persist(); });
// claude.ai only: shared presets and this account's saved state
BOOT.push(async () => {
  try {
    if (!window.claude?.use) return;
    const [db, user] = await Promise.all([claude.use('db'), claude.use('user')]);
    if (db) {
      try {
        const ps = await db.collection('presets').get();
        PRESETS = ps.docs.map(d => ({ id: d.id, ...clone(d.data()) })).filter(p => p.game && p.title).sort((a, b) => String(b.game.date).localeCompare(String(a.game.date)));
      } catch (e) {}
    }
    const id = user && await user.id();
    if (!db || !id) { if (PRESETS.length && !S.game.home.name) { S.game = loadGame(clone(PRESETS[0].game)); whyTab = null; } renderAllViews(); return; }
    col = db.collection('data/users/' + id);
    const [st, pk] = await Promise.all([col.doc('state2').get(), col.doc('picks').get()]);
    if (st.exists && !dirty) { const d = clone(st.data()); if (d.game?.sport) S.game = loadGame(d.game); if (d.set) S.set = { ...clone(DEF_SET), ...d.set }; if (d.dc) S.dc = { ...clone(DEF_DC), ...d.dc }; }
    try { const im = await col.doc('imports').get(); if (im.exists) { const remote = clone(im.data().list || []); S.imported = [...(S.imported || []), ...remote.filter(r => !(S.imported || []).some(x => x.id === r.id))].slice(0, 30); } } catch (e) {}
    if (PRESETS.length && !S.game.home.name) { S.game = loadGame(clone(PRESETS[0].game)); whyTab = null; }
    if (pk.exists) { const remote = clone(pk.data().list || []).map(migrate); const ids = new Set(remote.map(p => p.id)); S.picks = remote.concat(S.picks.filter(p => !ids.has(p.id))); }
    seedTrack();
    $('storeNote').textContent = 'Saved to your account on every device. Save a pick before kickoff, then tap the result afterwards.';
    renderAllViews();
  } catch (e) {}
});
