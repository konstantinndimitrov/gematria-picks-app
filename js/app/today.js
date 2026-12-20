/* ---------- Today: the landing page. The next game up, then every game of the coming day with its official pick,
   then the record. Picks come from OFFICIAL (frozen with the default settings), so nothing is decoded here. ---------- */
const TODAY_SPORT_ORDER = ['nhl', 'epl', 'laliga', 'bundesliga', 'seriea', 'ligue1', 'eredivisie', 'nfl', 'mlb'];
function todayKick(p) {
  const F = typeof OFFICIAL === 'object' && OFFICIAL[p.id]; if (F?.kick) return Date.parse(F.kick);
  const g = p.game || {}, m = /^(\d{1,2}):(\d{2})$/.exec(g.time || ''); if (!g.date) return NaN;
  return Date.UTC(+g.date.slice(0, 4), +g.date.slice(5, 7) - 1, +g.date.slice(8, 10), (m ? +m[1] : 12) - (+g.tz || 0), m ? +m[2] : 0);
}
const todayTime = t => new Date(t).toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' });
const todayDay = t => { const d = new Date(t), n = new Date(), dd = Math.round((new Date(d.toDateString()) - new Date(n.toDateString())) / 864e5);
  return dd === 0 ? 'Today' : dd === 1 ? 'Tomorrow' : dd === -1 ? 'Yesterday' : d.toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short' }); };
function todayGames() {
  const now = Date.now();
  const all = allPresets().filter(p => !p.game?.custom?.league && (SECTIONS[p.game?.sport || 'epl'] || isFootball(p.game?.sport))).map(p => ({ p, t: todayKick(p), F: typeof OFFICIAL === 'object' ? OFFICIAL[p.id] : null })).filter(x => !isNaN(x.t));
  // games from 3 h ago (still being played) up to the end of the next 36 h; if none, the next day that has games
  let list = all.filter(x => x.t > now - 4 * 3600e3 && x.t < now + 36 * 3600e3); // from 4 h ago, so a finished game stays a while with its final score
  if (!list.length) { const next = all.filter(x => x.t > now).sort((a, b) => a.t - b.t)[0]; if (next) list = all.filter(x => new Date(x.t).toDateString() === new Date(next.t).toDateString()); }
  return { list: list.sort((a, b) => a.t - b.t), all };
}
function todayPick(x) { // your settings' pick (mypicks.js) when there is one, else the official one
  const O = x.F?.proj ? x.F : null, M = typeof MY === 'object' && MY[x.p.id]?.proj ? MY[x.p.id] : null, F = M || O; if (!F) return null;
  const tp = E => E.outs.slice().sort((a, b) => E.proj[b] - E.proj[a])[0], top = tp(F), otop = O && tp(O);
  return { top, label: F.labels[top].replace(/ win$/, ''), share: F.proj[top], lean: F.lean, score: F.scorePick, scorer: F.scorer, F, mine: !!M,
    offLabel: M && O && otop !== top ? O.labels[otop].replace(/ win$/, '') : '' };
}
function todayResult(x) { const r = (S.picks || []).find(q => q.id === x.p.id); return r?.result ? r : null; }
function todayLogo(sp, n, cls) { const u = teamLogo(sp, n); return u ? `<img class="${cls}" src="${u}" alt="" decoding="async" onerror="this.remove()">` : `<span class="${cls} td-mono">${esc((n || '?').slice(0, 1))}</span>`; }
function todayBar(F) {
  const o = F.outs, col = { home: 'var(--accent)', draw: 'var(--ink-3)', away: '#E8836B' };
  return `<div class="td-bar">${o.map(k => `<i style="flex:${F.proj[k]};background:${col[k]}"></i>`).join('')}</div>`;
}
function renderToday() {
  const el = $('todayBody'); if (!el) return;
  const { list } = todayGames(), now = Date.now();
  const next = list.find(x => x.t > now) || list[0];
  const card = (x, big) => {
    const g = x.p.game, sp = g.sport || 'epl', h = g.home?.name || g.home, a = g.away?.name || g.away, pk = todayPick(x), res = todayResult(x);
    const lv = typeof liveBits === 'function' ? liveBits(x, pk) : null;
    const live = x.t <= now && x.t > now - 3 * 3600e3, when = lv ? lv.when : live && !res ? '<span class="td-live">Live</span>' : `${todayDay(x.t)} · ${todayTime(x.t)}`;
    const hit = res && pk ? (res.result === pk.top ? '<span class="td-hit ok">✓ Right</span>' : '<span class="td-hit no">✗ Missed</span>') : lv?.hit || '';
    const num = (v, i) => `<b class="td-num${lv && (i ? lv.as > lv.hs : lv.hs > lv.as) ? ' lead' : ''}"${lv ? '' : ' hidden'}>${lv ? v : ''}</b>`;
    const pickTxt = pk ? `<div class="td-pick"><span class="td-k">Pick</span><b>${esc(pk.label)}</b><span class="td-pc">${Math.round(pk.share * 100)}%</span>${pk.lean ? '<span class="td-lean">Clear lean</span>' : ''}${hit}${pk.offLabel ? `<span class="td-off">Official: ${esc(pk.offLabel)}</span>` : ''}</div>${todayBar(pk.F)}`
      : '<div class="td-pick"><span class="td-k">Pick</span><b class="muted">Open to decode</b></div>';
    const extra = pk && (pk.score || pk.scorer) ? `<div class="td-extra">${pk.score ? `<span><span class="td-k">Score</span>${esc(pk.score)}</span>` : ''}${pk.scorer ? `<span><span class="td-k">Scorer</span>${esc(pk.scorer)}</span>` : ''}</div>` : '';
    return `<button type="button" class="td-card${big ? ' td-big' : ''}" data-today="${esc(x.p.id)}">
      <div class="td-top"><span class="td-sp">${SPORT_ICON[sectionOf(sp)] || ''}${esc(SPORTS[sp]?.label || sp.toUpperCase())}</span><span class="td-when">${when}</span></div>
      <div class="td-teams"><span class="td-tm">${todayLogo(sp, h, 'td-logo')}<b>${esc(h)}</b>${num(lv?.hs, 0)}</span><span class="td-vs">vs</span><span class="td-tm">${todayLogo(sp, a, 'td-logo')}<b>${esc(a)}</b>${num(lv?.as, 1)}</span></div>
      ${pickTxt}${extra}${big ? '<span class="td-open">Open the decode →</span>' : ''}</button>`;
  };
  // record from the track record: clear picks and all top picks
  const done = (S.picks || []).filter(p => p.result && p.proj), tops = done.filter(p => p.outs.slice().sort((a, b) => p.proj[b] - p.proj[a])[0] === p.result).length;
  const leaned = done.filter(p => p.lean), lh = leaned.filter(p => p.lean === p.result).length;
  const sc = (S.picks || []).filter(p => p.scorer && p.scored != null), sh = sc.filter(p => p.scored).length;
  const kpi = (v, l) => `<div class="td-kpi"><b>${v}</b><span>${l}</span></div>`;
  const others = list.filter(x => x !== next), bySport = TODAY_SPORT_ORDER.map(sp => [sp, others.filter(x => (x.p.game.sport || 'epl') === sp)]).filter(([, a]) => a.length);
  el.innerHTML = `
    <header class="td-head"><div><h1>Today's picks</h1><p>Gematria decodes for every NHL, European football and NFL game, made with your settings. Tap a game to see why.</p></div></header>
    ${typeof npHTML === 'function' ? npHTML() : ''}
    ${next ? `<section class="td-next"><h2 class="td-h">Next up</h2>${card(next, true)}</section>` : '<p class="empty">No games in the next day and a half.</p>'}
    ${bySport.map(([sp, a]) => `<section class="td-sec"><h2 class="td-h">${SPORT_ICON[sectionOf(sp)] || ''}${esc(isFootball(sp) ? SPORTS[sp].label : SECTIONS[sp])} <span class="muted">${a.length}</span></h2><div class="td-grid">${a.map(x => card(x)).join('')}</div></section>`).join('')}
    <section class="td-sec"><h2 class="td-h">Record so far</h2><div class="td-kpis">
      ${kpi(done.length ? `${tops} of ${done.length}` : '–', 'Top pick won')}${kpi(leaned.length ? `${lh} of ${leaned.length}` : '–', 'Clear leans won')}${kpi(sc.length ? `${sh} of ${sc.length}` : '–', 'Scorer picks scored')}${(() => { const m = typeof myScored === 'function' ? myScored() : []; return m.length ? kpi(`${m.filter(x => myTop(x.e) === x.result).length} of ${m.length}`, 'Your settings: top pick won') : ''; })()}</div>
      <a class="td-more" href="#record">Full track record →</a></section>
    <section class="td-sec td-how"><h2 class="td-h">How it works</h2><ol>
      <li><b>Numbers</b><span>Records, dates and spans for both teams before the game.</span></li>
      <li><b>Ciphers</b><span>Team, player and city names turned into numbers.</span></li>
      <li><b>Links</b><span>Where the two meet, each result collects points. The strongest is the pick.</span></li></ol></section>`;
  if (typeof liveTick === 'function') liveTick();
  if (typeof npFill === 'function') npFill();
  if (typeof myRefresh === 'function') myRefresh(list, () => { if (view === 'today') renderToday(); });
}
document.addEventListener('click', e => {
  const c = e.target.closest('[data-today]'); if (!c) return;
  const pr = allPresets().find(x => x.id === c.dataset.today); if (!pr) return;
  if (document.querySelector('.td-cover, .mb-struck')) return;
  // 0) the guardian behind the page turns his sword to this game first (motion-big.js)
  (typeof mbGuardPoint === 'function' ? mbGuardPoint : (x, f) => f())(c, () => {
  // 1) a dark cover fades in at once, so the tap answers right away and nothing half-built shows through
  const cover = document.createElement('div'); cover.className = 'td-cover'; document.body.appendChild(cover);
  void cover.offsetWidth; cover.classList.add('on');
  // 2) once the cover has painted, decode the match while we stay on Today, then start the analyzing animation on top.
  //    The animation switches to the Decode page itself when it ends, so the page is complete before anyone sees it.
  setTimeout(() => {
    S.game = loadGame(clone(pr.game)); whyTab = null; fxWant = !motionOff();
    dirty = true; clearTimeout(runT); persist(); run(); persist(); renderSportSw();
    if (!FX) location.hash = '#decode'; // reduced motion: straight to the decode
    setTimeout(() => { cover.classList.remove('on'); setTimeout(() => cover.remove(), 250); }, FX ? 500 : 0);
  }, 120);
  });
});
