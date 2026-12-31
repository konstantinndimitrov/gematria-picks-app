/* ---------- helpers ---------- */
const reduceMotion = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
/* motion: numbers count from their last value, bars grow from their last width, views and cards ease in */
const MOT = { vals: new Map(), widths: new Map() };
const motionOff = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
// plays an entrance once per match and view; later visits show the finished state
const ANIM_SEEN = new Set();
function animOnce(el, tag) { if (!el) return false; const g = S.game, k = `${tag}|${g.date}|${g.home?.name}|${g.away?.name}`; if (motionOff() || ANIM_SEEN.has(k)) { el.classList.add('still'); return false; } ANIM_SEEN.add(k); return true; }
const easeIO = t => t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
function animateIn(root) {
  if (!root) return;
  root.querySelectorAll('[data-count]').forEach(el => {
    const key = el.dataset.ck, to = +el.dataset.count, seen = MOT.vals.has(key); MOT.vals.set(key, to);
    if (seen || motionOff()) { el.textContent = Math.round(to * 100) + '%'; return; }
    const t0 = performance.now(), dur = 400, ease = k => 1 - Math.pow(1 - k, 3);
    const step = now => { const k = Math.min(1, (now - t0) / dur); el.textContent = Math.round(to * ease(k) * 100) + '%'; if (k < 1) requestAnimationFrame(step); };
    el.textContent = '0%'; requestAnimationFrame(step);
  });
  root.querySelectorAll('[data-w]').forEach(el => { if (!el.closest('.meter,.ptr')) { el.style.width = el.dataset.w + '%'; return; } // proportional strips keep widths; chart bars grow
    const t = `scaleX(${Math.max(0, Math.min(100, +el.dataset.w)) / 100})`; if (motionOff()) el.style.transform = t; else requestAnimationFrame(() => requestAnimationFrame(() => { el.style.transform = t; })); });
}
function stagger(root, sel) { if (!root || motionOff()) return; root.querySelectorAll(sel).forEach((el, i) => { el.classList.remove('rise'); if (i >= 8) return; el.style.setProperty('--i', i < 3 ? i : 2 + (i - 2) * 0.8); void el.offsetWidth; el.classList.add('rise'); }); }
const cap = s => s.charAt(0).toUpperCase() + s.slice(1);
const one = st => st === 'goals' ? 'goal' : st.replace(/s$/, '');
// everyone scores in basketball, so there the scorer pick is the game's top scorer
const scorerWord = (sport = S.game.sport) => sport === 'nba' ? 'Top scorer' : 'Scorer';
const pc = x => `${Math.round(x * 100)}%`;
const nm = side => S.game[side]?.name || (side === 'home' ? 'Home' : 'Away');
const OC = { home: 'var(--home)', draw: 'var(--draw)', away: 'var(--away)' };
const sword = z => z >= 2 ? ['Very strong', 's3'] : z >= 1 ? ['Strong', 's2'] : z >= 0.3 ? ['Moderate', 's1'] : z > -0.3 ? ['About random', 's0'] : ['Weaker than random', 's0'];
const shortLbl = o => o === 'draw' ? 'Draw' : nm(o);
const short = k => String(k).replace(/ \((?:[A-Z][a-z]{2} [A-Z][a-z]{2} \d+ \d{4}) → .*\)$/, '');
const onCiphers = () => Object.entries(GE.CIPHERS).filter(([k]) => S.set.ciphers[k]);
let toolTab = 'library', whyTab = null;
