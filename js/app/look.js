/* ---------- Looks: "space" (the original) and "poster" (flat club colours on paper). Same pages, same picks: this file
   only draws. The look sits on <html data-look>, set in index.html before the first paint; css/look-poster.css styles it. ---------- */
const lookPoster = () => document.documentElement.dataset.look === 'poster', lookOrganic = () => document.documentElement.dataset.look === 'organic';
const lookAlt = () => !!document.documentElement.dataset.look; // any look but space: no space scenery, no analyzing animation
// the script in index.html's head does the switch; a reload is needed because the space look builds its canvases at start
function setLook(l) { const u = new URL(location.href); u.searchParams.set('look', l); location.assign(u.href); }

/* ---- club colours ---- */
const lkRgb = h => [0, 2, 4].map(i => parseInt(h.slice(i, i + 2), 16));
const lkHex = c => c.map(v => Math.round(v).toString(16).padStart(2, '0')).join('');
const lkLum = h => { const [r, g, b] = lkRgb(h).map(v => (v /= 255) <= .03928 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4); return .2126 * r + .7152 * g + .0722 * b; };
const lkCon = (a, b) => { const x = lkLum(a), y = lkLum(b); return (Math.max(x, y) + .05) / (Math.min(x, y) + .05); };
const lkFar = (a, b) => { const x = lkRgb(a), y = lkRgb(b); return Math.hypot(x[0] - y[0], x[1] - y[1], x[2] - y[2]); };
const lkPaper = () => { const d = document.documentElement.dataset.theme === 'dark'; return lookOrganic() ? (d ? '20242e' : 'f1e7d9') : d ? '0a0a0a' : 'ffffff'; };
let lkIdx = null;
function lkTeam(sport, name) {
  if (!lkIdx) { lkIdx = {}; for (const [k, t] of Object.entries(TEAM_COLORS)) for (const [n, c] of Object.entries(t)) lkIdx[k + '|' + liveFold(n)] = c; }
  const k = TEAM_COLORS[sport] ? sport : 'fb', f = liveFold(name); if (lkIdx[k + '|' + f]) return lkIdx[k + '|' + f];
  const hit = Object.keys(lkIdx).find(x => x.startsWith(k + '|') && liveSame(x.slice(k.length + 1), f)); return hit ? lkIdx[hit] : ['5a5a5a', '8a8a8a'];
}
// two fills that show on the paper and differ from each other
function lkPair(sport, h, a) {
  const paper = lkPaper(), ok = c => /^[0-9a-f]{6}$/.test(c) && lkCon(c, paper) >= 1.7, H = lkTeam(sport, h).filter(ok), A = lkTeam(sport, a).filter(ok);
  const hc = H[0] || '6b6b6b', ac = A.find(c => lkFar(c, hc) > 110) || [lkLum(paper) > .5 ? '0a0a0a' : 'e8e8e8', '6b6b6b', 'c8102e'].find(c => lkFar(c, hc) > 110);
  return [hc, ac];
}
const lkOn = c => lkCon(c, 'ffffff') >= 3.6 ? 'ffffff' : '0a0a0a'; // lettering on a filled half
function lkInk(c) { // the same colour, moved toward the ink until it reads as text on the paper
  const paper = lkPaper(), ink = lkRgb(lkLum(paper) > .5 ? '000000' : 'ffffff'); let r = c;
  for (let i = 1; lkCon(r, paper) < 4.5 && i < 20; i++) r = lkHex(lkRgb(c).map((v, j) => v + (ink[j] - v) * i / 20)); return r;
}
const lkVars = (sport, h, a) => { const [x, y] = lkPair(sport, h, a); return `--h:#${x};--ht:#${lkOn(x)};--a:#${y};--at:#${lkOn(y)}`; };
// for cards drawn by the other files: their colours and the picked side, nothing in the space look
const lookAttrs = (sport, h, a, pk) => lookAlt() ? ` style="${lkVars(sport, h, a)}"${pk ? ` data-pk="${pk}"` : ''}` : '';

