/* ---------- Theme of the match, double matches and officials (Plot; display only, never changes the pick) ----------
   Double match: two phrases share a value in two ciphers at once ("both are 37 and 53"), Gematrinator's favourite form.
   Theme: the story theme the match date itself fits best, then how each team ties to it.
   Officials: names and shirt numbers from js/data/officials.js (tools/officials.py), posted shortly before the start. */
const GC_FAM = { ord: 0, rev: 0, red: 1, rred: 1 };
const gcMemo = new Map();
const gcG = (p, k) => { const key = k + '|' + p; let v = gcMemo.get(key); if (v === undefined) gcMemo.set(key, v = GE.gem(p, k)); return v; };
const gcLen = p => p.replace(/[^a-z]/gi, '').length;
/* the ciphers in which two phrases share a value. With the same number of letters, equal Ordinal forces equal Reverse (and the
   reductions mostly follow each other), so each such pair of ciphers counts once: a double must be two separate agreements */
function gcShared(a, b, ks) {
  const same = ks.filter(k => gcG(a, k) === gcG(b, k)), all = same.filter(k => k in GC_FAM).length >= 3 && same.some(k => gcG(a, k) >= 20), hit = all ? same : same.filter(k => gcG(a, k) >= 20); // small values count only inside a Supermatch
  return { hit, n: gcLen(a) === gcLen(b) ? new Set(hit.map(k => GC_FAM[k] ?? k)).size : hit.length };
}
// Gematrinator's grades: 2 of the four base ciphers is a double, 3 a Supermatch, all 4 a Perfect Supermatch
const gcGrade = hit => Math.max(2, hit.filter(k => k in GC_FAM).length), gcGradeName = hit => ['', '', '', 'Supermatch', 'Perfect Supermatch'][gcGrade(hit)];
const gcFold = s => String(s || '').trim().toLowerCase();
const gcUniq = L => { const s = new Set(); return L.filter(x => x.ph && gcLen(x.ph) > 2 && !s.has(gcFold(x.ph)) && s.add(gcFold(x.ph))); };
const gcNames = (n, what) => [{ ph: n, what }, { ph: String(n || '').trim().split(/\s+/).slice(-1)[0], what }];
// what names a team: its names, city (NHL and NBA: the place in its name) and coach
function gcTeam(g, side) {
  const t = g[side] || {}, co = (g.people || []).filter(p => p.role === 'coach' && p.side === side && p.name);
  return gcUniq([{ ph: t.name, what: 'name' }, ...String(t.aliases || '').split(',').map(a => ({ ph: a.trim(), what: 'nickname' })), GE.ordered(g.sport) ? { ph: GE.placeOf(t), what: 'name' } : { ph: String(t.city || '').split(',')[0].trim(), what: 'city' }, ...co.flatMap(c => gcNames(c.name, 'coach'))]);
}
// what names the match day: weekday, its ruler, the date, the venue
function gcDay(g) {
  const d = new Date(GE.pd(g.date)), wd = GE.WD[d.getUTCDay()], mo = GE.MONTHS[d.getUTCMonth()], n = d.getUTCDate();
  return gcUniq([{ ph: wd, what: 'weekday' }, { ph: { Tuesday: 'Mars', Wednesday: 'Mercury', Thursday: 'Jupiter', Friday: 'Venus', Saturday: 'Saturn' }[wd], what: `ruler of ${wd}` },
    { ph: `${mo} ${GE.ord(n)}`, what: 'match date' }, { ph: `${mo} ${n}`, what: 'match date' }, { ph: GE.ordered(g.sport) ? '' : (g.phrases || [])[0], what: 'venue' }]);
}
const gcLib = () => gcUniq([...LIB_DEFAULT.map(ph => ({ ph, what: 'library' })), ...STORY_THEMES.flatMap(T => T.phrases.map(ph => ({ ph, what: T.name.split(/ \/| \(/)[0] })))]);
const gcPairs = (A, B, ks) => { const out = []; for (const a of A) for (const b of B) { if (gcFold(a.ph).includes(gcFold(b.ph)) || gcFold(b.ph).includes(gcFold(a.ph))) continue; const s = gcShared(a.ph, b.ph, ks); if (s.n >= 2) out.push({ a, b, ...s }); } const top = p => Math.max(...p.hit.map(k => gcG(p.a.ph, k))); return out.sort((x, y) => gcGrade(y.hit) - gcGrade(x.hit) || y.n - x.n || top(y) - top(x)); };
// double matches per team: its names against the match day, the venue, the officials and the library
function doubleMatches(g, ks, off = []) {
  const ctx = gcUniq([...gcDay(g), ...off.flatMap(o => gcNames(o.name, o.role)), ...gcLib()]);
  return Object.fromEntries(['home', 'away'].map(sd => [sd, gcPairs(gcTeam(g, sd), ctx, ks)]));
}

/* ---- officials ---- */
function matchOfficials(g) {
  if (typeof OFFICIALS !== 'object') return [];
  const p = PRESETS.find(p => p.game?.date === g.date && p.game.home?.name === g.home?.name && p.game.away?.name === g.away?.name);
  return ((p && OFFICIALS[p.id]) || []).map(([name, role, no]) => ({ name, role, no }));
}
// what an official's name and number land on: each team's names, the records a win would give it, and the match day
function officialLinks(g, o, ks) {
  const L = [], seen = new Set(), push = (w, sd, t) => { if (!seen.has(t)) { seen.add(t); L.push({ w, sd, t }); } }, names = gcUniq(gcNames(o.name)), no = +o.no || 0;
  for (const sd of ['home', 'away']) {
    const W = gcTeam(g, sd);
    for (const { a, b, hit } of gcPairs(names, W, ks)) push(3, sd, `"${a.ph}" and "${b.ph}" are both ${hit.map(k => `${gcG(a.ph, k)} (${cn(k)})`).join(' and ')}`);
    for (const a of names) for (const b of W) for (const k of ks.filter(big)) for (const k2 of ks.filter(big)) { const v = gcG(a.ph, k); if (v >= 60 && v === gcG(b.ph, k2)) push(1, sd, `"${a.ph}" = ${v} (${cn(k)}) = "${b.ph}" (${cn(k2)})`); }
    if (no >= 10) for (const b of W) for (const k of ks) if (gcG(b.ph, k) === no) push(1, sd, `wears ${no} = "${b.ph}" (${cn(k)})`);
    for (const r of (g.records || []).filter(r => r.side === sd && r.w !== '' && r.w != null)) {
      const w = +r.w + 1, sp = r.split ? ` (${r.split})` : '';
      if (no >= 5 && no === w) push(2, sd, `wears ${no}: a win is number ${w}${sp}`);
      for (const a of names) for (const k of ks) if (w >= 20 && gcG(a.ph, k) === w) push(2, sd, `"${a.ph}" = ${w} (${cn(k)}): a win is number ${w}${sp}`);
    }
  }
  const t = GE.pd(g.date), d = new Date(t).getUTCDate(), left = GE.dateNums(t).filter(x => x.kind === 'doy').map(x => x.n);
  if (no >= 5 && no === d) push(2, null, `wears ${no} on the ${GE.ord(d)}`);
  if (no >= 5 && no === left[1]) push(2, null, `wears ${no} with ${no} days left in the year`);
  for (const { a, b, hit } of gcPairs(names, gcDay(g), ks)) push(3, null, `"${a.ph}" and "${b.ph}" are both ${hit.map(k => `${gcG(a.ph, k)} (${cn(k)})`).join(' and ')}`);
  return L.sort((a, b) => b.w - a.w);
}

/* ---- the three Plot sections ---- */
const gcSub = L => `<ul class="pl-sub">${L.map(t => `<li>${esc(t)}</li>`).join('')}</ul>`;
function doublesHTML() {
  const g = S.game, ks = storyCiphers(), D = doubleMatches(g, ks, matchOfficials(g)); if (!D.home.length && !D.away.length) return '';
  return `<h3 class="pl-h">Double matches</h3><ul class="pl-list">${['home', 'away'].filter(sd => D[sd].length).map(sd => `<li class="pk-dbl"><span class="pl-k">Double</span><div><b>${esc(nm(sd))}</b>${gcSub(D[sd].slice(0, 5).map(gcSay))}</div></li>`).join('')}</ul>`;
}
function officialsHTML() {
  const g = S.game, ks = storyCiphers(), O = matchOfficials(g).map(o => ({ o, L: officialLinks(g, o, ks) })).sort((a, b) => b.L.reduce((s, l) => s + l.w, 0) - a.L.reduce((s, l) => s + l.w, 0)); if (!O.length) return '';
  return `<h3 class="pl-h">Officials</h3><ul class="pl-list">${O.map(({ o, L }) => `<li class="pk-off"><span class="pl-k">${esc(o.role)}</span><div><b>${esc(o.name)}${o.no ? `, no. ${+o.no}` : ''}</b>${L.length ? gcSub(L.slice(0, 4).map(l => (l.sd ? nm(l.sd) + ': ' : 'Match day: ') + l.t)) : '<span class="pl-l">No link</span>'}</div></li>`).join('')}</ul>`;
}
