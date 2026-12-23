/* ---------- match setup ---------- */
const sideSel = (v, k) => `<select data-k="${k}"><option value="home"${v === 'home' ? ' selected' : ''}>${esc(nm('home'))}</option><option value="away"${v === 'away' ? ' selected' : ''}>${esc(nm('away'))}</option></select>`;
const get = path => path.split('.').reduce((o, k) => o?.[k], S.game);
const field = (path, lab, type = 'text', extra = '') => `<label>${lab}<input data-path="${path}" type="${type}" value="${esc(get(path))}" ${extra}></label>`;
const roleSel = (v, k) => `<select data-k="${k}"><option value="player"${v !== 'coach' ? ' selected' : ''}>Player</option><option value="coach"${v === 'coach' ? ' selected' : ''}>Coach</option></select>`;
const inp = (k, lab, type, v, wide) => `<label${wide ? ' class="wide"' : ''}>${lab}${type === 'role' ? roleSel(v, k) : type === 'side' ? sideSel(v, k) : `<input type="${type}" data-k="${k}" value="${esc(v)}"${type === 'number' ? ' inputmode="numeric"' : ''}>`}</label>`;
const BLANKS = {
  people: () => ({ name: '', role: 'player', aliases: '', side: 'home', jersey: '', born: '', signed: '', debut: '', firstGoal: '', gpClub: '', gsClub: '', gs: '', ga: '', gsVs: '', gaVs: '', gsVenue: '', gaVenue: '', gp: '', gpVs: '', tallies: '', lastGoal: '', lastVs: '', lastHome: '', lastAway: '', lastOther: '' }),
  records: () => ({ side: 'home', who: '', split: '', w: '', d: '', l: '', o: '', t: '', pts: '' }),
  keyDates: () => ({ label: '', date: '' }), numbers: () => ({ label: '', value: '' }), phrases: () => ''
};
function stepHead(n, title, sub, ok) { return `<div class="hd"><span class="step${ok ? ' ok' : ''}" data-step="${n}">${ok ? '✓' : n}</span><div><h2>${title}</h2><div class="sub">${sub}</div></div></div>`; }
/* ---------- the match picker: day tabs, league chips (football), team search, one card per game ---------- */
let setOpen = null; // the match details form: closed once a match is loaded, open for a blank one
let pkDay = null, pkLg = 'all', pkQ = '', pkPaste = false;
const pkKick = p => typeof todayKick === 'function' ? todayKick(p) : NaN;
const pkLocalDay = t => { const d = new Date(t); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
function pkDays(pl) {
  const by = new Map(); for (const p of pl) { const t = pkKick(p); if (isNaN(t)) continue; const d = pkLocalDay(t); if (!by.has(d)) by.set(d, []); by.get(d).push(p); }
  return by;
}
function pkDayLabel(d) {
  const t = new Date(d + 'T12:00:00'), n = new Date(), dd = Math.round((new Date(t.toDateString()) - new Date(n.toDateString())) / 864e5);
  const wd = t.toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short' });
  return dd === 0 ? ['Today', wd] : dd === 1 ? ['Tomorrow', wd] : dd === -1 ? ['Yesterday', wd] : [t.toLocaleDateString('en-GB', { weekday: 'short' }), t.toLocaleDateString('en-GB', { day: 'numeric', month: 'short' })];
}
/* each card shows the pick the Decode page gives: the game decoded with your settings (same as Today), worked out in idle time */
const pkMine = {};
function pkPick(p) {
  const v = savedPick(p); if (v) return v; // started: the pick saved before kickoff
  const sig = mySig(), c = pkMine[p.id]; if (c && c.sig === sig) return c.d;
  return null;
}
function pkDecode(p) { const { g, st } = myPrep(p); return myShape(GE.analyze(g, st), st, true); } // exact %, as on the Decode page
let pkBusy = null, pkGen = 0;
function pkQueue(list) {
  const sig = mySig(); if (pkBusy === sig) return; const todo = list.filter(p => !pkPick(p)); const gen = ++pkGen; pkBusy = null; if (!todo.length) return;
  pkBusy = sig;
  const step = () => {
    if (gen !== pkGen) return;
    const p = todo.shift(); if (!p) { pkBusy = null; return; }
    myDecodeAsync(p, true).then(d => d, () => null).then(d => { if (gen !== pkGen) return;
      pkMine[p.id] = { sig, d: d || { outs: [], proj: null } };
      const el = document.querySelector(`.pk-card[data-load="${CSS.escape(p.id)}"]`); if (el) { const tmp = document.createElement('div'); tmp.innerHTML = pkGridHTML([p], true); el.replaceWith(tmp.firstElementChild); }
      step(); });
  };
  step();
}
function pkGridHTML(pl, one) {
  const by = pkDays(pl), list = one ? pl : (by.get(pkDay) || []).filter(p => (pkLg === 'all' || (p.game?.sport || 'epl') === pkLg)
    && (!pkQ || `${p.game?.home?.name} ${p.game?.away?.name} ${p.game?.home?.aliases || ''} ${p.game?.away?.aliases || ''}`.toLowerCase().includes(pkQ.toLowerCase())))
    .sort((a, b) => pkKick(a) - pkKick(b));
  if (!one) pkQueue(list);
  if (!list.length) return `<p class="pk-none">${pkQ ? 'No team matches your search.' : 'No games here.'}</p>`;
  const g = S.game, now = Date.now();
  return list.map(p => {
    const G = p.game, sp = G.sport || 'epl', t = pkKick(p), F = pkPick(p);
    const top = F?.proj ? pickTop(F, S.set.drawGap ?? 10) : null; // same rule as the Decode page
    const res = typeof TRACK_RESULTS !== 'undefined' ? TRACK_RESULTS.find(r => r.id === p.id) : null, cur = G.home.name === g.home.name && G.away.name === g.away.name && G.date === g.date;
    const live = t <= now && t > now - 2.5 * 3600e3 && !res;
    const when = res ? `<span class="pk-ft">${res.h}–${res.a} FT</span>` : live ? '<span class="pk-live">Live</span>' : `<span>${todayTime(t)}</span>`;
    const won = res && top ? (res.h > res.a ? 'home' : res.h < res.a ? 'away' : 'draw') === top : null;
    const pick = !F ? '<span class="pk-pick muted">Decoding…</span>' : top ? `<span class="pk-pick${F.lean ? ' lean' : ''}${won === true ? ' ok' : won === false ? ' no' : ''}">${won === true ? '✓ ' : won === false ? '✗ ' : ''}<i>${esc(F.labels[top].replace(/ win$/, ''))}</i><b>${Math.round(F.proj[top] * 100)}%</b></span>` : '<span class="pk-pick muted">Not decoded yet</span>';
    const mixTag = F && top && mixedOf(F) ? passTag(F) : '';
    const tm = side => `<span class="pk-tm">${todayLogo(sp, G[side].name, 'pk-logo')}<b>${esc(G[side].name)}</b></span>`;
    return `<button type="button" class="pk-card${cur ? ' on' : ''}" data-load="${esc(p.id)}" aria-pressed="${cur}">
      <span class="pk-top">${isFootball(sp) ? `<span class="pk-lg">${esc(SPORTS[sp].label)}</span>` : `<span class="pk-lg">${esc(SPORTS[sp]?.label || sp)}</span>`}${when}</span>
      ${tm('home')}${tm('away')}
      <span class="pk-foot">${pick}${mixTag}${cur ? '<span class="pk-on">Loaded</span>' : ''}</span></button>`;
  }).join('');
}
function pkCardHTML(pl) {
  const by = pkDays(pl), days = [...by.keys()].sort(), today = pkLocalDay(Date.now());
  if (!pkDay || !by.has(pkDay)) pkDay = days.find(d => d >= today) || days[days.length - 1] || today;
  const i0 = Math.max(0, days.indexOf(pkDay) - 3), shown = days.slice(i0, i0 + 8);
  const dayBtn = d => { const [a, b] = pkDayLabel(d); return `<button type="button" class="pk-day" data-pk-day="${d}" aria-pressed="${d === pkDay}"><b>${a}</b><small>${b}</small></button>`; };
  const inDay = by.get(pkDay) || [], lgs = FOOTBALL.filter(k => inDay.some(p => p.game?.sport === k));
  if (pkLg !== 'all' && !lgs.includes(pkLg)) pkLg = 'all';
  setTimeout(() => { const w = document.querySelector('.pk-days'), on = w?.querySelector('[aria-pressed="true"]'); if (w && on) w.scrollLeft = on.offsetLeft - (w.clientWidth - on.offsetWidth) / 2; });
  const lgBtn = (k, l, n) => `<button type="button" class="pk-chip" data-pk-lg="${k}" aria-pressed="${k === pkLg}">${esc(l)}</button>`;
  return `<div class="card pk">
    <div class="pk-hd"><h2>Pick a match</h2><div class="pk-tools">
      <button type="button" class="pk-tool" data-act="upload" title="Upload a match file"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 16V4M6 10l6-6 6 6M5 20h14"/></svg>Upload</button>
      <button type="button" class="pk-tool" data-act="pastebox" aria-expanded="${pkPaste}" title="Paste match data"><svg viewBox="0 0 24 24" aria-hidden="true"><rect x="6" y="4" width="12" height="16" rx="2"/><path d="M9 4V3h6v1M9 10h6M9 14h4"/></svg>Paste</button>
      <button type="button" class="pk-tool" data-act="new" title="Start a blank match"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 5v14M5 12h14"/></svg>Blank</button></div></div>
    ${pkPaste ? `<div class="pk-paste"><textarea id="pasteIn" rows="4" placeholder='{"format": "gematria-picks-match", ...}' aria-label="Paste match data"></textarea><button class="pri" data-act="paste">Load</button></div>` : ''}
    ${days.length ? `<div class="pk-days" role="tablist" aria-label="Day">${i0 > 0 ? `<button type="button" class="pk-day pk-more" data-pk-day="${days[i0 - 1]}" aria-label="Earlier days">‹</button>` : ''}${shown.map(dayBtn).join('')}${i0 + 8 < days.length ? `<button type="button" class="pk-day pk-more" data-pk-day="${days[i0 + 8]}" aria-label="Later days">›</button>` : ''}</div>
    <div class="pk-bar">${lgs.length > 1 ? `<div class="pk-chips">${lgBtn('all', 'All', inDay.length)}${lgs.map(k => lgBtn(k, SPORTS[k].label, inDay.filter(p => p.game?.sport === k).length)).join('')}</div>` : '<span></span>'}
      <input id="pkQ" type="search" placeholder="Search team" value="${esc(pkQ)}" aria-label="Search team"></div>
    <div id="pkGrid" class="pk-grid">${pkGridHTML(pl)}</div>` : '<p class="pk-none">No prepared matches for this sport yet.</p>'}
  </div>`;
}
function pkLoad(id) {
  const pr = allPresets().find(x => x.id === id); if (!pr) return;
  // the loading seal shows at once; the decode runs in the background thread, then the pages are drawn and the
  // animation plays with nothing heavy left to do
  S.game = loadGame(clone(pr.game)); whyTab = null; setOpen = null; fxWant = false; dirty = true;
  const g = S.game, anim = !motionOff() && !lookPoster() && !!(g.home?.name && g.away?.name);
  if (lookPoster() && g.home?.name && g.away?.name) lookWipe(g);
  if (anim) fxPrelude(pr.title.replace(/ · [^·]+$/, ''));
  LW = ruleWeightsOf(learn()); calibrate();
  analyzeAsync(g, engineSettings()).then(r => { if (S.game !== g) return; R = lockR(r, g); pkAfter(pr, anim); })
    .catch(() => { if (S.game !== g) return; R = lockR(GE.analyze(g, engineSettings()), g); pkAfter(pr, anim); });
}
function pkAfter(pr, anim) {
  // the page work comes first, while the loading seal still spins (about 0.1 s): Setup and the hidden Decode page are
  // drawn now, so nothing heavy runs once the animation is playing and the Decode page is ready when it ends
  try { applyTheme(); renderSportSw(); renderCtx(); renderStrip(); updateSteps(); } catch (e) {}
  try { renderSetup(); } catch (e) {}
  try { renderPrediction(); } catch (e) {}
  if (anim) playAnalyzing();
  if (FX_PRE) { const p = FX_PRE; FX_PRE = null; p.classList.add('out'); setTimeout(() => p.remove(), 360); anim = false; } // no animation after all (no decode): straight to the page
  const idle = window.requestIdleCallback || (f => setTimeout(f, 30)), jobs = [() => persist(),
    () => { if (!anim) { location.hash = '#prediction'; } }]; // no "Loaded" toast: the decode itself shows which match is open
  const next = () => { const j = jobs.shift(); if (!j) return; try { j(); } catch (e) {} if (jobs.length) idle(next, { timeout: 250 }); };
  // saving waits until the animation has finished, so it never stalls a frame of it
  const after = () => document.querySelector('.fx:not(.out)') ? setTimeout(after, 300) : idle(next, { timeout: 250 });
  requestAnimationFrame(() => requestAnimationFrame(after));
}
const pkList = () => { const g = S.game, sec = s => SECTIONS[s] ? s : 'epl'; return allPresets().filter(p => sec(p.game?.sport || 'epl') === sec(g.sport) && !p.game?.custom?.league); };
$('setupBody').addEventListener('click', e => {
  const d = e.target.closest('[data-pk-day]'), l = e.target.closest('[data-pk-lg]'), c = e.target.closest('[data-load]'), pb = e.target.closest('[data-act="pastebox"]');
  if (d) { pkDay = d.dataset.pkDay; renderSetup(); }
  else if (l) { pkLg = l.dataset.pkLg; renderSetup(); }
  else if (c) pkLoad(c.dataset.load);
  else if (pb) { pkPaste = !pkPaste; renderSetup(); if (pkPaste) $('pasteIn')?.focus(); }
});
$('setupBody').addEventListener('input', e => { if (e.target.id !== 'pkQ') return; pkQ = e.target.value; const gr = $('pkGrid'); if (gr) gr.innerHTML = pkGridHTML(pkList()); });
function renderSetup() {
  const g = S.game, c = cfg(), st = c.stat;
  $('teamList').innerHTML = (SPORTS[g.sport]?.teams || []).map(([n]) => `<option value="${esc(n)}">`).join('');
  const sec = s => SECTIONS[s] ? s : 'epl'; // other football (e.g. a cup tie) sits with Football
  const pl = allPresets().filter(p => sec(p.game?.sport || 'epl') === sec(g.sport) && !p.game?.custom?.league); // only the section's own league (EPL, NHL, NFL, MLB): other competitions stay out of the list
  const presets = pkCardHTML(pl);
  const people = (g.people || []).map((p, i) => `<div class="item" data-list="people" data-i="${i}"><div class="row">
      ${inp('name', 'Name', 'text', p.name, 1)}${inp('side', 'Team', 'side', p.side)}${inp('role', 'Role', 'role', p.role || (['jersey', 'gs', 'ga', 'lastGoal'].some(k => p[k] !== '' && p[k] != null) ? 'player' : 'coach'))}${inp('born', 'Birthday', 'date', p.born)}
${inp('jersey', 'Jersey #', 'number', p.jersey)}${st ? inp('gs', `${cap(st)} this season`, 'number', p.gs) + inp('ga', `Career ${st}`, 'number', p.ga) : ''}</div>
    ${st ? `<details><summary>${cap(st)} by opponent and venue</summary><div class="row" style="margin-top:8px">${inp('gsVs', `vs ${esc(nm(p.side === 'away' ? 'home' : 'away'))} this season`, 'number', p.gsVs)}${inp('gaVs', `vs ${esc(nm(p.side === 'away' ? 'home' : 'away'))} all-time`, 'number', p.gaVs)}${inp('gsVenue', `${p.side === 'away' ? 'On the road' : 'At home'} this season`, 'number', p.gsVenue)}${inp('gaVenue', `${p.side === 'away' ? 'On the road' : 'At home'} all-time`, 'number', p.gaVenue)}</div></details>` : ''}
    <details><summary>More for this player</summary><div class="row" style="margin-top:8px">
      ${inp('aliases', 'Nicknames (comma separated)', 'text', p.aliases, 1)}
      ${inp('gp', 'Career games played', 'number', p.gp)}${inp('gpVs', 'Games vs this opponent', 'number', p.gpVs)}
      ${inp('signed', 'Signed for the club', 'date', p.signed)}${inp('debut', 'Club debut', 'date', p.debut)}${inp('gpClub', 'Games for the club', 'number', p.gpClub)}${st ? inp('firstGoal', `First ${one(st)} for the club`, 'date', p.firstGoal) + inp('gsClub', `${cap(st)} for the club`, 'number', p.gsClub) : ''}
      ${st ? inp('lastGoal', `Last ${one(st)}`, 'date', p.lastGoal) + inp('lastVs', `Last ${one(st)} vs this opponent`, 'date', p.lastVs) + inp('lastHome', `Last ${one(st)} at home`, 'date', p.lastHome) + inp('lastAway', `Last ${one(st)} away`, 'date', p.lastAway) + inp('tallies', `Other ${st} counts, e.g. road 54, vs Rangers 55`, 'text', p.tallies, 1) + inp('lastOther', `Other last-${one(st)} dates, e.g. vs Central 2024-10-26`, 'text', p.lastOther, 1) : ''}</div></details>
    <div class="act"><span class="askrow"><button class="link" data-fill="${i}">Fill with Claude</button></span><button class="link" data-del="people" data-i="${i}">Remove player</button></div></div>`).join('');
  const recs = (g.records || []).map((r, i) => `<div class="item" data-list="records" data-i="${i}"><div class="row">
      ${inp('side', 'Team', 'side', r.side)}${inp('who', 'Whose record', 'text', r.who)}${inp('split', 'Type (season, home, vs Chelsea…)', 'text', r.split, 1)}
      ${inp('w', 'Won', 'number', r.w)}${c.draws ? inp('d', 'Drawn', 'number', r.d) : ''}${inp('l', 'Lost', 'number', r.l)}${c.otl ? inp('o', 'OT lost', 'number', r.o) + inp('t', 'Tied (old)', 'number', r.t) : ''}${inp('pts', 'Points (type for head-to-head)', 'number', r.pts)}</div>
    <div class="act"><span></span><button class="link" data-del="records" data-i="${i}">Remove record</button></div></div>`).join('');
  const list = (key, cols) => (g[key] || []).map((r, i) => `<div class="item" data-list="${key}" data-i="${i}"><div class="row">${cols(r)}</div><div class="act"><span></span><button class="link" data-del="${key}" data-i="${i}">Remove</button></div></div>`).join('');
  const quick = ready() ? `<div style="display:flex;gap:8px;flex-wrap:wrap;margin-top:6px"><button data-quick="home">+ ${esc(nm('home'))} season record</button><button data-quick="away">+ ${esc(nm('away'))} season record</button><button data-add="records">+ Other record</button></div>` : `<button data-add="records">+ Add record</button>`;
  $('setupBody').innerHTML = presets + `<details class="more set-edit" id="setEdit"${setOpen ?? !ready() ? ' open' : ''}><summary>Edit match details</summary><div class="more-in">
  <div class="card">${stepHead(1, 'Teams and kickoff', 'Pick the sport, both teams and when they play.', ready() && g.date)}
    <div class="grid"><label>Sport<select data-path="sport">${(o => `<optgroup label="Football">${FOOTBALL.map(o).join('')}</optgroup><optgroup label="Other sports">${Object.keys(SPORTS).filter(k => !isFootball(k)).map(o).join('')}</optgroup>`)(k => `<option value="${k}"${g.sport === k ? ' selected' : ''}>${esc(SPORTS[k].label)}</option>`)}</select></label>
    ${field('home.name', 'Home team', 'text', 'list="teamList" placeholder="Start typing"')}${field('away.name', 'Away team', 'text', 'list="teamList" placeholder="Start typing"')}
    ${field('date', 'Date', 'date')}${field('time', 'Kickoff time (local)', 'time')}</div>
    <details style="margin-top:8px"><summary>More match options</summary><div class="grid" style="margin-top:8px">
      ${field('home.aliases', 'Home nicknames')}${field('home.city', 'Home city')}${field('away.aliases', 'Away nicknames')}${field('away.city', 'Away city')}
      ${field('tz', 'UTC offset at venue', 'number', 'step="0.5"')}<label>Moon sign<select data-path="moonOverride"><option value="">Auto: ${esc(R?.sky?.moon || '')}</option>${GE.SIGNS.map(s => `<option${g.moonOverride === s ? ' selected' : ''}>${s}</option>`).join('')}</select></label></div>
      ${g.sport === 'other' ? `<div class="grid" style="margin-top:10px"><label class="checks"><span style="display:flex;gap:8px;align-items:center;color:var(--ink)"><input type="checkbox" data-path="custom.draws"${g.custom?.draws ? ' checked' : ''}>Draws possible</span></label>${field('custom.ptsWin', 'Points for a win', 'number')}${field('custom.ptsDraw', 'Points for a draw', 'number')}${field('custom.stat', 'Scoring stat (e.g. goals)')}</div>` : ''}
    </details></div>
  <div class="card">${stepHead(2, 'Players and coaches', st ? `Names, birthdays and ${st}. Fill in ${st} to get a scorer pick. Each player is decoded only with his own name, dates and numbers, plus the match day.` : 'Names and birthdays.', (g.people || []).some(p => p.name))}
    ${people || '<div class="empty">No players yet.</div>'}<button data-add="people">+ Add player or coach</button></div>
  <div class="card">${stepHead(3, 'Records', 'Win-draw-loss records that change with this match. Needed for a projection.', (g.records || []).some(r => r.w !== '' || r.l !== ''))}
    ${recs || '<div class="empty">No records yet.</div>'}${quick}
    <details style="margin-top:14px"${['home', 'away'].some(sd => TEAM_DATES.some(k => g[sd][k])) ? ' open' : ''}><summary>Last results (dates)</summary>
      <p class="muted small">Counts from these dates feed the match result, like "3 weeks, 6 days since Chelsea's last win on the road". The season start date for each league is in Library, Seasons.</p>
      ${['home', 'away'].map(sd => { const o = esc(nm(sd === 'home' ? 'away' : 'home')), v = sd === 'home' ? 'at home' : 'on the road';
        return `<h3 style="margin:10px 0 6px">${esc(nm(sd))}</h3><div class="grid">${field(`${sd}.next.opp`, 'Next match: opponent', 'text', 'list="teamList"')}${field(`${sd}.next.date`, 'Next match: date', 'date')}${field(`${sd}.firstGame`, 'First game this season', 'date')}${field(`${sd}.lastWin`, 'Last win', 'date')}${field(`${sd}.lastLoss`, 'Last loss', 'date')}${c.draws ? field(`${sd}.lastDraw`, 'Last draw', 'date') : ''}${field(`${sd}.lastWinVenue`, `Last win ${v}`, 'date')}${field(`${sd}.lastLossVenue`, `Last loss ${v}`, 'date')}${c.draws ? field(`${sd}.lastDrawVenue`, `Last draw ${v}`, 'date') : ''}${field(`${sd}.lastWinVs`, `Last win vs ${o}`, 'date')}${field(`${sd}.lastLossVs`, `Last loss vs ${o}`, 'date')}${c.draws ? field(`${sd}.lastDrawVs`, `Last draw vs ${o}`, 'date') : ''}${field(`${sd}.lastWinVsVenue`, `Last win vs ${o} ${v}`, 'date')}${field(`${sd}.lastLossVsVenue`, `Last loss vs ${o} ${v}`, 'date')}</div>`; }).join('')}
    </details></div>
  <div class="card"><details><summary style="font-size:18px">Optional extras: key dates, phrases, numbers</summary>
    <h3 style="margin-top:12px">Key dates</h3><p class="muted small">Season start, last win vs this opponent, manager appointed, club founded.</p>
    ${list('keyDates', r => inp('label', 'What happened', 'text', r.label, 1) + inp('date', 'Date', 'date', r.date))}<button data-add="keyDates">+ Add date</button>
    <h3 style="margin-top:18px">Phrases for this match</h3><p class="muted small">Stadium, derby name, competition.</p>
    ${(g.phrases || []).map((p, i) => `<div class="item" data-list="phrases" data-i="${i}"><div class="row"><label class="wide">Phrase<input type="text" data-k="_" value="${esc(p)}"></label></div><div class="act"><span></span><button class="link" data-del="phrases" data-i="${i}">Remove</button></div></div>`).join('')}<button data-add="phrases">+ Add phrase</button>
    <h3 style="margin-top:18px">Other numbers</h3><p class="muted small">Matchweek, games in charge, a streak.</p>
    ${list('numbers', r => inp('label', 'Label', 'text', r.label, 1) + inp('value', 'Number', 'number', r.value))}<button data-add="numbers">+ Add number</button>
  </details></div></div></details>`;
}
document.addEventListener('toggle', e => { if (e.target.id === 'setEdit') { setOpen = e.target.open; $('strip').hidden = view !== 'setup' || !setOpen; } }, true);
function updateSteps() {
  const g = S.game, oks = { 1: ready() && g.date, 2: (g.people || []).some(p => p.name), 3: (g.records || []).some(r => r.w !== '' || r.l !== '') };
  document.querySelectorAll('[data-step]').forEach(el => { const n = el.dataset.step, ok = !!oks[n]; el.classList.toggle('ok', ok); el.textContent = ok ? '✓' : n; });
}
let runT = null;
const touch = () => { dirty = true; clearTimeout(runT); runT = setTimeout(() => { persist(); run(); persist(); if (typeof myKick === 'function') myKick(); }, 150); };
const num = t => t.value === '' ? '' : +t.value;
$('setupBody').addEventListener('input', e => {
  const t = e.target, g = S.game;
  if (t.dataset.path) {
    const ks = t.dataset.path.split('.'); let o = g; while (ks.length > 1) { o[ks[0]] = o[ks[0]] || {}; o = o[ks.shift()]; }
    o[ks[0]] = t.type === 'checkbox' ? t.checked : t.type === 'number' ? num(t) : t.value;
    if (/^(home|away)\.name$/.test(t.dataset.path)) {
      const side = t.dataset.path.split('.')[0], hit = (SPORTS[g.sport]?.teams || []).find(([n]) => n.toLowerCase() === t.value.trim().toLowerCase());
      if (hit) { g[side].aliases = hit[1]; g[side].city = hit[2] || ''; for (const [k, v] of [['aliases', hit[1]], ['city', hit[2] || '']]) { const a = document.querySelector(`[data-path="${side}.${k}"]`); if (a) a.value = v; } if (addCoach(side)) { toast(`Added ${g.people[g.people.length - 1].name} as coach`); } }
    }
    return touch();
  }
  const row = t.closest('[data-list]');
  if (row && t.dataset.k) { const L = g[row.dataset.list], i = +row.dataset.i, k = t.dataset.k, v = t.type === 'number' ? num(t) : t.value; if (k === '_') L[i] = v; else L[i][k] = v; touch(); }
});
$('setupBody').addEventListener('change', e => {
  const t = e.target, p = t.dataset.path;
  if (p === 'sport' && (SECTIONS[t.value] || isFootball(t.value)) && (SECTIONS[S.game.sport] || isFootball(S.game.sport))) { switchSport(t.value, true); return; }
  if (p === 'sport') { S.game.sport = t.value; const sp = SPORTS[t.value]; if (sp.tz != null) { S.game.tz = sp.tz; S.game.time = sp.time; } renderSetup(); touch(); }
  else if (p === 'custom.draws' || p === 'custom.stat' || p === 'custom.ptsWin') renderSetup();
  else if (t.dataset.k === 'side' && t.closest('[data-list="people"]')) { const open = [...document.querySelectorAll('#setupBody details[open]')].length; renderSetup(); }
  else if (/^(home|away)\.name$/.test(p || '')) { const a = document.activeElement?.dataset?.path; renderSetup(); if (a) document.querySelector(`[data-path="${a}"]`)?.focus(); }
});
$('setupBody').addEventListener('click', e => {
  { const fb = e.target.closest('[data-fill]'); if (fb) { askFill(+fb.dataset.fill, fb); return; } }
  const a = e.target.closest('[data-add]'), d = e.target.closest('[data-del]'), q = e.target.closest('[data-quick]'), act = e.target.closest('[data-act]');
  if (a || q) {
    const k = a ? a.dataset.add : 'records'; S.game[k] = S.game[k] || [];
    const item = BLANKS[k](); if (q) { item.side = q.dataset.quick; item.who = nm(q.dataset.quick); item.split = 'season'; }
    S.game[k].push(item); renderSetup(); touch();
    const rows = document.querySelectorAll(`[data-list="${k}"]`); const last = rows[rows.length - 1];
    if (last) { last.closest('details')?.setAttribute('open', ''); if (!motionOff()) last.classList.add('rise'); last.querySelector(q ? '[data-k="w"]' : 'input')?.focus(); }
  }
  if (d) { S.game[d.dataset.del].splice(+d.dataset.i, 1); const open = d.closest('.card details')?.open; renderSetup(); if (open) document.querySelector('#setupBody .card:last-child details')?.setAttribute('open', ''); touch(); }
  if (act?.dataset.act === 'upload') { $('fileIn').click(); return; }
  if (act?.dataset.act === 'paste') { const v = $('pasteIn').value.trim(); if (v) routeText(v); return; }
  if (act?.dataset.act === 'new') { S.game = blank(S.game.sport); whyTab = null; setOpen = true; renderSetup(); touch(); toast('Blank match ready'); }
});
