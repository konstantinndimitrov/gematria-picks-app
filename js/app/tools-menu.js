/* ---------- Tools menu (hidden): Left Shift three times opens it, three times again closes it ----------
   Choose a tool with a button: Links (link-menu.js), Why this pick, What if, Repeated codes, Tonight's board.
   They read the decode; What if runs trials beside it. No pick, setting or record is ever changed from here. */
const TM_TOOLS = [
  ['links', 'Links', 'Every link, filtered by points, record or OT/SO'],
  ['why', 'Why this pick', 'The sum behind the percentages'],
  ['whatif', 'What if', 'Switch sources off and see the pick move'],
  ['codes', 'Repeated codes', 'One code behind several links'],
  ['cosmos', 'Cosmos', 'Watch how the pick is made, step by step'],
  ['card', 'X card', 'This match as a picture for a post'],
  ['board', 'Tonight’s board', 'The day’s games in one table']];
const tmTools = () => TM_TOOLS.filter(t => t[0] !== 'card' || XC.on); // the X card shows only in the owner's browser (x-card.js)
let TM = { view: 'home', off: new Set(), day: '', lg: 'all', sort: 'time', dir: 1 }, tmGen = 0, tmMatch = null;
const tmHas = () => !!(R && !decNow().error && decNow().outs && ready());
const tmN = v => (Math.round(v * 10) / 10).toFixed(1), tmPlural = (n, w) => `${n} ${w}${n === 1 ? '' : 's'}`;

/* ---- why this pick ---- */
function tmWhy(el) {
  const O = decNow().ranked.map(o => [o, decNow().outcomes[o]]), val = O.map(([, x]) => mByPts(x.matches || []).map(mPts).filter(v => v > 0));
  const sum = (a, i, j) => a.slice(i, j).reduce((p, q) => p + q, 0), cell = f => O.map(([o, x], i) => `<td class="r">${f(x, val[i], o)}</td>`).join(''), row = (t, f, c = '') => `<tr class="${c}"><th scope="row">${t}</th>${cell(f)}</tr>`;
  const mix = val.map((v, i) => sum(v, 0) + (O[i][1].web || 0) + (O[i][1].peak || 0)), k = O.map(([o]) => o);
  el.innerHTML = `<div class="tm-scroll tm-pad"><div class="tm-tw"><table class="tm-t"><thead><tr><th></th>${O.map(([o, x]) => `<th class="r" style="color:${OC[o]}">${esc(x.label)}</th>`).join('')}</tr></thead><tbody>
    ${row('Top 7 links', (x, v) => tmN(sum(v, 0, 7)))}${row('Next 10 links', (x, v) => tmN(sum(v, 7, 17)))}${row('The rest', (x, v) => tmN(sum(v, 17)))}
    ${row('One source on several numbers', x => tmN(x.web || 0))}${O.some(([, x]) => x.peak) ? row('Peak links, counted again', x => tmN(x.peak || 0)) : ''}
    ${row('Total strength', (x, v, o) => tmN(mix[k.indexOf(o)]), 'sum')}${row('What chance alone gives', x => tmN(x.mu))}${row('Above chance', x => `${x.C >= x.mu ? '+' : ''}${x.mu > 0 ? Math.round((x.C / x.mu - 1) * 100) : 0}%`)}
    ${row('Share', x => pc(x.proj), 'sum')}</tbody></table></div>
    <h3>${decNow().lean ? `Pick: ${esc(decNow().outcomes[decNow().lean].label)}` : 'Pass'}</h3><p class="tm-note">${decNow().doubts?.length ? `${decNow().moved ? '' : 'Close call: '}${esc(decNow().doubts.join(', '))}.` : 'It is ahead on every check the decode makes.'}</p>
    ${O.map(([o, x]) => `<h3 style="color:${OC[o]}">${esc(x.label)}: top 7 links</h3><div class="tm-tw"><table class="tm-t"><tbody>${mByPts(x.matches || []).filter(m => mPts(m) > 0).slice(0, 7).map(m => `<tr><td class="r">${tmN(mPts(m))}</td><td><b>${esc(m.e.t)}</b><small>${mHits(m).slice(0, 2).map(dxHit).join('<br>')}</small></td></tr>`).join('')}</tbody></table></div>`).join('')}</div>`;
}

