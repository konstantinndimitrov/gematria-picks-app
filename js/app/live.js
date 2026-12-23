/* ---------- Live scores on Today: ESPN's public scoreboards (open to browsers), read every minute while a game on
   the page is being played. Only adds the score and status to the cards; picks and the decode never change. ---------- */
const LIVE = {};
const LIVE_PATHS = { nhl: ['hockey/nhl'], nba: ['basketball/nba'], nfl: ['football/nfl'], mlb: ['baseball/mlb'],
  laliga: ['soccer/esp.1', 'soccer/esp.copa_del_rey', 'soccer/uefa.champions', 'soccer/uefa.europa'], bundesliga: ['soccer/ger.1', 'soccer/ger.dfb_pokal', 'soccer/uefa.champions', 'soccer/uefa.europa'],
  seriea: ['soccer/ita.1', 'soccer/ita.coppa_italia', 'soccer/uefa.champions', 'soccer/uefa.europa'], ligue1: ['soccer/fra.1', 'soccer/uefa.champions', 'soccer/uefa.europa'], eredivisie: ['soccer/ned.1', 'soccer/uefa.champions', 'soccer/uefa.europa'],
  epl: ['soccer/eng.1', 'soccer/eng.fa', 'soccer/eng.league_cup', 'soccer/ita.1', 'soccer/ger.1', 'soccer/esp.1', 'soccer/fra.1', 'soccer/uefa.champions', 'soccer/uefa.europa'] };
let liveT = null, liveBusy = false;
const liveFold = s => String(s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/\b(a?fc|cf|ac|sc)\b/g, '').replace(/[^a-z0-9]+/g, ' ').trim();
const liveSame = (a, b) => { a = liveFold(a); b = liveFold(b); return !!a && !!b && (a === b || a.includes(b) || b.includes(a)); };
const liveDay = t => new Date(t - 5 * 3600e3).toISOString().slice(0, 10).replace(/-/g, ''); // ESPN files games by US Eastern date
function liveWanted() { // games from 15 min before to 4 h after kickoff
  const now = Date.now(); return todayGames().list.filter(x => x.t < now + 15 * 60e3 && x.t > now - 4 * 3600e3);
}
async function liveFetch() {
  const want = liveWanted(); if (!want.length || liveBusy) return false; liveBusy = true;
  const jobs = new Map();
  for (const x of want) for (const p of LIVE_PATHS[x.p.game.sport || 'epl'] || []) jobs.set(p + '|' + liveDay(x.t), [p, liveDay(x.t)]);
  const evs = [];
  await Promise.all([...jobs.values()].map(([p, d]) => fetch(`https://site.api.espn.com/apis/site/v2/sports/${p}/scoreboard?dates=${d}`).then(r => r.ok ? r.json() : null).then(j => { for (const e of j?.events || []) evs.push(e); }).catch(() => {})));
  let changed = false;
  for (const x of want) {
    const g = x.p.game, h = g.home?.name || g.home, a = g.away?.name || g.away;
    for (const e of evs) {
      const c = e.competitions?.[0], H = c?.competitors?.find(t => t.homeAway === 'home'), A = c?.competitors?.find(t => t.homeAway === 'away'); if (!H || !A) continue;
      const nm = t => [t.team?.displayName, t.team?.shortDisplayName, t.team?.name];
      if (!nm(H).some(n => liveSame(n, h)) || !nm(A).some(n => liveSame(n, a))) continue;
      const st = c.status?.type || {}, v = { state: st.state, detail: st.shortDetail || '', hs: +H.score || 0, as: +A.score || 0 };
      if (JSON.stringify(LIVE[x.p.id]) !== JSON.stringify(v)) { LIVE[x.p.id] = v; changed = true; }
      break;
    }
  }
  liveBusy = false; return changed;
}
// what a card shows for a game ESPN has data for: status text, the two scores, and (when final) whether the pick was right
function liveBits(x, pk) {
  const L = LIVE[x.p.id]; if (!L || L.state === 'pre') return null;
  const fin = L.state === 'post', res = L.hs > L.as ? 'home' : L.as > L.hs ? 'away' : 'draw';
  return { fin, hs: L.hs, as: L.as,
    when: fin ? `<span class="td-final">${esc(L.detail || 'Final')}</span>` : `<span class="td-live">${esc(L.detail || 'Live')}</span>`,
    hit: fin && pk ? (res === pk.top ? '<span class="td-hit ok">✓ Right</span>' : '<span class="td-hit no">✗ Missed</span>') : '' };
}
// update the cards in place (no re-render, so nothing re-animates)
function livePatch() {
  const el = $('todayBody'); if (!el || view !== 'today') return;
  for (const x of todayGames().list) {
    const c = el.querySelector(`[data-today="${CSS.escape(x.p.id)}"]`), b = liveBits(x, todayPick(x)); if (!c || !b) continue;
    c.querySelector('.td-when').innerHTML = b.when;
    const n = c.querySelectorAll('.td-num'); if (n.length === 2) { n[0].textContent = b.hs; n[1].textContent = b.as; n[0].hidden = n[1].hidden = false; }
    const lead = b.hs > b.as ? 0 : b.as > b.hs ? 1 : -1; n.forEach((e, i) => e.classList.toggle('lead', i === lead));
    const pick = c.querySelector('.td-pick'), old = pick?.querySelector('.td-hit.live');
    if (pick && b.hit && !pick.querySelector('.td-hit')) pick.insertAdjacentHTML('beforeend', b.hit.replace('td-hit', 'td-hit live'));
    else if (old && !b.hit) old.remove();
  }
}
async function liveTick() {
  clearTimeout(liveT);
  if (view === 'today' && !document.hidden) { if (await liveFetch()) livePatch(); }
  liveT = setTimeout(liveTick, liveWanted().length ? 60e3 : 5 * 60e3);
}
document.addEventListener('visibilitychange', () => { if (!document.hidden && view === 'today') liveTick(); });
