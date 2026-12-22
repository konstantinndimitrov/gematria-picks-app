/* ---------- tracker ---------- */
$('hist').addEventListener('change', e => { const t = e.target; if (!t.dataset.final) return; const p = S.picks.find(x => x.id === t.dataset.final); if (p) { p.finalScore = t.value.trim(); persist(true); renderTracker(); } });
$('hist').addEventListener('click', e => {
  const b = e.target.closest('[data-pick]'); if (!b) return;
  const p = S.picks.find(x => x.id === b.dataset.pick); if (!p) return;
  const r = b.dataset.r;
  if (r === 'del') S.picks = S.picks.filter(x => x !== p);
  else if (r === 'yes' || r === 'no') p.scored = p.scored === (r === 'yes') ? null : r === 'yes';
  else p.result = p.result === r ? null : r;
  persist(true); renderTracker(); run();
});
let trSport = null; // the Track record's sport filter: null follows the sport chosen in the sidebar
const pickSport = p => sectionOf(p.sport || 'epl'); // every football league counts under Football
function renderTracker() {
  calibrate();
  const ALL = S.picks, counts = {}; ALL.forEach(p => { const k = pickSport(p); counts[k] = (counts[k] || 0) + 1; });
  const sports = Object.keys(SECTIONS).filter(k => counts[k]);
  let sel = trSport ?? (counts[sectionOf(curSport())] ? sectionOf(curSport()) : 'all'); if (sel !== 'all' && !counts[sel]) sel = 'all';
  const PK = sel === 'all' ? ALL : ALL.filter(p => pickSport(p) === sel);
  const sw = $('trSport'); if (sw) sw.innerHTML = sports.length > 1 ? [['all', 'All sports', ALL.length], ...sports.map(k => [k, SECTIONS[k], counts[k]])].map(([k, l, n]) => `<button type="button" role="tab" data-tr-sport="${k}" aria-selected="${sel === k}">${esc(l)} <span class="num">${n}</span></button>`).join('') : '';
  LW = ruleWeightsOf(learn()); // the weights in use: every sport together
  const st = learn(sel === 'all' ? undefined : PK), conf = S.set.ruleConf !== false;
  const mr = $('myRec'); if (mr && typeof myRecordHTML === 'function') mr.innerHTML = myRecordHTML(sel);
  const swBox = $('swRec'); if (swBox) swBox.innerHTML = swRecordHTML(sel);
  const done = PK.filter(p => p.result), leaned = done.filter(p => p.lean), hits = leaned.filter(p => p.lean === p.result).length;
  const chanceHits = leaned.reduce((t, p) => t + 1 / p.outs.length, 0);
  const sp = PK.filter(p => p.scorer && p.scored != null), sh = sp.filter(p => p.scored).length;
  $('kpis').innerHTML = [[leaned.length ? `${hits} of ${leaned.length}` : '–', leaned.length ? `Picks correct (guessing would get about ${chanceHits.toFixed(1)})` : 'Picks correct'],
    [sp.length ? `${sh} of ${sp.length}` : '–', 'Scorer picks that scored'], (() => { const ss = PK.filter(p => p.scorePick && /^\d+\s*-\s*\d+$/.test(p.finalScore || '')); const hit = ss.filter(p => p.finalScore.replace(/\s/g, '') === p.scorePick).length; return [ss.length ? `${hit} of ${ss.length}` : '–', 'Score picks exactly right']; })(), [PK.length - done.length, 'Waiting for a result'],
    (() => { const cp = PK.filter(p => p.chain && p.result); return [cp.length ? `${cp.filter(p => p.chain === p.result).length} of ${cp.length}` : '–', 'Next-match check right']; })(),
    S.set.tune !== true ? ['Off', 'Percentages come from the decode alone (Settings, Picks, to fit them to your results)'] : [CAL.cal ? 'Tuned' : `${CAL.n} of 15`, CAL.cal ? (CAL.gain > 0.5 ? 'Percentages are tuned to your results' : 'So far connections have barely predicted results, so percentages stay close to even') : 'Results needed before percentages are tuned']]
    .map(([v, l]) => `<div class="kpi"><b>${v}</b><span>${l}</span></div>`).join('');
  const ks = Object.keys(st).sort((a, b) => st[b].n - st[a].n);
  $('bars').innerHTML = ks.length ? ks.map(k => { const c = st[k], r = c.w / c.n; return `<div class="bar"><span>${esc(GE.CATS[k] || k)}</span><div class="tr"><div class="fl" style="width:${(r * 100).toFixed(1)}%"></div><div class="mid" style="left:${(c.base / c.n * 100).toFixed(1)}%"></div></div><span class="vv">${c.w} of ${c.n} · ${!conf ? 'weight ×1.00' : LW[k] ? `weight ×${LW[k].toFixed(2)}` : `needs ${RULE_MIN}`}</span></div>`; }).join('')
    : '<p class="empty">Mark some results and each rule type shows how often it was right. From 20 graded matches a rule type’s record changes its weight.</p>';
  const short3 = { home: 'Home', draw: 'Draw', away: 'Away' };
  $('hist').innerHTML = PK.map(p => `<tr><td style="white-space:nowrap">${esc(p.date)}</td><td>${esc(p.home)} vs ${esc(p.away)}</td><td>${typeof mbSeal === 'function' ? mbSeal(p) : ''}${p.lean ? esc(p.labels[p.lean]) + (p.proj ? ` <span class="muted small">${pc(p.proj[p.lean])}</span>` : '') : '<span class="muted">No pick</span>'}</td><td>${esc(p.scorer || '–')}</td><td style="white-space:nowrap">${esc(p.scorePick || '–')}${p.scorePick ? `<input data-final="${esc(p.id)}" value="${esc(p.finalScore || '')}" placeholder="Final" aria-label="Final score" style="width:72px;min-height:36px;margin-left:6px;padding:4px 6px">` : ''}</td>
    <td class="res">${p.outs.map(o => `<button data-pick="${esc(p.id)}" data-r="${o}" class="${p.result === o ? 'on' : ''}" title="${esc(p.labels[o])}">${short3[o]}</button>`).join('')}</td>
    <td class="res">${p.scorer ? `<button data-pick="${esc(p.id)}" data-r="yes" class="${p.scored === true ? 'on' : ''}">Yes</button><button data-pick="${esc(p.id)}" data-r="no" class="${p.scored === false ? 'on' : ''}">No</button>` : ''}</td>
    <td><button class="link" data-pick="${esc(p.id)}" data-r="del" aria-label="Delete pick">Delete</button></td></tr>`).join('') || '<tr><td colspan="8" class="empty">No picks yet. Save one from the Decode page.</td></tr>';
}
document.addEventListener('click', e => { const b = e.target.closest('[data-tr-sport]'); if (!b) return; trSport = b.dataset.trSport; renderTracker(); });