/* ---- repeated codes: one source (a word, a date, a span) that several links stand on. A link's strength is split between its sources ---- */
const tmSplit = m => { const v = mPts(m), H = mHits(m), W = H.reduce((s, h) => s + h.wt + (h.cw || 0), 0); return v > 0 && W ? H.map(h => [h, v * (h.wt + (h.cw || 0)) / W]) : []; };
function tmCodes() {
  const M = new Map();
  for (const o of decNow().outs) for (const m of decNow().outcomes[o].matches || []) {
    for (const [h, p] of tmSplit(m)) {
      const c = M.get(h.key) || M.set(h.key, { key: h.key, pts: 0, by: {}, links: new Map(), forms: new Set() }).get(h.key);
      c.pts += p; c.by[o] = (c.by[o] || 0) + p; c.forms.add(cap(h.t)); c.links.set(o + '|' + m.e.key + m.e.t, { o, t: m.e.t, p: p + (c.links.get(o + '|' + m.e.key + m.e.t)?.p || 0) });
    }
  }
  return [...M.values()].filter(c => c.links.size > 1).sort((a, b) => b.pts - a.pts);
}
function tmCodesView(el) {
  const L = tmCodes().slice(0, 30);
  el.innerHTML = `<div class="tm-scroll tm-pad"><p class="tm-note">Each link’s strength is split between the sources it stands on. A code that helps both sides about equally says little about the winner.</p>${L.map(c => {
    const top = Object.entries(c.by).sort((a, b) => b[1] - a[1])[0], lead = top[1] / c.pts, one = lead >= 0.6;
    return `<div class="tm-code"><b>${esc(cap(c.key))}</b><span class="r num">${tmN(c.pts)}</span><span class="who">${tmPlural(c.links.size, 'link')}. ${one ? `${lead > 0.995 ? 'Only' : 'Mostly'} for <b style="color:${OC[top[0]]}">${esc(decNow().outcomes[top[0]].label)}</b>` : 'Split between the results'}: ${decNow().ranked.filter(o => c.by[o]).map(o => `${esc(decNow().outcomes[o].label)} ${tmN(c.by[o])}`).join(', ')}</span>
      <details><summary>Show the links</summary><ul>${[...c.links.values()].sort((a, b) => b.p - a.p).map(x => `<li><span style="color:${OC[x.o]}">${esc(x.t)}</span> ${tmN(x.p)}</li>`).join('')}</ul><div>${[...c.forms].slice(0, 6).map(esc).join('<br>')}</div></details>
      <button type="button" data-tm-try="${esc(c.key)}">See the pick without it</button></div>`; }).join('') || '<p class="tm-note">No code stands behind more than one link here.</p>'}</div>`;
}

/* ---- what if: the same match decoded again with some sources switched off ---- */
const TM_SRC = [['team', 'Team names', ['team']], ['late', 'Coach and arena', []], ['date', 'Match date', ['datec', 'num', 'doy']], ['lib', 'Phrase library', ['lib']],
  ['td', 'Last wins and losses', ['teamdate']], ['season', 'Season start', ['season']], ['club', 'Club history', ['club']], ['custom', 'Standings', ['custom']], ['ahead', 'Next match', ['ahead']]];
const TM_REC = [['pts', 'Points'], ['ot', 'OT/SO'], ['all', 'All-time records']];
function tmTrial(off) { // the match and settings of one trial
  const g = clone(S.game), st = { ...engineSettings() }; st.cats = { ...(st.cats || {}) }; st.dropKeys = [];
  for (const k of off) {
    if (k.startsWith('key:')) st.dropKeys.push(k.slice(4));
    else if (k === 'late') st.dropLate = true;
    else if (k === 'pts') g.records = (g.records || []).map(r => ({ ...r, noPts: true }));
    else if (k === 'ot') st.otl = false;
    else if (k === 'all') g.records = (g.records || []).filter(r => !/all-time/i.test(r.split || ''));
    else for (const c of TM_SRC.find(x => x[0] === k)?.[2] || []) st.cats[c] = false;
  }
  return { g, st };
}
function tmGroups() { // the sources and records this match has
  const H = decNow().outs.flatMap(o => (decNow().outcomes[o].matches || []).flatMap(mHits)), hasCat = c => H.some(h => h.cat === c), E = decNow().outs.flatMap(o => decNow().outcomes[o].entries);
  const src = TM_SRC.filter(([k, , c]) => k === 'late' ? H.some(h => h.late) : c.some(hasCat)), rec = TM_REC.filter(([k]) => k === 'pts' ? E.some(e => e.key.split('|')[1] === 'p') : k === 'ot' ? cfg().otl && E.some(e => e.key.split('|')[1] === 'o') : (S.game.records || []).some(r => /all-time/i.test(r.split || '')));
  return { src, rec };
}
function tmWhatIf(el) {
  const { src, rec } = tmGroups();
  const codes = [...new Set([...tmCodes().slice(0, 8).map(c => c.key), ...[...TM.off].filter(k => k.startsWith('key:')).map(k => k.slice(4))])];
  const chips = (t, L) => L.length ? `<div class="lm-f"><span>${t}</span><div class="pk-chips" role="group" aria-label="${t}">${L.map(([k, l]) => `<button type="button" class="pk-chip" data-tm-off="${esc(k)}" aria-pressed="${!TM.off.has(k)}">${esc(l)}</button>`).join('')}</div></div>` : '';
  el.innerHTML = `<div class="tm-bars" aria-live="polite"></div><div class="tm-scroll tm-pad"><p class="tm-note">Everything lit is counted. Click one to switch it off. Your settings stay as they are.</p><div class="lm-filters" style="padding:0">${chips('Sources', src)}${chips('Records', rec)}${chips('Codes', codes.map(k => ['key:' + k, cap(k)]))}</div><p style="margin:18px 0 0"><button type="button" data-tm-reset>Switch everything on</button></p></div>`;
  tmBars(null); if (TM.off.size) tmRunTrial();
}
function tmBars(X, busy) {
  const el = $('lkMenu')?.querySelector('.tm-bars'); if (!el) return; const Y = X || decNow(), top = Y.outs.slice().sort((a, b) => Y.outcomes[b].proj - Y.outcomes[a].proj)[0];
  if (!el.children.length || el.dataset.n !== decNow().outs.join()) { el.dataset.n = decNow().outs.join(); el.innerHTML = decNow().outs.map(o => `<div class="tm-bar" data-o="${o}" style="--c:${OC[o]};--w:${decNow().outcomes[o].proj}"><span>${esc(decNow().outcomes[o].label)}</span><span><b></b><em></em></span><i></i></div>`).join('') + '<p></p>'; }
  if (busy) { el.querySelector('p').textContent = 'Decoding again…'; return; }
  for (const o of decNow().outs) { const b = el.querySelector(`[data-o="${o}"]`), was = decNow().outcomes[o].proj, now = Y.outcomes[o].proj, d = Math.round(now * 100) - Math.round(was * 100); b.style.setProperty('--w', now); b.querySelector('b').textContent = pc(now); b.querySelector('em').textContent = X ? (d ? `${d > 0 ? '+' : ''}${d}, was ${pc(was)}` : 'no change') : ''; }
  el.querySelector('p').textContent = `Pick: ${decNow().outcomes[Y.lean || top].label}${Y.doubts?.length ? `. ${Y.moved ? '' : 'Close call: '}${Y.doubts.join(', ')}` : ''}`;
}
function tmRunTrial() {
  const gen = ++tmGen, r0 = R; if (!TM.off.size) { tmBars(null); return; }
  tmBars(null, true);
  setTimeout(() => { if (gen !== tmGen) return; const { g, st } = tmTrial(TM.off); // a short wait gathers quick clicks into one run
    analyzeAsync(g, st, true).then(X => { if (gen === tmGen && R === r0 && TM.view === 'whatif' && X?.outs) tmBars(X); }).catch(() => { if (gen === tmGen) { const p = $('lkMenu')?.querySelector('.tm-bars p'); if (p) p.textContent = 'This trial could not be decoded.'; } }); }, 160);
}

/* ---- tonight's board ---- */
const tmBest = new Map(); // strongest link per game, for the settings it was decoded with
const tmLocal = t => { const d = new Date(t); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
function tmDays(all) { // three days with games before today, today, and two after
  const T = tmLocal(Date.now()), D = [...new Set(all.map(x => tmLocal(x.t)))].sort(); return [...D.filter(d => d < T).slice(-3), ...D.filter(d => d >= T).slice(0, 3)];
}
function tmBoardRows() {
  const { all } = todayGames(), days = tmDays(all); if (!days.includes(TM.day)) TM.day = days.find(d => d >= tmLocal(Date.now())) || days[days.length - 1] || '';
  const L = all.filter(x => tmLocal(x.t) === TM.day), lgs = [...new Set(L.map(x => x.p.game.sport || 'epl'))]; if (TM.lg !== 'all' && !lgs.includes(TM.lg)) TM.lg = 'all';
  const sig = mySig(), rows = L.filter(x => TM.lg === 'all' || (x.p.game.sport || 'epl') === TM.lg).map(x => {
    const g = x.p.game, pk = todayPick(x), sw = typeof swRead === 'function' ? swRead(x.p.id) : null, r = gmResult(x.p.id), won = r ? (r.h > r.a ? 'home' : r.a > r.h ? 'away' : 'draw') : null;
    return { x, g, pk, sw, r, won, best: tmBest.get(x.p.id + sig) };
  });
  const key = { time: a => a.x.t, match: a => a.g.home.name, pick: a => a.pk?.label || '~', share: a => -(a.pk?.share || 0), sw: a => -(a.sw?.share || 0), best: a => -(a.best?.v || 0), res: a => a.won ? (a.pk?.top === a.won ? 0 : 1) : 2 }[TM.sort];
  rows.sort((a, b) => { const p = key(a), q = key(b); return (p < q ? -1 : p > q ? 1 : 0) * TM.dir || a.x.t - b.x.t; });
  return { days, lgs, rows, sig };
}
function tmBoard(el) {
  const { days, lgs, rows } = tmBoardRows(), T = tmLocal(Date.now()), dl = d => d === T ? 'Today' : GE.fmt(GE.pd(d)).replace(/ \d{4}$/, '');
  const th = (k, t, c = '') => `<th class="${c}" aria-sort="${TM.sort === k ? (TM.dir > 0 ? 'ascending' : 'descending') : 'none'}"><button type="button" data-tm-sort="${k}" aria-pressed="${TM.sort === k}">${t}</button></th>`;
  const graded = rows.filter(a => a.won && a.pk), hit = graded.filter(a => a.pk.top === a.won).length;
  const pos = el.querySelector('.tm-scroll')?.scrollTop || 0, f = document.activeElement?.closest?.('#lkMenu [data-tm-sort]')?.dataset.tmSort;
  el.innerHTML = `<div class="lm-filters"><div class="lm-f"><span>Day</span><div class="pk-chips" role="group" aria-label="Day">${days.map(d => `<button type="button" class="pk-chip" data-tm-day="${d}" aria-pressed="${TM.day === d}">${esc(dl(d))}</button>`).join('')}</div></div>
    ${lgs.length > 1 ? `<div class="lm-f"><span>League</span><div class="pk-chips" role="group" aria-label="League">${['all', ...lgs].map(l => `<button type="button" class="pk-chip" data-tm-lg="${l}" aria-pressed="${TM.lg === l}">${esc(l === 'all' ? 'All' : SPORTS[l]?.label || l)}</button>`).join('')}</div></div>` : ''}</div>
    <div class="tm-scroll tm-pad">${graded.length ? `<p class="tm-note">Closest result was right in ${hit} of ${graded.length} finished games.</p>` : ''}${rows.length ? `<div class="tm-tw"><table class="tm-t"><thead><tr>${th('time', 'Time')}${th('match', 'Match')}${th('pick', 'Pick')}${th('share', 'Share', 'r')}${rows.some(a => a.sw) ? th('sw', 'Strong winner') : ''}${th('best', 'Strongest link')}${graded.length || rows.some(a => a.r) ? th('res', 'Result') : ''}</tr></thead><tbody>${rows.map(a => `<tr>
      <td>${todayTime(a.x.t)}</td><td><button type="button" class="open" data-today="${esc(a.x.p.id)}">${esc(a.g.home.name)} vs ${esc(a.g.away.name)}</button>${a.g.sport === 'nhl' ? ['home', 'away'].filter(s => GE.playedYesterday(a.g)[s]).map(s => `<small>${esc(a.g[s].name)} played the day before</small>`).join('') : ''}</td>
      <td>${a.pk ? `${esc(a.pk.label)}<small>${a.pk.lean ? 'Pick' : 'Pass'}</small>` : 'Not decoded'}</td><td class="r">${a.pk ? pc(a.pk.share) : ''}</td>
      ${rows.some(b => b.sw) ? `<td>${a.sw ? `${esc(a.sw.top === 'draw' ? 'Draw' : a.g[a.sw.top].name)}<small>${pc(a.sw.share)}${a.sw.sure ? ', strong' : ''}</small>` : ''}</td>` : ''}
      <td class="lk">${a.best ? `${esc(a.best.t)}<small>${esc(cap(a.best.hit))}</small>` : '<small>Reading…</small>'}</td>
      ${graded.length || rows.some(b => b.r) ? `<td>${a.r ? `${a.r.h}-${a.r.a}${a.pk ? `<small class="${a.pk.top === a.won ? 'tm-ok">Right' : 'tm-no">Wrong'}</small>` : ''}` : ''}</td>` : ''}</tr>`).join('')}</tbody></table></div>` : '<p class="tm-note">No games on this day.</p>'}</div>`;
  el.querySelector('.tm-scroll').scrollTop = pos; if (f) el.querySelector(`[data-tm-sort="${f}"]`)?.focus({ preventScroll: true });
}
function tmFillBoard() { // the strongest link of each game's closest result, one game at a time in the background
  const gen = ++tmGen, { rows, sig } = tmBoardRows(), todo = rows.filter(a => !a.best); let drawn = 0;
  const step = () => {
    if (gen !== tmGen || TM.view !== 'board' || !$('lkMenu')?.open) return;
    const a = todo.shift(); if (!a) return;
    const { g, st } = myPrep(a.x.p);
    analyzeAsync(g, { ...st, scoresOn: false, trials: 60 }, true).then(X => { const o = a.pk && X?.outcomes?.[a.pk.top] ? a.pk.top : X?.outs?.slice().sort((p, q) => X.outcomes[q].proj - X.outcomes[p].proj)[0]; tmBest.set(a.x.p.id + sig, X?.outcomes?.[o]?.best || { t: 'No link', hit: '', v: 0 }); },
      () => tmBest.set(a.x.p.id + sig, { t: 'No link', hit: '', v: 0 })).then(() => { if (gen !== tmGen || TM.view !== 'board') return; if (!todo.length || performance.now() - drawn > 600) { drawn = performance.now(); tmBoard($('lkMenu').querySelector('.tm-body')); } step(); });
  };
  step();
}

/* ---- the menu ---- */
function tmShow(v, src) {
  const d = $('lkMenu'), t = TM_TOOLS.find(x => x[0] === v), el = d.querySelector('.tm-body'), has = tmHas(); tmGen++; TM.view = v; d.classList.toggle('tm-full', v === 'cosmos');
  if (has && tmMatch !== S.game) { tmMatch = S.game; TM.off.clear(); } // another match: What if starts from everything on
  d.querySelector('.lm-top').innerHTML = `<h2 tabindex="-1">${t ? t[1] : 'Tools'}</h2>${v === 'board' || v === 'card' || !has ? '' : `<p>${esc(nm('home'))} vs ${esc(nm('away'))}${R.saved && ['why', 'whatif', 'cosmos'].includes(v) ? '. Worked out with today’s rules; the saved pick stays as it was' : ''}</p>`}`;
  d.querySelector('[data-tm-home]').hidden = !t;
  if (!t) el.innerHTML = `<div class="tm-scroll"><div class="tm-grid">${tmTools().map(([k, l, s]) => `<button type="button" data-tm="${k}"${has || k === 'board' ? '' : ' disabled'}><b>${l}</b><span>${has || k === 'board' ? s : 'Open a match first'}</span></button>`).join('')}</div></div>`;
  else if (v === 'links') lmView(el); else if (v === 'why') tmWhy(el); else if (v === 'whatif') tmWhatIf(el); else if (v === 'codes') tmCodesView(el); else if (v === 'cosmos') csView(el); else if (v === 'card') xcView(el, src || { g: S.game, X: R }); else { tmBoard(el); tmFillBoard(); }
  (v === 'cosmos' ? d.querySelector('[data-cs="1"]') : t ? d.querySelector('.lm-top h2') : d.querySelector('.tm-grid button:not(:disabled)'))?.focus({ preventScroll: true });
}
function tmClick(e) {
  const d = $('lkMenu'), b = e.target.closest('button'); if (e.target === d || b?.hasAttribute('data-lm-close') || b?.dataset.today) { d.close(); return; }
  if (!b) return; const s = b.dataset, body = d.querySelector('.tm-body');
  if (s.tm) tmShow(s.tm); else if (s.tmHome != null) tmShow('home'); else if (s.cs) csNext(+s.cs); else if (s.csGo) csGo(+s.csGo);
  else if (s.tmOff) { TM.off.has(s.tmOff) ? TM.off.delete(s.tmOff) : TM.off.add(s.tmOff); b.setAttribute('aria-pressed', !TM.off.has(s.tmOff)); tmRunTrial(); }
  else if (s.tmReset != null) { TM.off.clear(); d.querySelectorAll('[data-tm-off]').forEach(x => x.setAttribute('aria-pressed', 'true')); tmRunTrial(); }
  else if (s.tmTry) { TM.off = new Set(['key:' + s.tmTry]); tmShow('whatif'); }
  else if (s.tmDay) { TM.day = s.tmDay; tmBoard(body); body.querySelector(`[data-tm-day="${s.tmDay}"]`)?.focus(); tmFillBoard(); }
  else if (s.tmLg) { TM.lg = s.tmLg; tmBoard(body); body.querySelector(`[data-tm-lg="${s.tmLg}"]`)?.focus(); tmFillBoard(); }
  else if (s.tmSort) { TM.dir = TM.sort === s.tmSort ? -TM.dir : 1; TM.sort = s.tmSort; tmBoard(body); }
  else lmClick(e);
}
function tmToggle() {
  let d = $('lkMenu'); if (d?.open) { d.close(); return; }
  if (document.querySelector('dialog[open]')) return;
  if (!d) {
    d = document.createElement('dialog'); d.id = 'lkMenu'; d.className = 'lm'; d.setAttribute('aria-label', 'Tools');
    d.innerHTML = '<header class="lm-hd"><div class="lm-top"></div><div class="tm-hd2"><button type="button" data-tm-home>All tools</button><button type="button" data-lm-close>Close</button></div></header><div class="tm-body"></div>';
    document.body.appendChild(d);
    d.addEventListener('click', tmClick);
    d.addEventListener('cancel', e => { if (!$('drawer').hidden) e.preventDefault(); }); // Esc closes the number drawer first
    d.addEventListener('close', () => { tmGen++; if (d.contains($('drawer'))) { $('drawer').hidden = true; $('drawer').classList.remove('on'); document.body.appendChild($('drawer')); } });
  }
  d.showModal(); tmShow('home');
}
// Left Shift pressed and let go three times, each within 0.6 s of the last, with no other key or click in between
{
  let n = 0, last = 0, clean = false;
  addEventListener('keydown', e => { if (e.code !== 'ShiftLeft') { n = 0; clean = false; } else if (!e.repeat) clean = true; }, true);
  addEventListener('pointerdown', () => { n = 0; clean = false; }, true);
  addEventListener('keyup', e => {
    if (e.code !== 'ShiftLeft' || !clean) return; clean = false; const t = performance.now(); n = t - last < 600 ? n + 1 : 1; last = t;
    if (n === 3) { n = 0; tmToggle(); }
  }, true);
}
