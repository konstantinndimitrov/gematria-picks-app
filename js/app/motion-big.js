/* ---------- big motions: the guardian behind Today (points his sword at the game
   you open), hit/miss seals on the Track record, the eye on Misses.
   Drawing only: nothing here changes a decode. All of it stays still with reduced motion or Decorations "Off". ---------- */
const mbOn = () => !motionOff() && (typeof decorMode !== 'function' || decorMode() !== 'off');
const mbRgb = () => (typeof MO !== 'undefined' && MO.col) || '124,196,255';
function mbCanvas(cls, z) {
  const cv = document.createElement('canvas'); cv.className = cls; cv.setAttribute('aria-hidden', 'true');
  cv.style.cssText = `position:fixed;inset:0;width:100vw;height:100vh;pointer-events:none;z-index:${z}`;
  const dpr = Math.min(2, devicePixelRatio || 1); cv.width = innerWidth * dpr; cv.height = innerHeight * dpr;
  const g = cv.getContext('2d'); g.setTransform(dpr, 0, 0, dpr, 0, 0); document.body.appendChild(cv); return [cv, g];
}

/* ===== the guardian behind Today's picks ===== */
const MBG = { cv: null, g: null, raf: 0, t: 0, last: 0, rot: 0, busy: false, w: 0, h: 0 };
function mbgSize() { const cv = MBG.cv, dpr = 1; MBG.w = innerWidth; MBG.h = innerHeight; cv.width = MBG.w * dpr; cv.height = MBG.h * dpr; MBG.g.setTransform(dpr, 0, 0, dpr, 0, 0); }
function mbgPlace() {
  const side = parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--side-w')) || 0, W = MBG.w, H = MBG.h, h = Math.min(H * .92, (W - side) * 1.25);
  return { x: side + (W - side) / 2, top: H - h * .985, h };
}
function mbgDraw(beam) {
  const g = MBG.g, W = MBG.w, H = MBG.h, P = mbgPlace(), light = document.documentElement.dataset.theme === 'light';
  g.clearRect(0, 0, W, H);
  const br = 1 + .012 * Math.sin(MBG.t * .9); // slow breathing
  const out = guardFigure(g, { x: P.x, top: P.top + P.h * (1 - br) * .5, h: P.h * br, a: light ? .55 : .62, t: MBG.t, rot: MBG.rot, col: mbRgb(), gold: '245,199,107', light });
  if (beam) {
    const [x0, y0] = out.tip, [x1, y1] = beam.to, q = beam.q, ex = x0 + (x1 - x0) * Math.min(1, q * 1.4), ey = y0 + (y1 - y0) * Math.min(1, q * 1.4), a = Math.sin(Math.min(1, q) * Math.PI);
    g.save(); g.globalCompositeOperation = light ? 'source-over' : 'lighter'; g.lineCap = 'round';
    for (const [w, al] of [[14, .12], [5, .35], [1.6, .95]]) { g.strokeStyle = `rgba(${mbRgb()},${al * a})`; g.lineWidth = w; g.beginPath(); g.moveTo(x0, y0); g.lineTo(ex, ey); g.stroke(); }
    const fl = g.createRadialGradient(x0, y0, 0, x0, y0, 40); fl.addColorStop(0, `rgba(255,255,255,${.8 * a})`); fl.addColorStop(1, `rgba(${mbRgb()},0)`); g.fillStyle = fl; g.fillRect(x0 - 40, y0 - 40, 80, 80);
    g.restore();
  }
  return out;
}
function mbgFrame(now) {
  MBG.raf = requestAnimationFrame(mbgFrame); if (MBG.last && now - MBG.last < 31) return; // 30 frames a second is plenty for a slow figure
  const dt = Math.min(.06, (now - (MBG.last || now)) / 1000); MBG.last = now; MBG.t += dt;
  if (!MBG.busy) { MBG.rot += (0 - MBG.rot) * Math.min(1, dt * 3); mbgDraw(null); }
}
function mbgSync() {
  const want = typeof view !== 'undefined' && view === 'today' && $('moBg') && typeof decorMode === 'function' && decorMode() !== 'off';
  if (!want) { cancelAnimationFrame(MBG.raf); MBG.raf = 0; MBG.cv?.remove(); MBG.cv = null; return; }
  if (!GUARD) { if (!MBG.wait) { MBG.wait = 1; const go = () => { guardInit(); MBG.wait = 0; mbgSync(); }; 'requestIdleCallback' in window ? requestIdleCallback(go, { timeout: 2500 }) : setTimeout(go, 1200); } return; } // his shape is built when the page is idle, not during load
  if (!MBG.cv || !MBG.cv.isConnected) { MBG.cv = document.createElement('canvas'); MBG.cv.className = 'mb-guard'; MBG.cv.setAttribute('aria-hidden', 'true'); $('moBg').appendChild(MBG.cv); MBG.g = MBG.cv.getContext('2d'); mbgSize(); }
  cancelAnimationFrame(MBG.raf); MBG.raf = 0;
  if (motionOff() || decorMode() === 'still') { MBG.t = 2; mbgDraw(null); } else { MBG.last = 0; MBG.raf = requestAnimationFrame(mbgFrame); }
}
/* he steps forward over the page (it dims), turns his sword to the game you opened and a beam strikes its card;
   then the decode opens (about 0.85 s) */
