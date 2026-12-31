/* ---------- X card: a match's pick and its best links as one picture for a post ----------
   Only shown in a browser that was opened once with the owner's private link (#card/<key>). The site keeps just the key's
   SHA-256, so the link can't be worked out from the code. The numbers on a card are the ones every visitor sees in the decode. */
const XC_HASH = '117bbf0040b0711f88b05918c15169ad90a976e98898109e6eea3f6f74fd5c6b', XC_LS = 'gp-card', XC = { on: false, src: null, off: new Set(), url: '', n: 0 };
const XC_COL = { page: '#131314', card: '#060606', edge: '#4b4b4d', cell: '#1c1c1c', cell2: '#141414', gold: '#ffa51e', num: '#add8e6', let: '#ee9a5c', ink: '#ffffff' };
const XC_CIPH = { Ordinal: ['ord', '#00ba00'], Reduction: ['red', '#587dfe'], Reverse: ['rev', '#50eb15'], 'Rev Reduction': ['rred', '#64e2e2'] };
const XC_ICON = { nhl: '🏒', nba: '🏀', nfl: '🏈', mlb: '⚾' };

/* ---- wording: each line is a list of [text, colour, bold] ---- */
function xcShort(t, names, the) { for (const [full, short] of names) t = t.split(full).join((the && full !== short ? 'the ' : '') + short); return t.replace(/s's\b/g, "s'"); }
// "Ottawa Senators (at home) can improve to 14-4 (wins-losses)" -> Senators can improve to | 14-4 at home
function xcResult(t, names) {
  const m = /^(.*?)(?: \(([^)]*)\))? can (.*)$/.exec(t); if (!m) return [[xcShort(t, names), 'ink', 1]];
  const i = m[3].search(/\d/), head = i < 0 ? m[3] : m[3].slice(0, i); let tail = i < 0 ? '' : m[3].slice(i).replace(/ \(wins-[^)]*\)/, '');
  const word = { 'at home': 'home', 'on the road': 'road', 'all-time': 'all-time' }[m[2]], count = /^(\d+) (.+)$/.exec(tail);
  if (word) tail = count ? `${count[1]} ${word} ${count[2]}` : `${tail} ${m[2]}`; else if (m[2] && m[2] !== 'season') tail += ` (${m[2]})`;
  return [[xcShort(`${m[1]} can ${head}`, names), 'ink', 1], [xcShort(tail, names), 'gold', 1]];
}
// what a link stands on: a word with its letters, a stretch of time, or a plain line
function xcSource(t, names, date) {
  let m = /^"(.+)" = (\d+) \((.+)\)$/.exec(t); if (m && XC_CIPH[m[3]]) return { word: m[1], n: +m[2], ciph: m[3] };
  m = /^(\d+) date numerology: (.+)$/.exec(t); if (m) return { line: [[`${date}: `, 'gold', 1], [`${m[2]} = `, 'ink'], [m[1], 'num', 1]] };
  m = /^(?:exactly )?((?:\d+ (?:years?|months?|weeks?|days?)(?:, )?)+) (since|after|before|until) (.+?)(?: \(\w+ (\w+) (\d+) (\d{4}) → \w+ (\w+) (\d+) (\d{4})\))?$/.exec(t);
  if (m) { const from = m[2] === 'since' || m[2] === 'after', d = m[4] && (from ? [m[4], m[5], m[6]] : [m[7], m[8], m[9]]); return { span: m[1].split(', ').map(p => p.split(' ')), top: [[cap(xcShort(m[2] === 'since' ? m[3] : `${m[2]} ${m[3]}`, names, true).replace(/^the /, '')) + (d ? ', ' : ''), 'ink'], ...(d ? [[`${xcMonth(d[0])} ${d[1]}, ${d[2]}`, 'gold', 1]] : [])] }; }
  return { line: [[cap(xcShort(t, names)), 'ink']] };
}
const xcMonth = a => ({ Jan: 'January', Feb: 'February', Mar: 'March', Apr: 'April', Jun: 'June', Jul: 'July', Aug: 'August', Sep: 'September', Oct: 'October', Nov: 'November', Dec: 'December' })[a] || a;
function xcStep(t) { // the number the step lands on stands out: "31 is the 11th prime", "the 13th composite is 22"
  const m = /^(\d+ is the )(\d+\w\w)( .+)$/.exec(t) || /^(.+ )(\d+)()$/.exec(t); return m ? [[cap(m[1]), 'ink'], [m[2], 'num', 1], [m[3], 'ink']] : [[cap(t), 'ink']];
}
// links that stand on the same source share one card: [{ key, src, steps, results }]
function xcGroups(matches, names, date) {
  const L = [];
  for (const m of matches) {
    const H = m.sc?.hits || [], id = h => h.t + '|' + (h.chain || []).join(); if (!H.length) continue;
    const res = xcResult(m.e.t, names), old = L.find(c => H.some(h => id(h) === c.key));
    if (old) { if (old.results.length < 3 && !old.results.some(r => String(r) === String(res))) old.results.push(res); continue; }
    L.push({ key: id(H[0]), src: xcSource(H[0].t, names, date), steps: (H[0].chain || []).map(xcStep), results: [res] });
  }
  return L;
}

