/* ---------- More number readings (display only, never change the pick) ----------
   Plot: codes carried over from the last match day, the league's game number, spans between two people, captains, general
   managers and retired numbers, and the read after the match. Elsewhere: number dossier (drawer), number of the day (Today),
   post check (Feed). Data: js/data/match-facts.js (tools/match_facts.py) and officials.js. Every hit is an exact number. */
const gmPre = g => PRESETS.find(p => p.game?.date === g.date && p.game.home?.name === g.home?.name && p.game.away?.name === g.away?.name);
const gmFacts = g => { const p = gmPre(g); return (p && typeof MATCH_FACTS === 'object' && MATCH_FACTS[p.id]) || {}; };
let gmResMap = null;
const gmResult = id => { gmResMap = gmResMap || new Map((typeof TRACK_RESULTS !== 'undefined' ? TRACK_RESULTS : []).map(r => [r.id, r])); return gmResMap.get(id); };
// numbers of the match day: the five date numerologies, its place in the year, the day and the date read as a number
function gmDay(date) {
  const t = GE.pd(date), d = new Date(t), M = d.getUTCMonth() + 1, D = d.getUTCDate(), N = new Map(), put = (n, l) => { if (!N.has(n)) N.set(n, l); };
  GE.dateNums(t).forEach((x, i) => { if (x.kind === 'doy') put(x.n, /left/.test(x.t) ? `${x.n} days left in the year` : `day ${x.n} of the year`); else if (i < 5) put(x.n, `the date adds up to ${x.n}`); });
  put(D, `the ${GE.ord(D)} of the month`); put(+`${M}${D}`, `the date ${M}/${D}`); put(+`${D}${M}`, `the date ${D}/${M}`); return N;
}
// the numbers a win gives a team: wins, record and points
function gmWins(g, sd) {
  const out = [], put = (n, t) => { if (n >= 10) out.push({ n, t }); }, has = v => v !== '' && v != null, P = SPORTS[g.sport]?.ptsWin || (g.sport === 'nhl' ? 2 : 3);
  for (const r of (g.records || []).filter(r => r.side === sd && has(r.w))) {
    const sp = r.split && r.split !== 'season' ? ` ${r.split}` : '', w = +r.w + 1;
    put(w, `number ${w}${sp}`); if (has(r.l) && !/all-time/.test(r.split || '')) put(+`${w}${+r.l}`, `${w}-${+r.l}${sp}`); if (has(r.pts) && r.split === 'season') put(+r.pts + P, `${+r.pts + P} points`);
  }
  return out;
}
const gmVals = (words, ks) => words.flatMap(w => ks.map(k => ({ n: gcG(w.ph, k), t: `"${w.ph}" = ${gcG(w.ph, k)} (${cn(k)})` })));
// where a number lands in a match: each team's names, the numbers a win gives it, and the day
function gmLand(g, ks) {
  const day = gmDay(g.date), V = {}, W = {};
  for (const sd of ['home', 'away']) { V[sd] = gmVals(gcTeam(g, sd), ks); W[sd] = gmWins(g, sd); }
  return n => { const o = []; for (const sd of ['home', 'away']) { for (const w of W[sd]) if (w.n === n) o.push({ sd, t: `a win is ${w.t}` }); if (n >= 20) for (const v of V[sd]) if (v.n === n) o.push({ sd, t: v.t }); } if (day.has(n)) o.push({ sd: null, t: day.get(n) }); return o; };
}
const gmWho = (g, h) => h.sd ? `${g[h.sd].name}: ${h.t}` : cap1(h.t);

