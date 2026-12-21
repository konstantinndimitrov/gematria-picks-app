/* ---------- Calculator: gematria (words, ciphers, matches) and astronumeric (dates, sky, numerology) ---------- */
const CX_KEY = 'gp-calc';
const CX = (() => {
  const d = { tab: 'gem', ciphers: ['ord', 'red', 'rev', 'rred'], focus: 'ord', hist: [], pin: null, only: false, chart: false, custom: null, dA: '', dB: '', incl: false, word: '' };
  try { return { ...d, ...JSON.parse(localStorage.getItem(CX_KEY) || '{}') }; } catch (e) { return d; }
})();
// what the calculator shows (the View menu): panels, and where "Same value" looks for words
const CX_PARTS = [['cards', 'Cipher values'], ['breakdown', 'Letter breakdown'], ['same', 'Same value'], ['other', 'Other ciphers in Same value'], ['hist', 'History'], ['hint', 'Tips line']];
const CX_SRCS = ['History', 'Phrase', 'Team', 'City', 'Player', 'Coach', 'Event', 'Famous'];
CX.show = { ...Object.fromEntries(CX_PARTS.map(([k]) => [k, true])), ...(CX.show || {}) };
CX.srcs = { ...Object.fromEntries(CX_SRCS.map(k => [k, true])), ...(CX.srcs || {}) };
const cxSave = () => { try { localStorage.setItem(CX_KEY, JSON.stringify(CX)); } catch (e) {} };
const CX_ORDER = Object.keys(GE.CIPHERS);
const cxAll = () => [...CX_ORDER, ...(CX.custom ? ['cus'] : [])];
const cxName = k => k === 'cus' ? (CX.custom?.name || 'Custom') : GE.CIPHERS[k].short;
const cxFull = k => k === 'cus' ? (CX.custom?.name || 'Custom') : GE.CIPHERS[k].name;
const cxHue = k => Math.round(cxAll().indexOf(k) * 360 / cxAll().length + 262) % 360;
const cxOn = () => CX.ciphers.filter(k => k !== 'cus' || CX.custom);
const cxFold = p => String(p).normalize('NFD').replace(/[̀-ͯ]/g, '');
function cxVal(p, k) {
  if (k !== 'cus') return GE.gem(p, k);
  const t = cxFold(p).toLowerCase(); let s = 0;
  for (const m of t.match(/\d+/g) || []) s += +m;
  for (const ch of t) { const i = 'abcdefghijklmnopqrstuvwxyz'.indexOf(ch); if (i >= 0) s += +CX.custom.vals[i] || 0; }
  return s;
}
const cxLetters = (p, k) => k !== 'cus' ? GE.letters(p, k) : [...cxFold(p)].map(ch => { const i = 'abcdefghijklmnopqrstuvwxyz'.indexOf(ch.toLowerCase()); return i >= 0 ? [ch, +CX.custom.vals[i] || 0] : null; }).filter(Boolean);
const cxNumOnly = v => /^[\d\s,]+$/.test(v) && /\d/.test(v);

/* words to search: library, events, famous people, every team and person in the prepared matches */
let cxIdx = null;
function cxIndex() {
  if (cxIdx) return cxIdx;
  const m = new Map(), add = (t, src) => { t = String(t || '').trim(); if (t && t.length < 60 && !m.has(t.toLowerCase())) m.set(t.toLowerCase(), { t, src }); };
  for (const p of S.set.library || []) add(p, 'Phrase');
  for (const e of S.set.events || []) add(Array.isArray(e) ? e[0] : e.name, 'Event');
  for (const f of S.set.famous || []) add(f.name, 'Famous');
  for (const p of typeof PRESETS !== 'undefined' ? PRESETS : []) {
    const g = p.game || {};
    for (const sd of ['home', 'away']) { const t = g[sd] || {}; add(t.name, 'Team'); String(t.aliases || '').split(/[,|]/).forEach(a => add(a, 'Team')); add(t.city, 'City'); }
    for (const q of g.people || []) add(q.name, q.role === 'coach' ? 'Coach' : 'Player');
    for (const ph of g.phrases || []) add(ph, 'Phrase');
  }
  cxIdx = [...m.values()]; cxIdx.forEach(x => x.v = {});
  return cxIdx;
}
const cxIv = (x, k) => x.v[k] ?? (x.v[k] = cxVal(x.t, k));
function cxMatches(n, keys, skip) {
  const out = [], seen = new Set();
  if (CX.srcs.History !== false) for (const h of CX.hist) for (const k of keys) if (h.toLowerCase() !== skip && cxVal(h, k) === n) { out.push({ t: h, src: 'History', k }); seen.add(h.toLowerCase()); break; }
  for (const x of cxIndex()) { if (CX.srcs[x.src] === false || seen.has(x.t.toLowerCase()) || x.t.toLowerCase() === skip) continue; for (const k of keys) if (cxIv(x, k) === n) { out.push({ ...x, k }); break; } }
  return out;
}