/* ---- drawing, 1600 wide ---- */
const xcFont = (px, b) => `${b ? 700 : 400} ${px}px Calibri, Carlito, "Instrument Sans", sans-serif`;
function xcLine(size, parts, h = size + 14) { // one centred line, made smaller when it would not fit
  return { h, draw(c, y) {
    const w = k => parts.reduce((s, [t, , b, px]) => { c.font = xcFont((px || size) * k, b); return s + c.measureText(t).width; }, 0), k = Math.min(1, 1440 / w(1)); let x = 800 - w(k) / 2;
    c.textAlign = 'left'; c.textBaseline = 'alphabetic'; for (const [t, col, b, px] of parts) { c.font = xcFont((px || size) * k, b); c.fillStyle = XC_COL[col]; c.fillText(t, x, y + h - 14); x += c.measureText(t).width; }
  } };
}
function xcWord({ word, n, ciph }) { // every letter over its value, each word's sum, the total
  const [key, col] = XC_CIPH[ciph], ws = word.split(' ').map(w => ({ sum: GE.gem(w, key), L: (w.match(/\d+|\D/g) || []).map(ch => [ch, /\d/.test(ch) ? +ch : GE.gem(ch, key) || '']) }));
  return { h: 180, draw(c, y) {
    const mw = (t, px, b) => { c.font = xcFont(px, b); return c.measureText(String(t)).width; };
    const size = k => { const L = ws.map(w => w.L.map(([ch, v]) => Math.max(46 * k, mw(ch, 44 * k, 1) + 14 * k, mw(v, 42 * k) + 16 * k))), S = ws.map(w => ws.length > 1 ? mw(w.sum, 56 * k) + 26 * k : 0), E = mw(n, 84 * k, 1) + 44 * k; return { L, S, E, full: L.flat().reduce((a, b) => a + b, 0) + S.reduce((a, b) => a + b, 0) + E + 16 * k * ws.length }; };
    let k = 1, z = size(1); while (z.full > 1440 && k > .3) z = size(k -= .02);
    const put = (t, px, b, colr, x, yy, base = 'alphabetic') => { c.font = xcFont(px * k, b); c.fillStyle = colr; c.textAlign = 'center'; c.textBaseline = base; c.fillText(String(t), x, yy); };
    let x = 800 - z.full / 2; const h = 108 * k; c.fillStyle = XC_COL.cell2; c.fillRect(x, y, z.full, h);
    ws.forEach((w, i) => {
      const ww = z.L[i].reduce((a, b) => a + b, 0) + 16 * k; c.fillStyle = XC_COL.cell; c.fillRect(x, y, ww, h); x += 8 * k;
      w.L.forEach(([ch, v], j) => { const lw = z.L[i][j]; put(ch, 44, 1, XC_COL.let, x + lw / 2, y + 46 * k); put(v, 42, 0, XC_COL.ink, x + lw / 2, y + 94 * k); x += lw; });
      x += 8 * k; if (z.S[i]) { put(w.sum, 56, 0, col, x + z.S[i] / 2, y + h / 2, 'middle'); x += z.S[i]; }
    });
    c.fillStyle = XC_COL.cell; c.fillRect(x, y, z.E, h); put(n, 84, 1, col, x + z.E / 2, y + h / 2, 'middle');
    k = 1; put(ciph.replace('Rev ', 'Reverse '), 44, 1, col, 800, y + h + 42);
  } };
}
function xcBlocks(g) {
  const s = g.src, top = s.word ? [xcWord(s)] : s.span ? [xcLine(44, s.top), xcLine(92, s.span.flatMap(([n, u], i) => [[n, 'num', 1], [` ${u}${i < s.span.length - 1 ? ',  ' : ''}`, 'ink', 0, 50]]))] : [xcLine(44, s.line)];
  return [...top, ...g.steps.map(p => xcLine(44, p)), ...g.results.map(r => xcLine(50, r))];
}
function xcDraw(cards) {
  const gap = 26, hs = cards.map(b => b.reduce((s, x) => s + x.h, 0) + 14 * (b.length - 1) + 52), cv = document.createElement('canvas'); cv.width = 1600; cv.height = Math.round(hs.reduce((a, b) => a + b, 0) + gap * (cards.length + 1));
  const c = cv.getContext('2d'); c.fillStyle = XC_COL.page; c.fillRect(0, 0, cv.width, cv.height); let y = gap;
  cards.forEach((b, i) => {
    c.beginPath(); c.roundRect(gap + 2, y + 2, 1600 - 2 * gap - 4, hs[i] - 4, 24); c.fillStyle = XC_COL.card; c.fill(); c.lineWidth = 4; c.strokeStyle = XC_COL.edge; c.stroke();
    let yy = y + 26; for (const x of b) { x.draw(c, yy); yy += x.h + 14; } y += hs[i] + gap;
  });
  return cv;
}

