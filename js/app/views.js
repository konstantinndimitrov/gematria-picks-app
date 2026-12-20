/* ---------- views: the top sections, Match has three sub-pages ---------- */
const VIEWS = ['today', 'setup', 'prediction', 'players', 'league', 'tracker', 'misses', 'feed', 'research', 'calc', 'tools', 'settings'];
const ALIAS = { home: 'today', teams: 'league', decode: 'prediction', record: 'tracker', library: 'tools' };
const GROUP = { today: 'today', setup: 'match', prediction: 'match', players: 'match', league: 'league', research: 'research', tracker: 'record', misses: 'misses', feed: 'feed', tools: 'library', calc: 'calc', settings: 'settings' };
let view = 'setup', lastSub = null;
try { lastSub = localStorage.getItem(LS + '-sub'); } catch (e) {}
function renderCtx() {
  const el = $('ctx'); if (!el) return;
  el.innerHTML = ready() ? `<b>${esc(nm('home'))} vs ${esc(nm('away'))}</b><span>${esc(R?.dateLabel || S.game.date)}${S.game.time ? `, ${esc(S.game.time)}` : ''}${SPORTS[S.game.sport] ? `, ${esc(SPORTS[S.game.sport].label)}` : ''}</span>` : '<b>No match loaded</b><span>Load a match file or pick two teams</span>';
}
function showView() {
  const h = location.hash.slice(1), prev = view;
  let v = ALIAS[h] || h;
  if (!h) v = 'today';
  else if (v === 'match' || !VIEWS.includes(v)) v = VIEWS.includes(lastSub) ? lastSub : (ready() ? 'prediction' : 'setup');
  view = v;
  if (view !== 'players' && $('pSheet')?.open) { $('pSheet').close(); document.documentElement.classList.remove('ps-lock'); selPlayer = null; }
  if (GROUP[view] === 'match') { lastSub = view; try { localStorage.setItem(LS + '-sub', view); } catch (e) {} }
  for (const k of VIEWS) $('v-' + k).hidden = k !== view;
  document.querySelectorAll('[data-group]').forEach(a => { if (a.dataset.group === GROUP[view]) a.setAttribute('aria-current', 'page'); else a.removeAttribute('aria-current'); });
  document.querySelectorAll('[data-sub]').forEach(a => { if (a.dataset.sub === view) a.setAttribute('aria-current', 'page'); else a.removeAttribute('aria-current'); });
  document.querySelector('[data-group="match"]')?.setAttribute('href', '#' + ({ setup: 'setup', prediction: 'decode', players: 'players' }[lastSub] || 'match'));
  $('subbar').hidden = GROUP[view] !== 'match';
  $('strip').hidden = view !== 'setup';
  $('mswRow').hidden = GROUP[view] !== 'match'; mswSync();
  renderCtx();
  if (view === 'today') renderToday(); if (view === 'setup') renderSetup(); if (view === 'prediction') renderPrediction(); if (view === 'players') renderPlayers(); if (view === 'league') renderLeague(); if (view === 'tracker') renderTracker(); if (view === 'misses') renderMisses(); if (view === 'feed') renderFeed(); if (view === 'research') renderResearch(); if (view === 'tools') renderTools(); if (view === 'calc') renderCalc(); if (view === 'settings') renderSettings();
  renderStrip(); updateSteps(); renderSportSw();
  if (prev !== view) window.scrollTo(0, 0);
  const vEl = $('v-' + view); if (!motionOff() && prev !== view) { vEl.classList.remove('enter'); void vEl.offsetWidth; vEl.classList.add('enter'); }
}
function setTheme(t) {
  const th = t === 'light' ? 'light' : 'dark'; document.documentElement.dataset.theme = th;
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