/* ---- codes carried over: numbers that came true for last match day's winners and stand on a team again ---- */
function gmCameTrue(g, h, a, ks) {
  if (h === a) return []; const w = h > a ? 'home' : 'away', day = gmDay(g.date), V = gmVals([...gcTeam(g, w), ...gcTeam(g, w === 'home' ? 'away' : 'home'), ...gcDay(g)], ks).filter(v => v.n >= 20), out = [];
  for (const x of gmWins(g, w)) { const src = day.get(x.n) || V.find(v => v.n === x.n)?.t; if (src) out.push({ n: x.n, rec: x.t, src, team: g[w].name }); }
  return out;
}
function gmCarried(L, g, ks) { // L: the earlier matches as { g, h, a }
  const by = new Map(); for (const x of L) for (const c of gmCameTrue(x.g, x.h, x.a, ks)) { if (!by.has(c.n)) by.set(c.n, []); by.get(c.n).push(c); }
  const day = gmDay(g.date), V = gmVals([...gcTeam(g, 'home'), ...gcTeam(g, 'away'), ...gcDay(g)], ks).filter(v => v.n >= 20);
  return Object.fromEntries(['home', 'away'].map(sd => [sd, gmWins(g, sd).filter(x => by.has(x.n)).map(x => ({ ...x, then: by.get(x.n), src: day.get(x.n) || V.find(v => v.n === x.n)?.t || '' })).sort((p, q) => !!q.src - !!p.src || q.then.length - p.then.length || q.n - p.n)]));
}
function gmLastDay(g) {
  const L = PRESETS.filter(p => p.game?.sport === g.sport && p.game.date < g.date && Date.parse(g.date) - Date.parse(p.game.date) <= 8 * 864e5 && gmResult(p.id)); if (!L.length) return { L: [] };
  const date = L.map(p => p.game.date).sort().pop(); return { date, L: L.filter(p => p.game.date === date).map(p => ({ g: p.game, h: gmResult(p.id).h, a: gmResult(p.id).a })) };
}
/* ---- the league's own game number ---- */
function gmLeague(g, no, ks) {
  const land = gmLand(g, ks), out = land(no).map(h => gmWho(g, h));
  for (const l of GE.links(no, { composites: S.set.composites })) if (l.n >= 10) for (const h of land(l.n)) out.push(`${l.t}. ${gmWho(g, h)}`);
  return [...new Set(out)];
}
/* ---- spans between two people: coach and coach, each team's top scorer and the other goalie ---- */
function gmPairs(g, ks) {
  const P = (g.people || []).filter(p => p.name && /^\d{4}-\d\d-\d\d$/.test(p.born || '')), goalie = sd => P.find(p => p.side === sd && p.role === 'player' && p.gw != null && p.gw !== ''), coach = sd => P.find(p => p.side === sd && p.role === 'coach');
  const top = sd => P.filter(p => p.side === sd && p.role === 'player' && !(p.gw != null && p.gw !== '')).sort((a, b) => (+b.gs || 0) - (+a.gs || 0))[0], land = gmLand(g, ks);
  return [[coach('home'), coach('away'), 'the two coaches'], [top('home'), goalie('away'), 'top scorer and goalie'], [top('away'), goalie('home'), 'top scorer and goalie']].filter(([a, b]) => a && b && a.born !== b.born).map(([a, b, what]) => {
    const [o, y] = a.born < b.born ? [a, b] : [b, a], hits = [], seen = new Set();
    for (const s of GE.spansX(GE.pd(o.born), GE.pd(y.born))) if (s.n >= 10) for (const h of land(s.n)) { const t = `${s.t.replace(/^exactly /, '')} apart. ${gmWho(g, h)}`; if (!seen.has(t)) { seen.add(t); hits.push({ sd: h.sd, t }); } }
    return { a: o, b: y, what, hits };
  });
}
/* ---- captain, general manager and retired numbers ---- */
function gmClub(g, sd, ks) {
  const C = g.sport === 'nhl' && typeof CLUB_PEOPLE === 'object' ? CLUB_PEOPLE[g[sd]?.name] : null; if (!C) return [];
  const land = gmLand(g, ks), ctx = gcUniq([...gcDay(g), ...gcTeam(g, sd === 'home' ? 'away' : 'home'), ...gcLib()]), day = gmDay(g.date), out = [];
  for (const [k, role] of [['captain', 'Captain'], ['gm', 'General manager']]) {
    if (!C[k]) continue; const [name, since] = C[k], L = [], t = GE.pd(g.date), s0 = GE.pd(since);
    for (const p of gcPairs(gcUniq(gcNames(name)), ctx, ks).slice(0, 3)) L.push(gcSay(p));
    if (s0 < t) for (const s of GE.spansX(s0, t)) if (s.n >= 10) for (const h of land(s.n)) L.push(`${s.t} in the post. ${gmWho(g, h)}`);
    out.push({ role, name, L: [...new Set(L)] });
  }
  const W = gmWins(g, sd), R0 = [], small = new Map((g.records || []).filter(r => r.side === sd && r.w !== '' && r.w != null).map(r => [+r.w + 1, `number ${+r.w + 1}${r.split && r.split !== 'season' ? ` ${r.split}` : ''}`]));
  for (const [n, name] of C.retired) { const w = small.get(n) || W.find(x => x.n === n)?.t; if (w) R0.push(`${n}, ${name}: a win is ${w}`); if (n >= 5 && day.has(n)) R0.push(`${n}, ${name}: ${day.get(n)}`); }
  if (R0.length) out.push({ role: 'Retired', name: 'Retired numbers', L: R0 });
  return out;
}

