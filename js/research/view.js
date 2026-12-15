/* ---- view ---- */
const pctS = x => (x * 100).toFixed(0) + '%';
function heldUp(r, scorer) { const z = scorer ? r.pz : r.base; const n = scorer ? r.players : r.picks; return n >= 20 && z.p < 0.05; }
function renderResearch() {
  const el = $('resBody'); if (!el) return;
  const tabs = [['seasons', 'Seasons'], ['search', 'Search'], ['rules', 'Test an idea']];
  const ran = SEAS.filter(s => s.idx).length;
  el.innerHTML = `<div class="card"><div class="hd"><div><h2>Research</h2><div class="sub">Decode whole seasons of finished matches, search them, and test your own ideas against what really happened.</div></div></div>
    <div class="pills" role="tablist" aria-label="Research sections" style="margin-bottom:0">${tabs.map(([k, l]) => `<button role="tab" data-rtab="${k}" aria-selected="${RS.tab === k}">${l}</button>`).join('')}</div></div>
    <div id="rsPane">${RS.tab === 'seasons' ? seasonsHTML() : !ran ? `<div class="card"><p class="empty">Add a season and press Run first. Search and idea tests work on decoded seasons.</p><button data-ract="tab-seasons">Go to Seasons</button></div>` : RS.tab === 'search' ? searchHTML() : rulesHTML()}</div>`;
  if (RUN) runProgress();
  animateIn(el);
}
// seasons prepared with the site (data/seasons/index.json): one click loads them
function shipButtons() {
  if (!RS.ship) { RS.ship = []; fetch('data/seasons/index.json').then(r => r.json()).then(x => { RS.ship = x; if (view === 'research') renderResearch(); }).catch(() => {}); }
  return RS.ship.filter(x => !SEAS.some(s => s.name === x.name)).map(x => `<button class="pri" data-ract="ship" data-file="${esc(x.file)}">Load ${esc(x.name)} <span class="num">(${x.games} games)</span></button>`).join('');
}
function seasonsHTML() {
  const used = S.set.useBt && S.set.bt;
  const sum = SEAS.filter(s => s.report);
  const tot = sum.reduce((a, s) => { const l = s.report.lean; return { k: a.k + l.k, n: a.n + l.n, mu: a.mu + l.mu }; }, { k: 0, n: 0, mu: 0 });
  return `<div class="card"><div style="display:flex;gap:8px;flex-wrap:wrap;align-items:end">
      ${shipButtons()}<button class="${RS.ship?.length ? '' : 'pri'}" data-ract="add">Add a season file</button>
      <label>Random comparisons<select id="rsTrials">${[[100, '100 (fastest)'], [150, '150'], [300, '300 (same as live picks)']].map(([v, l]) => `<option value="${v}"${RS.trials == v ? ' selected' : ''}>${l}</option>`).join('')}</select></label>
      <label class="small" style="display:flex;gap:6px;align-items:center;min-height:44px"><input type="checkbox" id="rsTuned"${RS.tuned ? ' checked' : ''}${used ? '' : ' disabled'}> Run with my tuned weights${used ? '' : ' (none applied yet)'}</label><label class="small" style="display:flex;gap:6px;align-items:center;min-height:44px"><input type="checkbox" id="rsChain"${RS.chain ? ' checked' : ''}> Also run the next-match check (slower)</label></div>
    ${used ? `<p class="small" style="margin-top:8px">Live picks use weights tuned on <b>${esc(S.set.bt.name)}</b>. <button class="link" data-ract="untune">Stop using them</button></p>` : ''}
    ${!idbOK ? '<p class="small muted">This browser is not saving seasons, so they stay only until you close the page.</p>' : ''}
    ${sum.length > 1 ? `<p style="margin-top:10px"><b>All decoded seasons together:</b> picks right ${tot.k} of ${tot.n} (${tot.n ? pctS(tot.k / tot.n) : '–'}). Guessing gets about ${tot.mu.toFixed(0)} (${tot.n ? pctS(tot.mu / tot.n) : '–'}).</p>` : ''}</div>
    ${SEAS.length ? SEAS.map(seasonCard).join('') : '<div class="card"><div class="empty-state"><h2>No seasons yet</h2><p class="muted">Add a season file I prepared, such as backtest-epl-2024-25.json, then press Run. Search and idea tests work on decoded seasons.</p><button class="pri" data-ract="add">Add a season file</button></div></div>'}`;
}
function seasonCard(s) {
  const running = RUN?.s === s, r = s.report;
  const status = running ? `<div class="prog" style="margin-top:10px"><i id="rsBar"></i></div><p class="small muted num" id="rsTxt" style="margin-top:8px">Starting…</p><div class="skel" aria-hidden="true"><i></i><i></i><i></i><i></i></div><div style="margin-top:12px"><button data-ract="stop">Stop</button></div>`
    : `<div style="display:flex;gap:8px;flex-wrap:wrap;margin-top:10px"><button class="${s.idx ? '' : 'pri'}" data-ract="run" data-sid="${esc(s.id)}"${RUN ? ' disabled' : ''}>${s.idx ? 'Run again' : 'Run'}</button>${r ? `<button data-ract="rep" data-sid="${esc(s.id)}">${RS.open === s.id ? 'Hide report' : 'Show report'}</button>` : ''}<button class="link" data-ract="del" data-sid="${esc(s.id)}">Remove</button></div>`;
  const line = r ? `Picks right ${r.lean.k} of ${r.lean.n} (${r.lean.n ? pctS(r.lean.k / r.lean.n) : '–'}), guessing ${r.lean.n ? pctS(r.lean.mu / r.lean.n) : '–'}. Decoded ${esc(s.at)}${s.tuned ? ' with tuned weights' : ''}.` : 'Not decoded yet. Press Run to decode every match.';
  const ch = (s.rows || []).filter(x => x.chain && x.res), chLine = ch.length ? ` Next-match check right ${ch.filter(x => x.chain === x.res).length} of ${ch.length} (${pctS(ch.filter(x => x.chain === x.res).length / ch.length)}), guessing ${pctS(ch.reduce((a, x) => a + 1 / x.outs.length, 0) / ch.length)}.` : '';
  return `<div class="card"><h2>${esc(s.name)}</h2><p class="small muted" style="margin-top:4px">${s.matches?.length || 0} matches. ${line}${chLine}</p>${status}${RS.open === s.id && r && !running ? btReportHTML(s, r) : ''}</div>`;
}
const yes = p => p < 0.05;
function verdictLine(s, what) {
  if (!s.n) return `No ${what} were made.`;
  const pct = x => (x * 100).toFixed(1) + '%';
  return `${s.k} of ${s.n} right (${pct(s.k / s.n)}). Guessing would get about ${s.mu.toFixed(0)} (${pct(s.mu / s.n)}). ` +
    (yes(s.p) ? `That beats guessing; luck alone does this well ${s.p < 0.001 ? 'less than 1 time in 1,000' : `about ${Math.max(1, Math.round(s.p * 100))} times in 100`}.` : `That is what guessing produces (luck alone does at least this well ${Math.round(s.p * 100)} times in 100).`);
}
function btReportHTML(s, r) {
  const pct = x => (x * 100).toFixed(0) + '%', lbl = o => o === 'draw' ? 'Draw' : o === 'home' ? 'Home win' : 'Away win';
  const kp = [[r.lean.n ? `${r.lean.k} of ${r.lean.n}` : '–', 'Picks right'], [r.lean.n ? pct(r.lean.k / r.lean.n) : '–', `Guessing: ${r.lean.n ? pct(r.lean.mu / r.lean.n) : '–'}`],
    [`${r.top.k} of ${r.top.n}`, 'Top-rated result right, every match'], [r.sp.n ? `${r.sp.w} of ${r.sp.n}` : '–', 'Score picks exactly right'], [r.sc.n ? `${r.sc.w} of ${r.sc.n}` : '–', 'Scorer picks that scored']];
  const sigTag = b => b.n < 20 ? '<span class="muted">too few</span>' : yes(b.base?.p ?? b.p) ? '<b style="color:var(--home)">beats the odds</b>' : '<span class="muted">like guessing</span>';
  const overall = yes(r.lean.p) && yes(r.leanBase.p) ? 'The picks beat guessing and beat simply following how often each result happens.'
    : yes(r.lean.p) ? `The picks beat a pure guess, but not by more than you get from how often each result happens (${lbl(r.fav).toLowerCase()}s were ${pct(r.rate[r.fav])} of matches).`
    : 'Over this season the connections did not predict results better than chance.';
  const topLine = r.topBase && yes(r.top.p) && !yes(r.topBase.p) ? ` That is only because home wins are common: always picking the home team got ${pct(r.rate.home || 0)}.` : '';
  const catRows = Object.entries(r.cats).filter(([, c]) => c.n >= 20).sort((a, b) => b[1].z - a[1].z);
  const stand = 2.9;
  const rowsOK = (s.rows || []).length;
  return `<div class="kpis" style="margin-top:16px">${kp.map(([v, l]) => `<div class="kpi"><b>${v}</b><span>${l}</span></div>`).join('')}</div>
  <h3 style="margin-top:18px">Verdict</h3>
  <p>${esc(verdictLine(r.lean, 'picks'))}</p><p>${esc(overall)}</p>
  <p class="small muted">Picking the top-rated result in every match: ${esc(verdictLine(r.top, 'picks'))}${esc(topLine)} Always picking ${lbl(r.fav).toLowerCase()} would have been right ${pct(r.rate[r.fav])} of the time.</p>
  <h3 style="margin-top:18px">Does a stronger connection mean a better pick?</h3>
  <div class="scroll"><table><thead><tr><th>Strength</th><th>Matches</th><th>Right</th><th>Guessing</th><th></th></tr></thead><tbody>${r.byZ.map(b => `<tr><td>${b.t === 0 ? 'Any above random' : `${b.t} or more`}</td><td>${b.n}</td><td>${b.n ? `${b.k} (${pct(b.k / b.n)})` : '–'}</td><td>${b.n ? pct(b.mu / b.n) : '–'}</td><td>${sigTag(b)}</td></tr>`).join('')}</tbody></table></div>
  <p class="small muted">If the method works, "Right" should climb as strength goes up. "Beats the odds" also allows for how often each result happens.</p>
  <h3 style="margin-top:18px">Picks by result</h3>
  <div class="scroll"><table><thead><tr><th>Pick</th><th>Made</th><th>Right</th><th>How often it happened</th></tr></thead><tbody>${r.byOut.map(b => `<tr><td>${lbl(b.o)}</td><td>${b.n}</td><td>${b.n ? `${b.w} (${pct(b.w / b.n)})` : '–'}</td><td>${pct(b.base)}</td></tr>`).join('')}</tbody></table></div>
  <h3 style="margin-top:18px">Which rule types worked</h3>
  <p class="small muted">How often the result each rule type favoured happened. The dashed line is guessing. With about ${r.ncats} rule types at once, one or two look good by luck, so a rule only stands out at strength ${stand} or more.</p>
  <div class="bars">${catRows.map(([k, c]) => `<div class="bar"><span>${esc(GE.CATS[k] || k)}</span><div class="tr"><div class="fl" data-wk="bt-${esc(s.id)}-${k}" data-w="${(c.w / c.n * 100).toFixed(1)}"></div><div class="mid" style="left:${(c.base / c.n * 100).toFixed(1)}%"></div></div><span class="vv">${c.w} of ${c.n} · ${c.z >= stand ? '<b style="color:var(--home)">stands out</b>' : c.z <= -stand ? 'worse than guessing' : `strength ${c.z >= 0 ? '+' : ''}${c.z.toFixed(1)}`}</span></div>`).join('') || '<p class="empty">No rule type fired often enough.</p>'}</div>
  <h3 style="margin-top:18px">Scores and scorers</h3>
  <p>Score picks were exactly right ${r.sp.w} of ${r.sp.n} times (${r.sp.n ? pct(r.sp.w / r.sp.n) : '–'}). The most common score was ${esc(r.common[0])} (${r.common[1]} times), so always picking it would have got ${r.n ? pct(r.common[1] / r.n) : '–'}.</p>
  <p>Of all the players listed, ${pct(r.sc.rate)} scored. ${r.pzBy.slice(1).map(b => b.n ? `Strength ${b.t}+: ${b.w} of ${b.n} scored (${pct(b.w / b.n)})` : '').filter(Boolean).join('. ')}.</p>
  <div style="display:flex;gap:8px;flex-wrap:wrap;margin-top:14px">${S.set.useBt && S.set.bt?.name === s.name ? '' : `<button data-ract="tune" data-sid="${esc(s.id)}">Tune live picks on this season</button>`}${rowsOK ? `<button data-ract="list" data-sid="${esc(s.id)}">${RS.list === s.id ? 'Hide matches' : 'Show every match'}</button>` : ''}</div>
  <p class="small muted" style="margin-top:6px">Tuning moves weights toward the rule types that did best here. Judge it on a different season: tick "Run with my tuned weights" and run another season.</p>
  ${RS.list === s.id ? btListHTML(s) : ''}`;
}
function btListHTML(s) {
  const lbl = (r, o) => !o ? '<span class="muted">No pick</span>' : o === 'draw' ? 'Draw' : esc(o === 'home' ? r.home : r.away);
  const f = RS.filter || 'all';
  const rows = s.rows.map((r, i) => [r, i]).filter(([r]) => !r.err && (f === 'all' || (f === 'picks' && r.lean) || (f === 'hits' && r.lean && r.lean === r.res) || (f === 'miss' && r.lean && r.lean !== r.res)));
  return `<div class="pills" role="tablist" style="margin-top:14px">${[['all', 'All'], ['picks', 'Picks only'], ['hits', 'Right'], ['miss', 'Wrong']].map(([k, l]) => `<button role="tab" data-rfil="${k}" aria-selected="${f === k}">${l}</button>`).join('')}</div>
  <div class="scroll" style="max-height:520px;overflow:auto;margin-top:8px"><table><thead><tr><th>Date</th><th>Match</th><th>Pick</th><th>Score</th><th>Score pick</th><th>Scorer pick</th><th></th></tr></thead><tbody>${rows.map(([r, i]) =>
    `<tr><td style="white-space:nowrap">${esc(r.date)}</td><td>${esc(r.home)} vs ${esc(r.away)}</td><td>${lbl(r, r.lean)}${r.lean ? (r.lean === r.res ? ' <b style="color:var(--home)">✓</b>' : ' <span class="muted">✗</span>') : ''}</td><td>${esc(r.score)}</td><td>${esc(r.scorePick || '–')}${r.scorePick && r.scorePick === r.score ? ' <b style="color:var(--home)">✓</b>' : ''}</td><td>${esc(r.scorer || '–')}${r.scorer ? (r.scorers.includes(r.scorer) ? ' <b style="color:var(--home)">✓</b>' : ' <span class="muted">✗</span>') : ''}</td><td><button class="link" data-ropen="${esc(s.id)}:${i}">Open</button></td></tr>`).join('') || '<tr><td colspan="7" class="empty">Nothing here.</td></tr>'}</tbody></table></div>`;
}

