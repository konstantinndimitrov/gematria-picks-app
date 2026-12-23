/* ---------- The Organic look: every game is a rounded window in pale stone with the two team logos at dusk. The logo that
   glows is the pick; a pass has no glow. Uses the same picks and the club colours of look.js; the small 3D objects (balls,
   trophy, shell, arena) are drawn by js/app/bio3d.js; styles in css/look-organic.css. ---------- */
const OG_BALL = { nhl: 'puck', nba: 'basketball', nfl: 'football', mlb: 'baseball' };
const ogBall = (sp, cls = 'og-ball') => b3Tag({ t: 'model', m: OG_BALL[sp] || 'soccer', spin: 1 }, cls);
function ogScene(sp, h, a, F, top, pass) {
  const one = (n, k) => `<span class="og-lg${F && !pass && top === k ? ' lit' : ''}">${todayLogo(sp, n, 'og-im')}</span>`;
  return `<span class="og-duo">${one(h, 'home')}${one(a, 'away')}</span>`;
}
function ogCard(x, big) {
  const g = x.p.game, sp = g.sport || 'epl', h = g.home?.name || g.home, a = g.away?.name || g.away, pk = todayPick(x), res = todayResult(x), now = Date.now(), lv = liveBits(x, pk), pass = pk && mixedOf(pk.F);
  const live = x.t <= now && x.t > now - 3 * 3600e3, when = lv ? lv.when : live && !res ? '<span class="td-live">Live</span>' : `${todayDay(x.t)} ${todayTime(x.t)}`;
  const hit = res && pk ? (res.result === pk.top ? '<span class="td-hit ok">✓ Right</span>' : '<span class="td-hit no">✗ Missed</span>') : lv?.hit || '';
  const tm = (n, k, v, lead) => `<span class="og-tm ${k}"><b>${esc(n)}</b><b class="td-num${lead ? ' lead' : ''}"${lv ? '' : ' hidden'}>${lv ? v : ''}</b></span>`;
  return `<button type="button" class="og-win${big ? ' og-hero' : ''}${pass ? ' og-pass' : ''}" data-today="${esc(x.p.id)}"><span class="og-in">
    <span class="og-sky">${ogScene(sp, h, a, pk?.F, pk?.top, pass)}${pk ? `<span class="og-pc ${pk.top}">${Math.round(pk.share * 100)}%</span>` : ''}</span>
    <span class="og-tms">${tm(h, 'home', lv?.hs, lv?.hs > lv?.as)}${tm(a, 'away', lv?.as, lv?.as > lv?.hs)}</span>
    <span class="og-foot"><span class="td-when">${when}</span><span class="td-pick">${pk ? `<span>${pickWord(pk.F)} <b>${esc(pk.label)}</b></span>${pass ? passTag(pk.F) : ''}` : '<span>Open to decode</span>'}${hit}</span>${swCardHTML(x, pk)}</span></span></button>`;
}
function ogToday() {
  const el = $('todayBody'); if (!el) return;
  const { list } = todayGames(), now = Date.now(), next = list.find(x => x.t > now) || list[0], rest = list.filter(x => x !== next);
  const done = (S.picks || []).filter(p => p.result && p.proj), tops = done.filter(p => pickTop(p, 10) === p.result).length, leaned = done.filter(p => p.lean), lh = leaned.filter(p => p.lean === p.result).length;
  el.innerHTML = `<header class="og-head"><h1>${new Date().toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long' })}</h1><p>The glowing logo is the pick.</p></header>
    ${next ? ogCard(next, true) : '<p class="empty">No games in the next day and a half.</p>'}
    ${TODAY_SPORT_ORDER.map(sp => [sp, rest.filter(x => (x.p.game.sport || 'epl') === sp)]).filter(([, l]) => l.length).map(([sp, l]) => `<section class="og-sec"><h2>${ogBall(sp)}${esc(isFootball(sp) ? SPORTS[sp].label : SECTIONS[sp])}</h2><div class="og-wall">${l.map(x => ogCard(x)).join('')}</div></section>`).join('')}
    <div class="og-band">${signsTodayHTML(list)}${gmDayHTML(list)}${typeof npHTML === 'function' ? npHTML() : ''}</div>
    <a class="og-rec" href="#record">${b3Tag({ t: 'model', m: 'trophy', rx: .12, spin: 1 }, 'og-cup')}<span class="og-rn">${done.length ? `<span><b>${tops} of ${done.length}</b>Top pick won</span>` : ''}${leaned.length ? `<span><b>${lh} of ${leaned.length}</b>Clear leans won</span>` : ''}</span><span class="og-go">Full track record →</span></a>`;
  liveTick(); if (typeof npFill === 'function') npFill();
  myRefresh(list, () => { if (view === 'today') ogToday(); });
}
// the open match: the two logos stand above the names
function ogDecode() {
  const hd = document.querySelector('#predBody .dx-head'), g = S.game; if (!hd || !R?.outs?.length || hd.querySelector('.og-sky')) return;
  const F = { outs: R.outs, proj: Object.fromEntries(R.outs.map(o => [o, R.outcomes[o].proj])) };
  hd.querySelector('.dx-teams')?.insertAdjacentHTML('beforebegin', `<div class="og-sky">${ogScene(g.sport, g.home.name, g.away.name, F, R.ranked[0], !R.lean)}</div>`);
}
// opening a match: dusk falls over the page and the two logos rise
function ogRise(g) {
  const pr = PRESETS.find(p => p.game?.date === g.date && p.game?.home?.name === g.home.name && p.game?.away?.name === g.away.name), pk = pr && todayPick({ p: pr, F: typeof OFFICIAL === 'object' ? OFFICIAL[pr.id] : null });
  const el = document.createElement('div'), t0 = performance.now(); el.className = 'pw og-rise'; el.setAttribute('aria-hidden', 'true');
  el.innerHTML = `${ogScene(g.sport || 'epl', g.home.name, g.away.name, pk?.F, pk?.top, pk && mixedOf(pk.F))}<div><b>${esc(g.home.name)}</b><b>${esc(g.away.name)}</b></div>`; document.body.appendChild(el);
  const wait = () => { const t = performance.now() - t0; if (t < 1500 || (view !== 'prediction' && t < 6000)) return setTimeout(wait, 40); el.classList.add('out'); setTimeout(() => el.remove(), 480); }; el.addEventListener('click', () => el.remove()); wait();
}
BOOT.push(() => {
  if (!lookOrganic()) return;
  const put = (sel, d, cls) => document.querySelector(sel)?.insertAdjacentHTML('beforeend', b3Tag(d, cls));
  put('#v-tracker .pagehead', { t: 'model', m: 'trophy', rx: .12, spin: 1 }, 'og-obj'); put('#v-calc .pagehead', { t: 'model', m: 'nautilus', ry: -.35, rx: .1, spin: 1 }, 'og-obj'); put('#v-live .pagehead', { t: 'pavilion' }, 'og-obj wide');
  $('v-league').insertAdjacentHTML('afterbegin', `<div class="og-arena">${b3Tag({ t: 'pavilion' })}</div>`);
  let q = 0; const scan = () => { q = 0; b3Scan(); }; new MutationObserver(() => { q ||= setTimeout(scan, 30); }).observe(document.body, { childList: true, subtree: true }); b3Scan();
  new MutationObserver(() => setTimeout(b3Redraw, 60)).observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });
  // the small objects turn while the pointer is on them
  document.addEventListener('pointerover', e => { const h = e.target.closest?.('.og-sec h2,.og-rec,.pagehead'), c = h?.querySelector('canvas[data-b3]'); if (!c?._d?.spin || motionOff() || B3.live.has(c)) return; c._g = performance.now() - (c._t || 0); B3.live.add(c); b3Run(); h.addEventListener('pointerleave', () => { B3.live.delete(c); c._t = performance.now() - c._g; }, { once: true }); });
});
