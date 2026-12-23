/* ---------- motion: 3D geometry field, constellation, number rain, aurora (background canvas);
   card reveals, scroll progress, header bars; bar sweep, pick glow, glitch title, logo shatter (once per match);
   card spotlight; page morph; sliding tab markers. Drawing only: nothing here changes a decode. ---------- */
const MO = { cv: null, g: null, w: 0, h: 0, dpr: 1, raf: 0, last: 0, t: 0, pts: [], rain: [], col: '124,196,255', light: false, still: false };

/* ===== background canvas ===== */
function moColor() {
  const c = getComputedStyle(document.documentElement).getPropertyValue('--accent').trim(), d = document.createElement('i');
  d.style.color = c || '#7cc4ff'; document.body.appendChild(d); const m = getComputedStyle(d).color.match(/\d+(\.\d+)?/g) || [124, 196, 255]; d.remove();
  return m.slice(0, 3).join(',');
}
// 3D Metatron field: centre + cuboctahedron (12) + cube corners (8) + octahedron tips (6)
const MO_NODES = (() => {
  const P = [[0, 0, 0]];
  for (const [a, b] of [[0, 1], [0, 2], [1, 2]]) for (const s of [1, -1]) for (const t of [1, -1]) { const v = [0, 0, 0]; v[a] = s; v[b] = t; P.push(v); }
  for (const x of [1, -1]) for (const y of [1, -1]) for (const z of [1, -1]) P.push([x * 1.15, y * 1.15, z * 1.15]);
  for (let a = 0; a < 3; a++) for (const s of [2, -2]) { const v = [0, 0, 0]; v[a] = s; P.push(v); }
  return P;
})();
const MO_EDGES = (() => { const E = []; for (let i = 0; i < 13; i++) for (let j = i + 1; j < 13; j++) E.push([i, j]);
  for (let i = 13; i < 21; i++) for (let j = i + 1; j < 21; j++) { const a = MO_NODES[i], b = MO_NODES[j]; if ([0, 1, 2].filter(k => a[k] !== b[k]).length === 1) E.push([i, j]); }
  for (let i = 21; i < 27; i++) for (let j = 1; j < 13; j++) { const a = MO_NODES[i], b = MO_NODES[j]; if (Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]) < 1.8) E.push([i, j]); }
  return E; })();
const MO_GLYPHS = '0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZΣΔΩπφ∞'.split('');

