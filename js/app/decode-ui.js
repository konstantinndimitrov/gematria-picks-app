/* ---------- Decode page pieces: header, verdict, past seasons, links ----------
   Display only. Nothing here changes a share, a pick or a weight. */

const dxLogo = side => { const n = nm(side), u = teamLogo(S.game.sport, n); return u ? `<img class="dx-logo" src="${u}" alt="" decoding="async" onerror="this.remove()">` : ''; };
const ICON = {
  replay: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M8 5.5v13l10.5-6.5z" fill="currentColor"/></svg>',
  copy: '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="8.5" y="8.5" width="11" height="11" rx="2.5" fill="none" stroke="currentColor" stroke-width="1.8"/><path d="M15.5 5.5h-8a2 2 0 0 0-2 2v8" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/></svg>',
  save: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7 4.5h10a1 1 0 0 1 1 1v14l-6-3.6-6 3.6v-14a1 1 0 0 1 1-1z" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"/></svg>'
};

// header: date line, then the two teams side by side, centred
function dxHeadHTML(R, g) {
  const meta = [R.dateLabel, g.time, g.custom?.league || SPORTS[g.sport]?.label].filter(Boolean).map(esc).join(' · ');
  const tm = side => `<span class="dx-tm ${side}">${dxLogo(side)}<span class="dx-nm">${esc(nm(side))}${tiredMark(g, side)}</span></span>`;
  return `<header class="dx-head">${GEO.vesica()}<div class="h-date dx-meta">${meta}</div>
    <h1 class="dx-teams">${tm('home')}<span class="dx-vs">vs</span>${tm('away')}</h1></header>`;
}

