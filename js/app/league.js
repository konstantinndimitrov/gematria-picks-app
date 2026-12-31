/* ---------- sport sections (Football, Hockey, Basketball, American football, Baseball) and the Teams page ---------- */
const SECTIONS = { epl: 'Football', nhl: 'Hockey', nba: 'Basketball', nfl: 'American football', mlb: 'Baseball' };
const GAMES_KEY = 'gp-games';
const SPORT_ICON = {
  epl: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="m12 7 4 3-1.5 4.5h-5L8 10z"/><path d="M12 3v4M16 10l4.5-1.5M14.5 14.5l2.5 4M9.5 14.5 7 18.5M8 10 3.5 8.5"/></svg>',
  nhl: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" aria-hidden="true"><path d="M5 3l6 13.5q.6 1.5 2.2 1.5H19"/><path d="M19 3l-6 13.5q-.6 1.5-2.2 1.5H5"/><ellipse cx="12" cy="20.5" rx="3.2" ry="1.2" fill="currentColor"/></svg>',
  nba: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="M12 3v18M3 12h18M5.8 5.5q4.6 6.5 0 13M18.2 5.5q-4.6 6.5 0 13"/></svg>',
  nfl: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" aria-hidden="true"><ellipse cx="12" cy="12" rx="9.5" ry="5.5" transform="rotate(-45 12 12)"/><path d="m9 15 6-6M10.5 11.5l2 2M12 10l2 2M9 13l2 2"/></svg>',
  mlb: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="M7 4.5q3.5 7.5 0 15M17 4.5q-3.5 7.5 0 15"/><path d="m7.6 7.5 1.4-.6M8.4 10.5l1.5-.3M8.4 13.5l1.5.3M7.6 16.5l1.4.6M16.4 7.5 15 6.9M15.6 10.5l-1.5-.3M15.6 13.5l-1.5.3M16.4 16.5 15 17.1"/></svg>'
};
const curSport = () => SECTIONS[S.game?.sport] || isFootball(S.game?.sport) ? S.game.sport : 'epl';

// each sport keeps its own match: switching away stores it, switching back restores it
// exact: a football league chosen by name; without it the Football button returns to the last league used
function switchSport(sp, exact = false) {
  if (!SPORTS[sp] || (!SECTIONS[sp] && !isFootball(sp)) || sp === S.game.sport) return;
  if (!exact && sp === 'epl' && isFootball(S.game.sport)) return;
  let st = {}; try { st = JSON.parse(localStorage.getItem(GAMES_KEY) || '{}'); } catch (e) {}
  st[S.game.sport] = S.game;
  if (!exact && sp === 'epl' && isFootball(st.__foot)) sp = st.__foot;
  if (isFootball(sp)) st.__foot = sp;
  const pr = allPresets().filter(p => (p.game?.sport || 'epl') === sp && !p.game?.custom?.league).pop();
  S.game = st[sp] ? loadGame(st[sp]) : pr ? loadGame(clone(pr.game)) : blank(sp);
  try { localStorage.setItem(GAMES_KEY, JSON.stringify(st)); } catch (e) {}
  whyTab = null; persist(); renderAllViews(); renderSportSw();
  toast(`${SECTIONS[sectionOf(sp)]}: ${SPORTS[sp].label}`);
}
function renderSportSw() {
  const el = $('sportSw'); if (!el) return; const c = curSport();
  // the Football button shows the league in use (EPL, Liga, BL, SA, L1, ERE)
  el.innerHTML = Object.entries(SECTIONS).map(([k, l]) => { const lg = k === 'epl' && isFootball(c) ? c : k; return `<button data-sport="${k}"${k === sectionOf(c) ? ' aria-pressed="true"' : ' aria-pressed="false"'} title="${l} (${SPORTS[lg].label})">${SPORT_ICON[k]}<span>${k === 'epl' ? SPORTS[lg].short || 'EPL' : SPORTS[k].label}</span></button>`; }).join('');
}
document.addEventListener('click', e => { const b = e.target.closest('#sportSw [data-sport]'); if (b) switchSport(b.dataset.sport); const l = e.target.closest('[data-league]'); if (l) switchSport(l.dataset.league, true); });

