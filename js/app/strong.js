/* ---------- Strong winner (NHL, NBA and football): a plain reading next to the decode, with no gematria in it ----------
   tools/strong.py rates every team from final scores (team strength, goal difference, record, who played yesterday,
   home ice, shots, goalie and lineup) and saves the home team's share of each prepared match before the start (js/data/strong.js). A winner is
   called strong only from 65%. In the NHL and NBA it also leads the pick (site-pick.js); the decode's own shares, pick and record stay apart.
   Football works the same way from tools/strong_football.py (js/data/strong-football.js: home, draw and away shares). */
const SW_SURE = 0.65, SW_TEST = { k: 792, n: 1122 }; // NHL, 2023-24 to 23 Dec 2026, each season tested with weights learned from the others
const SWN_TEST = { k: 1731, n: 2239 }; // NBA, 2023-24 to 23 Dec 2026, each season tested with weights learned from the others
const SWF_TEST = { k: 1355, n: 1863 }; // football, six leagues, 2021-22 to 2025-26, each season tested with weights learned from the other four
function swRead(id) {
  const f = typeof SWF_DATA === 'object' ? SWF_DATA.games[id] : null;
  if (f) { const share = Math.max(...f.p); return { top: ['home', 'draw', 'away'][f.p.indexOf(share)], share, sure: share >= SW_SURE, saved: !!f.at }; }
  const x = (typeof SW_DATA === 'object' && SW_DATA.games[id]) || (typeof SWN_DATA === 'object' && SWN_DATA.games[id]) || null; if (!x) return null;
  const top = x.p >= 0.5 ? 'home' : 'away', share = Math.max(x.p, 1 - x.p);
  return { top, share, sure: share >= SW_SURE, saved: !!x.at };
}
// NHL teams that played the day before are marked by their name
const tiredMark = (g, side) => GE.playedYesterday(g)[side] ? '<small class="tired">Played yesterday</small>' : '';
// a card shows it only when there is one
function swCardHTML(x, pk) {
  const r = swRead(x.p.id), g = x.p.game; if (!r?.sure) return '';
  return `<div class="td-sr td-sw"><span class="td-k">Strong winner</span><b>${esc(g[r.top]?.name || g[r.top])}</b><span class="td-pc">${Math.round(r.share * 100)}%</span></div>`;
}
function swDecodeHTML(R, g) {
  const own = presetOf(g), s = own && R?.outs && sitePick(own, spGem(R));
  if (s) return `<div class="h-stat sr-stat"><dt>${s.strong ? 'Strong pick' : 'Pick'}</dt><dd>${esc(g[s.top].name)} <span class="num">${pc(s.share)}</span></dd></div><p class="muted">${esc(spWhy(s, o => g[o].name))}</p>`;
  if (g.sport !== 'nhl' && !isFootball(g.sport)) return '';
  const p = PRESETS.find(p => p.game?.date === g.date && p.game.home?.name === g.home?.name && p.game.away?.name === g.away?.name), r = p && swRead(p.id); if (!r?.sure) return '';
  const name = esc(g[r.top].name), pct = Math.floor(r.share * 100 + (r.sure ? 0.5 : 0));
  return `<div class="h-stat sr-stat"><dt>Strong winner</dt><dd>${name} <span class="num">${pct}%</span></dd></div>`;
}
// its own track record: picks saved before the start, then the season so far and the test seasons
function swRecordHTML(sport) {
  const all = !sport || sport === 'all', out = [];
  if ((all || sport === 'nhl') && typeof SW_DATA === 'object') out.push(swTable('NHL', SW_DATA, SW_TEST, '22 Dec 2026', 'Seasons 2023-24 to 23 Dec 2026'));
  if ((all || sport === 'nba') && typeof SWN_DATA === 'object') out.push(swTable('NBA', SWN_DATA, SWN_TEST, '27 Dec 2026', 'Seasons 2023-24 to 23 Dec 2026'));
  if ((all || isFootball(sport)) && typeof SWF_DATA === 'object') out.push(swTable('football', SWF_DATA, SWF_TEST, '24 Dec 2026', 'Seasons 2021-22 to 2025-26'));
  return out.join('');
}
function swTable(name, data, test, from, seasons) {
  const res = new Map((typeof TRACK_RESULTS !== 'undefined' ? TRACK_RESULTS : []).map(r => [r.id, r])); let n = 0, k = 0;
  for (const id of Object.keys(data.games)) {
    const r = swRead(id); if (!r.sure || !r.saved) continue;
    let t = res.get(id); const L = typeof LIVE === 'object' && LIVE[id]; if (!t && L?.state === 'post') t = { h: L.hs, a: L.as };
    if (!t || (name !== 'football' && t.h === t.a)) continue; n++; if ((t.h > t.a ? 'home' : t.a > t.h ? 'away' : 'draw') === r.top) k++;
  }
  const s = data.season, row = (l, k, n) => `<tr><td>${l}</td><td class="num"><b>${n ? `${k} of ${n}` : 'None yet'}</b></td><td class="num">${n ? Math.round(k / n * 100) + '%' : ''}</td></tr>`;
  return `<details class="more"><summary>Strong winner, ${name}</summary><div class="more-in">
    <div class="scroll"><table class="my-t"><thead><tr><th>Picks at 65% or more</th><th>Right</th><th></th></tr></thead><tbody>
      ${row(`Saved before the start, from ${from}`, k, n)}${row(name !== 'football' ? `This season, every ${name} game` : 'This season, all six leagues', s.k, s.n)}${row(seasons, test.k, test.n)}</tbody></table></div></div></details>`;
}
// the official picks counted apart for each set of rules (js/data/rules.js), so a rule change never hides in one total
function rulesRecordHTML(sport) {
  if (typeof RULES !== 'object' || typeof OFFICIAL !== 'object') return '';
  const by = new Map(); for (const r of TRACK_RESULTS) {
    const o = OFFICIAL[r.id], p = o?.proj && PRESETS.find(p => p.id === r.id); if (!p || (sport && sport !== 'all' && sectionOf(p.game.sport) !== sport)) continue;
    const v = o.v || 0, x = by.get(v) || by.set(v, [0, 0]).get(v), won = r.h > r.a ? 'home' : r.a > r.h ? 'away' : 'draw'; x[1]++; x[0] += pickTop(o, 10) === won;
  }
  const rows = [...new Set([RULES.v, ...by.keys()])].sort((a, b) => b - a).map(v => { const [k, n] = by.get(v) || [0, 0], w = RULES.log.find(x => x.v === v);
    return `<tr><td>${v ? `Version ${v}${w ? `, from ${new Date(w.date + 'T12:00').toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' })}` : ''}` : 'Before versions, rules changed often'}</td><td class="num"><b>${n ? `${k} of ${n}` : 'None yet'}</b></td><td class="num">${n ? Math.round(k / n * 100) + '%' : ''}</td></tr>`; });
  return `<details class="more"><summary>Gematria picks by rules version</summary><div class="more-in"><div class="scroll"><table class="my-t"><thead><tr><th>Rules</th><th>Top pick right</th><th></th></tr></thead><tbody>${rows.join('')}</tbody></table></div></div></details>`;
}
