/* ---------- the chain: what each result today sets up for each team's next match (shown only, never scored) ---------- */
let CHAIN = { key: '', data: null, busy: false };
const H2H = /\bvs\b|all-time|h2h|head/i;
/* "No clear read": display only, never changes the pick. Shown when the raw strength favours a
   different result than the decode's share does, or when even the strongest result is weak (z under 1). */
function noClearRead(RR = R) {
  if (!RR || RR.error || !RR.outs || !RR.ranked?.length) return null;
  const O = RR.outcomes, top = RR.ranked[0], byC = [...RR.outs].sort((a, b) => O[b].C - O[a].C);
  if (!O[top].entries?.length) return null;
  const why = [];
  if (byC[0] !== top && O[byC[0]].C > O[byC[1]].C) why.push(`raw strength favours ${O[byC[0]].label}`);
  if (O[top].z < 1) why.push('even the strongest result is weak');
  return why.length ? why.join('; ') : null;
}
function bumpRec(r, res, c) { // res: W, D or L for this record's team
  const x = { ...r }, num = v => v !== '' && v != null && Number.isFinite(+v);
  if (res === 'W' && num(x.w)) x.w = +x.w + 1; if (res === 'D' && num(x.d)) x.d = +x.d + 1; if (res === 'L' && num(x.l)) x.l = +x.l + 1;
  if (num(x.pts)) x.pts = +x.pts + (res === 'W' ? c.ptsWin || 0 : res === 'D' ? c.ptsDraw || 0 : 0);
  return x;
}
const resFor = (o, side) => o === 'draw' ? 'D' : o === side ? 'W' : 'L';
const findGame = (date, a, b) => allPresets().find(p => p.game?.date === date && [p.game.home?.name, p.game.away?.name].includes(a) && (!b || [p.game.home?.name, p.game.away?.name].includes(b)));
// one team's chain: each result today -> that team's next match, decoded in full. pre = the next match's game if known; oppToday = the opponent's own game today if known
function chainSide(g, R0, sd, st, c, pre, oppToday) {
  const me = g[sd], nx = me.next, venue = nx.venue === 'away' ? 'away' : 'home', oppSide = venue === 'home' ? 'away' : 'home';
  let oppRecs = [], oppNote = '';
  if (oppToday) { const os = oppToday.home.name === nx.opp ? 'home' : 'away', OR = GE.analyze(oppToday, st);
    if (!OR.error && OR.outs) { const oo = OR.lean || OR.ranked[0];
      oppRecs = (oppToday.records || []).filter(r => r.side === os && !H2H.test(r.split || '')).map(r => ({ ...bumpRec(r, resFor(oo, os), c), side: oppSide }));
      oppNote = `${nx.opp} ${oo === 'draw' ? 'draw' : resFor(oo, os) === 'W' ? 'win' : 'lose'} today (${OR.lean ? 'their lean' : 'their strongest result'})`; } }
  const t = SPORTS[g.sport]?.teams?.find(([n]) => n.toLowerCase() === nx.opp.toLowerCase());
  const base = pre ? clone(pre) : { ...clone(blank(g.sport)), date: nx.date, time: g.time, tz: g.tz, [venue]: { name: me.name, aliases: me.aliases, city: me.city, firstGame: me.firstGame }, [oppSide]: { name: nx.opp, aliases: t?.[1] || '', city: t?.[2] || '' }, records: [], people: [] };
  const rows = [];
  for (const o of R0.outs) {
    const ng = clone(base), mine = (g.records || []).filter(r => r.side === sd && !H2H.test(r.split || '')).map(r => ({ ...bumpRec(r, resFor(o, sd), c), side: venue }));
    ng.records = [...mine, ...(oppRecs.length ? oppRecs : pre ? (ng.records || []).filter(r => r.side === oppSide) : [])];
    if (!pre) ng.people = (g.people || []).filter(p => p.role === 'coach' && p.side === sd).map(p => ({ ...p, side: venue }));
    const NR = GE.analyze(ng, st); if (NR.error || !NR.outs) continue;
    const top = NR.ranked[0];
    rows.push({ o, top, lean: NR.lean, topLabel: NR.outcomes[top].label, z: NR.outcomes[top].z, pct: NR.outcomes[top].pct });
  }
  return { sd, me: me.name, nx, venue, rows, oppNote, pre: !!pre };
}
// the result today that sets up the clearest next matches (sum of each next match's strongest pull)
function chainVerdict(R0, out) {
  const score = o => out.reduce((a, x) => a + Math.max(0, x.rows.find(r => r.o === o)?.z || 0), 0);
  const best = R0.outs.slice().sort((a, b) => score(b) - score(a))[0], pick = R0.lean || R0.ranked[0];
  return { out, best, pick, agree: best === pick };
}
async function chainCompute() {
  const g = S.game, c = cfg(), sides = ['home', 'away'].filter(sd => g[sd]?.next?.date && g[sd].next.opp && g[sd].next.date > g.date);
  const key = JSON.stringify([g.date, g.home, g.away, g.records, g.people.filter(p => p.role === 'coach'), allPresets().length, R?.lean, R?.ranked?.[0]]);
  if (!sides.length || !R || R.error) { CHAIN = { key, data: null, busy: false }; return; }
  if (CHAIN.key === key && (CHAIN.data || CHAIN.busy)) return;
  CHAIN = { key, data: null, busy: true };
  const st = { ...engineSettings(), trials: 100 }, out = [];
  for (const sd of sides) { await new Promise(r => setTimeout(r, 0)); const nx = g[sd].next; out.push(chainSide(g, R, sd, st, c, findGame(nx.date, g[sd].name, nx.opp)?.game || null, findGame(g.date, nx.opp)?.game || null)); }
  if (CHAIN.key !== key) return;
  CHAIN = { key, busy: false, data: chainVerdict(R, out) };
  renderChain();
}
function renderChain() {
  const box = $('chainBox'), note = $('chainNote'), d = CHAIN.data;
  if (note) { note.hidden = !d; if (d) { note.className = 'chainnote ' + (d.agree ? 'yes' : 'no'); note.innerHTML = d.agree ? `<b>The next match backs today's pick</b> (${esc(R.outcomes[d.pick].label)})` : `<b>The next match points to ${esc(R.outcomes[d.best].label)}</b> instead`; } }
  if (!box) return;
  if (CHAIN.busy) { box.innerHTML = '<div class="chain-wait"><span class="spin" aria-hidden="true"></span>Decoding the next matches…</div>'; return; }
  if (!d) { box.innerHTML = `<div class="empty-state"><h2>No next match yet</h2><a href="#setup" tabindex="-1"><button>Add next matches in Setup, step 3</button></a></div>`; return; }
  box.innerHTML = `<div class="chain-verdict ${d.agree ? 'yes' : 'no'}"><span class="cv-l">Next match check</span><b>${d.agree ? `Backs today's pick: ${esc(R.outcomes[d.pick].label)}` : `Points to ${esc(R.outcomes[d.best].label)}, not ${esc(R.outcomes[d.pick].label)}`}</b></div>
    <div class="chain-grid">${d.out.map(x => `<section class="chain-team"><header><span class="ct-from">${esc(x.me)}</span><span class="ct-arrow" aria-hidden="true">→</span><span class="ct-to">${x.venue === 'home' ? 'vs' : 'at'} ${esc(x.nx.opp)}</span><span class="ct-date num">${esc(GE.fmt(GE.pd(x.nx.date)))}</span></header>
      ${x.oppNote ? `<div class="ct-note">${esc(x.oppNote)}</div>` : ''}
      ${x.rows.map((r, i) => `<div class="ct-row${r.o === d.best ? ' best' : ''}" style="--i:${i}"><span class="ct-today" style="--c:${OC[r.o]}">${esc(R.outcomes[r.o].label)} today</span><span class="ct-next"><b style="color:${r.top === x.venue ? OC[x.sd] : r.top === 'draw' ? OC.draw : 'var(--ink-2)'}">${r.lean ? esc(r.topLabel) : 'No clear lean'}</b><span class="muted small">${r.lean ? '' : `${esc(r.topLabel)} strongest · `}beats ${pc(r.pct)}</span></span><span class="ct-bar"><span class="meter"><span data-w="${(r.pct * 100).toFixed(1)}"></span></span></span></div>`).join('')}</section>`).join('')}</div>`;
  animateIn(box);
}
function renderPrediction() {
  const body = $('predBody'), c = cfg();
  if (!ready()) { body.innerHTML = emptyMatch('No match loaded', 'Load a match file I prepared, or pick two teams in Setup. The decode appears here.'); return; }
  if (!R || R.error) { body.innerHTML = `<div class="card"><div class="empty-state"><h2>This match can't be decoded yet</h2><p class="muted">${esc(R?.error || 'Check the date and teams in Setup.')}</p><a href="#setup" tabindex="-1"><button class="pri">Open Setup</button></a></div></div>`; return; }
  const hasRec = R.outcomes[R.outs[0]].entries.length, top = R.outcomes[R.ranked[0]], g = S.game;
  const chips = [`${R.weekday}, ruled by ${R.ruler}`, `Moon in ${g.moonOverride || R.sky.moon}`, `${R.sky.phase}, ${R.sky.illum}% lit`, `Sun in ${R.sky.sun}`, `Day ${R.doy} of the year`].map(x => `<span class="chip">${esc(x)}</span>`).join('');
  const [tw] = sword(top.z);
  const tested = SEAS.filter(s => s.report), tk = tested.reduce((x, s) => x + s.report.lean.k, 0), tn = tested.reduce((x, s) => x + s.report.lean.n, 0), tm = tested.reduce((x, s) => x + s.report.lean.mu, 0);
  const honest = `<p class="honest">${tn ? `Past seasons: leans right ${pc(tk / tn)}, guessing ${pc(tm / tn)}.` : 'For fun: strength is not a win chance.'}</p>`;
  const twins = (() => { const by = new Map(); for (const b of R.base) if (b.ck && b.ph) { const k = b.ph + '|' + b.n; if (!by.has(k)) by.set(k, { ph: b.ph, n: b.n, cks: new Set(), cat: b.cat }); by.get(k).cks.add(b.ck); }
    return [...by.values()].filter(x => x.cks.size > 1 && x.n > 9).sort((x, y) => y.cks.size - x.cks.size || x.n - y.n); })();
  if (!whyTab || !R.outs.includes(whyTab)) whyTab = R.lean || R.ranked[0];
  const readout = !hasRec
    ? `<div class="lbl">Strongest connection</div><h2>Add records first</h2><p class="small muted">The decode needs records (wins, draws, losses) to turn each result into numbers. Add them in Setup, step 3.</p><div class="acts"><a href="#setup" tabindex="-1"><button class="pri">Open Setup</button></a></div>`
    : `<div class="lbl">Strongest connection</div><h2>${R.lean ? `<em>${esc(top.label)}</em>` : 'No clear lean'}</h2>

       ${honest}
       <div class="acts"><button class="pri" id="saveBtn">Save pick</button><button id="copyBtn" aria-label="Copy write-up">Copy<span class="wide"> write-up</span></button></div>`;
  const fRow = f => `<div class="find"><span class="num">${nb(f.n)}</span><div><div class="o" style="color:${OC[f.o]}">${f.chain ? '<span class="tag ch">chain</span>' : ''}${f.link ? '<span class="tag jt">link</span>' : ''}${f.jersey ? '<span class="tag jt">jersey</span>' : ''}${f.own ? '<span class="tag jt">own team</span>' : ''}${esc(R.outcomes[f.o].label)}</div><div class="t">${esc(f.text)}</div></div></div>`;
  const ahead = [], seenA = new Set(); for (const o of R.outs) for (const m of R.outcomes[o].matches) for (const h of m.sc.hits) if (h.cat === 'ahead' && h.hop === 0) { const t = `${cap(h.t)} → ${m.e.t}`; if (!seenA.has(t)) { seenA.add(t); ahead.push({ o, n: m.e.n, text: t }); } }
  const why = R.findings.filter((f, i, a) => a.findIndex(x => x.n === f.n && x.o === f.o) === i);
  const sp = R.scorerPick, more = (title, n, inner) => `<details class="more"><summary>${title}${n != null ? ` <span class="num muted">${n}</span>` : ''}</summary><div class="more-in">${inner}</div></details>`;
  const bars = hasRec ? `<div class="rbars" role="group" aria-label="Result shares">${R.outs.map(o => { const x = R.outcomes[o]; return `<button class="rbar${R.lean === o ? ' pick' : ''}" style="--c:${OC[o]}" data-why="${o}" aria-pressed="${whyTab === o}"><span class="nm">${esc(x.label)}</span><span class="pct" data-count="${x.proj.toFixed(4)}" data-ck="oc-${o}">${pc(x.proj)}</span><span class="meter"><span data-w="${(x.proj * 100).toFixed(1)}" data-wk="oc-${o}"></span></span></button>`; }).join('')}</div>
    <dl class="sumrow">${R.scorePick ? `<div><dt>Score</dt><dd class="num">${esc(R.scorePick.label)}</dd></div>` : ''}${c.stat ? `<div><dt>Scorer</dt><dd>${sp ? `<a href="#players">${esc(sp.name)}</a>` : '<span class="muted">none clear</span>'}</dd></div>` : ''}</dl>` : '';
  const lead = R.lean ? R.outcomes[R.lean] : null;
  const hasNext = ['home', 'away'].some(sd => g[sd]?.next?.date && g[sd].next.opp);
  const tabs = [['why', 'Why'], ['map', 'Connection map'], ['mind', 'Mind map'], ['scores', 'Score map'], ['chain', 'Next match'], ['more', 'More']].filter(([k]) => (hasRec || k === 'more') && (k !== 'chain' || hasNext) && (k !== 'mind' || S.set.mindMap !== false));
  if (!tabs.some(([k]) => k === dTab)) dTab = tabs[0][0];
  const pane = (k, inner) => `<div class="pane" data-pane="${k}" role="tabpanel"${dTab === k ? '' : ' hidden'}>${inner}</div>`;
  body.innerHTML = `<section class="hero2">
    <div class="h-top"><div><div class="h-date">${esc(R.dateLabel)}${g.time ? ` · ${esc(g.time)}` : ''}${SPORTS[g.sport] ? ` · ${esc(SPORTS[g.sport].label)}` : ''}</div>
      <h1>${esc(nm('home'))} <span class="vs">vs</span> ${esc(nm('away'))}</h1>
      <div class="h-sky">${[`${R.weekday}, ruled by ${R.ruler}`, `Moon in ${g.moonOverride || R.sky.moon}`, `${R.sky.phase}, ${R.sky.illum}% lit`, `Sun in ${R.sky.sun}`, `Day ${R.doy} of the year`].map(x => `<span>${esc(x)}</span>`).join('<i>·</i>')}</div></div>
      ${hasRec ? '<div class="acts"><button class="pri" id="saveBtn">Save pick</button><button id="copyBtn" aria-label="Copy write-up">Copy<span class="wide"> write-up</span></button><button id="fxBtn" title="Replay the analysis" aria-label="Replay the analysis">▶ Replay</button></div>' : ''}</div>
    ${hasRec ? `<div class="h-stats">
        <div class="h-stat"><span>Pick</span><b style="color:${lead ? OC[R.lean] : 'var(--ink)'}">${esc((lead || top).label)}</b>${lead ? '' : `<small>No clear lean${R.outcomes.draw && R.outcomes.draw.proj > top.proj ? `. A draw needs a ${S.set.drawGap ?? 10}-point lead` : ''}</small>`}${noClearRead() ? `<small class="ncr" title="Display only: the pick itself is unchanged">⚠ No clear read: ${esc(noClearRead())}</small>` : ''}</div>
        <div class="h-stat"><span>Score</span><b>${R.scorePick ? esc(R.scorePick.label) : '–'}</b></div>
        ${c.stat ? `<div class="h-stat"><span>Scorer</span><b>${sp ? `<a href="#players">${esc(sp.name)}</a>` : '–'}</b>${(R.scorers || []).filter(x => x.solid && x !== sp).length ? `<small>Also solid: ${R.scorers.filter(x => x.solid && x !== sp).map(x => esc(x.name)).join(', ')}</small>` : ''}</div>` : ''}</div>
      <div class="h-res" role="group" aria-label="Results">${R.outs.map(o => { const x = R.outcomes[o]; return `<button class="rrow${R.lean === o ? ' pick' : ''}" style="--c:${OC[o]}" data-why="${o}" aria-pressed="${whyTab === o}"><span class="rn-l">${esc(x.label)}</span><span class="rn-bar"><span data-w="${(x.proj * 100).toFixed(1)}" data-wk="oc-${o}"></span></span><b class="rn-p" data-count="${x.proj.toFixed(4)}" data-ck="oc-${o}">${pc(x.proj)}</b><span class="rn-b">beats ${pc(x.pct)} of random</span></button>`; }).join('')}</div>
      ${hasNext ? '<p id="chainNote" class="chainnote" hidden></p>' : ''}
      ${typeof labMarksHTML === 'function' ? labMarksHTML() : ''}
      ${typeof missNarrow === 'function' && missNarrow().length ? `<p class="honest">Your settings check fewer links than the official decode (the site's defaults), so these shares can differ from the Track record and Misses. <a href="#settings">Settings</a></p>` : ''}
      <p class="honest">The bar is each result's share of the decode. "Beats random" is how often its numbers link better than random numbers (50% = chance). Tap a result to see its map. For fun, not a win chance.</p>` : readout}
  </section>
    ${hasRec ? plotHTML() : ''}
    <section class="dash"><div class="dtabs" role="tablist" aria-label="Decode">${tabs.map(([k, l]) => `<button role="tab" data-dtab="${k}" aria-selected="${dTab === k}">${l}</button>`).join('')}<span class="mark" aria-hidden="true"></span></div>
    ${hasRec ? pane('why', why.length ? why.slice(0, 8).map(fRow).join('') + (why.length > 8 ? more('More decodes', why.length - 8, why.slice(8).map(fRow).join('')) : '') : '<p class="muted">No decodes yet.</p>') : ''}
    ${hasRec ? pane('map', '<div id="whyCard"></div>') : ''}
    ${hasRec && S.set.mindMap !== false ? pane('mind', '<div id="mindBox"></div>') : ''}
    ${hasRec && hasNext ? pane('chain', '<div id="chainBox"></div>') : ''}
    ${hasRec ? pane('scores', R.scoresAll?.length ? scoreMap() : '<p class="muted">No scores decoded.</p>') : ''}
    ${pane('more', `
    ${c.stat && R.scorers.length ? more('Goalscorers', null, R.scorers.slice(0, 5).map(p => { const [w, cl] = sword(p.z); return `<div class="p"><div><b>${esc(p.name)}</b> <span class="muted small">${esc(nm(p.side))}</span></div><span class="sw ${cl}">${w}</span></div>`; }).join('') + '<a href="#players" class="link">All players</a>') : ''}
    ${R.teamLinks?.length ? more('Team names, one link away', R.teamLinks.length, R.teamLinks.map(fRow).join('')) : ''}
    ${ahead.length ? more('Next-match numbers', ahead.length, ahead.map(fRow).join('')) : ''}
    ${twins.length ? more('Same value in two ciphers', twins.length, twins.slice(0, 8).map(x => `<div class="find"><span class="num">${nb(x.n)}</span><div><div class="o">${esc(x.ph)}</div><div class="t">${[...x.cks].map(k => esc(GE.CIPHERS[k]?.name || k)).join(' and ')}</div></div></div>`).join('')) : ''}
    ${R.primeChains?.length ? more('Prime chains', R.primeChains.length, R.primeChains.slice(0, 20).map(c => `<div class="find"><span class="num">${nb(c.src.n)}</span><div><div class="o">${esc(c.src.t)}</div>${c.steps.map(st => `<div class="t">→ ${esc(st.t)}${st.srcs.length || st.feeds.length ? `. ${nb(st.n)} meets: ${[...st.srcs.map(esc), ...st.feeds.map(f => `<b style="color:${OC[f.o]}">${esc(f.t)}</b>`)].join('; ')}` : ''}</div>`).join('')}</div></div>`).join('')) : ''}
    ${more('Where words and dates meet', null, '<div id="xref"></div>')}
    ${more('Every number in this match', R.base.length, `<div class="scroll" style="max-height:560px;overflow:auto"><table><thead><tr><th class="n">Number</th><th>Source</th><th>Type</th></tr></thead><tbody>${R.base.slice().sort((a, b) => a.n - b.n).map(b => `<tr><td class="n">${nb(b.n)}</td><td>${esc(b.t)}</td><td>${esc(GE.CATS[b.cat])}</td></tr>`).join('')}</tbody></table></div>`)}
    ${more('How the decode works', null, `<ol class="small" style="padding-left:20px;max-width:68ch">
      <li>Names, phrases and dates around the match become numbers (ciphers, date sums, day counts).</li>
      <li>Each result changes the records. Those new numbers are checked against everything decoded, including the next match.</li>
      <li>A number counts more when different kinds of source meet on it, or when it is the team's own name.</li>
      <li>Players never feed the result. They are decoded on their own in Players.</li>
      <li>Random numbers are tried 300 times. "Beats random" says how often the real links score higher.</li>
      <li>Shares compare the results. They are not win chances.</li></ol>`)}`)}</section>`;
  moveMark(false);
  if (hasRec && hasNext) { renderChain(); setTimeout(chainCompute, 60); }
  renderWhy(); renderXref(); if (dTab === 'mind' && typeof drawMind === 'function') drawMind();
  animateIn(body); stagger(body, '.find'); heroIn(body); watchHeadline();
}
// every decoded score as a heat grid: rows = home goals, columns = away goals, shade = how strongly it beats random
function scoreMap() {
  const all = R.scoresAll, hs = [...new Set(all.map(x => x.h))].sort((a, b) => a - b), as = [...new Set(all.map(x => x.a))].sort((a, b) => a - b), at = (h, a) => all.find(x => x.h === h && x.a === a);
  const step = p => Math.max(0, Math.min(4, Math.floor((p - 0.5) / 0.1)));
  let k = 0;
  const cell = (h, a) => { const x = at(h, a); if (!x) return '<div class="sc0" aria-hidden="true"></div>'; const s = step(x.pct), lab = `${h}-${a}: ${R.outcomes[x.o].label}, beats ${pc(x.pct)} of random sets`;
    return `<div class="scell s${s}${R.scorePick === x ? ' pick' : ''}" style="--i:${Math.min(k++, 30)}" title="${esc(lab)}" role="img" aria-label="${esc(lab)}"><span class="num">${h}-${a}</span></div>`; };
  return `<div class="card"><div class="hd"><div><h2 class="sec-title">Score map</h2><div class="sub">Each square is a final score. Darker = its numbers link more strongly. Outlined = the score pick.</div></div></div>
    <div class="smap" style="--cols:${as.length}"><div class="sax"></div>${as.map(a => `<div class="sax num">${a}</div>`).join('')}
    ${hs.map(h => `<div class="sax num">${h}</div>${as.map(a => cell(h, a)).join('')}`).join('')}</div>
    <div class="slegend"><span class="muted small">${esc(nm('home'))} goals down, ${esc(nm('away'))} goals across</span><span class="ssteps"><span class="muted small">weaker</span>${[0, 1, 2, 3, 4].map(s => `<i class="s${s}"></i>`).join('')}<span class="muted small">stronger</span></span></div></div>`;
}
function renderWhy() {
  const card = $('whyCard'); if (!card) return; const c = cfg();
  const tabs = R.outs.map(o => `<button role="tab" data-why="${o}" aria-selected="${whyTab === o}">${esc(R.outcomes[o].label)}</button>`).join('');
  let h = `<div class="pills" role="tablist" aria-label="Result to show">${tabs}</div>`;
  const o = R.outcomes[whyTab];
  h += o.matches.length ? `<div class="mleg small muted"><span><i class="dot" style="background:var(--home)"></i>${esc(nm('home'))}</span><span><i class="dot" style="background:var(--away)"></i>${esc(nm('away'))}</span><span><i class="dot" style="background:var(--draw)"></i>Neutral</span><span><svg width="26" height="6" aria-hidden="true"><line x1="0" y1="3" x2="26" y2="3" stroke="currentColor" stroke-width="2.4"/></svg>exact</span><span><svg width="26" height="6" aria-hidden="true"><line x1="0" y1="3" x2="26" y2="3" stroke="currentColor" stroke-width="1.4" stroke-dasharray="6 4"/></svg>one link</span><span><svg width="26" height="6" aria-hidden="true"><line x1="0" y1="3" x2="26" y2="3" stroke="currentColor" stroke-width="1.4" stroke-dasharray="2 4"/></svg>two links</span></div>${mapHTML(o.label)}${o.matches.length > 8 ? `<button class="link" data-more="1">${webMore ? 'Show fewer links' : `Show more links (${Math.min(o.matches.length, 16)} numbers)`}</button>` : ''}
    <details class="more"><summary>All connections <span class="num muted">${o.matches.length}</span></summary><div class="more-in">${o.matches.map(connItem).join('')}</div></details>` : '<p class="muted">Nothing connects to this result yet.</p>';
  const miss = o.entries.filter(e => !o.matches.some(m => m.e === e));
  if (miss.length) h += `<details><summary>${miss.length} numbers with no connection</summary><ul class="small">${miss.map(e => `<li>${esc(e.t)}</li>`).join('')}</ul></details>`;
  if (webData?.label !== o.label) webFocus = null;
  card.innerHTML = h; card.classList.remove('swap'); void card.offsetWidth; card.classList.add('swap'); webData = o.matches.length ? { ...o, ctx: 'result' } : null; webVB = null; drawWeb();
}
function renderXref() {
  const el = $('xref'); if (!el) return;
  el.innerHTML = R.xref.slice(0, 16).map(x => { const feeds = [...new Set(x.feeds.map(f => f.label))];
    return `<div class="xr"><div class="num">${nb(x.n)}</div><div>${x.srcs.slice(0, 5).map(s => `<span class="src" style="border-color:${s.owner === 'home' ? 'var(--home)' : s.owner === 'away' ? 'var(--away)' : 'var(--line)'}">${esc(short(s.key))}</span>`).join('')}${x.srcs.length > 5 ? `<span class="muted small"> +${x.srcs.length - 5}</span>` : ''}
      <div class="muted small">${feeds.length ? `Supports ${feeds.map(f => `<b>${esc(f)}</b>`).join(' and ')}` : 'Not one of the record numbers'}</div></div></div>`; }).join('') || '<p class="muted">None yet.</p>';
}
$('predBody').addEventListener('click', e => {
  const dt = e.target.closest('[data-dtab]'); if (dt) { setDTab(dt.dataset.dtab); return; }
  if (e.target.closest('[data-more]')) { webMore = !webMore; webFocus = null; renderWhy(); return; }
  const w = e.target.closest('[data-why]');
  if (w) { whyTab = w.dataset.why; document.querySelectorAll('.oc,.rbar,.rrow').forEach(b => b.setAttribute('aria-pressed', b.dataset.why === whyTab)); document.querySelectorAll('.orbit .arc').forEach(a => a.classList.toggle('on', a.dataset.why === whyTab)); arcPicked = true; document.querySelector('.orbit')?.classList.add('picked'); if (!w.closest('#whyCard')) setDTab('map'); renderWhy(); if (w.classList.contains('oc') || w.classList.contains('rbar') || w.classList.contains('rrow') || w.classList.contains('link')) $('whyCard')?.scrollIntoView?.({ behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth', block: 'start' }); return; }
  if (e.target.closest?.('#fxBtn')) { playAnalyzing(); return; }
  if (e.target.id === 'saveBtn') savePick();
  if (e.target.closest?.('#copyBtn')) copyWriteup();
});

const mapHTML = label => `<div class="webwrap">${mapBar()}<div class="wtip" hidden></div><div class="fig"><svg role="img" aria-label="Connection map for ${esc(label)}"></svg></div><div class="focus" hidden></div></div>`;
