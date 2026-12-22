/* ---------- Season record (NHL): a plain reading next to the decode, with no gematria in it ----------
   Two inputs only: each team's record before the game (an overtime loss is half a win, and ten average games are
   mixed in so a short start of season doesn't look extreme) and home ice. It never touches the decode, its shares,
   its picks or its record. The two numbers in SR_FIT come from all 3,936 NHL games of 2023-24 to 2025-26; every
   game counted in its track record was played after those seasons. */
const SR_FIT = { rec: 2.691, home: 0.175 };
function srRead(g) {
  if (!g || g.sport !== 'nhl') return null;
  const row = side => (g.records || []).find(r => r.side === side && String(r.split || '').trim().toLowerCase() === 'season');
  const H = row('home'), A = row('away'), n = v => +v || 0, has = r => r && r.w !== '' && r.w != null && r.l !== '' && r.l != null; if (!has(H) || !has(A)) return null;
  const pct = r => (n(r.w) + n(r.o) / 2 + 5) / (n(r.w) + n(r.l) + n(r.o) + 10), txt = r => `${n(r.w)}-${n(r.l)}-${n(r.o)}`;
  const home = 1 / (1 + Math.exp(-(SR_FIT.rec * (pct(H) - pct(A)) + SR_FIT.home))), top = home >= 0.5 ? 'home' : 'away';
  const name = side => g[side]?.name || g[side];
  const share = top === 'home' ? home : 1 - home, even = Math.round(share * 100) <= 50;
  return { top, share, even, name: even ? 'Even' : name(top), home: txt(H), away: txt(A), homeName: name('home'), awayName: name('away') };
}
// NHL teams that played the day before are marked by their name
const tiredMark = (g, side) => GE.playedYesterday(g)[side] ? '<small class="tired">Played yesterday</small>' : '';
// one line for a card or the Decode page; pick = the decode's pick, null on a pass
const srTag = (r, pick) => pick && !r.even ? `<span class="sr-tag">${pick === r.top ? 'Same as the decode' : 'Differs from the decode'}</span>` : '';
function srCardHTML(x, pk) {
  const r = srRead(x.p.game); if (!r) return '';
  return `<div class="td-sr"><span class="td-k">Season record</span><b>${esc(r.name)}</b><span class="td-pc">${Math.round(r.share * 100)}%</span>${srTag(r, pk?.lean)}</div>`;
}
function srDecodeHTML(R, g) {
  const r = srRead(g); if (!r) return '';
  return `<div class="h-stat sr-stat"><dt>Season record</dt><dd>${esc(r.name)} <span class="num">${Math.round(r.share * 100)}%</span></dd><small>${esc(r.homeName)} ${r.home}, ${esc(r.awayName)} ${r.away}</small>${srTag(r, R.lean)}</div>`;
}
// its own track record: every prepared NHL game with a final score, next to the decode's top result and always picking the home team
function srScored() {
  const res = new Map((typeof TRACK_RESULTS !== 'undefined' ? TRACK_RESULTS : []).map(r => [r.id, r])), out = [];
  for (const p of PRESETS) {
    if (p.game?.sport !== 'nhl') continue;
    let t = res.get(p.id); const L = typeof LIVE === 'object' && LIVE[p.id]; if (!t && L?.state === 'post') t = { h: L.hs, a: L.as };
    const r = t && t.h !== t.a ? srRead(p.game) : null; if (!r) continue;
    const F = typeof OFFICIAL === 'object' ? OFFICIAL[p.id] : null;
    out.push({ r, won: t.h > t.a ? 'home' : 'away', off: F?.proj ? pickTop(F, 10) : null });
  }
  return out;
}
function srRecordHTML(sport) {
  if (sport && sport !== 'all' && sport !== 'nhl') return '';
  const all = srScored(); if (!all.length) return '';
  const both = all.filter(x => x.off), sure = l => l.filter(x => x.r.share >= 0.6), of = (l, f) => l.length ? `${l.filter(f).length} of ${l.length}` : '–';
  const row = (l, a, b) => `<tr><td>${l}</td><td class="num"><b>${a}</b></td><td class="num"><b>${b}</b></td></tr>`, sr = x => x.r.top === x.won, hm = x => x.won === 'home';
  return `<div class="card my-rec"><h2 class="sec-title">Season record, NHL</h2>
    <div class="scroll"><table class="my-t"><thead><tr><th>Right</th><th>All games</th><th>Games with an official decode</th></tr></thead><tbody>
      ${row('Season record', of(all, sr), of(both, sr))}${row('Season record at 60% or more', of(sure(all), sr), of(sure(both), sr))}${row('Always the home team', of(all, hm), of(both, hm))}${row('Official decode, top result', '–', of(both, x => x.off === x.won))}</tbody></table></div></div>`;
}
