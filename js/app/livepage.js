/* ---------- Live: every game of the day in the leagues we cover, straight from ESPN's public scoreboards, with
   league chips so your game is one tap away. Games we decoded show the pick next to the score (and ✓/✗ once
   final); tapping one opens its decode. Refreshes every 30 s while a game is on, else every 2 min. ---------- */
const LV_LEAGUES = [ // our sport key, ESPN path
  ['nhl', 'hockey/nhl'], ['epl', 'soccer/eng.1'], ['laliga', 'soccer/esp.1'], ['bundesliga', 'soccer/ger.1'], ['seriea', 'soccer/ita.1'],
  ['ligue1', 'soccer/fra.1'], ['eredivisie', 'soccer/ned.1'], ['nfl', 'football/nfl'], ['mlb', 'baseball/mlb']];
const LV = { day: 0, lg: 'all', data: {}, at: {}, t: null, busy: false };
try { LV.lg = localStorage.getItem('gp-live-lg') || 'all'; } catch (e) {}
// days are your local calendar days: Today runs from your midnight to the next, so at midnight Today becomes Yesterday
const lvDayStart = off => { const d = new Date(); d.setHours(0, 0, 0, 0); d.setDate(d.getDate() + off); return d.getTime(); };
const lvEspnDay = off => { const d = new Date(lvDayStart(off)); return `${d.getFullYear()}${String(d.getMonth() + 1).padStart(2, '0')}${String(d.getDate()).padStart(2, '0')}`; }; // key of your local day
// ESPN files games by US Eastern date, so one local day spans two of its dates: ask for both, keep the ones that start on your day
const lvEspnRange = off => { const e = t => new Date(t - 5 * 3600e3).toISOString().slice(0, 10).replace(/-/g, ''), s = lvDayStart(off), z = lvDayStart(off + 1) - 1, a = e(s), b = e(z); return a === b ? [a] : [a, b]; };
const lvDayName = off => off === 0 ? 'Today' : off === 1 ? 'Tomorrow' : 'Yesterday';
async function lvFetch(force) {
  const d = lvEspnDay(LV.day), rg = lvEspnRange(LV.day), lo = lvDayStart(LV.day), hi = lvDayStart(LV.day + 1); if (LV.busy) return; if (!force && LV.at[d] && Date.now() - LV.at[d] < 25e3) return;
  LV.busy = true;
  const one = (sp, path, dt) => fetch(`https://site.api.espn.com/apis/site/v2/sports/${path}/scoreboard?dates=${dt}`).then(r => r.ok ? r.json() : null)
    .then(j => j ? (j.events || []).map(e => lvRow(sp, e)).filter(r => r && r.t >= lo && r.t < hi) : null).catch(() => null);
  const rows = await Promise.all(LV_LEAGUES.map(([sp, path]) => Promise.all(rg.map(dt => one(sp, path, dt))).then(rs => {
    if (rs.every(x => x === null)) return null; const seen = new Set(); return rs.flat().filter(r => r && !seen.has(r.id) && seen.add(r.id)); })));
  const all = [], failed = rows.every(r => r === null);
  rows.forEach(r => r && all.push(...r));
  if (!failed) { LV.data[d] = all; LV.at[d] = Date.now(); }
  LV.busy = false; return failed;
}
function lvRow(sp, e) {
  const c = e.competitions?.[0], H = c?.competitors?.find(t => t.homeAway === 'home'), A = c?.competitors?.find(t => t.homeAway === 'away'); if (!H || !A) return null;
  const st = c.status?.type || e.status?.type || {}, tm = t => ({ name: t.team?.displayName || t.team?.name || '?', short: t.team?.shortDisplayName || t.team?.displayName || '?', logo: t.team?.logo || '', score: t.score });
  return { sp, id: e.id, t: Date.parse(e.date), state: st.state || 'pre', detail: st.shortDetail || st.detail || '', h: tm(H), a: tm(A) };
}
// the decoded match (and pick) for an ESPN game: same two teams, kickoff within 12 h
function lvPreset(r) {
  const all = todayGames().all;
  for (const x of all) {
    if ((x.p.game.sport || 'epl') !== r.sp || Math.abs(x.t - r.t) > 12 * 3600e3) continue;
    const g = x.p.game, h = g.home?.name || g.home, a = g.away?.name || g.away;
    if ([r.h.name, r.h.short].some(n => liveSame(n, h)) && [r.a.name, r.a.short].some(n => liveSame(n, a))) return x;
  }
  return null;
}
const lvLg = sp => SPORTS[sp]?.label || sp.toUpperCase();
function lvCard(r) {
  const x = lvPreset(r), pk = x ? todayPick(x) : null, on = r.state === 'in', fin = r.state === 'post', pre = r.state === 'pre';
  const hs = +r.h.score || 0, as = +r.a.score || 0, now = hs > as ? 'home' : as > hs ? 'away' : 'draw';
  const logo = (t, side) => { const u = teamLogo(r.sp, t.name) || t.logo; return u ? `<img class="lv-logo" src="${esc(u)}" alt="" loading="lazy" decoding="async" onerror="this.remove()">` : `<span class="lv-logo td-mono">${esc(t.short.slice(0, 1))}</span>`; };
  const when = on ? `<span class="td-live">${esc(r.detail || 'Live')}</span>` : fin ? `<span class="lv-ft">${esc(r.detail || 'Final')}</span>` : `<span class="lv-ko">${todayTime(r.t)}</span>`;
  let state = '';
  if (pk && !pre) state = fin ? (now === pk.top ? '<span class="td-hit ok">✓ Right</span>' : '<span class="td-hit no">✗ Missed</span>')
    : `<span class="lv-trk ${now === pk.top ? 'ok' : 'no'}">${now === pk.top ? 'On track' : 'Not yet'}</span>`;
  const pick = pk ? `<div class="lv-pick"><span class="td-k">${pickWord(pk.F)}</span><b>${esc(pk.label)}</b><span class="td-pc">${Math.round(pk.share * 100)}%</span>${mixedOf(pk.F) ? passTag(pk.F) : ''}${state}</div>` : '';
  const num = (v, lead) => pre ? '' : `<b class="lv-num${lead ? ' lead' : ''}">${v}</b>`;
  const tag = x ? 'button type="button"' : 'div', end = x ? 'button' : 'div';
  return `<${tag} class="lv-card${on ? ' is-on' : ''}${fin ? ' is-ft' : ''}${x ? ' is-dec' : ''}"${x ? ` data-lv-open="${esc(x.p.id)}"` : ''}>
    <div class="lv-top"><span class="lv-lg">${esc(lvLg(r.sp))}</span>${when}</div>
    <div class="lv-row">${logo(r.h)}<span class="lv-nm">${esc(r.h.name)}</span>${num(hs, hs > as)}</div>
    <div class="lv-row">${logo(r.a)}<span class="lv-nm">${esc(r.a.name)}</span>${num(as, as > hs)}</div>
    ${pick}</${end}>`;
}
function lvBody() {
  const d = lvEspnDay(LV.day), rows = LV.data[d];
  if (!rows) return `<p class="muted lv-msg">Loading scores…</p>`;
  const lgs = LV_LEAGUES.map(([sp]) => [sp, rows.filter(r => r.sp === sp)]).filter(([, a]) => a.length);
  if (LV.lg !== 'all' && LV.lg !== 'mine' && !lgs.some(([sp]) => sp === LV.lg)) LV.lg = 'all';
  const mine = rows.filter(r => lvPreset(r)), onN = a => a.filter(r => r.state === 'in').length;
  const chip = (k, label, a) => `<button type="button" class="pk-chip lv-chip" data-lv-lg="${k}" aria-pressed="${LV.lg === k}">${esc(label)} <span>${a.length}</span>${onN(a) ? '<i class="lv-dot" aria-label="games live"></i>' : ''}</button>`;
  const chips = `<div class="pk-chips lv-chips">${chip('all', 'All', rows)}${mine.length ? chip('mine', 'Decoded', mine) : ''}${lgs.map(([sp, a]) => chip(sp, lvLg(sp), a)).join('')}</div>`;
  let list = LV.lg === 'all' ? rows : LV.lg === 'mine' ? mine : rows.filter(r => r.sp === LV.lg);
  const rank = r => r.state === 'in' ? 0 : r.state === 'pre' ? 1 : 2;
  list = list.slice().sort((a, b) => rank(a) - rank(b) || (rank(a) === 2 ? b.t - a.t : a.t - b.t));
  const groups = [['in', 'Live now'], ['pre', 'Coming up'], ['post', 'Finished']].map(([s, h]) => [h, list.filter(r => r.state === s)]).filter(([, a]) => a.length);
  if (!rows.length) return chips + `<p class="empty">No games ${LV.day === 0 ? 'today' : LV.day === 1 ? 'tomorrow' : 'yesterday'} in the leagues we cover.</p>`;
  return chips + groups.map(([h, a]) => `<section class="lv-sec"><h2 class="td-h">${h} <span class="muted">${a.length}</span></h2><div class="lv-grid">${a.map(lvCard).join('')}</div></section>`).join('');
}
function renderLive() {
  const el = $('liveBody'); if (!el) return;
  const days = [-1, 0, 1].map(o => `<button type="button" class="pk-day" data-lv-day="${o}" aria-pressed="${LV.day === o}"><b>${lvDayName(o)}</b><small>${new Date(lvDayStart(o)).toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short' })}</small></button>`).join('');
  LV.rendered = lvEspnDay(0);
  el.innerHTML = `<div class="pk-days lv-days">${days}</div><div id="lvList">${lvBody()}</div><p class="muted small lv-src">Scores from ESPN, updated every 30 seconds while games are on. Tap a decoded game to open its decode.</p>`;
  lvTick(true);
}
function lvPaint() { const l = $('lvList'); if (l && view === 'live') l.innerHTML = lvBody(); }
async function lvTick(force) {
  clearTimeout(LV.t); if (view !== 'live' || document.hidden) return;
  if (LV.rendered && LV.rendered !== lvEspnDay(0)) return renderLive(); // past midnight: the day buttons move on (Today → Yesterday)
  const failed = await lvFetch(force);
  if (failed && !LV.data[lvEspnDay(LV.day)]) { const l = $('lvList'); if (l) l.innerHTML = '<p class="empty">Couldn\'t reach the scores. Trying again in a moment.</p>'; }
  else lvPaint();
  const on = (LV.data[lvEspnDay(LV.day)] || []).some(r => r.state === 'in');
  LV.t = setTimeout(() => lvTick(), Math.min(on ? 30e3 : 120e3, lvDayStart(1) - Date.now() + 1e3));
}
document.addEventListener('visibilitychange', () => { if (!document.hidden && view === 'live') lvTick(true); });
document.addEventListener('click', e => {
  const dy = e.target.closest('[data-lv-day]'); if (dy) { LV.day = +dy.dataset.lvDay; document.querySelectorAll('[data-lv-day]').forEach(b => b.setAttribute('aria-pressed', b === dy)); lvPaint(); lvTick(true); return; }
  const lg = e.target.closest('[data-lv-lg]'); if (lg) { LV.lg = lg.dataset.lvLg; try { localStorage.setItem('gp-live-lg', LV.lg); } catch (er) {} lvPaint(); return; }
  const op = e.target.closest('[data-lv-open]'); if (op && typeof pkLoad === 'function') pkLoad(op.dataset.lvOpen);
});