/* ---- after the match: which numbers the result, the first goal and its scorer landed on ---- */
function gmAfter(g, ks) {
  const p = gmPre(g), r = p && gmResult(p.id); if (!r) return null;
  const f = gmFacts(g), rows = [], sc = `${r.h}-${r.a}`;
  const nums = [[+`${r.h}${r.a}`, sc], [+`${r.a}${r.h}`, `${r.a}-${r.h}`], ...(r.h + r.a >= 10 ? [[r.h + r.a, `${r.h + r.a} goals`]] : [])].filter(([n]) => n >= 10);
  const day = gmDay(g.date), names = gmVals([...gcTeam(g, 'home'), ...gcTeam(g, 'away')], ks), hit = n => [day.get(n), n >= 20 && names.find(v => v.n === n)?.t].filter(Boolean);
  rows.push({ k: 'Score', b: `${g.home.name} ${sc} ${g.away.name}`, L: [...new Set(nums.flatMap(([n, l]) => hit(n).map(t => `${l} reads ${n}: ${t}`)))] });
  if (r.h !== r.a) { const w = r.h > r.a ? 'home' : 'away', C = gmCameTrue(g, r.h, r.a, ks); rows.push({ k: 'Winner', b: g[w].name, L: [...new Map(C.map(c => [c.n + c.src, `The win was ${c.rec}: ${c.src}`])).values()].slice(0, 5) }); }
  const G = (f.goals || [])[0];
  if (G) {
    const [at, sd, name, no, gn] = G, own = /own goal/.test(name), who = name.replace(/ \(own goal\)/, ''), m = /^(\d) (\d+):(\d+)$/.exec(at), L = [];
    const min = m ? (m[1] - 1) * 20 + +m[2] + 1 : parseInt(at, 10), clock = m ? `${+m[2]}:${m[3]} of period ${m[1]}` : `minute ${at}`;
    if (min >= 5) for (const t of hit(min)) L.push(`Minute ${min}: ${t}`);
    if (m && +m[2] > 0) for (const t of hit(+`${+m[2]}${m[3]}`)) L.push(`${+m[2]}:${m[3]} on the clock: ${t}`);
    if (no >= 5) for (const t of hit(no)) L.push(`He wears ${no}: ${t}`);
    if (gn >= 5) for (const t of hit(gn)) L.push(`His goal number ${gn} of the season: ${t}`);
    for (const q of gcPairs(gcUniq(gcNames(who)), gcUniq([...gcTeam(g, 'home'), ...gcTeam(g, 'away'), ...gcDay(g), ...gcLib()]), ks).slice(0, 3)) L.push(gcSay(q));
    rows.push({ k: 'First goal', b: `${who}${own ? ' (own goal)' : ''}, ${g[sd].name}, ${clock}`, L: [...new Set(L)], who });
  }
  return { r, rows };
}
function gmAfterHTML() {
  const g = S.game, A = gmAfter(g, storyCiphers()); if (!A) return '';
  const o = A.r.h > A.r.a ? 'home' : A.r.h < A.r.a ? 'away' : 'draw', O = R.outcomes?.[o], m = O && mByPts(O.matches || []).filter(m => mPts(m) > 0)[0], fg = A.rows.find(x => x.who), i = fg ? R.scorers.findIndex(x => mFold(x.name) === mFold(fg.who)) : -1, L = [];
  if (O) L.push(`The decode ranked this result ${R.ranked.indexOf(o) + 1} of ${R.ranked.length}, with ${pc(O.proj)}`);
  if (m) L.push(`Its strongest link: ${m.e.t}${mHits(m)[0] ? `, ${mHits(m)[0].t}` : ''}`);
  if (fg && R.scorers.length) L.push(i >= 0 ? `${fg.who} was ranked ${i + 1} of ${R.scorers.length} players` : `${fg.who} was not in the player list`);
  return `<h3 class="pl-h">What the result landed on</h3><ul class="pl-list">${A.rows.map(x => gmLi(x.k, x.b, x.L, 6)).join('')}${gmLi('Before', 'In the decode before the match', L, 4)}</ul>`;
}
const gcSay = p => `"${p.a.ph}" and "${p.b.ph}"${p.b.what && p.b.what !== 'library' ? ` (${p.b.what})` : ''} are both ${p.hit.map(k => `${gcG(p.a.ph, k)} (${cn(k)})`).join(' and ')}`;
const gmLi = (k, b, L, max = 4) => `<li class="pk-dbl"><span class="pl-k">${esc(k)}</span><div><b>${esc(b)}</b>${L.length ? gcSub(L.slice(0, max)) : '<span class="pl-l">No link</span>'}</div></li>`;
function gmNumbersHTML() {
  const g = S.game, ks = storyCiphers(), last = gmLastDay(g), no = gmFacts(g).no, out = [];
  if (last.L.length) {
    const C = gmCarried(last.L, g, ks), when = GE.fmt(GE.pd(last.date)).replace(/ \d{4}$/, '');
    out.push(`<h3 class="pl-h">Codes carried over from ${esc(when)}</h3><ul class="pl-list">${['home', 'away'].map(sd => gmLi('Code', nm(sd), C[sd].map(x => { const T = [...new Map(x.then.map(c => [c.team, c])).values()]; return `${x.n}: ${T.slice(0, 2).map(c => `${c.team} won with it (${c.rec})`).join(', ')}${T.length > 2 ? ` and ${T.length - 2} more` : ''}. Now a win is ${x.t}${x.src ? `, and ${x.src}` : ''}`; }), 5)).join('')}</ul>`);
  }
  if (no) out.push(`<h3 class="pl-h">League game number</h3><ul class="pl-list">${gmLi('Game', `Game ${no} of the NHL season`, gmLeague(g, no, ks), 6)}</ul>`);
  return out.join('') || '<p class="muted">No finished match day before this one yet.</p>';
}
function gmPeopleHTML() {
  const g = S.game, ks = storyCiphers(), P = gmPairs(g, ks).filter(x => x.hits.length), club = ['home', 'away'].map(sd => [sd, gmClub(g, sd, ks).filter(x => x.L.length)]).filter(([, L]) => L.length);
  return `${officialsHTML()}${club.map(([sd, L]) => `<h3 class="pl-h">${esc(nm(sd))}: captain, manager, retired numbers</h3><ul class="pl-list">${L.map(x => gmLi(x.role === 'General manager' ? 'GM' : x.role, x.name, x.L, 5)).join('')}</ul>`).join('')}
    ${P.length ? `<h3 class="pl-h">Between two people</h3><ul class="pl-list">${P.map(x => gmLi('Span', `${x.a.name} and ${x.b.name}, ${x.what}`, x.hits.map(h => h.t), 5)).join('')}</ul>` : ''}` .trim() || '<p class="muted">No links for the people around this match yet.</p>';
}