/* search */
const catOpts = (v) => `<option value="">Any</option>${CATK().map((k, i) => `<option value="${i}"${String(v) === String(i) ? ' selected' : ''}>${esc(GE.CATS[k])}</option>`).join('')}`;
const ckOpts = (v) => `<option value="">Any</option>${CKK().map((k, i) => `<option value="${i + 1}"${String(v) === String(i + 1) ? ' selected' : ''}>${esc(GE.CIPHERS[k].name)}</option>`).join('')}`;
const seasonOpts = v => `<option value="all">All decoded seasons</option>${SEAS.filter(s => s.idx).map(s => `<option value="${esc(s.id)}"${v === s.id ? ' selected' : ''}>${esc(s.name)}</option>`).join('')}`;
const hopOpts = v => `<option value="1"${+v === 1 ? ' selected' : ''}>Exact or through one link</option><option value="0"${+v === 0 ? ' selected' : ''}>Exact matches only</option>`;
function searchHTML() {
  const q = RS.qf;
  return `<div class="card"><h3>Search the seasons</h3><p class="small muted">Type a number (like 47), a name (Liverpool, Salah) or a word (eclipse, Jesuit). You'll see every match where it was decoded and connected to a result, and how often that result happened.</p>
    <form id="rsSearch" style="display:flex;gap:8px;flex-wrap:wrap;margin-top:10px"><input id="rsQ" value="${esc(RS.q)}" placeholder="47, Liverpool, eclipse…" aria-label="Search" style="flex:1;min-width:180px"><button class="pri" type="submit">Search</button></form>
    <div class="grid" style="margin-top:10px"><label>Seasons<select data-qf="season">${seasonOpts(q.season)}</select></label><label>Rule type<select data-qf="cat">${catOpts(q.cat)}</select></label><label>Cipher<select data-qf="ck">${ckOpts(q.ck)}</select></label><label>Links<select data-qf="hop">${hopOpts(q.hop)}</select></label></div></div>
    <div id="rsOut">${RS.searchRes ? resultsHTML(RS.searchRes, false) : ''}</div>`;
}
function doSearch() {
  const q = String(RS.q || '').trim(); if (!q) { RS.searchRes = null; return; }
  const f = { target: 'result', cat: RS.qf.cat, ck: RS.qf.ck, hop: +RS.qf.hop, whose: 'any', grp: '', kind: '', twin: false, num: /^-?\d+$/.test(q) ? +q : '', text: /^-?\d+$/.test(q) ? '' : q.toLowerCase() };
  RS.searchRes = { f, q, per: evalAll(f, RS.qf.season, true) };
}
function resultsHTML(res, isRule) {
  const per = res.per, scorer = res.f.target === 'scorer';
  if (!per.length) return '<div class="card"><p class="empty">No decoded seasons match that choice.</p></div>';
  if (scorer) {
    const T = per.reduce((a, { r }) => ({ p: a.p + r.players, s: a.s + r.scored, b: a.b + r.prate * r.players }), { p: 0, s: 0, b: 0 });
    const held = per.filter(({ r }) => heldUp(r, true)).length;
    return `<div class="card"><h3>${isRule ? 'How this idea did' : 'Results'}</h3>
      <p style="margin-top:6px">${T.p ? `It picked out ${T.p} players. ${T.s} of them scored (${pctS(T.s / T.p)}). Players in general scored ${T.p ? pctS(T.b / T.p) : '–'} of the time.` : 'It never fired for a player.'}</p>
      ${badge(held, per.length)}
      <div class="scroll" style="margin-top:10px"><table><thead><tr><th>Season</th><th>Players picked</th><th>Scored</th><th>All players</th><th></th></tr></thead><tbody>${per.map(({ s, r }) => `<tr><td>${esc(s.name)}</td><td>${r.players}</td><td>${r.players ? `${r.scored} (${pctS(r.scored / r.players)})` : '–'}</td><td>${pctS(r.prate)}</td><td>${r.players < 20 ? '<span class="muted">too few</span>' : heldUp(r, true) ? '<b style="color:var(--home)">beats the odds</b>' : '<span class="muted">like chance</span>'}</td></tr>`).join('')}</tbody></table></div>
      ${listHTML(per, true)}</div>`;
  }
  const T = per.reduce((a, { r }) => ({ fired: a.fired + r.fired, picks: a.picks + r.picks, right: a.right + r.right, mu: a.mu + r.base.mu, g: a.g + r.guess.mu }), { fired: 0, picks: 0, right: 0, mu: 0, g: 0 });
  const held = per.filter(({ r }) => heldUp(r, false)).length;
  return `<div class="card"><h3>${isRule ? 'How this idea did' : `“${esc(res.q)}”`}</h3>
    <p style="margin-top:6px">${T.fired ? `${isRule ? 'It fired' : 'It connected to a result'} in ${T.fired} matches. In ${T.picks} most of its connections pointed to one result, and that result happened ${T.right} time${T.right === 1 ? "" : "s"} (${T.picks ? pctS(T.right / T.picks) : '–'}). Guessing gets about ${T.picks ? pctS(T.g / T.picks) : '–'}. Going by how often those teams won that season, you'd expect about ${T.picks ? pctS(T.mu / T.picks) : '–'}.` : 'No connections found.'}</p>
    ${T.picks ? badge(held, per.length) : ''}${T.picks ? '' : '<!--'}<p class="small muted">"Expected" allows for team strength: a team that wins a lot makes its own names and players look good, so an idea has to beat that team's real win rate.</p>${T.picks ? '' : '-->'}
    <div class="scroll" style="margin-top:10px"><table><thead><tr><th>Season</th><th>Matches</th><th>Mostly one result</th><th>Right</th><th>Expected</th><th></th></tr></thead><tbody>${per.map(({ s, r }) => `<tr><td>${esc(s.name)}</td><td>${r.fired}</td><td>${r.picks}</td><td>${r.picks ? `${r.right} (${pctS(r.right / r.picks)})` : '–'}</td><td>${r.picks ? pctS(r.base.mu / r.picks) : '–'}</td><td>${r.picks < 20 ? '<span class="muted">too few</span>' : heldUp(r, false) ? '<b style="color:var(--home)">beats the odds</b>' : '<span class="muted">like chance</span>'}</td></tr>`).join('')}</tbody></table></div>
    ${listHTML(per, false)}</div>`;
}
function badge(held, n) {
  if (n < 2) return `<p class="small muted">Test it on more than one season before trusting it.</p>`;
  return held === n ? `<p><span class="badge" style="background:var(--home)">Held up in all ${n} seasons</span></p>` : held ? `<p class="small">Beat the odds in ${held} of ${n} seasons. If it does not hold up every season, it is most likely luck.</p>` : `<p class="small muted">Did not beat the odds in any season.</p>`;
}
function connText(s, ix, ci, arr) {
  const si = arr[ci + 2], ei = arr[ci + 1], hop = arr[ci + 3], ch = arr[ci + 4];
  const o = si * 3, m = ix.S[o + 2];
  const st = sigText(ix.S[o], s.labels[ix.S[o + 1]], mForm(m), mCk(m));
  const en = ix.E[ei * 5], el = s.labels[ix.E[ei * 5 + 1]];
  return `${esc(st)}${hop ? ` <span class="muted small">→ ${esc(s.labels[ch] || 'link')}</span>` : ''} <span class="muted">meets</span> ${esc(el.replace(/#/g, en))}${/#/.test(el) ? '' : ` <b>${en}</b>`}`;
}
function listHTML(per, scorer) {
  const items = per.flatMap(({ s, r }) => r.list.map(x => ({ s, x }))).slice(0, 300);
  if (!items.length) return '';
  const lab = o => o === 'draw' ? 'Draw' : o === 'home' ? 'Home win' : 'Away win';
  return `<details style="margin-top:12px"><summary>Show the matches (${items.length}${items.length === 300 ? '+' : ''})</summary><div class="scroll" style="max-height:560px;overflow:auto;margin-top:8px"><table><thead><tr><th>Date</th><th>Match</th><th>Connection</th><th>${scorer ? 'Player' : 'Points to'}</th><th>Result</th><th></th></tr></thead><tbody>${items.map(({ s, x }) => {
    const row = s.rows[x.mi], ix = s.idx[x.mi];
    if (scorer) return `<tr><td style="white-space:nowrap">${esc(row.date)}</td><td>${esc(row.home)} vs ${esc(row.away)}</td><td class="small">${x.ci != null ? connText(s, ix, x.ci, ix.PC) : ''}</td><td>${esc(s.labels[ix.P[x.pi * 2]])}</td><td>${x.sc ? '<b style="color:var(--home)">Scored ✓</b>' : '<span class="muted">No goal</span>'}</td><td>${s.matches?.[x.mi] ? `<button class="link" data-ropen="${esc(s.id)}:${x.mi}">Open</button>` : ''}</td></tr>`;
    return `<tr><td style="white-space:nowrap">${esc(row.date)}</td><td>${esc(row.home)} vs ${esc(row.away)}</td><td class="small">${x.det.slice(0, 2).map(ci => connText(s, ix, ci, ix.C) + ` <span class="small" style="color:${OC[ix.outs.split(',')[ix.C[ci]]]}">(${lab(ix.outs.split(',')[ix.C[ci]])})</span>`).join('<br>')}</td><td>${x.pick ? lab(x.pick) : '<span class="muted">Split evenly</span>'}</td><td>${esc(row.score)} ${x.pick ? (x.pick === row.res ? '<b style="color:var(--home)">✓</b>' : '<span class="muted">✗</span>') : ''}</td><td>${s.matches?.[x.mi] ? `<button class="link" data-ropen="${esc(s.id)}:${x.mi}">Open</button>` : ''}</td></tr>`;
  }).join('')}</tbody></table></div></details>`;
}

/* rule tester */
function ruleName(f) {
  const bits = [];
  bits.push(f.target === 'scorer' ? 'Scorer idea:' : 'Result idea:');
  bits.push(f.cat !== '' ? GE.CATS[CATK()[+f.cat]] : 'any decode');
  if (f.ck) bits.push(`in ${GE.CIPHERS[CKK()[+f.ck - 1]].name}`);
  if (f.twin) bits.push('(same value in two ciphers)');
  if (f.text) bits.push(`containing “${f.text}”`);
  if (f.num !== '' && f.num != null) bits.push(`= ${f.num}`);
  if (f.whose === 'own') bits.push(f.target === 'scorer' ? '· his own team' : '· the team’s own'); if (f.whose === 'opp') bits.push('· the other team’s');
  bits.push('meets'); bits.push(f.grp !== '' ? GRPS[+f.grp][1].toLowerCase() : f.target === 'scorer' ? 'his goal counts' : 'any record');
  if (f.kind !== '' && f.target !== 'scorer') bits.push(`(${KINDN[KINDS[+f.kind]]})`);
  bits.push(+f.hop ? '· exact or one link' : '· exact only');
  return bits.join(' ');
}
function rulesHTML() {
  const f = RS.rule, sc = f.target === 'scorer';
  const grpOpts = `<option value="">Any</option>${GRPS.map(([k, l], i) => (sc ? k.startsWith('p') : !k.startsWith('p')) ? `<option value="${i}"${String(f.grp) === String(i) ? ' selected' : ''}>${l}</option>` : '').join('')}`;
  const kindOpts = `<option value="">Any</option>${KINDS.slice(0, 6).map((k, i) => `<option value="${i}"${String(f.kind) === String(i) ? ' selected' : ''}>${KINDN[k]}</option>`).join('')}`;
  const saved = S.set.rules || [];
  return `<div class="card"><h3>Test an idea</h3><p class="small muted">Build an idea the way you'd say it, for example "a team's own name in Reverse Ordinal meets its season record". It is checked against every decoded season.</p>
    <div class="grid" style="margin-top:10px">
      <label>What it predicts<select data-rf="target"><option value="result"${!sc ? ' selected' : ''}>Match result</option><option value="scorer"${sc ? ' selected' : ''}>Goalscorer</option></select></label>
      <label>What is decoded<select data-rf="cat">${catOpts(f.cat)}</select></label>
      <label>Cipher<select data-rf="ck">${ckOpts(f.ck)}</select></label>
      <label>Whose<select data-rf="whose"><option value="any">Anyone's</option><option value="own"${f.whose === 'own' ? ' selected' : ''}>${sc ? "His own team's" : 'The team it points to'}</option><option value="opp"${f.whose === 'opp' ? ' selected' : ''}>The other team's</option></select></label>
      <label>Meets which number<select data-rf="grp">${grpOpts}</select></label>
      ${sc ? '' : `<label>Record shape<select data-rf="kind">${kindOpts}</select></label>`}
      <label>Links<select data-rf="hop">${hopOpts(f.hop)}</select></label>
      <label>Only this number (optional)<input data-rf="num" inputmode="numeric" value="${esc(f.num)}" placeholder="e.g. 33"></label>
      <label>Decode contains (optional)<input data-rf="text" value="${esc(f.text)}" placeholder="e.g. Salah, eclipse"></label></div>
    <label class="small" style="display:flex;gap:6px;align-items:center;margin-top:8px"><input type="checkbox" data-rf="twin"${f.twin ? ' checked' : ''}> Only phrases with the same value in two ciphers</label>
    <p class="small" style="margin-top:8px"><b id="rsName">${esc(ruleName(f))}</b></p>
    <div style="display:flex;gap:8px;flex-wrap:wrap;margin-top:8px"><button class="pri" data-ract="test">Test it</button><button data-ract="save">Save idea</button><button class="link" data-ract="reset">Start over</button></div></div>
    <div id="rsRule">${RS.ruleRes ? resultsHTML(RS.ruleRes, true) : ''}</div>
    ${saved.length ? `<div class="card"><h3>Saved ideas</h3>${saved.map((r, i) => `<div class="find" style="grid-template-columns:minmax(0,1fr) auto"><div><b class="small">${esc(ruleName(r.f))}</b><div class="small muted">${esc(r.last || 'Not tested yet')}</div></div><div style="display:flex;gap:6px"><button data-ract="load" data-ri="${i}">Test</button><button class="link" data-ract="unsave" data-ri="${i}">Delete</button></div></div>`).join('')}</div>` : ''}`;
}
function summaryOf(res) {
  const per = res.per;
  if (res.f.target === 'scorer') { const p = per.reduce((a, { r }) => a + r.players, 0), s = per.reduce((a, { r }) => a + r.scored, 0); return `${s} of ${p} picked players scored · held up in ${per.filter(({ r }) => heldUp(r, true)).length} of ${per.length} seasons`; }
  const k = per.reduce((a, { r }) => a + r.right, 0), n = per.reduce((a, { r }) => a + r.picks, 0); return `${k} of ${n} right (${n ? pctS(k / n) : '–'}) · held up in ${per.filter(({ r }) => heldUp(r, false)).length} of ${per.length} seasons`;
}
function testRule() { RS.ruleRes = { f: { ...RS.rule, hop: +RS.rule.hop }, per: evalAll({ ...RS.rule, hop: +RS.rule.hop, text: String(RS.rule.text || '').toLowerCase().trim() }, 'all', true) }; }