/* ---- the view in the tools menu ---- */
function xcRead({ g, X }) {
  const name = sd => { const n = g[sd].name, f = teamFind(n, g.sport); return [n, !isFootball(g.sport) && f?.t[1] ? f.t[1].split(',')[0].trim() : n]; };
  const h = name('home'), a = name('away'), o = X.lean || X.ranked[0], d = new Date(g.date + 'T12:00'), day = d.toLocaleDateString('en-US', { month: 'long', day: 'numeric' });
  const L = xcGroups(mShow(X.outcomes[o].matches || []).filter(m => mPts(m) > 0), [h, a], day).slice(0, 8);
  return { L, head: [xcLine(84, [[`${h[1]} vs ${a[1]}`, 'ink', 1]]), xcLine(56, [[o === 'draw' ? 'Draw' : `${(o === 'home' ? h : a)[1]} Win`, 'gold', 1]])],
    title: `${XC_ICON[g.sport] || '⚽'} ${h[0]} vs ${a[0]} | ${day}, ${d.getFullYear()}` };
}
const xcSay = c => { const s = c.src; return `${s.word ? `${s.word} = ${s.n}` : s.span ? `${s.top[0][0].replace(/, $/, '')}, ${s.span.map(p => p.join(' ')).join(', ')}` : s.line.map(p => p[0]).join('')}: ${c.results.map(r => r.map(p => p[0]).join('')).join(', ')}`; };
function xcView(el, src) {
  XC.src = src; const { L, title } = xcRead(src); XC.off = new Set(L.slice(4).map((c, i) => i + 4));
  el.innerHTML = `<div class="tm-scroll tm-pad xc"><p class="tm-note" id="xcSay" aria-live="polite">Title for the post. Tap it to copy.</p><p class="xc-title" role="button" tabindex="0">${esc(title)}</p>
    <div class="xc-in"><img id="xcImg" alt="${esc(title)}"><div><p class="tm-note">Hold the picture, or right-click it, to save it. Choose what goes on it:</p>
    ${L.map((c, i) => `<label class="xc-l"><input type="checkbox" data-xc="${i}"${XC.off.has(i) ? '' : ' checked'}><span>${esc(xcSay(c))}</span></label>`).join('')}</div></div></div>`;
  el.querySelector('.xc').addEventListener('change', e => { const i = e.target.dataset.xc; if (i == null) return; e.target.checked ? XC.off.delete(+i) : XC.off.add(+i); xcPaint(); });
  const t = el.querySelector('.xc-title'); t.addEventListener('click', () => xcCopy(title)); t.addEventListener('keydown', e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); xcCopy(title); } });
  xcPaint();
}
async function xcCopy(t) {
  let ok = true; try { await navigator.clipboard.writeText(t); } catch (e) { ok = false; }
  const s = $('xcSay'); if (s) s.textContent = ok ? 'Title copied.' : 'Your browser blocked copying. Select the title and copy it yourself.';
}
async function xcPaint() {
  const src = XC.src, n = ++XC.n; try { await Promise.all([document.fonts.load('400 50px "Instrument Sans"'), document.fonts.load('700 50px "Instrument Sans"')]); } catch (e) {}
  if (n !== XC.n || !$('xcImg')) return; const { L, head } = xcRead(src);
  xcDraw([head, ...L.filter((c, i) => !XC.off.has(i)).map(xcBlocks)]).toBlob(b => { const im = $('xcImg'); if (!im || !b || n !== XC.n) return; if (XC.url) URL.revokeObjectURL(XC.url); im.src = XC.url = URL.createObjectURL(b); }, 'image/png');
}
function xcOpen(g, X) { if (!$('lkMenu')?.open) tmToggle(); tmShow('card', { g, X }); }

/* ---- the private link ---- */
async function xcUnlock() {
  const m = /^#card\/([\w-]+)$/.exec(location.hash); let k = m?.[1]; try { k ||= localStorage.getItem(XC_LS); } catch (e) {} if (!k || !crypto.subtle) return;
  const h = [...new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(k)))].map(b => b.toString(16).padStart(2, '0')).join(''); if (h !== XC_HASH) return;
  XC.on = true; if (m) { try { localStorage.setItem(XC_LS, k); } catch (e) {} history.replaceState(null, '', '#today'); showView(); toast('X cards are on in this browser'); }
  if (view === 'today') dkMain();
}
BOOT.push(xcUnlock); addEventListener('hashchange', () => { if (location.hash.startsWith('#card/')) xcUnlock(); });