function moSize() {
  MO.side = parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--side-w')) || 0;
  const cv = MO.cv; MO.dpr = Math.min(1.5, devicePixelRatio || 1); MO.w = innerWidth; MO.h = innerHeight;
  cv.width = MO.w * MO.dpr; cv.height = MO.h * MO.dpr; MO.g.setTransform(MO.dpr, 0, 0, MO.dpr, 0, 0);
  const n = Math.round(Math.min(70, MO.w * MO.h / 26000)); MO.pts = Array.from({ length: n }, () => ({ x: Math.random() * MO.w, y: Math.random() * MO.h, vx: (Math.random() - .5) * 9, vy: (Math.random() - .5) * 9, r: .6 + Math.random() * 1.2 }));
  const cols = Math.floor(MO.w / 30); MO.rain = Array.from({ length: cols }, (_, i) => ({ x: i * 30 + 12, y: Math.random() * MO.h, v: 22 + Math.random() * 40, s: [] }));
}
function moFrame(now) {
  const dt = Math.min(0.06, (now - (MO.last || now)) / 1000); MO.last = now; MO.t += dt;
  const g = MO.g, W = MO.w, H = MO.h, C = MO.col, L = MO.light ? .55 : 1; g.clearRect(0, 0, W, H);
  // number rain: very faint falling cipher glyphs
  g.font = '500 13px ui-monospace,Consolas,monospace'; g.textAlign = 'center';
  for (const d of MO.rain) {
    d.y += d.v * dt; if (d.y > H + 140) { d.y = -20 - Math.random() * 300; d.v = 22 + Math.random() * 40; }
    if (!d.s.length || Math.random() < dt * 3) d.s = Array.from({ length: 7 }, () => MO_GLYPHS[(Math.random() * MO_GLYPHS.length) | 0]);
    for (let k = 0; k < 7; k++) { g.fillStyle = `rgba(${C},${(k === 0 ? .16 : .085 * (1 - k / 7)) * L})`; g.fillText(d.s[k], d.x, d.y - k * 17); }
  }
  // constellation: drifting points joined when close
  for (const p of MO.pts) { p.x += p.vx * dt; p.y += p.vy * dt; if (p.x < -20) p.x = W + 20; if (p.x > W + 20) p.x = -20; if (p.y < -20) p.y = H + 20; if (p.y > H + 20) p.y = -20; }
  g.lineWidth = .7;
  for (let i = 0; i < MO.pts.length; i++) { const a = MO.pts[i];
    for (let j = i + 1; j < MO.pts.length; j++) { const b = MO.pts[j], dx = a.x - b.x, dy = a.y - b.y, d2 = dx * dx + dy * dy;
      if (d2 < 19600) { g.strokeStyle = `rgba(${C},${(1 - Math.sqrt(d2) / 140) * .22 * L})`; g.beginPath(); g.moveTo(a.x, a.y); g.lineTo(b.x, b.y); g.stroke(); } }
    g.fillStyle = `rgba(${C},${.5 * L})`; g.beginPath(); g.arc(a.x, a.y, a.r, 0, 6.283); g.fill(); }
  // 3D Metatron field, slowly turning, depth-faded
  const side = MO.side;
  const cx = side + (W - side) / 2, cy = H * .52, R = Math.min(W - side, H) * .23, ay = MO.t * .11, ax = .5 + Math.sin(MO.t * .07) * .25;
  const cY = Math.cos(ay), sY = Math.sin(ay), cX = Math.cos(ax), sX = Math.sin(ax);
  const P = MO_NODES.map(([x, y, z]) => { const x1 = x * cY + z * sY, z1 = -x * sY + z * cY, y1 = y * cX - z1 * sX, z2 = y * sX + z1 * cX, f = 4.2 / (4.2 + z2); return [cx + x1 * R * f, cy + y1 * R * f, z2]; });
  for (const [i, j] of MO_EDGES) { const a = P[i], b = P[j], depth = (4 - (a[2] + b[2]) / 2) / 6; g.strokeStyle = `rgba(${C},${Math.max(.03, depth * .2) * L})`; g.beginPath(); g.moveTo(a[0], a[1]); g.lineTo(b[0], b[1]); g.stroke(); }
  for (const p of P) { const depth = (3 - p[2]) / 5, r = 1.2 + depth * 1.6, gr = g.createRadialGradient(p[0], p[1], 0, p[0], p[1], r * 5);
    gr.addColorStop(0, `rgba(${C},${.55 * depth * L})`); gr.addColorStop(1, `rgba(${C},0)`); g.fillStyle = gr; g.beginPath(); g.arc(p[0], p[1], r * 5, 0, 6.283); g.fill(); }
  if (!MO.still) MO.raf = requestAnimationFrame(moFrame);
}
function moBg() {
  cancelAnimationFrame(MO.raf); MO.raf = 0; const mode = typeof decorMode === 'function' ? decorMode() : 'on';
  let wrap = $('moBg');
  if (mode === 'off') { wrap?.remove(); MO.cv = null; return; }
  if (!wrap) { wrap = document.createElement('div'); wrap.id = 'moBg'; wrap.setAttribute('aria-hidden', 'true'); wrap.innerHTML = '<div class="mo-aur"><i></i><i></i><i></i></div><canvas></canvas>'; document.body.prepend(wrap);
    MO.cv = wrap.querySelector('canvas'); MO.g = MO.cv.getContext('2d'); }
  MO.light = document.documentElement.dataset.theme === 'light'; MO.col = moColor(); MO.still = mode === 'still' || motionOff();
  wrap.classList.toggle('still', MO.still); moSize(); MO.last = 0;
  if (MO.still) { MO.t = 8; moFrame(performance.now()); } else MO.raf = requestAnimationFrame(moFrame);
}
addEventListener('resize', () => { if (MO.cv) { moSize(); if (MO.still) moFrame(performance.now()); } });
document.addEventListener('visibilitychange', () => { if (!MO.cv || MO.still) return; if (document.hidden) cancelAnimationFrame(MO.raf); else { MO.last = 0; MO.raf = requestAnimationFrame(moFrame); } });