function renderCalc() {
  const b = $('calcBody'); if (!b) return;
  b.innerHTML = `<div class="pills cx-tabs" role="tablist" aria-label="Calculator">${[['gem', 'Gematria'], ['astro', 'AstroNumeric']].map(([k, l]) => `<button role="tab" data-cxtab="${k}" aria-selected="${CX.tab === k}">${l}</button>`).join('')}</div>
    <div id="cxPane"></div>`;
  CX.tab === 'astro' ? renderAstro() : renderGem();
}

/* ---------- Gematria ---------- */
function renderGem() {
  const p = $('cxPane'), w = CX.word;
  p.innerHTML = `<div class="cx-in"><input id="cxWord" value="${esc(w)}" placeholder="Word, phrase or number" aria-label="Word, phrase or number" autocomplete="off" spellcheck="false">
      <button class="pri" id="cxAdd">Add</button></div>
    <div class="cx-bar"><button class="cx-cbtn" id="cxPick" aria-expanded="false">Ciphers · ${cxOn().length}</button><button class="cx-cbtn" id="cxView" aria-expanded="false">View</button>${CX.show.hint ? '<span class="cx-hint">Enter adds to history · click a value to match it · right-click or hold an entry for Find Matches</span>' : ''}</div>
    <div class="cx-pick" id="cxPickBox" hidden></div><div class="cx-pick" id="cxViewBox" hidden></div>
    <div id="cxOut"></div>`;
  cxPickBox(); cxViewBox(); cxOut();
}
function cxViewBox() {
  const box = $('cxViewBox'); if (!box) return;
  const chip = (attr, k, l, on) => `<button class="cx-chip" ${attr}="${k}" aria-pressed="${on}">${esc(l)}</button>`;
  box.innerHTML = `<h4 class="cx-vh">Show</h4><div class="cx-chips">${CX_PARTS.map(([k, l]) => chip('data-cxshow', k, l, CX.show[k])).join('')}</div>
    <h4 class="cx-vh">Same value looks in</h4><div class="cx-chips">${CX_SRCS.map(k => chip('data-cxsrc', k, k === 'Phrase' ? 'Phrases' : k === 'City' ? 'Cities' : k === 'Coach' ? 'Coaches' : k === 'History' ? 'History' : k === 'Famous' ? 'Famous people' : k + 's', CX.srcs[k])).join('')}</div>
    <div class="cx-pacts"><button class="link" data-cxview="all">Show everything</button></div>`;
}
function cxPickBox() {
  const box = $('cxPickBox'); if (!box) return;
  box.innerHTML = `<div class="cx-chips">${cxAll().map(k => `<button class="cx-chip" style="--h:${cxHue(k)}" data-cxc="${k}" aria-pressed="${CX.ciphers.includes(k)}">${esc(cxFull(k))}</button>`).join('')}</div>
    <div class="cx-pacts"><button class="link" data-cxset="base">Basic four</button><button class="link" data-cxset="all">All</button><button class="link" data-cxset="none">None</button><button class="link" id="cxCus">${CX.custom ? 'Edit custom cipher' : 'Make a custom cipher'}</button></div>
    <div id="cxCusBox"></div>`;
}
function cxCusBox() {
  const c = CX.custom || { name: 'My cipher', vals: Array.from({ length: 26 }, (_, i) => i + 1) };
  $('cxCusBox').innerHTML = `<div class="cx-cus"><label>Name<input id="cxCusName" value="${esc(c.name)}"></label>
    <div class="cx-cusg">${'abcdefghijklmnopqrstuvwxyz'.split('').map((l, i) => `<label><span>${l}</span><input type="number" inputmode="numeric" data-cxv="${i}" value="${esc(c.vals[i])}"></label>`).join('')}</div>
    <div class="cx-pacts"><button class="pri" id="cxCusSave">Save cipher</button>${CX.custom ? '<button class="link" id="cxCusDel">Delete</button>' : ''}</div></div>`;
}
function cxOut() {
  const o = $('cxOut'); if (!o) return;
  const w = CX.word.trim(), keys = cxOn();
  if (!keys.includes(CX.focus)) CX.focus = keys[0];
  let html = '';
  if (!w) html = `<div class="cx-empty">${cxSigil()}<p>Type a word or a number.</p></div>`;
  else if (cxNumOnly(w)) html = cxNumbers(w.split(/[\s,]+/).filter(Boolean).map(Number));
  else if (!keys.length) html = '<p class="cx-note">Pick at least one cipher.</p>';
  else html = cxWordView(w, keys);
  o.innerHTML = html + (CX.show.hist ? cxHist(keys) : '');
}
function cxSigil() {
  const c = [[0, 0]]; for (let i = 0; i < 6; i++) c.push([Math.cos(i * Math.PI / 3) * 20, Math.sin(i * Math.PI / 3) * 20]);
  return `<svg class="cx-sig" viewBox="-64 -64 128 128" aria-hidden="true">${c.map(([x, y]) => `<circle cx="${x.toFixed(2)}" cy="${y.toFixed(2)}" r="20"/>`).join('')}<circle r="40"/><circle r="60"/></svg>`;
}
function cxWordView(w, keys) {
  const f = CX.focus, total = cxVal(w, f), L = cxLetters(w, f), words = w.split(/\s+/).filter(x => /[a-z0-9]/i.test(cxFold(x)));
  const cards = keys.map(k => { const v = cxVal(w, k); return `<button class="cx-card${k === f ? ' on' : ''}${CX.pin === v ? ' pin' : ''}" style="--h:${cxHue(k)}" data-cxf="${k}" data-cxpin="${v}"><span>${esc(cxName(k))}</span><b>${v}</b></button>`; }).join('');
  const bd = words.map(word => { const ls = cxLetters(word, f), num = (cxFold(word).match(/\d+/g) || []).reduce((s, x) => s + +x, 0); return `<div class="cx-w">${ls.map(([ch, v]) => `<span class="cx-l"><i>${esc(ch)}</i><em>${v}</em></span>`).join('')}${num ? `<span class="cx-l num"><i>#</i><em>${num}</em></span>` : ''}<span class="cx-ws">${cxVal(word, f)}</span></div>`; }).join('');
  const used = new Set(L.map(([ch]) => ch.toLowerCase()));
  const chart = CX.chart ? `<div class="cx-chart">${'abcdefghijklmnopqrstuvwxyz'.split('').map(l => `<span class="${used.has(l) ? 'u' : ''}"><i>${l}</i><em>${cxLetters(l, f)[0]?.[1] ?? ''}</em></span>`).join('')}</div>` : '';
  const ms = cxMatches(total, [f], w.toLowerCase()), any = cxMatches(total, keys.filter(k => k !== f), w.toLowerCase()).filter(x => !ms.some(y => y.t === x.t));
  const list = a => a.slice(0, 40).map(x => `<li><button class="cx-mt" data-cxload="${esc(x.t)}">${esc(x.t)}</button><span>${esc(x.src)}${x.k !== f ? ` · ${esc(cxName(x.k))}` : ''}</span></li>`).join('');
  const side = CX.show.same;
  return `${CX.show.cards ? `<div class="cx-cards">${cards}</div>` : ''}
    <div class="cx-grid${side ? '' : ' solo'}">
      <section class="cx-panel cx-main" style="--h:${cxHue(f)}">
        <div class="cx-hero">${cxSigil()}<div><span class="cx-eq">"${esc(w)}" =</span><b class="cx-big">${total}</b><span class="cx-cn">${esc(cxFull(f))}</span></div></div>
        ${CX.show.breakdown ? `<div class="cx-bd">${bd}</div>` : ''}
        <div class="cx-foot"><span>${words.length} word${words.length === 1 ? '' : 's'} · ${L.length} letter${L.length === 1 ? '' : 's'}</span><button class="link" id="cxChart">${CX.chart ? 'Hide' : 'Show'} cipher chart</button><button class="link" data-num="${total}">Number facts</button></div>
        ${chart}
      </section>
      ${side ? `<section class="cx-panel cx-side"><h3>Same value · ${total}</h3>
        ${ms.length ? `<ul class="cx-ml">${list(ms)}</ul>` : '<p class="cx-note">Nothing in ' + esc(cxName(f)) + ' yet.</p>'}
        ${CX.show.other && any.length ? `<h4>In your other ciphers</h4><ul class="cx-ml">${list(any)}</ul>` : ''}
      </section>` : ''}
    </div>`;
}
function cxNumbers(ns) {
  const keys = cxOn();
  return ns.slice(0, 6).map(n => {
    const p = GE.props(n), tag = p.primeIdx ? `${GE.ord(p.primeIdx)} prime` : p.compIdx ? `${GE.ord(p.compIdx)} composite` : '';
    const is = Object.entries(p.is || {}).filter(([, k]) => k).map(([k, i]) => `${GE.ord(i)} ${k.toLowerCase()}`);
    const ms = cxMatches(n, keys, '');
    return `<section class="cx-panel cx-numv"><div class="cx-hero">${cxSigil()}<div><b class="cx-big">${n}</b><span class="cx-cn">${[tag, ...is].join(' · ') || '&nbsp;'}</span></div></div>
      <div class="cx-facts">${[['Prime #' + n, p.nth['Prime #']], ['Composite #' + n, p.nth['Composite #']], ['Triangular #' + n, p.nth['Triangular #']], ['Reversed', p.reversed], ['Digit sum', p.digitSum]].filter(([, v]) => v != null).map(([l, v]) => `<div><span>${l}</span><button class="cx-nv" data-cxload="${v}">${v}</button></div>`).join('')}</div>
      <h3>Words equal to ${n}</h3>${ms.length ? `<ul class="cx-ml">${ms.slice(0, 60).map(x => `<li><button class="cx-mt" data-cxload="${esc(x.t)}">${esc(x.t)}</button><span>${esc(x.src)} · ${esc(cxName(x.k))}</span></li>`).join('')}</ul>` : '<p class="cx-note">No words found in your ciphers.</p>'}
      <div class="cx-foot"><button class="link" data-num="${n}">All number facts</button></div></section>`;
  }).join('');
}
function cxHist(keys) {
  if (!CX.hist.length || !keys.length) return '';
  const vals = CX.hist.map(h => keys.map(k => cxVal(h, k)));
  // Find Matches (right-click or long-press an entry): only the entries that share a value with it in the same cipher
  const fi = CX.fm != null ? CX.hist.findIndex(h => h.toLowerCase() === CX.fm.toLowerCase()) : -1; if (fi < 0) CX.fm = null;
  const fv = fi >= 0 ? vals[fi] : null, hitAt = (r, j) => fv && r.i !== fi && r.v[j] === fv[j];
  let rows = CX.hist.map((h, i) => ({ h, i, v: vals[i] })).filter(r => !CX.only || CX.pin == null || r.v.includes(CX.pin));
  if (fv) rows = [rows.find(r => r.i === fi) || { h: CX.hist[fi], i: fi, v: fv }, ...rows.filter(r => r.i !== fi && r.v.some((v, j) => v === fv[j]))];
  const fmBar = fv ? `<div class="cx-fm"><span>Matches for <b>${esc(CX.hist[fi])}</b> · ${rows.length - 1}</span><button class="link" id="cxFmOff">Show all</button></div>` : '';
  return `<section class="cx-panel cx-hist"><div class="cx-hh"><h3>History</h3>
      <label class="cx-tg"><input type="checkbox" id="cxOnly" ${CX.only ? 'checked' : ''}> Only rows with ${CX.pin != null ? CX.pin : 'the picked value'}</label>
      ${CX.pin != null ? `<button class="link" id="cxUnpin">Clear ${CX.pin}</button>` : ''}<button class="link" id="cxClear">Clear history</button></div>${fmBar}
    <div class="scroll"><table class="cx-t"><thead><tr><th>Entry</th>${keys.map(k => `<th style="--h:${cxHue(k)}">${esc(cxName(k))}</th>`).join('')}<th></th></tr></thead>
    <tbody>${rows.map(r => `<tr${fv && r.i === fi ? ' class="cx-fmsrc"' : ''}><td><button class="cx-mt" data-cxload="${esc(r.h)}" data-cxi="${r.i}">${esc(r.h)}</button></td>${r.v.map((v, j) => `<td><button class="cx-v${CX.pin === v ? ' pin' : ''}${hitAt(r, j) || (fv && r.i === fi && rows.some(o => o.i !== fi && o.v[j] === v)) ? ' fm' : ''}" style="--h:${cxHue(keys[j])}" data-cxpin="${v}">${v}</button></td>`).join('')}<td><button class="cx-x" data-cxdel="${r.i}" aria-label="Remove ${esc(r.h)}">×</button></td></tr>`).join('')}</tbody></table></div></section>`;
}
function cxAddHist() {
  const w = CX.word.trim(); if (!w || cxNumOnly(w)) return;
  CX.hist = [w, ...CX.hist.filter(h => h.toLowerCase() !== w.toLowerCase())].slice(0, 200); cxSave(); cxOut();
}

/* ---------- AstroNumeric ---------- */
const cxISO = t => new Date(t).toISOString().slice(0, 10);
const cxIntl = (t, cal) => { try { return new Intl.DateTimeFormat(`en-u-ca-${cal}`, { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' }).format(new Date(t)); } catch (e) { return ''; } };
function cxIsoWeek(t) { const d = new Date(t), wd = (d.getUTCDay() + 6) % 7, th = t - wd * GE.DAY + 3 * GE.DAY, y = new Date(th).getUTCFullYear(); return 1 + Math.floor((th - Date.UTC(y, 0, 4) + ((new Date(Date.UTC(y, 0, 4)).getUTCDay() + 6) % 7) * GE.DAY) / (7 * GE.DAY)); }
function cxNextMoons(t) {
  let nm = null, fm = null, prev = GE.sky(t);
  for (let i = 1; i <= 31 && (!nm || !fm); i++) {
    const s = GE.sky(t + i * GE.DAY);
    if (!nm && s.age < prev.age) nm = t + i * GE.DAY;
    if (!fm && prev.illum >= 97 && s.illum < prev.illum) fm = t + (i - 1) * GE.DAY;
    prev = s;
  }
  return { nm, fm };
}
const RULERS = { Sunday: 'Sun', Monday: 'Moon', Tuesday: 'Mars', Wednesday: 'Mercury', Thursday: 'Jupiter', Friday: 'Venus', Saturday: 'Saturn' };
const SIGN_RULERS = { Aries: 'Mars', Taurus: 'Venus', Gemini: 'Mercury', Cancer: 'Moon', Leo: 'Sun', Virgo: 'Mercury', Libra: 'Venus', Scorpio: 'Pluto', Sagittarius: 'Jupiter', Capricorn: 'Saturn', Aquarius: 'Uranus', Pisces: 'Neptune' };
function renderAstro() {
  if (!CX.dA) CX.dA = today(); if (!CX.dB) CX.dB = S.game?.date && S.game.date !== CX.dA ? S.game.date : today();
  let picks = []; try { picks = ready() ? datePicks() : [['Today', today()]]; } catch (e) { picks = [['Today', today()]]; }
  const pick = w => `<select data-cxfill="${w}" aria-label="Fill from"><option value="">Fill from…</option>${picks.map(([l, d]) => `<option value="${esc(d)}">${esc(l)} · ${esc(d)}</option>`).join('')}</select>`;
  $('cxPane').innerHTML = `<div class="cx-dates">
      <label class="cx-dl"><span>Date</span><input type="date" id="cxA" value="${esc(CX.dA)}">${pick('A')}</label>
      <label class="cx-dl"><span>Compare with</span><input type="date" id="cxB" value="${esc(CX.dB)}">${pick('B')}</label>
    </div><div id="cxAstro"></div>`;
  cxAstroOut();
}
function cxMoon(age) {
  const f = (age + .5) / 29.530588853, k = Math.cos(2 * Math.PI * f), r = 20, rx = Math.abs(k) * r, wax = f < .5;
  const lit = wax ? `M0,-${r} A${r},${r} 0 0 1 0,${r} A${rx.toFixed(2)},${r} 0 0 ${k > 0 ? 0 : 1} 0,-${r}Z` : `M0,-${r} A${r},${r} 0 0 0 0,${r} A${rx.toFixed(2)},${r} 0 0 ${k > 0 ? 1 : 0} 0,-${r}Z`;
  return `<svg class="cx-moon" viewBox="-24 -24 48 48" aria-hidden="true"><circle r="${r}" class="dk"/><path d="${lit}" class="lt"/><circle r="${r}" class="rim"/></svg>`;
}
function cxDay(t, label) {
  const d = new Date(t), wd = GE.WD[d.getUTCDay()], sk = GE.sky(t + GE.DAY / 2), doy = GE.diff(Date.UTC(d.getUTCFullYear(), 0, 1), t) + 1;
  const diy = GE.diff(Date.UTC(d.getUTCFullYear(), 0, 1), Date.UTC(d.getUTCFullYear() + 1, 0, 1)), mn = cxNextMoons(t), ruler = RULERS[wd];
  const fact = (l, v, n) => `<div><span>${l}</span><b>${n != null ? `<button class="cx-nv" data-num="${n}">${esc(v)}</button>` : esc(v)}</b></div>`;
  const words = [wd, GE.MONTHS[d.getUTCMonth()], ruler, sk.sun, sk.moon, SIGN_RULERS[sk.moon], sk.phase].filter((x, i, a) => x && a.indexOf(x) === i);
  const keys = cxOn().slice(0, 4);
  return `<section class="cx-panel cx-day">
    <div class="cx-dh">${cxMoon(sk.age)}
      <div><span class="cx-eq">${esc(label)}</span><b class="cx-date">${wd}, ${d.getUTCDate()} ${GE.MONTHS[d.getUTCMonth()]} ${d.getUTCFullYear()}</b>
      <span class="cx-cn">${esc(sk.phase)} · ${sk.illum}% lit · Sun in ${esc(sk.sun)} · Moon in ${esc(sk.moon)}</span></div></div>
    <div class="cx-facts">${fact('Day of year', doy, doy)}${fact('Days left', diy - doy, diy - doy)}${fact('ISO week', cxIsoWeek(t), cxIsoWeek(t))}${fact('Day ruler', ruler)}
      ${fact('Lunation (Brown)', GE.bln(t), GE.bln(t))}${fact('Moon age', `${sk.age} days`, sk.age)}${fact('Julian Day', Math.floor(t / GE.DAY + 2440588))}
      ${mn.fm ? fact('Next full moon', `${GE.fmt(mn.fm)} · in ${GE.diff(t, mn.fm)} days`, GE.diff(t, mn.fm)) : ''}${mn.nm ? fact('Next new moon', `${GE.fmt(mn.nm)} · in ${GE.diff(t, mn.nm)} days`, GE.diff(t, mn.nm)) : ''}
      ${fact('Hebrew', cxIntl(t, 'hebrew'))}${fact('Islamic', cxIntl(t, 'islamic-umalqura'))}</div>
    <div class="cx-cols"><div><h3>Date numerology</h3><table class="cx-nt">${GE.dateNums(t).map(r => `<tr><td>${esc(r.t)}</td><td><button class="cx-nv" data-num="${r.n}">${r.n}</button></td></tr>`).join('')}</table></div>
      <div><h3>Words of the day</h3><table class="cx-nt"><thead><tr><th></th>${keys.map(k => `<th style="--h:${cxHue(k)}">${esc(cxName(k))}</th>`).join('')}</tr></thead>${words.map(x => `<tr><td>${esc(x)}</td>${keys.map(k => `<td><button class="cx-nv" style="--h:${cxHue(k)}" data-num="${cxVal(x, k)}">${cxVal(x, k)}</button></td>`).join('')}</tr>`).join('')}</table>
      ${cxEvents(t)}</div></div>
  </section>`;
}
function cxEvents(t) {
  const d = new Date(t), md = `${String(d.getUTCMonth() + 1).padStart(2, '0')}-${String(d.getUTCDate()).padStart(2, '0')}`;
  const ev = (S.set.events?.length ? S.set.events : EVENTS_DEFAULT).map(e => Array.isArray(e) ? { name: e[0], date: e[1] } : e).filter(e => e.date && e.date.slice(5) === md && e.date < cxISO(t));
  return ev.length ? `<h3>Anniversaries</h3><ul class="cx-ml">${ev.map(e => { const y = d.getUTCFullYear() - +e.date.slice(0, 4); return `<li><span class="cx-evn">${esc(e.name)}</span><span>${esc(e.date.slice(0, 4))} · <button class="cx-nv" data-num="${y}">${y}</button> years</span></li>`; }).join('')}</ul>` : '';
}
function cxAstroOut() {
  const o = $('cxAstro'); if (!o) return;
  const a = GE.pd(CX.dA), b = GE.pd(CX.dB);
  if (isNaN(a)) { o.innerHTML = '<p class="cx-note">Pick a date.</p>'; return; }
  let span = '';
  if (!isNaN(b) && a !== b) {
    const [lo, hi] = a < b ? [a, b] : [b, a], D = GE.durations(lo, hi, CX.incl), S2 = GE.spansX(lo, hi, CX.incl);
    const row = (l, n, v) => `<div><span>${l}</span><button class="cx-nv" data-num="${n}">${esc(v ?? n)}</button></div>`;
    span = `<section class="cx-panel cx-span"><div class="cx-hh"><h3>${esc(GE.fmt(lo))} → ${esc(GE.fmt(hi))}</h3><label class="cx-tg"><input type="checkbox" id="cxIncl" ${CX.incl ? 'checked' : ''}> Count the end day</label></div>
      <div class="cx-spanbig"><b>${D.days}</b><span>days</span></div>
      <div class="cx-facts">${S2.map(s => row(s.t.replace(/^exactly /, 'Exactly '), s.n, s.n)).join('')}${row('Weeks', D.w)}${row('Months', D.m)}${row('Years', D.y)}</div>
      <p class="cx-note">${GE.fmt(hi)} is ${D.days} days ${a < b ? 'after' : 'before'} ${GE.fmt(a)}</p></section>`;
  }
  o.innerHTML = span + cxDay(a, 'Date') + (!isNaN(b) && a !== b ? cxDay(b, 'Compare with') : '');
}

/* ---------- entry menu: right-click (or long-press) a history entry ---------- */
function cxMenuClose() { document.querySelector('.cx-menu')?.remove(); }
function cxMenu(i, x, y) {
  cxMenuClose(); const h = CX.hist[i]; if (h == null) return;
  const m = document.createElement('div'); m.className = 'cx-menu'; m.setAttribute('role', 'menu');
  m.innerHTML = `<button role="menuitem" data-cxm="find" data-i="${i}">Find Matches</button><button role="menuitem" data-cxm="load" data-i="${i}">Open in calculator</button>
    <button role="menuitem" data-cxm="del" data-i="${i}">Remove</button><button role="menuitem" data-cxm="below" data-i="${i}">Remove All Below</button>`;
  document.body.appendChild(m);
  const r = m.getBoundingClientRect(); m.style.left = Math.max(8, Math.min(x, innerWidth - r.width - 8)) + 'px'; m.style.top = Math.max(8, Math.min(y, innerHeight - r.height - 8)) + 'px';
  m.querySelector('button').focus({ preventScroll: true });
}
document.addEventListener('contextmenu', e => {
  const b = e.target.closest?.('#v-calc .cx-hist .cx-mt'); if (!b) return;
  e.preventDefault(); cxMenu(+b.dataset.cxi, e.clientX, e.clientY);
});
document.addEventListener('click', e => {
  const it = e.target.closest?.('.cx-menu [data-cxm]');
  if (!it) { if (!e.target.closest?.('.cx-menu')) cxMenuClose(); return; }
  const i = +it.dataset.i, h = CX.hist[i], a = it.dataset.cxm; cxMenuClose(); if (h == null) return;
  if (a === 'find') { CX.fm = h; cxOut(); document.querySelector('#v-calc .cx-hist')?.scrollIntoView({ block: 'start', behavior: motionOff() ? 'auto' : 'smooth' }); }
  if (a === 'load') { CX.word = h; cxSave(); const w = $('cxWord'); if (w) w.value = h; cxOut(); window.scrollTo({ top: 0, behavior: motionOff() ? 'auto' : 'smooth' }); }
  if (a === 'del') { CX.hist.splice(i, 1); cxSave(); cxOut(); }
  if (a === 'below') { CX.hist = CX.hist.slice(0, i + 1); cxSave(); cxOut(); }
}, true);
// touch: hold an entry for half a second (iPhone has no contextmenu event)
let cxHold = 0, cxHeld = false;
document.addEventListener('touchstart', e => { const b = e.target.closest?.('#v-calc .cx-hist .cx-mt'); if (!b) return; cxHeld = false; const t = e.touches[0];
  clearTimeout(cxHold); cxHold = setTimeout(() => { cxHeld = true; cxMenu(+b.dataset.cxi, t.clientX, t.clientY); }, 500); }, { passive: true });
['touchend', 'touchmove', 'touchcancel'].forEach(k => document.addEventListener(k, () => clearTimeout(cxHold), { passive: true }));
document.addEventListener('click', e => { if (cxHeld && e.target.closest?.('#v-calc .cx-mt')) { cxHeld = false; e.preventDefault(); e.stopImmediatePropagation(); } }, true);
document.addEventListener('keydown', e => { if (e.key === 'Escape' && document.querySelector('.cx-menu')) { e.stopPropagation(); cxMenuClose(); } }, true);
addEventListener('scroll', cxMenuClose, { passive: true });
/* ---------- events ---------- */
document.addEventListener('click', e => {
  if (!e.target.closest('#v-calc')) return;
  const t = e.target.closest('button,[data-cxtab]'); if (!t) return;
  if (t.dataset.cxtab) { CX.tab = t.dataset.cxtab; cxSave(); renderCalc(); return; }
  if (t.id === 'cxAdd') { cxAddHist(); $('cxWord')?.focus(); return; }
  if (t.id === 'cxView') { const box = $('cxViewBox'), open = box.hidden; box.hidden = !open; t.setAttribute('aria-expanded', open); if (open) { $('cxPickBox').hidden = true; $('cxPick').setAttribute('aria-expanded', false); } return; }
  if (t.dataset.cxshow) { const k = t.dataset.cxshow; CX.show[k] = !CX.show[k]; t.setAttribute('aria-pressed', CX.show[k]); cxSave(); if (k === 'hint') { const h = document.querySelector('.cx-bar .cx-hint'); if (h) h.hidden = !CX.show.hint; else if (CX.show.hint) $('cxView').insertAdjacentHTML('afterend', '<span class="cx-hint">Enter adds to history · click a value to match it · right-click or hold an entry for Find Matches</span>'); } cxOut(); return; }
  if (t.dataset.cxsrc) { const k = t.dataset.cxsrc; CX.srcs[k] = !CX.srcs[k]; t.setAttribute('aria-pressed', CX.srcs[k]); cxSave(); cxOut(); return; }
  if (t.dataset.cxview === 'all') { CX_PARTS.forEach(([k]) => CX.show[k] = true); CX_SRCS.forEach(k => CX.srcs[k] = true); cxSave(); renderGem(); $('cxViewBox').hidden = false; $('cxView').setAttribute('aria-expanded', true); return; }
  if (t.id === 'cxPick') { $('cxViewBox').hidden = true; $('cxView').setAttribute('aria-expanded', false); const box = $('cxPickBox'), open = box.hidden; box.hidden = !open; t.setAttribute('aria-expanded', open); return; }
  if (t.dataset.cxc) { const k = t.dataset.cxc; CX.ciphers = CX.ciphers.includes(k) ? CX.ciphers.filter(x => x !== k) : cxAll().filter(x => x === k || CX.ciphers.includes(x)); t.setAttribute('aria-pressed', CX.ciphers.includes(k)); $('cxPick').textContent = `Ciphers · ${cxOn().length}`; cxSave(); cxOut(); return; }
  if (t.dataset.cxset) { CX.ciphers = t.dataset.cxset === 'all' ? cxAll() : t.dataset.cxset === 'none' ? [] : ['ord', 'red', 'rev', 'rred']; cxSave(); cxPickBox(); $('cxPick').textContent = `Ciphers · ${cxOn().length}`; cxOut(); return; }
  if (t.id === 'cxCus') { cxCusBox(); return; }
  if (t.id === 'cxCusSave') { const vals = [...document.querySelectorAll('[data-cxv]')].map(i => Math.round(+i.value) || 0); CX.custom = { name: $('cxCusName').value.trim() || 'Custom', vals }; if (!CX.ciphers.includes('cus')) CX.ciphers.push('cus'); cxIdx?.forEach(x => delete x.v.cus); cxSave(); cxPickBox(); $('cxPick').textContent = `Ciphers · ${cxOn().length}`; cxOut(); toast('Custom cipher saved'); return; }
  if (t.id === 'cxCusDel') { CX.custom = null; CX.ciphers = CX.ciphers.filter(k => k !== 'cus'); if (CX.focus === 'cus') CX.focus = 'ord'; cxSave(); cxPickBox(); $('cxPick').textContent = `Ciphers · ${cxOn().length}`; cxOut(); return; }
  if (t.dataset.cxf) { CX.focus = t.dataset.cxf; CX.pin = +t.dataset.cxpin; cxSave(); cxOut(); return; }
  if (t.dataset.cxpin) { const v = +t.dataset.cxpin; CX.pin = CX.pin === v ? null : v; cxSave(); cxOut(); return; }
  if (t.dataset.cxload != null) { CX.word = t.dataset.cxload; cxSave(); const i = $('cxWord'); if (i) i.value = CX.word; cxOut(); window.scrollTo({ top: 0, behavior: motionOff() ? 'auto' : 'smooth' }); return; }
  if (t.dataset.cxdel) { CX.hist.splice(+t.dataset.cxdel, 1); cxSave(); cxOut(); return; }
  if (t.id === 'cxClear') { CX.hist = []; CX.pin = null; cxSave(); cxOut(); return; }
  if (t.id === 'cxFmOff') { CX.fm = null; cxOut(); return; }
  if (t.id === 'cxUnpin') { CX.pin = null; cxSave(); cxOut(); return; }
  if (t.id === 'cxChart') { CX.chart = !CX.chart; cxSave(); cxOut(); return; }
});
document.addEventListener('input', e => {
  if (e.target.id === 'cxWord') { CX.word = e.target.value; cxSave(); cxOut(); }
});
document.addEventListener('change', e => {
  const t = e.target; if (!t.closest?.('#v-calc')) return;
  if (t.id === 'cxOnly') { CX.only = t.checked; cxSave(); cxOut(); }
  if (t.id === 'cxA' || t.id === 'cxB') { CX[t.id === 'cxA' ? 'dA' : 'dB'] = t.value; cxSave(); cxAstroOut(); }
  if (t.dataset.cxfill && t.value) { CX['d' + t.dataset.cxfill] = t.value; cxSave(); renderAstro(); }
  if (t.id === 'cxIncl') { CX.incl = t.checked; cxSave(); cxAstroOut(); }
});
document.addEventListener('keydown', e => {
  if (e.target.id !== 'cxWord') return;
  if (e.key === 'Enter') { e.preventDefault(); cxAddHist(); }
  if (e.key === 'Escape') { e.target.value = ''; CX.word = ''; cxSave(); cxOut(); }
});