function mbGuardPoint(card, done) {
  if (!MBG.cv || !mbOn() || !card) return done();
  MBG.busy = true; const [cv, g] = mbCanvas('mb-gp', 245), W = innerWidth, H = innerHeight, light = document.documentElement.dataset.theme === 'light';
  const r = card.getBoundingClientRect(), to = [r.left + r.width / 2, r.top + r.height / 2], P = mbgPlace(), C = mbRgb();
  const bg = getComputedStyle(document.documentElement).getPropertyValue('--bg-0').trim() || '#0b0c10';
  const piv = guardFigure(g, { x: P.x, top: P.top, h: P.h, a: 0, t: 0, rot: 0, col: '0,0,0', gold: '0,0,0' }).pivot;
  let target = Math.atan2(to[1] - piv[1], to[0] - piv[0]) - Math.PI / 2; while (target > Math.PI) target -= 2 * Math.PI; while (target < -Math.PI) target += 2 * Math.PI;
  const t0 = performance.now(), IN = 120, TURN = 220, BEAM = 220, END = IN + TURN + BEAM; // about half a second, so the tap answers quickly
  let fin = false; const finish = () => { if (fin) return; fin = true; MBG.busy = false; cv.remove(); setTimeout(() => card.classList.remove('mb-struck'), 900); done(); };
  setTimeout(finish, END + 600); // never hold the game back if frames stall
  const step = now => {
    const e = now - t0, fa = Math.min(1, e / IN), u = Math.min(1, Math.max(0, e - IN) / TURN), rot = target * (1 - Math.pow(1 - u, 3)); g.clearRect(0, 0, W, H);
    g.globalAlpha = .55 * fa; g.fillStyle = bg; g.fillRect(0, 0, W, H); g.globalAlpha = 1;
    const out = guardFigure(g, { x: P.x, top: P.top, h: P.h, a: fa * (light ? .8 : 1), t: e / 1000, rot, col: C, gold: '245,199,107', light });
    const q = (e - IN - TURN) / BEAM;
    if (q > 0) {
      const [x0, y0] = out.tip, k = Math.min(1, q * 1.5), ex = x0 + (to[0] - x0) * k, ey = y0 + (to[1] - y0) * k, a = q < .75 ? 1 : 1 - (q - .75) / .25;
      g.save(); g.globalCompositeOperation = light ? 'source-over' : 'lighter'; g.lineCap = 'round';
      for (const [w, al] of [[18, .14], [6, .4], [2, 1]]) { g.strokeStyle = `rgba(${C},${al * a})`; g.lineWidth = w; g.beginPath(); g.moveTo(x0, y0); g.lineTo(ex, ey); g.stroke(); }
      for (const [x, y, R] of [[x0, y0, 46], [ex, ey, 30]]) { const fl = g.createRadialGradient(x, y, 0, x, y, R); fl.addColorStop(0, `rgba(255,255,255,${.9 * a})`); fl.addColorStop(1, `rgba(${C},0)`); g.fillStyle = fl; g.fillRect(x - R, y - R, R * 2, R * 2); }
      g.restore();
      if (k >= 1 && !card.classList.contains('mb-struck')) card.classList.add('mb-struck');
    }
    if (fin) return; if (e < END) requestAnimationFrame(step); else finish();
  };
  requestAnimationFrame(step);
}
addEventListener('resize', () => { if (MBG.cv) { mbgSize(); if (!MBG.raf) mbgDraw(null); } });
document.addEventListener('visibilitychange', () => { if (!MBG.cv) return; if (document.hidden) { cancelAnimationFrame(MBG.raf); MBG.raf = 0; } else mbgSync(); });

