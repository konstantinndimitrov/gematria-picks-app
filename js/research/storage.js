/* ---- storage: IndexedDB, falling back to memory for this visit ---- */
const IDB = (() => {
  let dbp = null;
  const open = () => dbp || (dbp = new Promise((res, rej) => { try { const r = indexedDB.open('gematria-research', 1); r.onupgradeneeded = () => r.result.createObjectStore('seasons', { keyPath: 'id' }); r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error); } catch (e) { rej(e); } }));
  const run = async (mode, fn) => { const db = await open(); return new Promise((res, rej) => { const t = db.transaction('seasons', mode), q = fn(t.objectStore('seasons')); t.oncomplete = () => res(q && 'result' in q ? q.result : undefined); t.onerror = () => rej(t.error); t.onabort = () => rej(t.error); }); };
  return { put: v => run('readwrite', s => s.put(v)), del: id => run('readwrite', s => s.delete(id)), all: () => run('readonly', s => s.getAll()) };
})();
let idbOK = true;
async function seasonsLoad() {
  try { const all = await IDB.all(); for (const s of all || []) if (s.idx && s.idx.some(ix => ix && ix.v !== 2)) { s.idx = null; s.report = null; } SEAS = (all || []).sort((a, b) => String(b.name).localeCompare(String(a.name))); } catch (e) { idbOK = false; }
  try { localStorage.removeItem(LS + '-bt'); } catch (e) {}
  if (view === 'research') renderResearch(); if (view === 'prediction') renderPrediction();
}
async function seasonSave(s) { try { await IDB.put(s); } catch (e) { if (idbOK) { idbOK = false; toast('This browser would not save seasons. They will stay until you close the page.'); } } }