/* ===== scroll choreography ===== */
const moIO = 'IntersectionObserver' in window ? new IntersectionObserver(es => {
  let k = 0; for (const e of es) if (e.isIntersecting) { const el = e.target; moIO.unobserve(el); el.style.setProperty('--mo-d', (k++ * 70) + 'ms'); el.classList.add('mo-in');
    setTimeout(() => el.classList.remove('mo-rv', 'mo-in'), 1400 + k * 70); }
}, { rootMargin: '0px 0px -8% 0px' }) : null;
function moWatchCards(root) {
  if (!moIO || motionOff()) return;
  const cards = root.matches?.('.card') ? [root] : [...(root.querySelectorAll?.('.card') || [])];
  for (const c of cards) { if (c.parentElement?.closest('.card')) continue; const r = c.getBoundingClientRect(); if (r.top > innerHeight * .95 && r.height) { c.classList.add('mo-rv'); moIO.observe(c); } }
}
const moProg = document.createElement('div'); moProg.id = 'moProg'; moProg.setAttribute('aria-hidden', 'true');
let moPT = 0;
function moProgress() { moPT = 0; const max = document.documentElement.scrollHeight - innerHeight; moProg.classList.toggle('on', max > innerHeight * .35); moProg.style.transform = `scaleX(${max > 0 ? Math.min(1, scrollY / max) : 0})`; }
addEventListener('scroll', () => { if (!moPT) moPT = requestAnimationFrame(moProgress); }, { passive: true });
addEventListener('resize', () => { if (!moPT) moPT = requestAnimationFrame(moProgress); });

/* ===== once per match: bar sweep, pick glow, glitch title, logo shatter ===== */
let moMatch = '';
function moPlayDecode() {
  const v = document.querySelector('#predBody .dx-verdict'), head = document.querySelector('#predBody .dx-head'); if (!v || !head || motionOff() || lookPoster()) return;
  const key = head.querySelector('.dx-teams')?.textContent + '|' + head.querySelector('.dx-meta')?.textContent; if (key === moMatch) return;
  if (document.querySelector('body > .fx') || $('v-prediction').hidden) return; // wait until the analyzing overlay has gone and Decode shows
  moMatch = key; if (typeof SFX !== 'undefined') { SFX.shimmer(); setTimeout(SFX.lock, 650); }
  head.querySelectorAll('img.dx-logo').forEach((im, i) => { if (im.complete) return moShatter(im, i); im.style.opacity = '0'; im.addEventListener('load', () => moShatter(im, i), { once: true }); im.addEventListener('error', () => { im.style.opacity = ''; }, { once: true }); });
}
function moGlitch(el, done) {
  const fin = el.textContent, pool = '01ΣΔΩπφ#%&@$<>/\\|=+*', n = fin.length, T = 700, t0 = performance.now(); el.classList.add('mo-glitch'); el.setAttribute('aria-label', fin);
  const step = now => { const p = Math.min(1, (now - t0) / T), show = Math.floor(p * n * 1.15);
    el.textContent = [...fin].map((ch, i) => ch === ' ' || i < show ? ch : pool[(Math.random() * pool.length) | 0]).join('');
    if (p < 1) requestAnimationFrame(step); else { el.textContent = fin; el.removeAttribute('aria-label'); el.classList.remove('mo-glitch'); done && done(); } };
  requestAnimationFrame(step);
}
function moShatter(im, idx) {
  const host = im.parentElement; if (!host || host.querySelector('.mo-shards')) return;
  host.style.position = 'relative'; const hr = host.getBoundingClientRect(), ir = im.getBoundingClientRect();
  const N = 4, box = document.createElement('div'); box.className = 'mo-shards'; box.setAttribute('aria-hidden', 'true');
  box.style.cssText = `left:${ir.left - hr.left}px;top:${ir.top - hr.top}px;width:${ir.width}px;height:${ir.height}px`;
  let h = '';
  for (let r = 0; r < N; r++) for (let c = 0; c < N; c++) for (const tri of [0, 1]) {
    const a = c / N * 100, b2 = (c + 1) / N * 100, t = r / N * 100, bt = (r + 1) / N * 100;
    const poly = tri ? `${a}% ${t}%,${b2}% ${t}%,${a}% ${bt}%` : `${b2}% ${t}%,${b2}% ${bt}%,${a}% ${bt}%`;
    const ang = Math.random() * 6.283, dist = 40 + Math.random() * 70, d = (Math.hypot(c - 1.5, r - 1.5) * 60 + Math.random() * 120 + idx * 120) | 0;
    h += `<i style="clip-path:polygon(${poly});background-image:url('${im.currentSrc || im.src}');--x:${(Math.cos(ang) * dist) | 0}px;--y:${(Math.sin(ang) * dist) | 0}px;--r:${((Math.random() - .5) * 220) | 0}deg;animation-delay:${d}ms"></i>`;
  }
  box.innerHTML = h; host.appendChild(box); im.style.opacity = '0';
  setTimeout(() => { im.style.opacity = ''; box.remove(); }, 1500 + idx * 120);
}

