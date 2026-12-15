/* ---------- match files: import ---------- */
// Format: { "format": "gematria-picks-match", "version": 1, "matches": [ { "title": "...", "game": { ...match setup... }, "sources": [...], "notes": "..." } ] }
// Also accepted: a single { "title", "game" } object, or a bare game object with home/away.
const FILE_FORMAT = 'gematria-picks-match';
const TEAM_DATES = ['firstGame', 'lastWin', 'lastLoss', 'lastDraw', 'lastWinVenue', 'lastLossVenue', 'lastDrawVenue', 'lastWinVs', 'lastLossVs', 'lastDrawVs', 'lastWinVsVenue', 'lastLossVsVenue'];
const cleanStr = (v, n = 200) => v == null ? '' : String(v).slice(0, n).trim();
const cleanNum = v => v === '' || v == null || Number.isNaN(+v) ? '' : +v;
const cleanDate = v => /^\d{4}-\d{2}-\d{2}$/.test(String(v || '')) ? String(v) : '';
const cleanList = (a, max, f) => Array.isArray(a) ? a.slice(0, max).map(f) : [];
function cleanGame(raw) {
  const g = raw || {}, sport = SPORTS[g.sport] ? g.sport : 'other', b = blank(sport);
  const team = t => ({ name: cleanStr(t?.name), aliases: cleanStr(t?.aliases), city: cleanStr(t?.city), ...Object.fromEntries(TEAM_DATES.map(k => [k, cleanDate(t?.[k])])), next: { opp: cleanStr(t?.next?.opp), date: cleanDate(t?.next?.date), venue: t?.next?.venue === 'away' ? 'away' : 'home' } });
  const side = v => v === 'away' ? 'away' : 'home';
  return { ...b, sport, date: cleanDate(g.date) || b.date, time: /^\d{1,2}:\d{2}$/.test(g.time || '') ? g.time : b.time, tz: cleanNum(g.tz) === '' ? b.tz : +g.tz,
    moonOverride: GE.SIGNS.includes(g.moonOverride) ? g.moonOverride : '',
    custom: { draws: !!g.custom?.draws, ptsWin: cleanNum(g.custom?.ptsWin) || 0, ptsDraw: cleanNum(g.custom?.ptsDraw) || 0, stat: cleanStr(g.custom?.stat ?? 'goals', 30), league: cleanStr(g.custom?.league ?? '', 60) },
    home: team(g.home), away: team(g.away),
    phrases: cleanList(g.phrases, 60, p => cleanStr(p)),
    people: cleanList(g.people, 80, p => ({ name: cleanStr(p.name), role: p.role === 'coach' || p.role === 'player' ? p.role : '', aliases: cleanStr(p.aliases), side: side(p.side), jersey: cleanNum(p.jersey), born: cleanDate(p.born), gs: cleanNum(p.gs), ga: cleanNum(p.ga), gsVs: cleanNum(p.gsVs), gaVs: cleanNum(p.gaVs), gsVenue: cleanNum(p.gsVenue), gaVenue: cleanNum(p.gaVenue), gp: cleanNum(p.gp), gpVs: cleanNum(p.gpVs), tallies: cleanStr(p.tallies, 400), lastGoal: cleanDate(p.lastGoal), lastVs: cleanDate(p.lastVs), lastHome: cleanDate(p.lastHome), lastAway: cleanDate(p.lastAway), lastOther: cleanStr(p.lastOther, 400), signed: cleanDate(p.signed), debut: cleanDate(p.debut), firstGoal: cleanDate(p.firstGoal), gpClub: cleanNum(p.gpClub), gsClub: cleanNum(p.gsClub) })),
    records: cleanList(g.records, 100, r => ({ side: side(r.side), who: cleanStr(r.who), split: cleanStr(r.split), w: cleanNum(r.w), d: cleanNum(r.d), l: cleanNum(r.l), o: cleanNum(r.o), t: cleanNum(r.t), pts: cleanNum(r.pts) })),
    keyDates: cleanList(g.keyDates, 80, k => ({ label: cleanStr(k.label), date: cleanDate(k.date) })).filter(k => k.label && k.date),
    numbers: cleanList(g.numbers, 80, n => ({ label: cleanStr(n.label), value: cleanNum(n.value) })).filter(n => n.label && n.value !== '') };
}
function parseMatchFile(text) {
  let o; try { o = JSON.parse(text); } catch (e) { throw new Error('This is not a valid match file (it is not JSON).'); }
  const list = Array.isArray(o?.matches) ? o.matches : Array.isArray(o) ? o : o?.game ? [o] : o?.home ? [{ game: o }] : null;
  if (!list || !list.length) throw new Error('No matches found in this file.');
  return list.slice(0, 30).map((m, i) => { const game = cleanGame(m.game || m); if (!game.home.name || !game.away.name) throw new Error(`Match ${i + 1} is missing a team name.`);
    return { id: 'imp-' + Date.now().toString(36) + '-' + i, title: cleanStr(m.title) || `${game.home.name} vs ${game.away.name} · ${game.date}`, game, notes: cleanStr(m.notes, 600), imported: new Date().toISOString().slice(0, 10) }; });
}
// a prepared match replaces the user's own copy with the same title (the prepared one is newer)
const allPresets = () => [...(S.imported || []).filter(m => !PRESETS.some(p => p.title === m.title)), ...PRESETS];
function importText(text) {
  let ms; try { ms = parseMatchFile(text); } catch (e) { toast(e.message); return; }
  S.imported = [...ms, ...(S.imported || []).filter(x => !ms.some(m => m.title === x.title))].slice(0, 30);
  S.game = loadGame(clone(ms[0].game)); whyTab = null; fxWant = true; persistImports(); touch();
  toast(ms.length > 1 ? `${ms.length} matches imported. Loaded ${ms[0].title}` : `Loaded ${ms[0].title}`);
  location.hash = '#prediction'; showView();
}
function persistImports() { try { localStorage.setItem(LS + '-imports', JSON.stringify(S.imported || [])); } catch (e) {} if (col) col.doc('imports').set({ list: S.imported || [] }).catch(() => {}); }
try { const im = JSON.parse(localStorage.getItem(LS + '-imports') || '[]'); if (Array.isArray(im)) S.imported = im; } catch (e) {}
$('fileIn').addEventListener('change', async e => { const f = e.target.files?.[0]; e.target.value = ''; if (!f) return; if (f.size > 8e6) return toast('That file is too large.'); routeText(await f.text()); });
function routeText(text) { let o = null; try { o = JSON.parse(text); } catch (e) {} if (o && isBacktest(o)) return loadBacktest(o); importText(text); }
