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
/* prepared matches grouped by day: today and later are shown, earlier days sit behind "Show earlier matches" */
let presetShowOld = false;
const presetToday = p => { const tz = +(p.game?.tz ?? 0); return new Date(Date.now() + tz * 3600e3).toISOString().slice(0, 10); };
const presetDay = d => { const x = new Date(d + 'T12:00:00Z'); return isNaN(x) ? d : x.toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short', timeZone: 'UTC' }); };
function presetOptions(pl) {
  const by = new Map();
  for (const p of pl) { const d = p.game?.date || ''; if (!by.has(d)) by.set(d, []); by.get(d).push(p); }
  const days = [...by.keys()].sort(), cur = days.filter(d => pl.some(p => p.game?.date === d && d >= presetToday(p)));
  const shown = cur.length ? cur : days.slice(-1), old = days.filter(d => !shown.includes(d)).reverse();
  const today = pl.length ? presetToday(pl[0]) : '';
  // kickoff in the viewer's own time (the file keeps the local time of the game and its UTC offset)
  const local = p => { const g = p.game || {}, m = /^(\d{1,2}):(\d{2})$/.exec(g.time || ''); if (!m || !g.date) return '';
    const t = new Date(Date.UTC(+g.date.slice(0, 4), +g.date.slice(5, 7) - 1, +g.date.slice(8, 10), +m[1] - (+g.tz || 0), +m[2]));
    const hm = t.toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' }), same = t.toDateString() === new Date(g.date + 'T12:00:00').toDateString();
    return same ? hm : `${hm} (${t.toLocaleDateString('en-GB', { weekday: 'short' })})`; };
  const opt = p => `<option value="${esc(p.id)}">${p.game?.sport && p.game.sport !== 'epl' && isFootball(p.game.sport) ? `${esc(SPORTS[p.game.sport].label)}: ` : ''}${esc(p.title.replace(/ · [^·]+$/, ''))}${local(p) ? ` · ${esc(local(p))}` : ''}</option>`;
  const group = (d, lab) => `<optgroup label="${esc(lab)}">${by.get(d).slice().sort((a, b) => String(a.game?.time).localeCompare(String(b.game?.time))).map(opt).join('')}</optgroup>`;
  const nOld = old.reduce((n, d) => n + by.get(d).length, 0);
  return `<option value="">Choose…</option>${shown.map(d => group(d, `${d === today ? 'Today' : d > today ? 'Upcoming' : 'Latest'} · ${presetDay(d)} (${by.get(d).length})`)).join('')}`
    + (nOld ? (presetShowOld ? old.map(d => group(d, `Earlier · ${presetDay(d)} (${by.get(d).length})`)).join('') + '<option value="__hideOld">▲ Hide earlier matches</option>' : `<option value="__showOld">▼ Show earlier matches (${nOld})</option>`) : '');
}
function renderSetup() {
  const g = S.game, c = cfg(), st = c.stat;
  $('teamList').innerHTML = (SPORTS[g.sport]?.teams || []).map(([n]) => `<option value="${esc(n)}">`).join('');
  const sec = s => SECTIONS[s] ? s : 'epl'; // other football (e.g. a cup tie) sits with Football
  const pl = allPresets().filter(p => sec(p.game?.sport || 'epl') === sec(g.sport) && !p.game?.custom?.league); // only the section's own league (EPL, NHL, NFL, MLB): other competitions stay out of the list
  const presets = `<div class="card"><div class="hd" style="margin-bottom:8px"><div><h2>Load a match</h2><div class="sub">Upload a match file or pick a saved one.</div></div></div>
    <div style="display:flex;gap:8px;flex-wrap:wrap;align-items:end"><button class="pri" data-act="upload">Upload match file</button>
    ${pl.length ? `<label style="flex:1 1 240px">Prepared matches<select id="presetSel">${presetOptions(pl)}</select></label>` : ''}
    <button data-act="new">Start a blank match</button></div>
    <details style="margin-top:10px"><summary>Or paste the match data</summary><textarea id="pasteIn" rows="5" style="width:100%;margin-top:6px;border:1.5px solid var(--line);border-radius:9px;padding:9px;font:14px/1.4 ui-monospace,monospace;background:var(--card);color:var(--ink)" placeholder='{"format": "gematria-picks-match", ...}' aria-label="Paste match data"></textarea><button data-act="paste" style="margin-top:6px">Load pasted data</button></details>
    ${(() => { const cur = pl.find(p => p.notes && p.game?.home?.name === g.home.name && p.game?.away?.name === g.away.name && p.game?.date === g.date); return cur ? `<p class="muted small" style="margin-top:8px">${esc(cur.notes)}</p>` : ''; })()}</div>`;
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
  $('setupBody').innerHTML = presets + `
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
  </details></div>`;
}
function updateSteps() {
  const g = S.game, oks = { 1: ready() && g.date, 2: (g.people || []).some(p => p.name), 3: (g.records || []).some(r => r.w !== '' || r.l !== '') };
  document.querySelectorAll('[data-step]').forEach(el => { const n = el.dataset.step, ok = !!oks[n]; el.classList.toggle('ok', ok); el.textContent = ok ? '✓' : n; });
}
let runT = null;
const touch = () => { dirty = true; clearTimeout(runT); runT = setTimeout(() => { persist(); run(); persist(); }, 150); };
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
  if (t.id === 'presetSel' && (t.value === '__showOld' || t.value === '__hideOld')) { presetShowOld = t.value === '__showOld'; renderSetup(); const sel = $('presetSel'); if (sel) { sel.focus(); try { sel.showPicker(); } catch (er) {} } return; }
  if (t.id === 'presetSel' && t.value) { const pr = allPresets().find(x => x.id === t.value); if (pr) { S.game = loadGame(clone(pr.game)); whyTab = null; fxWant = true; renderSetup(); touch(); applyTheme(); renderSportSw(); toast(`Loaded ${pr.title}`); } return; }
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
  if (d) { S.game[d.dataset.del].splice(+d.dataset.i, 1); const open = d.closest('details')?.open; renderSetup(); if (open) document.querySelector('#setupBody .card:last-child details')?.setAttribute('open', ''); touch(); }
  if (act?.dataset.act === 'upload') { $('fileIn').click(); return; }
  if (act?.dataset.act === 'paste') { const v = $('pasteIn').value.trim(); if (v) routeText(v); return; }
  if (act) { S.game = blank(S.game.sport); whyTab = null; renderSetup(); touch(); toast('Blank match ready'); }
});