/* ---- number dossier: the number across the whole site (shown in the number drawer) ---- */
let gmAll = null;
function gmIndex() {
  if (gmAll) return gmAll; const T = new Map(), P = new Map();
  for (const p of PRESETS) { const g = p.game; if (!g) continue;
    for (const sd of ['home', 'away']) if (g[sd]?.name) T.set(g[sd].name, gcUniq([{ ph: g[sd].name }, ...String(g[sd].aliases || '').split(',').map(a => ({ ph: a.trim() }))]).map(x => x.ph));
    for (const x of g.people || []) if (x.name) { const o = P.get(x.name); if (!o || o.date < g.date) P.set(x.name, { date: g.date, team: g[x.side]?.name || '', role: x.role, no: +x.jersey || 0 }); } }
  return gmAll = { T, P };
}
function gmDossierHTML(n) {
  const { T, P } = gmIndex(), ks = onCiphers().map(([k]) => k), ck = ph => ks.filter(k => gcG(ph, k) === n).map(cn).join(', '), sec = (h, L) => L.length ? `<h3>${h}</h3><ul>${L.slice(0, 8).join('')}</ul>${L.length > 8 ? `<details class="st-more"><summary>${L.length - 8} more</summary><ul>${L.slice(8, 60).join('')}</ul></details>` : ''}` : '';
  const li = (b, m) => `<li><b>${esc(b)}</b>${m ? ` <span class="muted">${esc(m)}</span>` : ''}</li>`;
  const teams = [...T].flatMap(([t, W]) => W.filter(ck).map(w => li(w === t ? t : `${w} (${t})`, ck(w))));
  const ppl = [...P].flatMap(([p, x]) => { const a = ck(p), last = p.split(/\s+/).pop(), b = last !== p && ck(last); return a ? [li(p, `${a}, ${x.team}`)] : b ? [li(p, `"${last}" ${b}, ${x.team}`)] : []; });
  const wear = [...P].filter(([, x]) => x.no === n).map(([p, x]) => li(p, x.team));
  const ret = typeof CLUB_PEOPLE === 'object' ? Object.entries(CLUB_PEOPLE).flatMap(([t, c]) => c.retired.filter(([k]) => k === n).map(([, p]) => li(p, t))) : [];
  const off = typeof OFFICIALS === 'object' ? [...new Map(Object.values(OFFICIALS).flat().filter(([p, , no]) => +no === n || ck(p)).map(([p, r, no]) => [p, li(p, +no === n ? `${r}, no. ${n}` : `${r}, ${ck(p)}`)])).values()] : [];
  const ev = EVENTS_DEFAULT.map(e => Array.isArray(e) ? { name: e[0], date: e[1] } : e).filter(e => { const [, m, d] = e.date.split('-').map(Number); return +`${m}${d}` === n || +`${d}${m}` === n; }).map(e => li(e.name, e.date));
  let up = 0, won = 0; const past = [];
  for (const p of PRESETS) { const r = gmResult(p.id); if (!r || !p.game || r.h === r.a) continue; for (const sd of ['home', 'away']) { const w = gmWins(p.game, sd).find(x => x.n === n); if (!w) continue; up++; const ok = (r.h > r.a) === (sd === 'home'); won += ok; past.push([p.game.date, li(p.game[sd].name, `${p.game.date}, a win was ${w.t}: ${ok ? 'won' : 'lost'}`)]); } }
  past.sort((a, b) => a[0] < b[0] ? 1 : -1);
  return [sec('Teams', teams), sec('Players and coaches', ppl), sec(`Wears ${n}`, wear), sec(`Retired ${n}`, ret), sec('Officials', off), sec(`Events on ${n}`, ev), past.length ? `${sec(`On a win's number: won ${won} of ${up}`, past.map(x => x[1]))}` : ''].join('') || '<p class="muted small">Nothing on the site carries this number.</p>';
}

/* ---- number of the day (Today) ---- */
function gmDayHTML(list) {
  const date = list.find(x => x.t > Date.now())?.p.game.date || list[0]?.p.game.date; if (!date) return '';
  const G = list.filter(x => x.p.game.date === date).map(x => x.p.game), ks = storyCiphers(), rows = [];
  for (const [n, l] of gmDay(date)) { if (n < 10) continue; const who = new Map();
    for (const g of G) for (const sd of ['home', 'away']) { const w = gmWins(g, sd).find(x => x.n === n), v = n >= 20 && gmVals(gcTeam(g, sd), ks).find(x => x.n === n); if (w) who.set(g[sd].name, `a win is ${w.t}`); else if (v) who.set(g[sd].name, v.t); }
    rows.push({ n, l, who: [...who] }); }
  rows.sort((a, b) => b.who.length - a.who.length || b.n - a.n); const x = rows[0]; if (!x?.who.length) return '';
  const th = dayTheme(date, ks), rest = rows.slice(1).filter(r => r.who.length);
  return `<section class="gm-day"><h2 class="td-h">Number of the day</h2><div class="gm-card"><div class="gm-big">${nb(x.n)}<span>${esc(cap1(x.l))}</span></div>
    <ul class="gm-who">${x.who.slice(0, 6).map(([t, s]) => `<li><b>${esc(t)}</b><span>${esc(s)}</span></li>`).join('')}</ul>
    <div class="gm-foot">${th ? `<span>Theme: <b>${esc(th.T.name)}</b></span>` : ''}${rest.slice(0, 4).map(r => `<span>${nb(r.n)} ${esc(r.who.slice(0, 3).map(w => w[0]).join(', '))}</span>`).join('')}</div></div></section>`;
}
