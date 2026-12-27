/* ---------- motion: the sliding markers of the tab rows and of the Decode / Players / Setup switch.
   Drawing only: nothing here changes a decode. ---------- */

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

/* ===== wiring ===== */
let moQ = 0;
new MutationObserver(() => { if (!moQ) moQ = requestAnimationFrame(() => { moQ = 0; moGlide(); }); }).observe(document.body, { childList: true, subtree: true, attributes: true, attributeFilter: ['aria-current', 'aria-selected', 'hidden'] });
addEventListener('resize', () => requestAnimationFrame(moGlide));
BOOT.push(moGlide);

/* ===== Setup / Decode / Players slider: drag the thumb (or tap an option); it snaps to the nearest page. ===== */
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

document.addEventListener('pointermove', e => {
  const box = e.target.closest && e.target.closest('.dtabs,.pills,.webbar .seg'); if (!box) return;
  box.style.setProperty('--mx', (e.clientX - box.getBoundingClientRect().left + box.scrollLeft) + 'px');
}, { passive: true });
