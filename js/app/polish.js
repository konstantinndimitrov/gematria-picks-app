/* ---------- polish: hero entrance, no doubled title, background depth ---------- */
// The match hero comes in piece by piece, pausing after the headline. Only once per match, not on every re-render.
let heroKey = '', heroT0 = 0;
function heroIn(root) {
  const g = S.game, k = `${g.date}|${nm('home')}|${nm('away')}`, now = performance.now();
  if (k !== heroKey) { heroKey = k; heroT0 = now; }
  const gone = now - heroT0; // a re-render mid-entrance picks up where it was instead of starting over
  if (gone > 1500 || motionOff()) return;
  const seq = [['.h-date', 0], ['h1', 70], ['.acts', 440], ['.dx-pick', 520], ['.dx-bar', 600], ['.dx-legend', 680], ['.dx-acts', 740], ['.dx-past', 760], ['.dx-stats', 840]];
  for (const [sel, t, step = 0] of seq) root.querySelectorAll('.hero2 ' + sel).forEach((el, i) => {
    el.style.setProperty('--hd', Math.round(t + i * step - gone) + 'ms'); el.classList.add('hin');
  });
}

// The bar under the header repeats the match title. Hide it while the hero's own headline is on screen.
let headIO = null;
function watchHeadline() {
  const ctx = $('ctx'), h = document.querySelector('.hero2 h1'); headIO?.disconnect();
  if (!ctx) return; if (!h || !('IntersectionObserver' in window)) { ctx.classList.remove('dup'); return; }
  headIO = new IntersectionObserver(([e]) => ctx.classList.toggle('dup', e.isIntersecting), { rootMargin: '-120px 0px 0px 0px' });
  headIO.observe(h);
}