// verdict: the pick and one bar split by share
function dxVerdictHTML(R, c) {
  const top = R.outcomes[R.ranked[0]], lead = R.lean ? R.outcomes[R.lean] : null, sp = R.scorerPick, ncr = noClearRead();
  // one short mark at most; the reasons and the other checks are under More
  const flags = !lead ? '<span class="dx-flag mixed">Pass</span>' : ncr ? '<span class="dx-flag warn ncr">No clear read</span>' : '';
  const order = R.outs.slice().sort((a, b) => ({ home: 0, draw: 1, away: 2 })[a] - ({ home: 0, draw: 1, away: 2 })[b]);
  const seg = order.map(o => { const x = R.outcomes[o]; return `<button class="dx-seg${R.lean === o ? ' pick' : ''}" style="--c:${OC[o]};--w:${Math.max(x.proj, 0.06).toFixed(3)}" data-why="${o}" aria-pressed="${whyTab === o}" aria-label="${esc(x.label)}: ${pc(x.proj)}">
      <b class="num" data-count="${x.proj.toFixed(4)}" data-ck="oc-${o}">${pc(x.proj)}</b></button>`; }).join('');
  const leg = order.map(o => `<span class="dx-lg" style="--c:${OC[o]}"><i></i>${esc(R.outcomes[o].label)}</span>`).join('');
  return `<div class="dx-verdict">
    <div class="h-stat dx-pick"><span class="dx-k">${lead ? GEO.yantra(OC[R.lean]) : ''}${lead ? 'Pick' : 'Closest'}</span><b style="color:${lead ? OC[R.lean] : 'var(--ink)'}">${esc((lead || top).label)}</b>${flags ? `<div class="dx-flags">${flags}</div>` : ''}</div>
    <div class="dx-bar" role="group" aria-label="Share of the decode">${seg}</div>
    <div class="dx-legend">${leg}</div>
  </div>`;
}
/* ---------- Why this pick: the two strongest links. The full lists stay in the tabs below. Static: no motion near the pick. ---------- */
function dxWhyHTML(R) {
  const o = R.lean || R.ranked[0], x = R.outcomes[o];
  const ms = mByPts(x.matches || []).filter(m => mPts(m) > 0).slice(0, 2); if (!ms.length) return '';
  const line = m => { const h = mHits(m)[0]; return `<li><span class="dw-n num">${nb(m.e.n)}</span><span><b>${esc(m.e.t)}</b>${h ? `<small>${dxHit(h)}</small>` : ''}</span></li>`; };
  return `<section class="dx-why" aria-label="Why this pick"><h3>Why ${R.lean ? 'this pick' : `${esc(x.label)} leads`}</h3><ol>${ms.map(line).join('')}</ol><button type="button" class="dw-more" data-dtab-go="why">All links →</button></section>`;
}
/* ---------- Checks on the pick (More tab): why it is a pass, how far ahead, weighted totals, ciphers, swaps, key numbers ---------- */
function dxChecks(R) {
  const top = R.outcomes[R.ranked[0]], x = R.outcomes[R.lean || R.ranked[0]], nx = R.outcomes[R.outs.length > 1 ? R.ranked.find(k => R.outcomes[k] !== x) : R.ranked[0]], ncr = noClearRead(), out = [], add = (k, v) => out.push([k, v]);
  if (!R.lean) add('Pass', esc((R.passWhy || []).join(', ') || 'too close'));
  if (!R.lean && R.outcomes.draw && R.outcomes.draw.proj > top.proj) add('Draw', `needs a ${S.set.drawGap ?? 10}-point lead`);
  if (ncr && R.lean) add('No clear read', `${esc(ncr)}. The pick itself is unchanged`);
  if (nx && nx !== x) add('Numbers linked', `${esc(x.label)} ${x.matched} of ${x.total}, ${esc(nx.label)} ${nx.matched} of ${nx.total}`);
  if (top.lift > 0) {
    const pct = v => { const d = Math.round((v - 1) * 100); return `${d > 0 ? '+' : d < 0 ? '−' : ''}${Math.abs(d)}%`; };
    add('Weighted totals against chance', R.ranked.map(o => { const y = R.outcomes[o]; return `${esc(y.label.replace(/ win$/, ''))} ${Math.round(y.wsum)} (${pct(y.lift)})`; }).join(', '));
    if (top.confluence) add('Two ciphers', `${esc(top.confluence.a)} and ${esc(top.confluence.b)}`);
  }
  for (const [k, v] of dxSwapFlags(R)) add(k, v);
  const keys = keyFlag(R); if (keys) add('Key numbers', keys);
  if (typeof missNarrow === 'function' && missNarrow().length) add('Settings', 'yours are narrower than the official decode');
  return out;
}
const dxChecksHTML = L => `<dl class="dx-checks">${L.map(([k, v]) => `<div><dt>${k}</dt><dd>${v}</dd></div>`).join('')}</dl>`;
/* ---------- Swap check: two markers, never change the shares ----------
   Flip: the decode's top result is also the side with 60%+ of the public money, so the other side is marked.
   Name swap: the decode re-read with each team's names credited to the other picks the other result. */