// the coach of a team, added to Setup's people list once
function addCoach(side) {
  const g = S.game, t = LEAGUES[g.sport]?.teams[g[side].name]; if (!t?.coach) return false;
  g.people = g.people || []; if (g.people.some(p => p.name.trim().toLowerCase() === t.coach.toLowerCase())) return false;
  g.people.push({ ...BLANKS.people(), name: t.coach, role: 'coach', side, born: t.born || '', signed: t.hired || '' }); return true;
}

/* ---------- Teams page ---------- */
const MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const nice = d => { if (!d) return ''; const [y, m, dd] = String(d).split('-'); return dd ? `${+dd} ${MON[m - 1]} ${y}` : m ? `${MON[m - 1]} ${y}` : y; };
const ageOn = (b, on = today()) => { if (!/^\d{4}-\d\d-\d\d$/.test(b || '')) return null; let a = on.slice(0, 4) - b.slice(0, 4); if (on.slice(5) < b.slice(5)) a--; return a; };
const daysSince = (d, on = today()) => /^\d{4}-\d\d-\d\d$/.test(d || '') ? Math.round((Date.parse(on) - Date.parse(d)) / 864e5) : null;
const hueOf = s => [...s].reduce((h, c) => (h * 31 + c.charCodeAt(0)) % 360, 7);
let teamQ = '';