/* ===== hit / miss seals on the Track record: stamped once per row as it scrolls in ===== */
const MB_SEAL = {
  ok: '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="10.5"/><circle cx="12" cy="12" r="8" class="in"/><path d="M12 5.4l1.7 4.3 4.6.3-3.6 2.9 1.2 4.5L12 14.9l-3.9 2.5 1.2-4.5-3.6-2.9 4.6-.3z"/></svg>',
  no: '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="10.5"/><path class="ck" d="M8 4.5l3 5.2-2.4 3 3.6 4.6-.8 2.6M15.5 5.5l-1.3 4 3.2 2.2M11 9.7l3.2-.2"/></svg>'
};
const mbSealSeen = (() => { try { return new Set(JSON.parse(sessionStorage.getItem('gpSeals') || '[]')); } catch (e) { return new Set(); } })();
const mbSealIO = 'IntersectionObserver' in window ? new IntersectionObserver(es => {
  let k = 0;
  for (const e of es) if (e.isIntersecting) { const el = e.target; mbSealIO.unobserve(el); el.style.setProperty('--mb-d', (k++ * 90) + 'ms'); el.classList.add('mb-stamp');
    mbSealSeen.add(el.dataset.seal); try { sessionStorage.setItem('gpSeals', JSON.stringify([...mbSealSeen])); } catch (x) {} }
}, { rootMargin: '0px 0px -10% 0px' }) : null;
function mbSeal(p) {
  if (!p.lean || !p.result) return '';
  const ok = p.lean === p.result;
  return `<span class="mb-seal ${ok ? 'ok' : 'no'}" data-seal="${esc(p.id)}" role="img" aria-label="${ok ? 'Right' : 'Missed'}">${MB_SEAL[ok ? 'ok' : 'no']}</span>`;
}
function mbSealsWatch() {
  if (!mbSealIO || !mbOn()) return;
  document.querySelectorAll('#hist .mb-seal:not(.mb-w)').forEach(el => { el.classList.add('mb-w'); if (!mbSealSeen.has(el.dataset.seal)) { el.classList.add('mb-pre'); mbSealIO.observe(el); } });
}

/* ===== the eye of providence on Misses: opens, scans the page, settles ===== */
function mbEye() {
  const head = document.querySelector('#v-misses .pagehead'); if (!head) return;
  let el = head.querySelector('.mb-eye');
  if (!el) {
    el = document.createElement('span'); el.className = 'mb-eye'; el.setAttribute('aria-hidden', 'true');
    const rays = Array.from({ length: 16 }, (_, i) => { const a = i / 16 * Math.PI * 2, r0 = 52, r1 = i % 2 ? 60 : 66; return `<path d="M${(60 + Math.cos(a) * r0).toFixed(1)} ${(64 + Math.sin(a) * r0).toFixed(1)}L${(60 + Math.cos(a) * r1).toFixed(1)} ${(64 + Math.sin(a) * r1).toFixed(1)}" style="--i:${i}"/>`; }).join('');
    el.innerHTML = `<svg viewBox="-8 -6 136 136"><defs><clipPath id="mbEyeClip"><path d="M30 70Q60 44 90 70Q60 96 30 70Z"/></clipPath></defs>
      <g class="ry">${rays}</g><path class="tri" d="M60 10L112 104L8 104Z"/>
      <g clip-path="url(#mbEyeClip)"><g class="iris"><circle cx="60" cy="70" r="12" class="ir"/><circle cx="60" cy="70" r="5.5" class="pu"/><circle cx="56" cy="66" r="2" class="gl"/></g>
      <rect class="lid" x="28" y="42" width="64" height="56"/></g><path class="al" d="M30 70Q60 44 90 70Q60 96 30 70Z"/></svg>`;
    head.appendChild(el);
  }
  el.classList.remove('play', 'still'); void el.offsetWidth; el.classList.add(mbOn() ? 'play' : 'still');
}

/* ===== wiring ===== */
if (typeof moBg === 'function') { const mbBase = moBg; moBg = function () { mbBase(); setTimeout(mbgSync, 0); }; } // Decorations setting changes
let mbQ = 0;
new MutationObserver(() => { if (mbQ) return; mbQ = requestAnimationFrame(() => { mbQ = 0; mbSealsWatch(); }); }).observe(document.body, { childList: true, subtree: true });
// the page may switch a frame later (page morph), so look again once it has
let mbEyeFor = '';
const mbAfterView = () => { mbgSync(); if (view === 'misses' && mbEyeFor !== location.hash) { mbEyeFor = location.hash; mbEye(); } if (view !== 'misses') mbEyeFor = ''; };
addEventListener('hashchange', () => { mbEyeFor = ''; setTimeout(mbAfterView, 30); setTimeout(mbAfterView, 420); });
BOOT.push(() => { setTimeout(() => { mbAfterView(); mbSealsWatch(); }, 0); });
new MutationObserver(() => setTimeout(mbgSync, 0)).observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });
