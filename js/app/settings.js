/* ---------- settings ---------- */
function renderSettings() {
  const st = S.set, theme = document.documentElement.dataset.theme;
  // one row = short name + one short line + a switch
  const tg = (attr, on, name, hint) => `<label class="tg"><span class="tg-t"><b>${name}</b>${hint ? `<small>${hint}</small>` : ''}</span><input type="checkbox" role="switch" ${attr}${on ? ' checked' : ''}><i class="tg-sw" aria-hidden="true"></i></label>`;
  const flag = (k, name, hint) => tg(`data-flag="${k}"`, st[k], name, hint);
  const flags = list => `<div class="tg-grid">${list.map(a => flag(...a)).join('')}</div>`;
  const sel = (key, label, opts, cur) => `<label class="fld"><span>${label}</span><select data-set="${key}">${opts.map(([v, l]) => `<option value="${v}"${cur == v ? ' selected' : ''}>${l}</option>`).join('')}</select></label>`;
  const num = (key, label, val, step = 1, min) => `<label class="fld"><span>${label}</span><input type="number" step="${step}"${min != null ? ` min="${min}"` : ''} data-set="${key}" value="${val}"></label>`;
  const group = (id, title, text, inner) => `<section class="setgroup" id="set-${id}"><header><h3>${title}</h3><p>${text}</p></header><div>${inner}</div></section>`;
  const nav = [['display', 'Display'], ['ciphers', 'Ciphers'], ['players', 'Players'], ['linking', 'Linking'], ['scoring', 'Scoring'], ['picks', 'Picks'], ['sources', 'Result sources'], ['sound', 'Sound'], ['data', 'Data']];
  $('setBody').innerHTML = `<div class="card setcard"><div class="hd"><div><h2>Settings</h2><div class="sub">Defaults work. Change only to tune.</div></div></div>
  <nav class="setnav" aria-label="Settings sections">${nav.map(([id, l]) => `<a href="#settings" data-jump="${id === 'sound' ? 'sndGroup' : 'set-' + id}">${l}</a>`).join('')}</nav>
  ${group('display', 'Display', 'What the match page shows.', flags([['mindMap', 'Mind map tab', 'Show it on the match page']]))}
  ${group('ciphers', 'Ciphers', 'Which ciphers turn words into numbers.', `<div class="cchips">${Object.entries(GE.CIPHERS).map(([k, x]) => `<label class="cchip"><input type="checkbox" data-cip="${k}"${st.ciphers[k] ? ' checked' : ''}><span>${x.name}</span></label>`).join('')}</div>
    <div class="fld-row">${num('satMin', 'Satanic ciphers count from', st.satMin ?? 300, 1, 0)}</div>`)}
  ${group('players', 'Players', 'How goalscorers are read.', flags([
    ['nameForms', 'Name forms', 'Surname alone, Alex or Alexander, name + goal'],
    ['goalPhrases', 'Goalscorer phrases', '“First Goalscorer”, “To Score”, zeros dropped'],
    ['strengthMix', 'Mixed strength', 'Records, name links and goals, a third each'],
    ['nameDay', 'Match-day boost', 'Name equals a date number or his span'],
    ['playerSpans', 'Need a timespan', 'Words alone don’t count'],
    ['playerWide', 'Wider sources', 'Own team name, founding date, all events'],
    ['birthLinks', 'Birth ties', 'Born N days after his coach, teammates, event births; draft pick'],
    ['nameTrans', 'Name translations', 'George = Jorge, John = Juan'],
    ['stories', 'Name stories', 'A symbol in the name brings its words and dates'],
    ['twins', 'Birthday twins', 'Famous people born the same day'],
    ['clubsOn', 'Club history', 'Founded, stadium, trophies (also feeds the result)']]))}
  ${group('linking', 'Linking', 'How one number reaches another.', `<div class="fld-row">
      ${sel('hops', 'Link depth', [[0, 'Exact only'], [1, '1 step (146 → 111)'], [2, '2 steps (146 → 111 → 81)']], st.hops)}
      ${sel('linkWeight', 'A 1-step link is worth', [[0.5, 'Half'], [0.75, 'Three quarters (default)'], [1, 'A full match']], st.linkWeight ?? 0.75)}
      ${num('minNum', 'Skip record numbers below', st.minNum)}</div>
    ${flags([
    ['composites', 'Composites', '38 is the 25th composite'],
    ['primeChain', 'Prime chains', '113 is the 30th prime, so 30 counts'],
    ['chains', 'Span chains', 'One span hits the date and a result'],
    ['concat', 'Records as numbers', '10-3-2 → 1032'],
    ['figurate', 'Shape numbers', 'Triangular, square, star, pentagonal'],
    ['perm', 'Rearranged digits', '572 ↔ 527'],
    ['mirror', 'Mirror digits', '52 ↔ 25'],
    ['dropZeros', 'Drop zeros', '602 → 62'],
    ['digitSum', 'Digit sums', '54 → 9'],
    ['inclusive', 'Count the end day', 'Day spans include the match day']])}`)}
  ${group('scoring', 'Scoring', 'How much each link counts.', flags([
    ['ruleConf', 'Rule record', 'From 20 graded matches, rules that beat guessing count more, the rest less'],
    ['rarity', 'Rare numbers', 'Common two-digit numbers count less, long ones more'],
    ['spanTiers', 'Span tiers', 'Days and lunar cycles, then weeks, then months'],
    ['evDecay', 'Event age', 'Events within 90 days or on their exact anniversary count more'],
    ['twoCiphers', 'Two ciphers', 'A pick needs one number hit by two words in two ciphers']]))}
  ${group('picks', 'Picks', 'When a lean, score or scorer is named.', `<div class="fld-row">
      ${num('leanGap', 'Lean: lead over next (pts)', st.leanGap)}
      ${num('drawGap', 'Draw: lead needed (pts)', st.drawGap ?? 10, 1, 0)}
      ${num('passMargin', 'Lean: weighted total ahead by (%)', st.passMargin ?? 10, 1, 0)}
      ${num('minZ', 'Lean: min strength', st.minZ, 0.25)}
      ${num('scorerZ', 'Scorer: min strength', st.scorerZ, 0.25)}
      ${num('formDays', 'Scorer: goal within (days, 0 off)', st.formDays ?? 45, 1, 0)}
      ${sel('peakW', 'Peak links', [[0, 'Marked only'], [1, 'Count twice (default)'], [2, 'Count three times']], st.peakW ?? 1)}</div>
    ${flags([
    ['tiredPass', 'Pass on tired teams', 'NHL: no pick on a team that played yesterday against one that didn’t'],
    ['lateCA', 'Coach and arena last', 'They count half, after records, team names and points'],
    ['scoresOn', 'Score decode', 'Read a final score'],
    ['affinity', 'Own-name bonus', 'A team’s names count more for itself'],
    ['tune', 'Fit percentages', 'Spread the shares to match your results']])}`)}
  ${group('sources', 'Result sources', 'What feeds the match result.', `${flags([
    ['teamUsesCoaches', 'Coaches', 'Names and dates'],
    ['teamUsesPlayers', 'Players', 'Names and dates'],
    ['useLib', 'Phrase library', 'Your saved phrases'],
    ['useEvents', 'Event library', 'Anniversaries and spans']])}
    <details class="setmore"><summary>Rule types</summary><div class="tg-grid">${Object.entries(GE.CATS).map(([k, l]) => tg(`data-cat="${k}"`, st.cats[k] !== false, l + (st.ruleConf !== false && LW[k] ? ` <span class="muted small num">×${LW[k].toFixed(2)}</span>` : ''), '')).join('')}</div></details>`)}
  ${typeof sndSettingsHTML === 'function' ? sndSettingsHTML() : ''}
  ${group('data', 'Data', 'Look, backups and reset.', `<div class="fld-row">
      <label class="fld"><span>Theme</span><select data-sact="theme"><option value="dark"${theme === 'dark' ? ' selected' : ''}>Dark</option><option value="light"${theme === 'light' ? ' selected' : ''}>Light</option></select></label>
      <label class="fld"><span>Decorations</span><select data-sact="decor">${[['on', 'On (snow 1 Dec – 6 Jan)'], ['still', 'Still'], ['off', 'Off']].map(([v, l]) => `<option value="${v}"${decorMode() === v ? ' selected' : ''}>${l}</option>`).join('')}</select></label>
      <label class="fld"><span>Card see-through <b class="num" data-see-v>${cardSee()}%</b></span><input type="range" min="0" max="90" step="5" data-see value="${cardSee()}"></label></div>
    <div class="set-btns"><button data-sact="backup">Download backup</button><button data-sact="restore">Load backup</button><input type="file" id="restoreFile" accept=".json,application/json" hidden><button data-sact="reset" class="${resetArmed ? 'warn' : ''}">${resetArmed ? 'Press again to reset' : 'Reset to defaults'}</button></div>
    <p class="small muted set-note">Saved in this browser after every change. Use a backup to move to another device. Reset keeps your picks, matches and seasons.</p>`)}</div>`;
}
$('setBody').addEventListener('click', e => { const j = e.target.closest('[data-jump]'); if (!j) return; e.preventDefault(); document.getElementById(j.dataset.jump)?.scrollIntoView({ behavior: 'smooth', block: 'start' }); });
let resetArmed = false, resetT = null;
$('setBody').addEventListener('click', e => {
  const b = e.target.closest('[data-sact]'); if (!b || b.tagName === 'SELECT') return;
  if (b.dataset.sact === 'backup') {
    const text = JSON.stringify({ format: 'gematria-picks-backup', version: 1, created: new Date().toISOString(), picks: S.picks, set: S.set, imported: S.imported || [], game: S.game }, null, 1);
    const filename = `gematria-picks-backup-${new Date().toISOString().slice(0, 10)}.json`;
    const fallback = () => { const u = URL.createObjectURL(new Blob([text], { type: 'application/json' })), aEl = document.createElement('a'); aEl.href = u; aEl.download = filename; document.body.appendChild(aEl); aEl.click(); aEl.remove(); setTimeout(() => URL.revokeObjectURL(u), 4000); toast('Backup saved'); };
    const dl = window.claude?.use ? window.claude.use('downloads') : Promise.resolve(null);
    Promise.resolve(dl).then(d => d ? d.save({ filename, data: text }).then(() => toast('Backup saved'), () => toast('Backup not saved')) : fallback()).catch(fallback);
  } else if (b.dataset.sact === 'restore') { $('restoreFile').click();
  } else if (b.dataset.sact === 'reset') {
    if (!resetArmed) { resetArmed = true; renderSettings(); clearTimeout(resetT); resetT = setTimeout(() => { resetArmed = false; if (view === 'settings') renderSettings(); }, 4000); return; }
    resetArmed = false; const keep = { library: S.set.library, libKeep: S.set.libKeep || [], events: S.set.events, famous: S.set.famous, clubs: S.set.clubs, myThemes: S.set.myThemes, seasonStarts: S.set.seasonStarts, rules: S.set.rules, bt: S.set.bt, useBt: S.set.useBt };
    S.set = { ...clone(DEF_SET), ...keep }; persist(); run(); renderSettings(); toast('Settings reset');
  }
});
$('setBody').addEventListener('change', e => { const t = e.target; if (t.dataset.sact === 'theme') setTheme(t.value);
  if (t.id === 'restoreFile' && t.files[0]) {
    t.files[0].text().then(txt => {
      const o = JSON.parse(txt); if (o.format !== 'gematria-picks-backup' || !o.set) throw new Error('not a backup');
      S.set = { ...clone(DEF_SET), ...o.set };
      if (Array.isArray(o.picks)) { const ids = new Set(S.picks.map(p => p.id)); S.picks = S.picks.concat(o.picks.map(migrate).filter(p => !ids.has(p.id))); }
      if (Array.isArray(o.imported)) { S.imported = [...(S.imported || []), ...o.imported.filter(r => !(S.imported || []).some(x => x.id === r.id))]; if (typeof persistImports === 'function') persistImports(); }
      persist(true); run(); renderAllViews(); toast('Backup loaded');
    }).catch(() => toast('That file is not a Gematria Picks backup'));
    t.value = ''; return;
  }
  if (t.dataset.sact === 'decor') { try { localStorage.setItem(DECOR_KEY, t.value); } catch (er) {} applyTheme(true); } });
$('setBody').addEventListener('input', e => {
  const t = e.target, st = S.set;
  if (t.dataset.cip) st.ciphers[t.dataset.cip] = t.checked; else if (t.dataset.flag) st[t.dataset.flag] = t.checked; else if (t.dataset.cat) st.cats[t.dataset.cat] = t.checked; else if (t.dataset.set) st[t.dataset.set] = +t.value; else return;
  touch();
});

/* card see-through: how much of the background shows through the cards (0 = solid). Saved in this browser. */
function cardSee() { try { return +(localStorage.getItem('gp-card-see') ?? 0) || 0; } catch (e) { return 0; } }
function applyCardSee(v = cardSee()) { document.documentElement.style.setProperty('--card-see', v + '%'); }
applyCardSee();
document.addEventListener('input', e => { const r = e.target.closest('[data-see]'); if (!r) return; applyCardSee(+r.value);
  const o = r.parentElement.querySelector('[data-see-v]'); if (o) o.textContent = r.value + '%'; try { localStorage.setItem('gp-card-see', r.value); } catch (er) {} });