function teamInfo(sp, n) {
  if (LEAGUES[sp]) return LEAGUES[sp].teams[n] || {};
  const c = (S.set.clubs || CLUBS_DEFAULT)[n] || {}; return { founded: c.founded, venue: c.stadium, opened: c.opened };
}
function teamCard(sp, [n, alias, city]) {
  const t = teamInfo(sp, n), L = LEAGUES[sp], g = S.game, nick = n.split(' ').slice(-1)[0], words = n.replace(/[.&]/g, '').split(' ').filter(Boolean);
  const mono = (words.length > 1 ? words[0][0] + words[words.length - 1][0] : n.slice(0, 2)).toUpperCase(), age = ageOn(t.born), days = daysSince(t.hired);
  const on = g.home.name === n ? 'home' : g.away.name === n ? 'away' : '';
  const coachW = L ? L.coachWord : 'Manager';
  const coach = t.coach ? `<div class="tc-row"><span class="tc-k">${coachW}</span><span class="tc-v"><b>${esc(t.coach)}</b></span></div>` : L ? `<div class="tc-row"><span class="tc-k">${coachW}</span><span class="tc-v"><b class="muted">Vacant</b></span></div>` : '';
  const dl = [t.born && [`${coachW} born`, `${nice(t.born)}${age != null ? ` (${age})` : ''}`], t.hired && ['In charge since', `${nice(t.hired)}${days != null ? ` (${days.toLocaleString()} days)` : ''}`], t.opened && [`${L ? L.venueWord : 'Stadium'} opened`, nice(t.opened)], t.founded && ['Founded', nice(t.founded)]].filter(Boolean);
  return `<article class="tcard${on ? ' on' : ''}" style="--h:${hueOf(n)}">
    <header><span class="tc-mono${teamLogo(sp, n, true) ? ' has-logo' : ''}" aria-hidden="true">${teamLogo(sp, n, true) ? `<img src="${teamLogo(sp, n, true)}" alt="" loading="lazy" decoding="async" onerror="this.parentNode.classList.remove('has-logo');this.remove()">` : ''}<i>${esc(mono)}</i></span><div><h3>${teamA(n, sp)}</h3><p>${esc(city || '')}</p></div>${on ? `<span class="tc-tag">${on === 'home' ? 'Home' : 'Away'}</span>` : ''}</header>
    ${coach}
    ${t.venue ? `<div class="tc-row"><span class="tc-k">${L ? L.venueWord : 'Stadium'}</span><span class="tc-v"><b>${esc(t.venue)}</b></span></div>` : ''}
    ${dl.length ? `<details class="tc-more"><summary>Dates</summary>${dl.map(([k, v]) => `<div class="tc-row"><span class="tc-k">${k}</span><span class="tc-v"><b>${esc(v)}</b></span></div>`).join('')}</details>` : ''}
    <footer><a class="btn tc-btn" href="${teamHref(n, sp)}">Past picks</a><button class="tc-btn" data-pick="home" data-team="${esc(n)}">Set as home</button><button class="tc-btn" data-pick="away" data-team="${esc(n)}">Set as away</button></footer></article>`;
}
function renderLeague() {
  const T = teamOfHash(); if (T) return renderTeamPage(T); TP.slug = '';
  const sp = curSport(), L = LEAGUES[sp], teams = [...(SPORTS[sp].teams || [])].sort((a, b) => a[0].localeCompare(b[0]));
  const q = teamQ.trim().toLowerCase(), shown = teams.filter(([n, a, c]) => !q || `${n} ${a} ${c} ${teamInfo(sp, n).coach || ''} ${teamInfo(sp, n).venue || ''}`.toLowerCase().includes(q));
  const ss = (S.set.seasonStarts || SEASON_STARTS)[sp] || [], start = L?.start || [...ss].sort().filter(d => d <= today()).pop();
  const facts = [
    start && ['Season started', nice(start), ''],
    L?.next && ['Next season', nice(L.next), L.nextNote || ''],
    L && [`${L.champWhat} champion`, L.champ, '']
  ].filter(Boolean);
  $('leagueBody').innerHTML = `<section class="lhero lh-${sp}">
      <div class="lh-txt"><p class="lh-kick">${SPORT_ICON[sectionOf(sp)]}${SECTIONS[sectionOf(sp)]}</p><h1>${esc(L?.name || SPORTS[sp].label)}</h1>${isFootball(sp) ? `<div class="lh-leagues" role="group" aria-label="League">${FOOTBALL.map(k => `<button type="button" data-league="${k}" aria-pressed="${k === sp}">${esc(SPORTS[k].label)}</button>`).join('')}</div>` : ''}<p class="lh-sub">${esc(L?.season || '2026–27 season')}</p></div>
      <dl class="lh-facts">${facts.map(([k, v, s]) => `<div><dt>${esc(k)}</dt><dd>${esc(v)}</dd>${s ? `<small>${esc(s)}</small>` : ''}</div>`).join('')}</dl></section>
    <div class="lbar"><input id="teamQ" type="search" placeholder="Search team, city${L ? `, ${L.coachWord.toLowerCase()}` : ''} or ${L ? L.venueWord.toLowerCase() : 'stadium'}" value="${esc(teamQ)}" aria-label="Search teams">
    </div>
    <div class="tgrid">${shown.map(t => teamCard(sp, t)).join('') || '<div class="empty">No team matches.</div>'}</div>`;
}
$('leagueBody').addEventListener('input', e => { if (e.target.id !== 'teamQ') return; teamQ = e.target.value; const pos = e.target.selectionStart; renderLeague(); const i = $('teamQ'); i.focus(); i.setSelectionRange(pos, pos); });
$('leagueBody').addEventListener('click', e => {
  const b = e.target.closest('[data-pick]'); if (!b) return;
  const side = b.dataset.pick, other = side === 'home' ? 'away' : 'home', g = S.game, n = b.dataset.team, hit = SPORTS[g.sport].teams.find(([x]) => x === n);
  if (g[other].name === n) g[other] = { ...g[other], name: '', aliases: '', city: '' };
  g[side] = { ...g[side], name: n, aliases: hit?.[1] || '', city: hit?.[2] || '' };
  const added = addCoach(side); touch(); renderLeague(); renderCtx();
  toast(`${n} set as ${side}${added ? ', coach added in Setup' : ''}`);
});
BOOT.push(renderSportSw);
