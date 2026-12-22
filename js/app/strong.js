/* ---------- Strong winner (NHL): a plain reading next to the decode, with no gematria in it ----------
   tools/strong.py rates every team from final scores (team strength, goal difference, record, who played yesterday,
   home ice) and saves the home team's share of each prepared match before the start (js/data/strong.js). A winner is
   named only from 65%. It never touches the decode, its shares, its picks or its record. */
const SW_SURE = 0.65, SW_TEST = { k: 347, n: 495 }; // 2023-24 to 2025-26, each season tested with weights learned from the other two
function swRead(id) {
  const x = typeof SW_DATA === 'object' ? SW_DATA.games[id] : null; if (!x) return null;
  const top = x.p >= 0.5 ? 'home' : 'away', share = Math.max(x.p, 1 - x.p);
  return { top, share, sure: share >= SW_SURE, saved: !!x.at };
}
// NHL teams that played the day before are marked by their name
const tiredMark = (g, side) => GE.playedYesterday(g)[side] ? '<small class="tired">Played yesterday</small>' : '';
const swTag = (r, pick) => pick ? `<span class="sr-tag">${pick === r.top ? 'Same as the decode' : 'Differs from the decode'}</span>` : '';
// a card shows it only when there is one
function swCardHTML(x, pk) {
  const r = swRead(x.p.id), g = x.p.game; if (!r?.sure) return '';
  return `<div class="td-sr td-sw"><span class="td-k">Strong winner</span><b>${esc(g[r.top]?.name || g[r.top])}</b><span class="td-pc">${Math.round(r.share * 100)}%</span>${swTag(r, pk?.lean)}</div>`;
}
function swDecodeHTML(R, g) {
  if (g.sport !== 'nhl') return '';
  const p = PRESETS.find(p => p.game?.date === g.date && p.game.home?.name === g.home?.name && p.game.away?.name === g.away?.name), r = p && swRead(p.id); if (!r) return '';
  const name = esc(g[r.top].name), pct = Math.floor(r.share * 100 + (r.sure ? 0.5 : 0));
  return `<div class="h-stat sr-stat"><dt>Strong winner</dt><dd>${r.sure ? `${name} <span class="num">${pct}%</span>` : 'None'}</dd>${r.sure ? swTag(r, R.lean) : `<small>${pct > 50 ? `Closest: ${name} ${pct}%` : 'The teams are level'}, below the 65% needed</small>`}</div>`;
}
// its own track record: picks saved before the start, then the season so far and the three test seasons
function swRecordHTML(sport) {
  if ((sport && sport !== 'all' && sport !== 'nhl') || typeof SW_DATA !== 'object') return '';
  const res = new Map((typeof TRACK_RESULTS !== 'undefined' ? TRACK_RESULTS : []).map(r => [r.id, r])); let n = 0, k = 0;
  for (const id of Object.keys(SW_DATA.games)) {
    const r = swRead(id); if (!r.sure || !r.saved) continue;
    let t = res.get(id); const L = typeof LIVE === 'object' && LIVE[id]; if (!t && L?.state === 'post') t = { h: L.hs, a: L.as };
    if (!t || t.h === t.a) continue; n++; if ((t.h > t.a ? 'home' : 'away') === r.top) k++;
  }
  const s = SW_DATA.season, row = (l, k, n) => `<tr><td>${l}</td><td class="num"><b>${n ? `${k} of ${n}` : 'None yet'}</b></td><td class="num">${n ? Math.round(k / n * 100) + '%' : ''}</td></tr>`;
  return `<div class="card my-rec"><h2 class="sec-title">Strong winner, NHL</h2>
    <div class="scroll"><table class="my-t"><thead><tr><th>Picks at 65% or more</th><th>Right</th><th></th></tr></thead><tbody>
      ${row('Saved before the start, from 22 Dec 2026', k, n)}${row('This season, every NHL game', s.k, s.n)}${row('Seasons 2023-24 to 2025-26', SW_TEST.k, SW_TEST.n)}</tbody></table></div></div>`;
}