const SWAP_MONEY = 60;
let dxSw = { R: null, X: null };
function dxSplit(g) {
  if (typeof SPLITS === 'undefined') return null;
  const p = PRESETS.find(p => p.game?.date === g.date && p.game?.home?.name === g.home?.name && p.game?.away?.name === g.away?.name);
  return p && SPLITS[p.id] || null;
}
function dxSwapFlags(R) {
  const g = S.game, out = [], top = R.ranked[0];
  if (!R.outs || R.outs.includes('draw')) return out;
  const sp = dxSplit(g), oth = top === 'home' ? 'away' : 'home';
  if (sp) { const m = sp.money[top === 'home' ? 0 : 1]; if (m >= SWAP_MONEY) out.push(['Flip', `to ${esc(nm(oth))}: ${m}% of money is on ${esc(nm(top))}`]); }
  if (dxSw.R !== R) { let X = null; try { X = GE.analyze(g, { ...engineSettings(), nameSwap: true, trials: 150 }); } catch (e) {} dxSw = { R, X }; }
  const X = dxSw.X;
  if (X?.ranked && X.ranked[0] !== top) out.push(['Name swap', `to ${esc(nm(X.ranked[0]))} ${pc(X.outcomes[X.ranked[0]].proj)}`]);
  return out;
}
// right column, under similar past games: score and scorer
function dxScoreHTML(R, c) {
  const sp = R.scorerPick, solid = (R.scorers || []).filter(x => x.solid && x !== sp);
  return `<dl class="dx-stats">
    <div class="h-stat"><dt>Score</dt><dd class="num">${R.scorePick ? esc(R.scorePick.label) : '–'}</dd></div>
    ${c.stat ? `<div class="h-stat"><dt>Scorer</dt><dd>${sp ? `<a href="#players" style="color:${OC[sp.side] || 'var(--ink)'}">${esc(sp.name)}</a>` : '–'}</dd>${solid.length ? `<small>Also solid: ${solid.map(x => esc(x.name)).join(', ')}</small>` : ''}</div>` : ''}
    ${swDecodeHTML(R, S.game)}
  </dl>`;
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
  const X = R, me = labSit(labFromX(X)), lbl = o => X.outcomes[o]?.label || o;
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
let DX_LK = {};
function dxLinksHTML(R) {
  DX_LK = {};
  const cols = R.ranked.map(o => {
    const x = R.outcomes[o], ms = mByPts(x.matches).filter(m => mPts(m) > 0); DX_LK[o] = ms;
    const li = (m, i) => `<li class="lk" data-o="${o}" data-mi="${i}" tabindex="0" role="button" aria-expanded="false" aria-label="Trace ${esc(m.e.t)}"><span class="lk-n num">${nb(m.e.n)}</span><div class="lk-b"><b>${esc(m.e.t)}</b><small>${mHits(m).slice(0, 2).map(dxHit).join('<br>')}</small></div><span class="lk-p num" title="points">${mN(mPts(m))}</span></li>`;
    return `<section class="lk-col" style="--c:${OC[o]}"><header><i></i><b>${esc(x.label)}</b><span class="num">${pc(x.proj)} · ${x.matched} of ${x.total} linked</span></header>
      ${ms.length ? `<ol class="lk-list">${ms.slice(0, 6).map((m, i) => li(m, i)).join('')}</ol>${ms.length > 6 ? `<details class="lk-more"><summary>${ms.length - 6} more</summary><ol class="lk-list">${ms.slice(6).map((m, i) => li(m, i + 6)).join('')}</ol></details>` : ''}` : '<p class="muted small">No links.</p>'}</section>`;
  }).join('');
  return `<div class="lk-cols">${cols}</div>`;
}

/* ---------- link trace: click a link to replay how it reaches the number ---------- */
function dxTraceHTML(m) {
  const h = mHits(m)[0]; if (!h) return '';
  const st = [], gm = /^"(.+)" = (\d+) \((.+)\)$/.exec(h.t), chain = h.chain || [];
  const chip = (cls, main, sub) => st.push(`<span class="tr-s ${cls}"><b>${main}</b>${sub ? `<small>${sub}</small>` : ''}</span>`);
  if (gm) { chip('w', esc(gm[1]), 'word'); if (chain.length || +gm[2] !== +m.e.n) chip('v num', esc(gm[2]), esc(gm[3])); }
  else chip('t', esc(cap(h.t)), '');
  for (const c of chain) chip('c', esc(c), '');
  chip('n num', esc(String(m.e.n)), gm && !chain.length && +gm[2] === +m.e.n ? esc(gm[3]) : '');
  return `<div class="lk-tr" aria-live="polite">${st.map((x, i) => (i ? `<i class="tr-a" style="--i:${i}" aria-hidden="true"></i>` : '') + x.replace('class="tr-s', `style="--i:${i}" class="tr-s`)).join('')}</div>`;
}
function dxTraceToggle(li) {
  const open = li.getAttribute('aria-expanded') === 'true';
  li.closest('.lk-cols')?.querySelectorAll('.lk[aria-expanded="true"]').forEach(x => { x.setAttribute('aria-expanded', 'false'); x.querySelector('.lk-tr')?.remove(); });
  if (open) return;
  const m = DX_LK[li.dataset.o]?.[+li.dataset.mi]; if (!m) return;
  li.setAttribute('aria-expanded', 'true'); li.insertAdjacentHTML('beforeend', dxTraceHTML(m));
}
document.addEventListener('click', e => { const li = e.target.closest('.lk[data-o]'); if (li && !e.target.closest('a,summary')) dxTraceToggle(li); });
document.addEventListener('keydown', e => { const li = e.target.closest?.('.lk[data-o]'); if (li && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); dxTraceToggle(li); } });
