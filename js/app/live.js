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
async function liveTick() {
  clearTimeout(liveT);
  if (view === 'today' && !document.hidden) { if (await liveFetch()) dkPaint(); }
  liveT = setTimeout(liveTick, liveWanted().length ? 60e3 : 5 * 60e3);
}
document.addEventListener('visibilitychange', () => { if (!document.hidden && view === 'today') liveTick(); });