/* ===== card spotlight (pointer devices only; no text changes) ===== */
let moSpot = null;
if (matchMedia('(hover:hover) and (pointer:fine)').matches) document.addEventListener('pointermove', e => {
  const c = e.target.closest?.('.card'); if (moSpot && moSpot !== c) moSpot.classList.remove('mo-spot'); moSpot = c; if (!c) return;
  const r = c.getBoundingClientRect(); c.style.setProperty('--mx', (e.clientX - r.left) + 'px'); c.style.setProperty('--my', (e.clientY - r.top) + 'px'); c.classList.add('mo-spot');
}, { passive: true });

/* ===== sliding markers for the Setup/Decode/Players switch and pill tab rows ===== */
const moGlPos = {};
function moGlide() {
  for (const box of document.querySelectorAll('.pills[role=tablist],.webbar .seg')) {
    const on = box.querySelector('[aria-current=page],[aria-selected=true],[aria-pressed=true]'), pill = box.classList.contains('pills'), key = box.getAttribute('aria-label') || '';
    if (!on || !on.offsetWidth) { const m0 = box.querySelector(':scope > .mo-gl'); if (m0) m0.style.opacity = '0'; continue; }
    const x = on.offsetLeft, y = pill ? 0 : on.offsetTop, w = on.offsetWidth, hgt = pill ? '' : on.offsetHeight + 'px';
    let m = box.querySelector(':scope > .mo-gl');
    if (!m) { // a fresh marker starts where this row's marker last was, so re-rendered rows still slide
      m = document.createElement('span'); m.className = 'mo-gl'; m.setAttribute('aria-hidden', 'true'); box.prepend(m); box.classList.add('mo-glbox');
      const old = moGlPos[key] || { x, y, w }; m.style.transition = 'none'; m.style.width = old.w + 'px'; m.style.height = hgt; m.style.transform = `translate(${old.x}px,${old.y}px)`; m.style.opacity = '1';
      void m.offsetWidth; m.style.transition = '';
    }
    m.style.opacity = '1'; m.style.width = w + 'px'; m.style.height = hgt; m.style.transform = `translate(${x}px,${y}px)`; moGlPos[key] = { x, y, w };
  }
}

/* ===== page morph between sections (View Transitions where supported) ===== */
// (page morph removed: a full-page View Transition snapshot made every switch stutter; .view.enter fades the new page in)

/* ===== wiring ===== */
let moQ = 0;
new MutationObserver(ms => {
  for (const m of ms) for (const n of m.addedNodes) if (n.nodeType === 1 && !n.closest?.('#moBg,.mo-shards')) moWatchCards(n);
  if (!moQ) moQ = requestAnimationFrame(() => { moQ = 0; moGlide(); moPlayDecode(); moProgress(); });
}).observe(document.body, { childList: true, subtree: true, attributes: true, attributeFilter: ['aria-current', 'aria-selected', 'hidden'] });
new MutationObserver(() => { if (MO.cv) { MO.light = document.documentElement.dataset.theme === 'light'; MO.col = moColor(); if (MO.still) moFrame(performance.now()); } }).observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });
addEventListener('resize', () => requestAnimationFrame(moGlide));
BOOT.push(() => { document.body.appendChild(moProg); moBg(); moGlide(); moProgress(); });

/* ===== Setup / Decode / Players slider: drag the glowing thumb (or tap an option); it snaps to the nearest page.
   A soft glow in the switch follows the thumb. ===== */
