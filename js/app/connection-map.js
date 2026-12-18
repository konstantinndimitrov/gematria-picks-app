/* ---------- connection map: animated, click to zoom into a connection ---------- */
const mapRoot = () => document.querySelector('body > .webwrap.full, #pSheet > .webwrap.full') || document.querySelector('#pSheet[open] .webwrap') || document.querySelector(`#v-${typeof view === 'undefined' ? '' : view} .webwrap`);
let webData = null, webFocus = null, webVB = null, webAnim = 0, webGeo = null, webDrawn = '';
// map filters: exact links only, one team's sources only
let webExact = false, webSide = 'all';
const webKeep = h => (!webExact || !h.hop) && (webSide === 'all' || webData?.ctx === 'player' || h.owner === webSide);
const reduceMotion = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
const ease = t => t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
function setVB(svg, vb) { webVB = vb; svg.setAttribute('viewBox', vb.map(v => v.toFixed(1)).join(' ')); }
// cubic-bezier(.32,.72,0,1): the drawer curve, solved for x → y
const bezier = (x1, y1, x2, y2) => t => { let u = t; for (let i = 0; i < 8; i++) { const x = 3 * (1 - u) ** 2 * u * x1 + 3 * (1 - u) * u * u * x2 + u ** 3 - t, dx = 3 * (1 - u) ** 2 * x1 + 6 * (1 - u) * u * (x2 - x1) + 3 * u * u * (1 - x2); if (Math.abs(x) < 1e-5 || !dx) break; u = Math.min(1, Math.max(0, u - x / dx)); } return 3 * (1 - u) ** 2 * u * y1 + 3 * (1 - u) * u * u * y2 + u ** 3; };
const easeDrawer = bezier(0.32, 0.72, 0, 1);
function animVB(svg, to, ms = 400) {
  cancelAnimationFrame(webAnim);
  const from = webVB || to.slice();
  if (reduceMotion()) { setVB(svg, to); return; }
  const t0 = performance.now();
  const step = now => { const k = Math.min(1, (now - t0) / ms), e = easeDrawer(k); setVB(svg, from.map((v, i) => v + (to[i] - v) * e)); if (k < 1) webAnim = requestAnimationFrame(step); };
  webAnim = requestAnimationFrame(step);
}
function drawWeb() {
  const fig = mapRoot()?.querySelector('.fig'); if (!fig || !webData) return;
  const svg = fig.querySelector('svg'), Wd = fig.clientWidth; if (!Wd) return;
  const wrap = mapRoot(), big = !!wrap?.classList.contains('full');
  const pkS = sr => webData.ctx === 'result' && typeof isPeak === 'function' && (sr.edges || sr.sc.hits.map(h => ({ hit: h }))).some(e => R.outs.some(o => R.outcomes[o].label === webData.label && isPeak(o, e.hit)));
  const ms = webData.matches.filter(m => m.sc.hits.some(webKeep)).sort((a, b) => pkS(b) - pkS(a)).slice(0, webMore ? 16 : 8), srcMap = new Map();
  if (!ms.length) { svg.innerHTML = ''; svg.setAttribute('height', 90); fig.style.height = '90px'; fig.dataset.empty = 'No links match these filters'; webGeo = null; return; }
  delete fig.dataset.empty;
  ms.forEach((m, i) => { const seen = new Set(); for (const h of m.sc.hits) { if (!webKeep(h) || seen.has(h.key)) continue; seen.add(h.key); if (!srcMap.has(h.key)) srcMap.set(h.key, { key: h.key, owner: h.owner, edges: [], w: 0, hit: h }); const so = srcMap.get(h.key); so.edges.push({ i, hop: h.hop, hit: h }); so.w += h.wt; } });
  const srcs = [...srcMap.values()].sort((a, b) => pkS(b) - pkS(a) || b.edges.length - a.edges.length || b.w - a.w).slice(0, webMore ? 28 : 14);
  const narrow = Wd < 560, rowH = narrow ? 40 : big ? 54 : 46, rows = Math.max(srcs.length, ms.length), H = rows * rowH + 24;
  const xs = narrow ? Wd * 0.6 : Wd * 0.4, xn = narrow ? Wd * 0.84 : Wd * 0.53, xr = xn + 26;
  const yS = i => 12 + (i + 0.5) * (rows * rowH / Math.max(srcs.length, 1)), yN = i => 12 + (i + 0.5) * (rows * rowH / ms.length);
  const col = o => o === 'home' ? 'var(--home)' : o === 'away' ? 'var(--away)' : 'var(--draw)';
  const fs = narrow ? 14 : 16, fit = (t, px) => { const m = Math.max(6, Math.floor(px / (fs * 0.47))); return t.length > m ? t.slice(0, m - 1) + '…' : t; };
  webGeo = { W: Wd, H, xs, xn, xr, narrow, srcs, ms, yS, yN };
  const sig = `${webData.label}|${webExact}|${webSide}|${Wd}|${ms.map(m => m.e.n).join(',')}`, fresh = sig.split('|')[0] + ms.map(m => m.e.n).join(',') !== webDrawn;
  webDrawn = sig.split('|')[0] + ms.map(m => m.e.n).join(',');
  let edges = '', nodes = '';
  let d = 0;
  srcs.forEach((sr, si) => { for (const e of sr.edges) { const y1 = yS(si), y2 = yN(e.i), mx = (xs + xn) / 2;
    edges += `<path class="edge${fresh ? ' draw' : ''}" data-s="${si}" data-n="${e.i}" data-hop="${e.hop}" d="M${xs + 7},${y1} C${mx},${y1} ${mx},${y2} ${xn - 22},${y2}" fill="none" stroke="${col(sr.owner)}" stroke-width="${e.hop ? 1.8 : 3}" pathLength="100" style="--d:${(d++ * 0.03).toFixed(2)}s"/>`; } });
  srcs.forEach((sr, si) => { const y = yS(si); nodes += `<g class="snode node" data-focus="src:${si}" tabindex="0" role="button" aria-label="${esc(short(sr.key))}: show how it connects" style="--d:${(si * 0.04).toFixed(2)}s"><rect x="0" y="${y - 18}" width="${xs + 12}" height="36" rx="6" class="hit" fill="transparent"/><circle cx="${xs}" cy="${y}" r="7" fill="${col(sr.owner)}"/>${pkS(sr) ? `<circle cx="${xs}" cy="${y}" r="11" fill="none" stroke="#f5c76b" stroke-width="2.5"/>` : ''}<text x="${xs - 14}" y="${y + 5.5}" text-anchor="end" font-size="${fs}" fill="currentColor">${pkS(sr) ? '<tspan fill="#f5c76b" font-weight="700">PEAK · </tspan>' : ''}${esc(fit(short(sr.key), xs - 14 - (pkS(sr) ? 70 : 0)))}</text></g>`; });
  ms.forEach((m, i) => { const y = yN(i); nodes += `<g class="nnode node" data-focus="num:${i}" tabindex="0" role="button" aria-label="${m.e.n}: ${esc(m.e.t)}. Show how it connects" style="--d:${(0.25 + i * 0.05).toFixed(2)}s"><circle class="halo" cx="${xn}" cy="${y}" r="28" fill="var(--accent)" opacity="0"/><circle cx="${xn}" cy="${y}" r="21" fill="var(--node)" stroke="var(--accent-line)" stroke-width="1.5"/><text x="${xn}" y="${y + 5}" text-anchor="middle" font-size="${narrow ? 13 : 15}" font-weight="700" fill="var(--node-ink)" style="stroke:none;font-family:var(--font-num)">${m.e.n}</text>${narrow ? '' : `<text class="rlab" x="${xr + 6}" y="${y + 5.5}" font-size="${fs}" fill="currentColor">${esc(fit(m.e.t, Wd - xr - 4))}</text>`}</g>`; });
  svg.innerHTML = `<rect class="bg" x="-5000" y="-5000" width="10000" height="10000" fill="transparent"/><g class="edges">${edges}</g><g class="nodes">${nodes}</g>`;
  svg.setAttribute('height', H); fig.style.height = H + 'px';
  // always start from the whole map at its new size; a selected number re-zooms below (applyFocus)
  cancelAnimationFrame(webAnim); setVB(svg, [0, 0, Wd, H]);
  svg.classList.toggle('fresh', fresh);
  if (fresh && !reduceMotion()) setTimeout(() => { svg.classList.remove('fresh'); svg.querySelectorAll('.edge.draw').forEach(p => { p.classList.remove('draw'); settleEdge(p); }); }, 1400);
  else svg.querySelectorAll('.edge').forEach(p => { p.classList.remove('draw'); settleEdge(p); });
  if (webFocus) applyFocus(false);
}
function settleEdge(p) { p.removeAttribute('pathLength'); const hop = +p.dataset.hop; if (hop === 1) p.setAttribute('stroke-dasharray', '6 4'); else if (hop === 2) p.setAttribute('stroke-dasharray', '2 4'); else p.removeAttribute('stroke-dasharray'); }
function focusBox(sIdx, nIdx) {
  const G = webGeo, ys = [...sIdx.map(G.yS), ...nIdx.map(G.yN)];
  const panelW = G.narrow ? 0 : Math.min(480, G.W * 0.5), vw = G.W - panelW, H = G.H;
  const cx0 = 0, cx1 = G.xn + 34, cy0 = Math.min(...ys) - 40, cy1 = Math.max(...ys) + 40;
  const sc = Math.max(1, Math.min(vw / (cx1 - cx0), H / (cy1 - cy0), 2.2));
  const w = G.W / sc, h = H / sc;
  return [(cx0 + cx1) / 2 - (vw / 2) / sc, (cy0 + cy1) / 2 - h / 2, w, h];
}
function applyFocus(animate = true) {
  const wrap = mapRoot(), fig = wrap?.querySelector('.fig'), svg = fig?.querySelector('svg'); if (!svg || !webGeo) return;
  const panel = wrap.querySelector('.focus');
  if (!webFocus) {
    wrap.classList.remove('focused'); svg.querySelectorAll('.dim,.hot,.flow,.sel').forEach(el => el.classList.remove('dim', 'hot', 'flow', 'sel'));
    panel.classList.remove('on'); setTimeout(() => { if (!webFocus) panel.hidden = true; }, reduceMotion() ? 0 : 450);
    animVB(svg, [0, 0, webGeo.W, webGeo.H]); return;
  }
  const [type, idx] = webFocus.split(':'), i = +idx, G = webGeo;
  if ((type === 'num' && !G.ms[i]) || (type === 'src' && !G.srcs[i])) { webFocus = null; return applyFocus(animate); }
  let sIdx = [], nIdx = [];
  if (type === 'num') { nIdx = [i]; G.srcs.forEach((s, si) => { if (s.edges.some(e => e.i === i)) sIdx.push(si); }); }
  else { sIdx = [i]; nIdx = [...new Set(G.srcs[i].edges.map(e => e.i))]; }
  svg.querySelectorAll('.edge').forEach(p => { const on = type === 'num' ? +p.dataset.n === i : +p.dataset.s === i; p.classList.toggle('dim', !on); p.classList.toggle('flow', on); });
  svg.querySelectorAll('.snode').forEach(g => { const si = +g.dataset.focus.split(':')[1]; g.classList.toggle('dim', !sIdx.includes(si)); g.classList.toggle('sel', type === 'src' && si === i); });
  svg.querySelectorAll('.nnode').forEach(g => { const ni = +g.dataset.focus.split(':')[1]; g.classList.toggle('dim', !nIdx.includes(ni)); g.classList.toggle('sel', type === 'num' && ni === i); });
  wrap.classList.add('focused');
  panel.innerHTML = type === 'num' ? focusNum(i) : focusSrc(i);
  panel.hidden = false; requestAnimationFrame(() => panel.classList.add('on')); panel.scrollTop = 0;
  if (animate) animVB(svg, focusBox(sIdx, nIdx)); else setVB(svg, focusBox(sIdx, nIdx));
}
function letterRow(ph, ck) {
  const L = GE.letters(ph, ck), digits = (String(ph).match(/\d+/g) || []).map(Number);
  return `<div class="lrow">${L.map(([c, v]) => `<span><b>${esc(c)}</b><i>${v}</i></span>`).join('')}${digits.map(n => `<span><b>${n}</b><i>${n}</i></span>`).join('')}</div>`;
}
function explainHit(h) {
  const kind = h.hop === 0 ? 'Exact match' : h.hop === 1 ? 'One step away' : 'Two steps away';
  let body = '';
  if (h.ph) body = `<p class="xs"><b>"${esc(h.ph)}"</b> = <b class="xv">${GE.gem(h.ph, h.ck)}</b> <span class="muted">in ${esc(GE.CIPHERS[h.ck]?.name || '')}</span></p>${letterRow(h.ph, h.ck)}`;
  else if (h.span) body = `<p class="xs">From <b>${esc(GE.fmt(h.span.from))}</b> to <b>${esc(GE.fmt(h.span.to))}</b> is <b class="xv">${esc(h.span.read)}</b></p>`;
  else body = `<p class="xs">${esc(h.t)}</p>`;
  const steps = h.chain.length ? `<ol class="steps">${h.chain.map(c => `<li>${esc(c)}</li>`).join('')}</ol>` : '';
  const where = [GE.CATS[h.cat] || h.cat, h.owner ? `${nm(h.owner)}${h.person ? ` (${h.person})` : ''}` : ''].filter(Boolean).join(' · ');
  const ch = h.chainWith ? `<p class="chainp"><span class="tag ch">chain</span> The same span also gives <b>${h.chainWith.x.n}</b> (${esc(h.chainWith.x.t.split(' (')[0])}), which is ${esc(h.chainWith.fact)}.</p>` : '';
  return `<div class="xh"><div class="xk"><span class="tag ${h.hop === 0 ? '' : h.hop === 1 ? 'l' : 'l2'}">${kind}</span><span class="xw">${esc(where)}</span></div>${body}${steps}${ch}</div>`;
}
function focusNum(i) {
  const m = webGeo.ms[i], o = webData, n = m.sc.hits.length;
  return `<div class="fhd"><button class="link" data-back>← Back to the map</button><button data-num="${m.e.n}">Number properties</button></div>
    <div class="fbig">${m.e.n}</div><h3>${esc(m.e.t)}</h3><p class="fsub">${o.ctx === 'player' ? `If ${esc(o.label)} scores` : `If it's a ${esc(o.label)}`} · ${n} connection${n > 1 ? 's' : ''}</p>
    ${m.sc.hits.map(explainHit).join('')}`;
}
function focusSrc(si) {
  const s = webGeo.srcs[si], nums = [...new Set(s.edges.map(e => e.i))];
  return `<div class="fhd"><button class="link" data-back>← Back to the map</button></div>
    <h3 style="font-size:24px">${esc(short(s.key))}</h3>${explainHit(s.hit)}
    <h3 style="margin-top:14px">Reaches ${nums.length} number${nums.length > 1 ? 's' : ''} for ${esc(webData.ctx === 'player' ? webData.label : webData.label)}</h3>
    ${nums.map(n => { const m = webGeo.ms[n]; return `<button class="reach" data-focus="num:${n}"><span class="rn">${m.e.n}</span><span>${esc(m.e.t)}</span></button>`; }).join('')}`;
}
let webMore = false;
function setFocus(f) { webFocus = f; applyFocus(true); }
document.addEventListener('click', e => {
  const wrap = e.target.closest('.webwrap'); if (!wrap) return;
  const f = e.target.closest('[data-focus]'); if (f) { e.preventDefault(); setFocus(f.dataset.focus === webFocus ? null : f.dataset.focus); return; }
  if (e.target.closest('[data-back]') || e.target.classList?.contains('bg')) { setFocus(null); }
});
document.addEventListener('keydown', e => {
  if (e.key === 'Escape' && webFocus && $('drawer').hidden) { e.preventDefault(); setFocus(null); return; }
  if (e.key === 'Escape' && document.querySelector('.webwrap.full')) { e.preventDefault(); setFull(document.querySelector('.webwrap.full'), false); return; }
  const f = e.target.closest?.('.webwrap [data-focus]'); if (f && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); setFocus(f.dataset.focus); }
});
document.addEventListener('mouseover', e => {
  const svg = e.target.closest?.('.webwrap svg'); if (!svg || webFocus) return;
  svg.querySelectorAll('.hot').forEach(x => x.classList.remove('hot'));
  const g = e.target.closest('[data-focus]'); svg.classList.toggle('hovering', !!g); if (!g) return;
  const [t, i] = g.dataset.focus.split(':');
  const es = [...svg.querySelectorAll(`.edge[data-${t === 'num' ? 'n' : 's'}="${i}"]`)]; es.forEach(p => p.classList.add('hot'));
  const on = new Set([g.dataset.focus, ...es.map(p => t === 'num' ? 'src:' + p.dataset.s : 'num:' + p.dataset.n)]);
  svg.querySelectorAll('.node').forEach(n => n.classList.toggle('hot', on.has(n.dataset.focus)));
  showTip(g, t, +i, es.length);
});
document.addEventListener('mouseout', e => { const g = e.target.closest?.('.webwrap [data-focus]'); if (g && !g.contains(e.relatedTarget)) hideTip(); });
document.addEventListener('mousemove', e => { const tip = document.querySelector('.webwrap .wtip:not([hidden])'); if (!tip) return; const r = tip.parentElement.getBoundingClientRect(); let x = e.clientX - r.left + 16, y = e.clientY - r.top + 16; if (x + tip.offsetWidth > r.width - 8) x = e.clientX - r.left - tip.offsetWidth - 12; tip.style.transform = `translate(${x}px,${y + tip.parentElement.scrollTop}px)`; });
function showTip(g, t, i, shown) {
  const wrap = g.closest('.webwrap'), tip = wrap?.querySelector('.wtip'); if (!tip || !webGeo) return;
  if (t === 'num') { const m = webGeo.ms[i]; if (!m) return; const n = m.sc.hits.filter(webKeep).length; tip.innerHTML = `<b>${m.e.n}</b> ${esc(m.e.t)}<span>${n} connection${n > 1 ? 's' : ''}${n > shown ? ` (${shown} on the map)` : ''} · click for all</span>`; }
  else { const s = webGeo.srcs[i]; if (!s) return; const k = new Set(s.edges.map(e => e.i)).size; tip.innerHTML = `<b>${esc(short(s.key))}</b><span>reaches ${k} number${k > 1 ? 's' : ''} · click for details</span>`; }
  tip.hidden = false;
}
function hideTip() { document.querySelectorAll('.webwrap .wtip').forEach(t => { t.hidden = true; }); document.querySelectorAll('.webwrap svg .node.hot').forEach(n => n.classList.remove('hot')); }
// toolbar: filters and full screen
function mapBar(player) {
  const b = (attr, v, label, on) => `<button type="button" data-${attr}="${v}" aria-pressed="${on}">${esc(label)}</button>`;
  return `<div class="webbar"><div class="seg" role="group" aria-label="Which links">${b('mf', 'all', 'All links', !webExact)}${b('mf', 'exact', 'Exact only', webExact)}</div>
    ${player ? '' : `<div class="seg" role="group" aria-label="Which team">${b('ms', 'all', 'Both teams', webSide === 'all')}${b('ms', 'home', nm('home'), webSide === 'home')}${b('ms', 'away', nm('away'), webSide === 'away')}</div>`}
    <button type="button" class="wfull" data-full aria-pressed="false">Full screen</button></div>`;
}
function setFull(wrap, on) {
  // full screen lifts the map to <body>, out of the page's layers, and puts it back on close
  if (on && !wrap._ph) { wrap._ph = document.createComment('map'); wrap.before(wrap._ph); (wrap.closest('#pSheet') || document.body).append(wrap); }
  if (!on && wrap._ph) { wrap._ph.replaceWith(wrap); wrap._ph = null; }
  wrap.classList.toggle('full', on); document.body.classList.toggle('mapfull', on);
  const b = wrap.querySelector('[data-full]'); if (b) { b.setAttribute('aria-pressed', on); b.textContent = on ? 'Close full screen' : 'Full screen'; }
  webVB = null; webDrawn = ''; requestAnimationFrame(() => drawWeb());
}
document.addEventListener('click', e => {
  const wrap = e.target.closest('.webwrap'); if (!wrap) return;
  const mf = e.target.closest('[data-mf]'), msd = e.target.closest('[data-ms]');
  if (mf || msd) { if (mf) webExact = mf.dataset.mf === 'exact'; if (msd) webSide = msd.dataset.ms;
    wrap.querySelectorAll('[data-mf]').forEach(x => x.setAttribute('aria-pressed', (x.dataset.mf === 'exact') === webExact));
    wrap.querySelectorAll('[data-ms]').forEach(x => x.setAttribute('aria-pressed', x.dataset.ms === webSide));
    webFocus = null; hideTip(); cancelAnimationFrame(webAnim); wrap.classList.remove('focused'); const pn = wrap.querySelector('.focus'); if (pn) { pn.classList.remove('on'); pn.hidden = true; }
    webVB = null; webDrawn = ''; drawWeb(); return; }
  if (e.target.closest('[data-full]')) setFull(wrap, !wrap.classList.contains('full'));
}, true);
const webRO = new ResizeObserver(() => drawWeb()); webRO.observe($('predBody')); webRO.observe($('playersBody'));
