/* ---------- views: the top sections, Match has three sub-pages ---------- */
const VIEWS = ['today', 'live', 'setup', 'prediction', 'players', 'league', 'tracker', 'misses', 'numbers', 'feed', 'research', 'calc', 'tools', 'settings'];
const ALIAS = { home: 'today', teams: 'league', decode: 'prediction', record: 'tracker', library: 'tools' };
const isMatch = v => ['setup', 'prediction', 'players'].includes(v); // the pages of the loaded match, opened from Today
const GROUP = { today: 'today', live: 'live', setup: 'today', prediction: 'today', players: 'today', league: 'league', research: 'research', tracker: 'record', misses: 'record', numbers: 'record', feed: 'feed', tools: 'library', calc: 'calc', settings: 'settings' };
let view = 'setup', lastSub = null;
try { lastSub = localStorage.getItem(LS + '-sub'); } catch (e) {}
function renderCtx() {
  const el = $('ctx'); if (!el) return;
  el.innerHTML = ready() ? `<b>${esc(nm('home'))} vs ${esc(nm('away'))}</b><span>${esc(kickLabel(S.game))}</span>` : '<b>No match loaded</b><span>Load a match file or pick two teams</span>';
}
// Decode and Players are drawn from the decode (R), your settings and the theme: when none changed since the page was
// last drawn, switching back just shows it again instead of rebuilding it
const vDrawn = {};
const vKey = () => R ? [R.__vid || Object.defineProperty(R, '__vid', { value: Math.random().toString(36).slice(2) }).__vid, mySig(), document.documentElement.dataset.theme].join('|') : '';
// Setup edits change the page in place, so it only needs rebuilding when another match is loaded or settings/theme change
const vKeyS = () => [S.game && (S.game.__vid || Object.defineProperty(S.game, '__vid', { value: Math.random().toString(36).slice(2) }).__vid), mySig(), document.documentElement.dataset.theme].join('|');
function showView() {
  const h = location.hash.slice(1).split('/')[0], prev = view;
  let v = ALIAS[h] || h;
  if (!h) v = 'today';
  else if (v === 'match' || !VIEWS.includes(v)) v = VIEWS.includes(lastSub) ? lastSub : (ready() ? 'prediction' : 'setup');
  view = v; document.documentElement.dataset.view = v; if (isMatch(v)) pickInk(R);
  if (view !== 'players' && $('pSheet')?.open) { $('pSheet').close(); document.documentElement.classList.remove('ps-lock'); selPlayer = null; }
  if (isMatch(view)) { lastSub = view; try { localStorage.setItem(LS + '-sub', view); } catch (e) {} }
  for (const k of VIEWS) $('v-' + k).hidden = k !== view;
  document.querySelectorAll('[data-group]').forEach(a => { if (a.dataset.group === GROUP[view]) a.setAttribute('aria-current', 'page'); else a.removeAttribute('aria-current'); });
  document.querySelectorAll('[data-sub]').forEach(a => { if (a.dataset.sub === view) a.setAttribute('aria-current', 'page'); else a.removeAttribute('aria-current'); });
  $('subbar').hidden = !isMatch(view) || view === 'prediction';
  $('strip').hidden = view !== 'setup' || !(setOpen ?? !ready());
  $('mswRow').hidden = !isMatch(view); mswSync();
  renderCtx();
  if (view === 'today') renderToday(); if (view === 'setup' && vDrawn.setup !== vKeyS()) renderSetup(); if (view === 'prediction' && vDrawn.prediction !== vKey()) renderPrediction(); if (view === 'players' && vDrawn.players !== vKey()) renderPlayers(); if (view === 'league') renderLeague(); if (view === 'tracker') renderTracker(); if (view === 'misses') renderMisses(); if (view === 'numbers') renderNumbers(); if (view === 'feed') renderFeed(); if (view === 'live') renderLive(); if (view === 'research') renderResearch(); if (view === 'tools') renderTools(); if (view === 'calc') renderCalc(); if (view === 'settings') renderSettings();
  renderStrip(); updateSteps(); renderSportSw();
  if (prev !== view) window.scrollTo(0, 0);
  const vEl = $('v-' + view); if (!motionOff() && prev !== view) { vEl.classList.remove('enter'); requestAnimationFrame(() => vEl.classList.add('enter')); } // no forced layout: the fade starts on the next frame
}
function setTheme(t) {
  const th = t === 'light' ? 'light' : 'dark'; document.documentElement.dataset.theme = th;
  for (const i of document.querySelectorAll('img[src*="/teamlogos/"]')) if (!i.closest('.tc-mono') && !i.src.includes('/soccer/')) { const u = i.src.replace(/\/500(-dark)?\//, th === 'light' ? '/500/' : '/500-dark/'); if (u !== i.src) i.src = u; }
  try { localStorage.setItem('gp-theme', th); } catch (e) {}
  const b = $('themeBtn'); if (b) b.setAttribute('aria-label', th === 'dark' ? 'Switch to light theme' : 'Switch to dark theme');
  if (webData) { webDrawn = ''; drawWeb(); }
}
$('themeBtn').addEventListener('click', () => setTheme(document.documentElement.dataset.theme === 'dark' ? 'light' : 'dark'));
setTheme(document.documentElement.dataset.theme);
document.addEventListener('click', e => { const u = e.target.closest('[data-act="upload"]'); if (u && !u.closest('#setupBody')) $('fileIn').click(); });
window.addEventListener('hashchange', showView);
function renderAllViews() { run(); showView(); }

let tT = null;
function toast(m) { const t = $('toast'); t.textContent = m; t.classList.add('on'); clearTimeout(tT); tT = setTimeout(() => t.classList.remove('on'), 2400); }

// the sidebar shows the everyday pages; More opens the rest (a page you are on always shows)
$('navMore').addEventListener('click', e => { const b = e.currentTarget, on = b.getAttribute('aria-expanded') !== 'true'; b.setAttribute('aria-expanded', on); b.closest('.nav').classList.toggle('nav-all', on); b.querySelector('span').textContent = on ? 'Less' : 'More'; });
