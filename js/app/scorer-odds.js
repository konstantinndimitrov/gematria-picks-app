/* ---------- anytime goalscorer odds (DraftKings via ESPN), shown on the Players page only; the decode never reads them ----------
   data/scorer-odds.json is written every 30 minutes by tools/scorer_odds.py (the add-games job) */
let SCORER_ODDS = null;
async function oddsLoad() {
  try { const r = await fetch('data/scorer-odds.json?t=' + Math.floor(Date.now() / 6e5), { cache: 'no-cache' }); if (r.ok) SCORER_ODDS = await r.json(); } catch (e) {}
  if (view === 'players') renderPlayers();
}
const oddsGame = () => SCORER_ODDS?.games[gmPre(S.game)?.id];
const oddsOf = name => oddsGame()?.[name]?.toFixed(2) || '';
BOOT.push(oddsLoad);
setInterval(() => { if (!document.hidden) oddsLoad(); }, 10 * 60 * 1000);
