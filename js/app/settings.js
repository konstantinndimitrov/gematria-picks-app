/* ---------- settings ---------- */
function renderSettings() {
  const st = S.set, flag = (k, l) => `<label><input type="checkbox" data-flag="${k}"${st[k] ? ' checked' : ''}>${l}</label>`;
  const theme = document.documentElement.dataset.theme;
  const group = (title, text, inner) => `<section class="setgroup"><header><h3>${title}</h3><p>${text}</p></header><div>${inner}</div></section>`;
  $('setBody').innerHTML = `<div class="card"><div class="hd"><div><h2>Settings</h2><div class="sub">Defaults work. Change only to tune.</div></div></div>
  ${group('Display', 'Which parts of the match page are shown.', `<div class="checks">${flag('mindMap', 'Show the Mind map tab')}</div>`)}
  ${group('Ciphers', 'Which ciphers turn names and phrases into numbers.', `<div class="checks">${Object.entries(GE.CIPHERS).map(([k, x]) => `<label><input type="checkbox" data-cip="${k}"${st.ciphers[k] ? ' checked' : ''}>${x.name}</label>`).join('')}</div>
    <div class="grid" style="margin-top:12px"><label>Satanic and Reverse Satanic count only from<input type="number" step="1" min="0" data-set="satMin" value="${st.satMin ?? 300}"></label></div>`)}
  ${group('Players', 'Extra ways a player\'s name is read. These only affect goalscorers.', `<div class="checks">${[['nameForms', 'Read names in several forms (surname alone, Alex or Alexander, name + goal)'], ['strengthMix', 'Player strength mixes record numbers, gold/silver name links and season goals (one third each). Untick for record numbers only'], ['goalPhrases', 'Goalscorer phrases (name + Goalscorer, First Goalscorer, To Score; also without zeros, 430 is 43)'], ['nameDay', 'Boost a player whose name equals a match-day number or his own span'], ['twins', 'Birthday twins with the famous-people list (Library, Famous people)'], ['clubsOn', 'Club history: founded, stadium, trophies (Library, Clubs). This feeds the match result'], ['stories', 'Name stories: a symbol in the name (like Jesus) checks its words and dates (Messiah, Easter, eclipses)']].map(([k, l]) => flag(k, l)).join('')}</div>`)}
  ${group('Linking', 'How one number can reach another.', `<div class="grid"><label>Link depth<select data-set="hops"><option value="0"${st.hops == 0 ? ' selected' : ''}>Exact matches only</option><option value="1"${st.hops == 1 ? ' selected' : ''}>One link (146 is the 111th composite)</option><option value="2"${st.hops == 2 ? ' selected' : ''}>Two links (146 to 111 to 81)</option></select></label>
      <label>Ignore record numbers below<input type="number" data-set="minNum" value="${st.minNum}"></label>
      <label>How much a one-link connection counts<select data-set="linkWeight">${[[0.5, 'Half of a direct match'], [0.75, 'Three quarters (default)'], [1, 'The same as a direct match']].map(([v, l]) => `<option value="${v}"${(st.linkWeight ?? 0.75) == v ? ' selected' : ''}>${l}</option>`).join('')}</select></label></div>
    <div class="checks" style="margin-top:12px">${[['composites', 'Composite links (38 is the 25th composite). Untick to remove every composite decode'], ['chains', 'Span chains (one span matching both the date and a result)'], ['primeChain', 'Prime chains (113 is the 30th prime, so 30 is checked too, and on while the number is prime)'], ['figurate', 'Triangular, square, star and pentagonal links'], ['perm', 'Rearranged digits (572 and 527)'], ['concat', 'Read records as numbers (10-3-2 becomes 1032)'], ['dropZeros', 'Drop zeros (602 becomes 62)'], ['digitSum', 'Digit sums (54 becomes 9)'], ['mirror', 'Mirror digits (52 and 25)'], ['inclusive', 'Count the end date in day spans']].map(([k, l]) => flag(k, l)).join('')}</div>`)}
  ${group('Picks', 'When the app names a lean, a score or a scorer.', `<div class="grid"><label>Lead needed over the next result (points)<input type="number" step="1" data-set="leanGap" value="${st.leanGap}"></label>
      <label>Lead a draw needs to be the pick (points)<input type="number" step="1" min="0" data-set="drawGap" value="${st.drawGap ?? 10}"></label>
      <label>Strength needed for a lean (1 is strong)<input type="number" step="0.25" data-set="minZ" value="${st.minZ}"></label>
      <label>Strength needed for a scorer pick<input type="number" step="0.25" data-set="scorerZ" value="${st.scorerZ}"></label>
      <label>Scorer pick needs a goal within (days, 0 = off)<input type="number" step="1" min="0" data-set="formDays" value="${st.formDays ?? 45}"></label>
      <label>Peak links in the decode<select data-set="peakW">${[[0, 'Marked only'], [1, 'Record counts twice (default)'], [2, 'Record counts three times']].map(([v, l]) => `<option value="${v}"${(st.peakW ?? 1) == v ? ' selected' : ''}>${l}</option>`).join('')}</select></label></div>
    <div class="checks" style="margin-top:12px">${[['scoresOn', 'Decode the score'], ['tune', 'Tune rule weights and percentages from my track record (off: the decode alone, untuned)'], ['affinity', 'A team\'s own names count more toward its own result'], ['playerSpans', 'Player links need a timespan to the match day (words alone don\'t count)'], ['playerWide', 'Players also use their own team\'s name, its founding date and every event']].map(([k, l]) => flag(k, l)).join('')}</div>`)}
  ${group('What counts for the result', 'Sources that feed the match result. Players always count for goalscorers.', `<div class="checks">${[['teamUsesCoaches', 'Coaches\' names and dates'], ['teamUsesPlayers', 'Players\' names and dates'], ['useLib', 'The phrase library'], ['useEvents', 'The event library']].map(([k, l]) => flag(k, l)).join('')}</div>
    <details style="margin-top:8px"><summary>Rule types</summary><div class="checks" style="margin-top:4px">${Object.entries(GE.CATS).map(([k, l]) => `<label><input type="checkbox" data-cat="${k}"${st.cats[k] !== false ? ' checked' : ''}>${l}${st.tune === true && LW[k] ? ` <span class="muted small num">×${LW[k].toFixed(2)}</span>` : ''}</label>`).join('')}</div></details>`)}
  ${typeof sndSettingsHTML === 'function' ? sndSettingsHTML() : ''}
  ${group('Data', 'Appearance, backups and resetting.', `<div class="grid"><label>Theme<select data-sact="theme"><option value="dark"${theme === 'dark' ? ' selected' : ''}>Dark</option><option value="light"${theme === 'light' ? ' selected' : ''}>Light</option></select></label>
      <label>Card see-through <span class="small muted" data-see-v>${cardSee()}%</span><input type="range" min="0" max="90" step="5" data-see value="${cardSee()}"></label>
      <label>Decorations<select data-sact="decor">${[['on', 'On (snow from 1 Dec to 6 Jan)'], ['still', 'Still (no motion)'], ['off', 'Off']].map(([v, l]) => `<option value="${v}"${decorMode() === v ? ' selected' : ''}>${l}</option>`).join('')}</select></label></div>
    <div style="display:flex;gap:8px;flex-wrap:wrap;margin-top:12px"><button data-sact="backup">Download a backup</button><button data-sact="restore">Load a backup</button><input type="file" id="restoreFile" accept=".json,application/json" hidden><button data-sact="reset">${resetArmed ? 'Press again to reset settings' : 'Reset settings to defaults'}</button></div>
    <p class="small muted" style="margin-top:8px">Your settings and library are saved in this browser after every change and stay through site updates. Each browser and device keeps its own copy: use a backup to move them. The backup holds your picks, settings and loaded matches. Resetting keeps your picks, matches and seasons.</p>`)}</div>`;
}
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
    resetArmed = false; const keep = { library: S.set.library, events: S.set.events, famous: S.set.famous, clubs: S.set.clubs, myThemes: S.set.myThemes, seasonStarts: S.set.seasonStarts, rules: S.set.rules, bt: S.set.bt, useBt: S.set.useBt };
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