/* ---- the open match lends its colours to the match pages ---- */
function lookMatch() {
  if (!lookAlt() || !S.game?.home?.name || !S.game?.away?.name) return;
  const st = document.documentElement.style, [x, y] = lkPair(S.game.sport, S.game.home.name, S.game.away.name);
  for (const [k, v] of [['--h', x], ['--ht', lkOn(x)], ['--a', y], ['--at', lkOn(y)], ['--home', lkInk(x)], ['--away', lkInk(y)]]) st.setProperty(k, '#' + v);
  $('predBody').dataset.pk = R?.lean || '';
}

/* ---- Today: the filled half is the pick ---- */
const lkFit = n => `--fs:${Math.min(21, 185 / Math.max(...n.split(/\s+/).map(w => w.length))).toFixed(1)}cqw`; // the longest word always fits its half
function lkCard(x, big) {
  const g = x.p.game, sp = g.sport || 'epl', h = g.home?.name || g.home, a = g.away?.name || g.away, pk = todayPick(x), res = todayResult(x), now = Date.now(), lv = liveBits(x, pk);
  const live = x.t <= now && x.t > now - 3 * 3600e3, when = lv ? lv.when : live && !res ? '<span class="td-live">Live</span>' : `${todayDay(x.t)} ${todayTime(x.t)}`;
  const hit = res && pk ? (res.result === pk.top ? '<span class="td-hit ok">✓ Right</span>' : '<span class="td-hit no">✗ Missed</span>') : lv?.hit || '', pass = pk && mixedOf(pk.F), pct = pk ? `<span class="pf-pc">${Math.round(pk.share * 100)}%</span>` : '';
  const side = (n, k, v, lead) => `<span class="pf-side ${k}"><span class="pf-l">${todayLogo(sp, n, 'td-logo')}<b class="td-num${lead ? ' lead' : ''}"${lv ? '' : ' hidden'}>${lv ? v : ''}</b></span><b class="pf-nm" style="${lkFit(n)}">${esc(n)}</b>${pk?.top === k ? pct : ''}</span>`;
  return `<button type="button" class="pf${big ? ' pf-big' : ''}${pass ? ' pf-pass' : ''}" data-today="${esc(x.p.id)}" data-pk="${pk?.top || ''}" style="${lkVars(sp, h, a)}">
    <span class="pf-halves">${side(h, 'home', lv?.hs, lv?.hs > lv?.as)}${pk?.top === 'draw' ? `<span class="pf-draw"><b>Draw</b>${pct}</span>` : ''}${side(a, 'away', lv?.as, lv?.as > lv?.hs)}</span>
    <span class="pf-foot"><span class="td-when">${when}</span><span class="td-pick">${pk ? `<span>${pickWord(pk.F)} <b>${esc(pk.label)}</b></span>${pass ? passTag(pk.F) : ''}` : '<span>Open to decode</span>'}${hit}</span>${swCardHTML(x, pk)}</span></button>`;
}
function lkToday() {
  const el = $('todayBody'); if (!el) return;
  const { list } = todayGames(), now = Date.now(), next = list.find(x => x.t > now) || list[0], rest = list.filter(x => x !== next), d = new Date();
  const done = (S.picks || []).filter(p => p.result && p.proj), tops = done.filter(p => pickTop(p, 10) === p.result).length, leaned = done.filter(p => p.lean), lh = leaned.filter(p => p.lean === p.result).length;
  el.innerHTML = `<header class="pf-head"><h1>${d.toLocaleDateString('en-GB', { weekday: 'long' })} <span>${d.toLocaleDateString('en-GB', { day: 'numeric', month: 'long' })}</span></h1><p>The filled side is the pick.</p></header>
    ${next ? lkCard(next, true) : '<p class="empty">No games in the next day and a half.</p>'}
    <div class="pf-band">${signsTodayHTML(list)}${gmDayHTML(list)}${typeof npHTML === 'function' ? npHTML() : ''}</div>
    ${TODAY_SPORT_ORDER.map(sp => [sp, rest.filter(x => (x.p.game.sport || 'epl') === sp)]).filter(([, l]) => l.length).map(([sp, l]) => `<section class="pf-sec"><h2>${esc(isFootball(sp) ? SPORTS[sp].label : SECTIONS[sp])}</h2><div class="pf-grid">${l.map(x => lkCard(x)).join('')}</div></section>`).join('')}
    <section class="pf-sec"><h2>Record so far</h2><a class="pf-rec" href="#record">${done.length ? `<span><b>${tops} of ${done.length}</b>Top pick won</span>` : ''}${leaned.length ? `<span><b>${lh} of ${leaned.length}</b>Clear leans won</span>` : ''}<span class="pf-go">Full track record →</span></a></section>`;
  liveTick(); if (typeof npFill === 'function') npFill();
  myRefresh(list, () => { if (view === 'today') lkToday(); });
}
{ const base = renderToday; renderToday = function () { return lookPoster() ? lkToday() : lookOrganic() ? ogToday() : base(); }; }
{ const base = renderPrediction; renderPrediction = function () { lookMatch(); const r = base.apply(this, arguments); if (lookOrganic()) ogDecode(); return r; }; }
new MutationObserver(() => { if (!lookAlt()) return; lookMatch(); if (view === 'today') renderToday(); if (view === 'live') lvPaint(); }).observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });

