/* ---------- Team page (#teams/boston-bruins): the next game, every finished game with the decode's pick, and the numbers
   that keep coming back in that team's games. Picks are the saved ones, as on the Results page (S.picks); numbers come from
   the same reads as the Numbers page (missReads). ---------- */
const TP = { slug: '', all: false };
const teamSlug = n => mFold(n).replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
const teamIs = (t, n) => t[0] === n || String(t[1] || '').split(',').some(a => a.trim() === n); // match files may use an alias (AFC Bournemouth)
// football teams are looked up in every league: a few early matches from other leagues were saved as EPL
const tpSame = (a, b) => sectionOf(a || 'epl') === sectionOf(b);
function teamFind(n, sp) { for (const s of Object.keys(SPORTS).filter(k => tpSame(k, sp)).sort((a, b) => (b === sp) - (a === sp))) { const t = (SPORTS[s].teams || []).find(x => teamIs(x, n)); if (t) return { sp: s, t }; } return null; }
const teamHref = (n, sp) => { const f = teamFind(n, sp); return f ? '#teams/' + f.sp + '/' + teamSlug(f.t[0]) : ''; };
const teamA = (n, sp) => { const u = teamHref(n, sp); return u ? `<a class="tp-a" href="${u}">${esc(n)}</a>` : esc(n); };
function teamOfHash() {
  const [h, sp, s] = location.hash.slice(1).split('/'); if (!['teams', 'league'].includes(h) || !s || !SPORTS[sp]) return null;
  const t = (SPORTS[sp].teams || []).find(x => teamSlug(x[0]) === s); return t ? { sp, t } : null;
}
const teamGames = (all, { sp, t }) => all.filter(x => tpSame(x.g.sport, sp) && (teamIs(t, x.g.home.name) || teamIs(t, x.g.away.name)));
// one finished pick (S.picks) seen from the team's side: score with its own goals first; pick is null for an old Pass, which is not counted
function teamGameRow(p, t) {
  const side = teamIs(t, p.home) ? 'home' : 'away', other = side === 'home' ? 'away' : 'home', sc = /^(\d+)\s*-\s*(\d+)$/.exec(p.finalScore || '');
  return { p, side, opp: p[other], res: p.result === side ? 'won' : p.result === other ? 'lost' : 'drew', score: !sc ? '' : side === 'home' ? `${sc[1]}-${sc[2]}` : `${sc[2]}-${sc[1]}`,
    pick: !p.lean ? null : p.lean === side ? 'for' : p.lean === other ? 'against' : 'draw', right: p.lean === p.result };
}
function renderTeamPage(T) {
  const { sp, t } = T, n = t[0], body = $('leagueBody'), slug = sp + '/' + teamSlug(n);
  if (TP.slug !== slug) { TP.slug = slug; TP.all = false; NUM.all.clear(); window.scrollTo(0, 0); }
  const next = todayGames().all.filter(x => x.t > Date.now() && tpSame(x.p.game.sport, sp) && (teamIs(t, x.p.game.home.name) || teamIs(t, x.p.game.away.name))).sort((a, b) => a.t - b.t)[0], pk = next && todayPick(next);
  const vs = (home, opp) => `${home ? 'vs' : 'at'} ${esc(opp)}`, nh = next && teamIs(t, next.p.game.home.name);
  body.innerHTML = `<a class="tp-back" href="#teams">All teams</a>
    <header class="tp-hd">${todayLogo(sp, n, 'dk-logo')}<h2>${esc(n)}</h2></header>
    <section class="dk-p"><h2>Next game</h2>${next ? `<button type="button" class="tp-next" data-today="${esc(next.p.id)}"><b>${vs(nh, next.p.game[nh ? 'away' : 'home'].name)}</b><span>${esc(todayDay(next.t))}, ${todayTime(next.t)}</span>${pk ? `<span>Pick: ${esc(pk.label)}, ${Math.round(pk.share * 100)}%</span>` : ''}</button>` : '<p class="tp-sum">Not on the site yet. Games are added shortly before they are played.</p>'}</section>
    <section class="dk-p"><h2>Past picks</h2>${teamPast(T)}</section>
    <section class="dk-p"><h2>Numbers that keep coming back</h2><div id="tpNums"></div></section>`;
  const el = $('tpNums'), all = missReads(el); if (!all) return;
  const nums = numStats(teamGames(all, T)).filter(s => s.c >= 3).sort((a, b) => b.c - a.c || b.w - a.w || a.n - b.n).slice(0, 8);
  NUM.w = S.set.numLearn !== false ? numWeights(new Date().toISOString().slice(0, 10)) : null;
  el.innerHTML = nums.length ? `<p class="tp-sum">A number hits when its link pointed to the real result of the game. Tap one to see the games.</p>${nums.map(numRow).join('')}` : '<p class="tp-sum">No number has come back in three finished games yet.</p>';
}
function teamPast({ sp, t }) {
  const rows = S.picks.filter(p => tpSame(p.sport, sp) && p.result && (teamIs(t, p.home) || teamIs(t, p.away))).map(p => teamGameRow(p, t)); if (!rows.length) return '<p class="tp-sum">No finished games on the site yet.</p>';
  const of = k => { const r = rows.filter(y => k ? y.pick === k : y.pick); return [r.filter(y => y.right).length, r.length]; }, [w, n] = of();
  const say = [['Picked to win', of('for')], ['Picked to lose', of('against')], ['Picked to draw', of('draw')]].filter(([, v]) => v[1]);
  const id = p => PRESETS.find(q => q.game.date === p.date && q.game.home.name === p.home && q.game.away.name === p.away)?.id;
  const row = y => { const g = `${y.side === 'home' ? 'vs' : 'at'} ${esc(y.opp)}`, i = id(y.p); return `<tr><td>${esc(nice(y.p.date).replace(/ \d{4}$/, ''))}</td><td>${i ? `<button type="button" data-today="${esc(i)}">${g}</button>` : g}<small>${cap(y.res)} ${esc(y.score)}</small></td>
    <td>${y.pick ? esc({ draw: 'Draw', for: t[0], against: y.opp }[y.pick]) : 'Pass'}</td><td>${!y.pick ? '' : y.right ? '<span class="td-hit ok">Right</span>' : '<span class="td-hit no">Missed</span>'}</td></tr>`; };
  return `${n ? `<p class="tp-sum">The decode was right in <b>${w} of ${n}</b> games.</p><dl class="tp-dl">${say.map(([k, v]) => `<div><dt>${k}</dt><dd class="num">${v[0]} of ${v[1]} right</dd></div>`).join('')}</dl>` : ''}
    <table class="tp-t"><thead><tr><th>Date</th><th>Game</th><th>Pick</th><th></th></tr></thead><tbody>${(TP.all ? rows : rows.slice(0, 10)).map(row).join('')}</tbody></table>
    ${!TP.all && rows.length > 10 ? '<button type="button" class="tp-more" data-tp-all>Show all games</button>' : ''}`;
}
$('leagueBody').addEventListener('click', e => { if (e.target.closest('[data-tp-all]')) { TP.all = true; const T = teamOfHash(); if (T) renderTeamPage(T); } });
document.addEventListener('click', e => { if (e.target.closest('#sportSw [data-sport]') && teamOfHash()) location.hash = 'teams'; }); // another sport: back to the list
