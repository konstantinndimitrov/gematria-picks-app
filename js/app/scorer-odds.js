/* ---------- win odds on the match pages and anytime goalscorer odds on the Players page (DraftKings via ESPN); the decode reads only the win odds saved with the official pick (pickOdds, run.js) ----------
   data/scorer-odds.json is written every 30 minutes by tools/scorer_odds.py (the add-games job) */
let SCORER_ODDS = null;
async function oddsLoad() {
  try { const r = await fetch('data/scorer-odds.json?t=' + Math.floor(Date.now() / 6e5), { cache: 'no-cache' }); if (r.ok) SCORER_ODDS = await r.json(); } catch (e) {}
  if (view === 'players') renderPlayers(); if (view === 'today') dkPaint();
  const el = document.getElementById('lineOdds'); if (el) el.innerHTML = lineHTML(gmPre(S.game)?.id, S.game);
}
const oddsGame = () => SCORER_ODDS?.games[gmPre(S.game)?.id];
const oddsOf = name => oddsGame()?.[name]?.toFixed(2) || '';
// "Odds: Nashville Predators 2.05, Florida Panthers 1.80" for one match, or nothing
const lineHTML = (id, g) => { const o = SCORER_ODDS?.lines?.[id]; return o ? `<p class="dk-draw">Odds: ${['home', 'draw', 'away'].filter(k => o[k]).map(k => `${k === 'draw' ? 'draw' : esc(g[k].name)} <b class="num">${o[k].toFixed(2)}</b>`).join(', ')}</p>` : ''; };
BOOT.push(oddsLoad);
setInterval(() => { if (!document.hidden) oddsLoad(); }, 10 * 60 * 1000);