let mswDrag = null, mswMoved = false;
function mswThumbTo(a, instant) {
  const nav = $('matchSw'), th = nav?.querySelector('.msw-thumb'); if (!th || !a || !a.offsetWidth) return;
  if (instant) th.style.transition = 'none';
  th.style.width = a.offsetWidth + 'px'; th.style.transform = `translateX(${a.offsetLeft}px)`;
  nav.style.setProperty('--mx', (a.offsetLeft + a.offsetWidth / 2) + 'px');
  nav.querySelectorAll('a').forEach(x => x.classList.toggle('near', x === a));
  if (instant) { void th.offsetWidth; th.style.transition = ''; }
}
let mswFirst = true;
function mswSync() {
  const nav = $('matchSw'); if (!nav || $('mswRow').hidden) return;
  requestAnimationFrame(() => { mswThumbTo(nav.querySelector('[aria-current=page]') || nav.querySelector('a'), mswFirst); mswFirst = false; });
}
(() => {
  const nav = $('matchSw'); if (!nav) return; const th = nav.querySelector('.msw-thumb'), opts = [...nav.querySelectorAll('a')];
  const nearest = cx => opts.reduce((b, a) => Math.abs(a.offsetLeft + a.offsetWidth / 2 - cx) < Math.abs(b.offsetLeft + b.offsetWidth / 2 - cx) ? a : b);
  nav.addEventListener('pointerdown', e => {
    if (e.button) return; const r = nav.getBoundingClientRect(), cur = nav.querySelector('[aria-current=page]') || opts[0];
    mswDrag = { id: e.pointerId, x0: e.clientX, left: r.left, w: cur.offsetWidth, off: e.clientX - r.left - (cur.offsetLeft + cur.offsetWidth / 2) }; mswMoved = false;
  });
  nav.addEventListener('pointermove', e => {
    if (!mswDrag || e.pointerId !== mswDrag.id) return;
    if (!mswMoved && Math.abs(e.clientX - mswDrag.x0) < 5) return;
    if (!mswMoved) { mswMoved = true; nav.classList.add('drag'); try { nav.setPointerCapture(e.pointerId); } catch (er) {} }
    const a0 = opts[0], aN = opts[opts.length - 1], half = mswDrag.w / 2;
    const cx = Math.max(a0.offsetLeft + half, Math.min(aN.offsetLeft + aN.offsetWidth - half, e.clientX - mswDrag.left - mswDrag.off));
    th.style.transform = `translateX(${cx - half}px)`; nav.style.setProperty('--mx', cx + 'px');
    const n = nearest(cx); opts.forEach(x => x.classList.toggle('near', x === n));
  });
  const end = e => {
    if (!mswDrag || e.pointerId !== mswDrag.id) return; const was = mswMoved; mswDrag = null; nav.classList.remove('drag');
    if (!was) return;
    const n = nav.querySelector('a.near') || opts[0];
    if (n.getAttribute('aria-current') === 'page') mswThumbTo(n); else { mswThumbTo(n); location.hash = n.getAttribute('href'); }
  };
  nav.addEventListener('pointerup', end); nav.addEventListener('pointercancel', e => { if (mswDrag) { mswDrag = null; nav.classList.remove('drag'); mswSync(); } });
  nav.addEventListener('click', e => { if (mswMoved) { e.preventDefault(); e.stopPropagation(); mswMoved = false; } }, true);
  nav.addEventListener('keydown', e => {
    if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') return; const i = opts.findIndex(a => a.getAttribute('aria-current') === 'page');
    const n = opts[Math.max(0, Math.min(opts.length - 1, i + (e.key === 'ArrowRight' ? 1 : -1)))]; e.preventDefault(); n.focus(); location.hash = n.getAttribute('href');
  });
  addEventListener('resize', () => mswSync());
})();

/* tab rows: a soft glow follows the pointer, as on the Setup / Decode / Players switch */
document.addEventListener('pointermove', e => {
  const box = e.target.closest && e.target.closest('.dtabs,.pills,.webbar .seg'); if (!box) return;
  box.style.setProperty('--mx', (e.clientX - box.getBoundingClientRect().left + box.scrollLeft) + 'px');
}, { passive: true });
