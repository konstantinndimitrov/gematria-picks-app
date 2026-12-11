/* ---- loading a season file ---- */
function parseBacktest(o) {
  const list = Array.isArray(o?.matches) ? o.matches : [];
  const ms = [];
  for (const m of list.slice(0, 3000)) {
    const r = m?.result; if (!r || r.home === '' || r.away === '' || !Number.isFinite(+r.home) || !Number.isFinite(+r.away)) continue;
    const game = cleanGame(m.game || {}); if (!game.home.name || !game.away.name) continue;
    ms.push({ title: cleanStr(m.title) || `${game.home.name} vs ${game.away.name} · ${game.date}`, game, result: { home: +r.home, away: +r.away, scorers: cleanList(r.scorers, 40, s => cleanStr(s, 80)).filter(Boolean) } });
  }
  if (!ms.length) throw new Error('No matches with a final score were found in this file.');
  return { name: cleanStr(o.league || o.title, 120) || 'Season', notes: cleanStr(o.notes, 800), matches: ms };
}
const isBacktest = o => o?.format === BT_FORMAT || (Array.isArray(o?.matches) && o.matches.length > 30 && o.matches.every(m => m?.result));
async function loadBacktest(o) {
  let b; try { b = parseBacktest(o); } catch (e) { toast(e.message); return; }
  const old = SEAS.find(s => s.name === b.name);
  const s = { id: old?.id || 's' + Date.now().toString(36), name: b.name, notes: b.notes, matches: b.matches, idx: null, labels: null, report: null, rows: null, at: null };
  SEAS = [s, ...SEAS.filter(x => x !== old)].sort((a, c) => String(c.name).localeCompare(String(a.name)));
  await seasonSave(s);
  RS.tab = 'seasons'; toast(`${b.name}: ${b.matches.length} finished matches added. Press Run to decode them`);
  location.hash = '#research'; showView();
}
