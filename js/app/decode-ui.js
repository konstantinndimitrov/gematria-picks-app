/* ---------- Decode page pieces: header, verdict, past seasons, links ----------
   Display only. Nothing here changes a share, a pick or a weight. */

const dxLogo = side => { const n = nm(side), u = teamLogo(S.game.sport, n); return u ? `<img class="dx-logo" src="${u}" alt="" decoding="async" onerror="this.remove()">` : ''; };
const ICON = {
  replay: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M8 5.5v13l10.5-6.5z" fill="currentColor"/></svg>',
  copy: '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="8.5" y="8.5" width="11" height="11" rx="2.5" fill="none" stroke="currentColor" stroke-width="1.8"/><path d="M15.5 5.5h-8a2 2 0 0 0-2 2v8" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/></svg>',
  save: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7 4.5h10a1 1 0 0 1 1 1v14l-6-3.6-6 3.6v-14a1 1 0 0 1 1-1z" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"/></svg>'
};

// header: date line, teams, three actions
function dxHeadHTML(R, g, hasRec) {
  const meta = [R.dateLabel, g.time, SPORTS[g.sport]?.label].filter(Boolean).map(esc).join(' · ');
  return `<header class="dx-head">
    <div class="h-date dx-meta">${meta}</div>
    <h1 class="dx-title"><span class="dx-team">${dxLogo('home')}<span>${esc(nm('home'))}</span></span><span class="vs">vs</span><span class="dx-team">${dxLogo('away')}<span>${esc(nm('away'))}</span></span></h1>
    ${hasRec ? `<div class="acts dx-acts">
      <button id="fxBtn" class="dx-ic" title="Replay the analysis" aria-label="Replay the analysis">${ICON.replay}</button>
      <button id="copyBtn" class="dx-ic" title="Copy write-up" aria-label="Copy write-up">${ICON.copy}</button>
      <button class="pri dx-save" id="saveBtn">${ICON.save}Save pick</button></div>` : ''}
  </header>`;
}

// verdict: the pick, one bar split by share, score and scorer
function dxVerdictHTML(R, c) {
  const top = R.outcomes[R.ranked[0]], lead = R.lean ? R.outcomes[R.lean] : null, sp = R.scorerPick, ncr = noClearRead();
  const solid = (R.scorers || []).filter(x => x.solid && x !== sp);
  const flags = [!lead ? `<span class="dx-flag">No clear lean${R.outcomes.draw && R.outcomes.draw.proj > top.proj ? ` · draw needs a ${S.set.drawGap ?? 10}-point lead` : ''}</span>` : '',
    ncr ? `<span class="dx-flag warn ncr" title="Display only: the pick itself is unchanged">No clear read: ${esc(ncr)}</span>` : ''].join('');
  const order = R.outs.slice().sort((a, b) => ({ home: 0, draw: 1, away: 2 })[a] - ({ home: 0, draw: 1, away: 2 })[b]);
  const seg = order.map(o => { const x = R.outcomes[o]; return `<button class="dx-seg${R.lean === o ? ' pick' : ''}" style="--c:${OC[o]};--w:${Math.max(x.proj, 0.06).toFixed(3)}" data-why="${o}" aria-pressed="${whyTab === o}" aria-label="${esc(x.label)}: ${pc(x.proj)} of the decode, beats ${pc(x.pct)} of random">
      <b class="num" data-count="${x.proj.toFixed(4)}" data-ck="oc-${o}">${pc(x.proj)}</b></button>`; }).join('');
  const leg = order.map(o => { const x = R.outcomes[o]; return `<span class="dx-lg" style="--c:${OC[o]}"><i></i><span>${esc(x.label)}</span><small>beats ${pc(x.pct)} of random</small></span>`; }).join('');
  return `<div class="dx-verdict">
    <div class="h-stat dx-pick"><span class="dx-k">Pick</span><b style="color:${lead ? OC[R.lean] : 'var(--ink)'}">${esc((lead || top).label)}</b>${flags ? `<div class="dx-flags">${flags}</div>` : ''}</div>
    <div class="dx-bar" role="group" aria-label="Share of the decode">${seg}</div>
    <div class="dx-legend">${leg}</div>
    <dl class="dx-stats">
      <div class="h-stat"><dt>Score</dt><dd class="num">${R.scorePick ? esc(R.scorePick.label) : '–'}</dd></div>
      ${c.stat ? `<div class="h-stat"><dt>Scorer</dt><dd>${sp ? `<a href="#players">${esc(sp.name)}</a>` : '–'}${solid.length ? `<small>Also solid: ${solid.map(x => esc(x.name)).join(', ')}</small>` : ''}</dd></div>` : ''}
    </dl>
  </div>`;
}

