/* ---------- connection map: animated, click to zoom into a connection ---------- */
const mapRoot = () => document.querySelector(`#v-${view} .webwrap`);
let webData = null, webFocus = null, webVB = null, webAnim = 0, webGeo = null, webDrawn = '';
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
  const ms = webData.matches.slice(0, webMore ? 16 : 8), srcMap = new Map();
  ms.forEach((m, i) => { const seen = new Set(); for (const h of m.sc.hits) { if (seen.has(h.key)) continue; seen.add(h.key); if (!srcMap.has(h.key)) srcMap.set(h.key, { key: h.key, owner: h.owner, edges: [], w: 0, hit: h }); const so = srcMap.get(h.key); so.edges.push({ i, hop: h.hop, hit: h }); so.w += h.wt; } });
  const srcs = [...srcMap.values()].sort((a, b) => b.edges.length - a.edges.length || b.w - a.w).slice(0, webMore ? 28 : 14);
  const narrow = Wd < 560, rowH = 30, rows = Math.max(srcs.length, ms.length), H = rows * rowH + 24;
  const xs = narrow ? Wd * 0.62 : Wd * 0.34, xn = narrow ? Wd * 0.82 : Wd * 0.47, xr = xn + 26;
  const yS = i => 12 + (i + 0.5) * (rows * rowH / Math.max(srcs.length, 1)), yN = i => 12 + (i + 0.5) * (rows * rowH / ms.length);
  const col = o => o === 'home' ? 'var(--home)' : o === 'away' ? 'var(--away)' : 'var(--draw)';
  const fit = (t, px) => { const m = Math.max(6, Math.floor(px / 7.2)); return t.length > m ? t.slice(0, m - 1) + '…' : t; };
  webGeo = { W: Wd, H, xs, xn, xr, narrow, srcs, ms, yS, yN };
  const sig = `${webData.label}|${Wd}|${ms.map(m => m.e.n).join(',')}`, fresh = sig.split('|')[0] + ms.map(m => m.e.n).join(',') !== webDrawn;
  webDrawn = sig.split('|')[0] + ms.map(m => m.e.n).join(',');
  let edges = '', nodes = '';
  let d = 0;
  srcs.forEach((sr, si) => { for (const e of sr.edges) { const y1 = yS(si), y2 = yN(e.i), mx = (xs + xn) / 2;
    edges += `<path class="edge${fresh ? ' draw' : ''}" data-s="${si}" data-n="${e.i}" data-hop="${e.hop}" d="M${xs + 5},${y1} C${mx},${y1} ${mx},${y2} ${xn - 17},${y2}" fill="none" stroke="${col(sr.owner)}" stroke-width="${e.hop ? 1.4 : 2.4}" pathLength="100" style="--d:${(d++ * 0.03).toFixed(2)}s"/>`; } });
  srcs.forEach((sr, si) => { const y = yS(si); nodes += `<g class="snode node" data-focus="src:${si}" tabindex="0" role="button" aria-label="${esc(short(sr.key))}: show how it connects" style="--d:${(si * 0.04).toFixed(2)}s"><rect x="0" y="${y - 13}" width="${xs + 10}" height="26" fill="transparent"/><circle cx="${xs}" cy="${y}" r="5" fill="${col(sr.owner)}"/><text x="${xs - 10}" y="${y + 5}" text-anchor="end" font-size="14" fill="currentColor">${esc(fit(short(sr.key), xs - 14))}</text></g>`; });
  ms.forEach((m, i) => { const y = yN(i); nodes += `<g class="nnode node" data-focus="num:${i}" tabindex="0" role="button" aria-label="${m.e.n}: ${esc(m.e.t)}. Show how it connects" style="--d:${(0.25 + i * 0.05).toFixed(2)}s"><circle class="halo" cx="${xn}" cy="${y}" r="22" fill="var(--accent)" opacity="0"/><circle cx="${xn}" cy="${y}" r="16" fill="var(--node)" stroke="var(--accent-line)"/><text x="${xn}" y="${y + 4.5}" text-anchor="middle" font-size="12" font-weight="500" fill="var(--node-ink)" style="stroke:none;font-family:var(--font-num)">${m.e.n}</text>${narrow ? '' : `<text class="rlab" x="${xr}" y="${y + 5}" font-size="14" fill="currentColor">${esc(fit(m.e.t, Wd - xr - 4))}</text>`}</g>`; });
  svg.innerHTML = `<rect class="bg" x="-5000" y="-5000" width="10000" height="10000" fill="transparent"/><g class="edges">${edges}</g><g class="nodes">${nodes}</g>`;
  svg.setAttribute('height', H); fig.style.height = H + 'px';
  if (fresh || !webVB) setVB(svg, [0, 0, Wd, H]);
  svg.classList.toggle('fresh', fresh);
  if (fresh && !reduceMotion()) setTimeout(() => { svg.classList.remove('fresh'); svg.querySelectorAll('.edge.draw').forEach(p => { p.classList.remove('draw'); settleEdge(p); }); }, 1400);
  else svg.querySelectorAll('.edge').forEach(p => { p.classList.remove('draw'); settleEdge(p); });
  if (webFocus) applyFocus(false);
}
function settleEdge(p) { p.removeAttribute('pathLength'); const hop = +p.dataset.hop; if (hop === 1) p.setAttribute('stroke-dasharray', '6 4'); else if (hop === 2) p.setAttribute('stroke-dasharray', '2 4'); else p.removeAttribute('stroke-dasharray'); }
function focusBox(sIdx, nIdx) {
  const G = webGeo, ys = [...sIdx.map(G.yS), ...nIdx.map(G.yN)];
  const panelW = G.narrow ? 0 : Math.min(440, G.W * 0.58), vw = G.W - panelW, H = G.H;
  const cx0 = 0, cx1 = G.xn + 30, cy0 = Math.min(...ys) - 34, cy1 = Math.max(...ys) + 34;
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
  const kind = h.hop === 0 ? 'Exact match' : h.hop === 1 ? 'Through one link' : 'Through two links';
  let body = '';
  if (h.ph) body = `<p>"${esc(h.ph)}" in <b>${esc(GE.CIPHERS[h.ck]?.name || '')}</b>:</p>${letterRow(h.ph, h.ck)}<p class="tot">= ${GE.gem(h.ph, h.ck)}</p>`;
  else if (h.span) body = `<p>From <b>${esc(GE.fmt(h.span.from))}</b> to <b>${esc(GE.fmt(h.span.to))}</b> is <b>${esc(h.span.read)}</b>.</p>`;
  else body = `<p>${esc(h.t)}</p>`;
  const steps = h.chain.length ? `<ol class="steps">${h.chain.map(c => `<li>${esc(c)}</li>`).join('')}</ol>` : '';
  const aff = h.owner ? `<span class="muted"> · ${esc(nm(h.owner))}'s own${h.person ? ` (${esc(h.person)})` : ''}</span>` : '';
  const ch = h.chainWith ? `<p class="chainp"><span class="tag ch">chain</span> The same span also gives <b>${h.chainWith.x.n}</b> (${esc(h.chainWith.x.t.split(' (')[0])}), which is ${esc(h.chainWith.fact)}. That adds a bonus.</p>` : '';
  return `<div class="xh"><div class="xk"><span class="tag ${h.hop === 0 ? '' : h.hop === 1 ? 'l' : 'l2'}">${kind}</span><span class="muted small">${esc(GE.CATS[h.cat] || h.cat)}</span>${aff}</div>${body}${steps}${ch}<p class="muted small">Worth ${h.wt.toFixed(2)} points${h.hop ? ' (links count less than exact matches)' : ''}.</p></div>`;
}
function focusNum(i) {
  const m = webGeo.ms[i], o = webData, k = m.str?.k || 1;
  return `<div class="fhd"><button class="link" data-back>← Back to the map</button><button data-num="${m.e.n}">Number properties</button></div>
    <div class="fbig">${m.e.n}</div><h3>${esc(m.e.t)}</h3><p class="muted small">${o.ctx === 'player' ? `If <b>${esc(o.label)}</b> scores.` : `If it's a <b>${esc(o.label)}</b>.`} ${m.sc.hits.length} connection${m.sc.hits.length > 1 ? 's' : ''}${k > 1 ? ` from ${k} different kinds of source, so it counts ×${m.str.conv.toFixed(2)}` : ''}.${m.e.share < 1 ? ` It is shared with another result, so it counts ${m.e.share === 0.5 ? 'half' : Math.round(m.e.share * 100) + '%'}.` : ''} Strength ${m.str ? m.str.v.toFixed(1) : '0'}.</p>
    ${m.sc.hits.map(explainHit).join('')}`;
}
function focusSrc(si) {
  const s = webGeo.srcs[si], nums = [...new Set(s.edges.map(e => e.i))];
  return `<div class="fhd"><button class="link" data-back>← Back to the map</button></div>
    <h3 style="font-size:24px">${esc(short(s.key))}</h3>${explainHit(s.hit)}
    <h3 style="margin-top:14px">Reaches ${nums.length} number${nums.length > 1 ? 's' : ''} for ${esc(webData.ctx === 'player' ? webData.label : webData.label)}</h3>${nums.length > 1 ? '<p class="muted small">One source tying several numbers together adds a web bonus.</p>' : ''}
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
  if (e.key === 'Escape' && webFocus && $('drawer').hidden) { setFocus(null); return; }
  const f = e.target.closest?.('.webwrap [data-focus]'); if (f && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); setFocus(f.dataset.focus); }
});
document.addEventListener('mouseover', e => {
  const svg = e.target.closest?.('.webwrap svg'); if (!svg || webFocus) return;
  svg.querySelectorAll('.hot').forEach(x => x.classList.remove('hot'));
  const g = e.target.closest('[data-focus]'); svg.classList.toggle('hovering', !!g); if (!g) return;
  const [t, i] = g.dataset.focus.split(':');
  svg.querySelectorAll(`.edge[data-${t === 'num' ? 'n' : 's'}="${i}"]`).forEach(p => p.classList.add('hot'));
});
const webRO = new ResizeObserver(() => drawWeb()); webRO.observe($('predBody')); webRO.observe($('playersBody'));