/* ---- opening a match: the two halves slam shut over the page, then open on the decode ---- */
function lookWipe(g) {
  if (motionOff() || document.querySelector('.pw')) return;
  if (lookOrganic()) return ogRise(g);
  const el = document.createElement('div'), t0 = performance.now(); el.className = 'pw'; el.setAttribute('aria-hidden', 'true'); el.style.cssText = lkVars(g.sport || 'epl', g.home.name, g.away.name);
  el.innerHTML = ['home', 'away'].map(k => `<div class="pw-${k}"><b style="${lkFit(g[k].name)}">${esc(g[k].name)}</b></div>`).join(''); document.body.appendChild(el);
  const wait = () => { const t = performance.now() - t0; if (t < 750 || (view !== 'prediction' && t < 6000)) return setTimeout(wait, 40); el.classList.add('out'); setTimeout(() => el.remove(), 420); }; wait();
}

/* ---- the switch in the header ---- */
const LOOKS = [['space', 'Space', 'Stars and glass'], ['poster', 'Poster', 'Flat club colours'], ['organic', 'Organic', 'Stone and dusk light']];
BOOT.push(() => {
  const w = document.createElement('div'), cur = document.documentElement.dataset.look || 'space'; w.className = 'lkm';
  w.innerHTML = `<button type="button" class="iconbtn" id="lookBtn" aria-label="Change the look" aria-expanded="false"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" aria-hidden="true"><path d="M12 3.5c5 0 8.5 3.3 8.5 7.6 0 3-2 4.6-4.4 4.6h-1.7c-1.4 0-1.9 1.4-1.1 2.4.8 1.1.2 2.4-1.3 2.4C7 20.5 3.5 16.7 3.5 12S7.2 3.5 12 3.5z"/><circle cx="8" cy="11" r="1.100" fill="currentColor"/><circle cx="12" cy="7.800" r="1.100" fill="currentColor"/><circle cx="16" cy="10.500" r="1.100" fill="currentColor"/></svg></button>
    <div class="lkm-pop" role="group" aria-label="Look" hidden>${LOOKS.map(([k, n, t]) => `<button type="button" data-look-set="${k}" aria-pressed="${k === cur}"><i class="lkm-${k}"></i><span><b>${n}</b><small>${t}</small></span></button>`).join('')}</div>`;
  $('themeBtn').before(w); const b = w.firstElementChild, p = w.lastElementChild, open = on => { p.hidden = !on; b.setAttribute('aria-expanded', on); };
  b.addEventListener('click', () => open(p.hidden)); document.addEventListener('click', e => { if (!w.contains(e.target)) open(false); }); w.addEventListener('keydown', e => { if (e.key === 'Escape') { open(false); b.focus(); } });
  p.addEventListener('click', e => { const x = e.target.closest('[data-look-set]'); if (x && x.dataset.lookSet !== cur) setLook(x.dataset.lookSet); else open(false); });
});