/* ---------- past seasons: how games in the same situation went ---------- */
function labSit(f) { const sg = argmax(f.outs, o => f.b[o]); return { side: f.top, sg, split: !!sg && sg !== f.top, lean: !!f.lean }; }
function labRate(list, pick) { let n = 0, k = 0, mu = 0; for (const f of list) { const o = pick(f); if (!o) continue; n++; k += o === f.res; mu += 1 / f.outs.length; } return { n, k, mu }; }
let dxOff = { key: '', X: null };
function dxOfficialX(R) {
  // the seasons were decoded with the default settings, so the situation is read from the same decode
  if (typeof missNarrow !== 'function' || !missNarrow().length) return R;
  const g = S.game, key = JSON.stringify([g.date, g.home?.name, g.away?.name, g.people?.length, g.records?.length]);
  if (dxOff.key !== key) { try { dxOff = { key, X: GE.analyze(g, officialSettings(g, 300, [])) }; } catch (e) { dxOff = { key, X: R }; } }
  return dxOff.X?.outs ? dxOff.X : R;
}
function dxRow(label, r, extra = '') {
  if (!r.n) return '';
  const p = r.k / r.n, gs = r.mu / r.n, d = Math.round((p - gs) * 100), cls = d >= 2 ? 'up' : d <= -2 ? 'dn' : 'eq';
  return `<li class="ps-row ${cls}"><span class="ps-l">${label}${extra}</span><b class="ps-v num">${Math.round(p * 100)}%</b>
    <span class="ps-m" aria-hidden="true"><i style="width:${(p * 100).toFixed(1)}%"></i><u style="left:${(gs * 100).toFixed(1)}%"></u></span>
    <span class="ps-d num">${d > 0 ? '+' : d < 0 ? '−' : '±'}${Math.abs(d)} <small>vs guessing</small></span><span class="ps-n num" title="past games">${r.n.toLocaleString()}${r.n < 40 ? ' · few' : ''}</span></li>`;
}
function dxPastHTML(R) {
  const sport = S.game.sport;
  if (!LAB.idx) { labLoad(); return `<aside class="dx-past"><div class="ps-h">Similar past games</div><div class="skel" aria-hidden="true"><i></i><i></i></div></aside>`; }
  const files = LAB.idx.filter(x => x.sport === sport && LAB.files[x.lab]);
  if (!files.length) return '';
  const feats = files.flatMap(x => LAB.files[x.lab].feats).filter(f => f.res);
  const X = dxOfficialX(R), me = labSit(labFromX(X)), lbl = o => X.outcomes[o]?.label || o;
  // similar = same pick side, strongest link agreeing or not, clear lean or not
  const same = feats.filter(f => { const s = labSit(f); return s.side === me.side && s.split === me.split && s.lean === me.lean; });
  const top = labRate(same, f => f.top), lk = me.split ? labRate(same, f => labSit(f).sg) : null;
  if (!top.n) return `<aside class="dx-past"><div class="ps-h">Similar past games</div><p class="ps-none">None yet</p></aside>`;
  const p = r => Math.round(r.k / r.n * 100), best = lk && p(lk) > p(top) ? 'link' : 'top';
  const row = (o, r, tag, on) => `<div class="ps-big${on ? ' best' : ''}" style="--c:${OC[o]}"><b class="num">${p(r)}%</b><span><em>${esc(lbl(o))}</em><small>${tag}</small></span></div>`;
  return `<aside class="dx-past" aria-label="Similar past games">
    <div class="ps-h">Similar past games<span class="num">${top.n.toLocaleString()} games</span></div>
    ${row(me.side, top, 'decode pick won', best === 'top')}
    ${lk ? row(me.sg, lk, 'strongest link won', best === 'link') : ''}
    ${typeof labMarksHTML === 'function' ? labMarksHTML() : ''}
  </aside>`;
}

/* ---------- links: each result's numbers, strongest first ---------- */
const dxHit = h => esc(cap(h.t)) + (h.chainWith ? `, same span gives ${esc(String(h.chainWith.x.n))}` : '') + (h.chain?.length ? ` <span class="ms-step">${h.chain.map(esc).join(', ')}</span>` : '');
function dxLinksHTML(R) {
  const cols = R.ranked.map(o => {
    const x = R.outcomes[o], ms = mByPts(x.matches).filter(m => mPts(m) > 0);
    const li = m => `<li class="lk"><span class="lk-n num">${nb(m.e.n)}</span><div class="lk-b"><b>${esc(m.e.t)}</b><small>${mHits(m).slice(0, 2).map(dxHit).join('<br>')}</small></div><span class="lk-p num" title="points">${mN(mPts(m))}</span></li>`;
    return `<section class="lk-col" style="--c:${OC[o]}"><header><i></i><b>${esc(x.label)}</b><span class="num">${pc(x.proj)} · ${x.matched} of ${x.total} linked</span></header>
      ${ms.length ? `<ol class="lk-list">${ms.slice(0, 6).map(li).join('')}</ol>${ms.length > 6 ? `<details class="lk-more"><summary>${ms.length - 6} more</summary><ol class="lk-list">${ms.slice(6).map(li).join('')}</ol></details>` : ''}` : '<p class="muted small">No links.</p>'}</section>`;
  }).join('');
  return `<div class="lk-cols">${cols}</div>`;
}
