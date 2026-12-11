/* ---------- after the match: what fitted the real score and scorers ---------- */
function renderAfter() {
  const el = $('afterBox'); if (!el || !R || R.error) return;
  const g = S.game, res = g.result || {}, names = [...new Set([...R.scorers.map(p => p.name), ...(g.people || []).filter(p => p.name && p.role === 'player').map(p => p.name)])];
  const sc = res.scorers || [], has2 = res.home !== '' && res.home != null && res.away !== '' && res.away != null;
  let out = '';
  if (has2 || sc.length) {
    const L = [];
    if (has2) {
      const h = +res.home, a = +res.away, o = h > a ? 'home' : h < a ? 'away' : R.outs.includes('draw') ? 'draw' : null;
      if (o && R.outcomes[o]) { const rk = R.ranked.indexOf(o) + 1; L.push(`<div><b>Result: ${esc(R.outcomes[o].label)}.</b> The app ranked it ${rk} of ${R.ranked.length}${R.lean ? ` (it leaned ${esc(R.outcomes[R.lean].label)})` : ' (no lean)'}. Its share was ${pc(R.outcomes[o].proj)}.</div>`); }
      const all = R.scoresAll || [], i = all.findIndex(x => x.h === h && x.a === a);
      L.push(i >= 0 ? `<div><b>Score ${h}-${a}:</b> ranked ${i + 1} of ${all.length} scores, beating ${pc(all[i].pct)} of random sets.${R.scorePick ? ` The score pick was ${esc(R.scorePick.label)}.` : ''}</div>` : `<div><b>Score ${h}-${a}:</b> outside the scores the app decodes.</div>`);
    }
    for (const n of sc) {
      const i = R.scorers.findIndex(x => x.name === n), p = R.scorers[i];
      if (!p) { L.push(`<div><b>${esc(n)}:</b> not decoded (add his ${esc(cfg().stat || 'goals')} in Setup).</div>`); continue; }
      const [w] = sword(p.z), hit = p.matches.map(m => m.e.t);
      L.push(`<div><b>${esc(n)}:</b> ranked ${i + 1} of ${R.scorers.length} players (${w}, ${p.mix ? `strength ${Math.round(p.pct * 100)}` : `beats ${pc(p.pct)}`}).${hit.length ? ` Numbers that came true and were connected: ${esc(hit.slice(0, 4).join('; '))}.` : ''}${p.findings[0] ? ` Top decode: ${esc(p.findings[0].text)}` : ''}</div>`);
    }
    out = `<div class="small" style="display:grid;gap:8px;margin-top:12px">${L.join('')}</div>`;
  }
  el.innerHTML = `<div class="hd"><div><h2>After the match</h2><div class="sub">Type the final score and who scored. The app shows where they ranked and which numbers fitted. Saved with the match and in your track record.</div></div></div>
    <div class="grid"><label>${esc(nm('home'))}<input type="number" min="0" data-after="home" value="${esc(res.home ?? '')}"></label><label>${esc(nm('away'))}<input type="number" min="0" data-after="away" value="${esc(res.away ?? '')}"></label></div>
    <div class="checks" style="margin-top:10px">${names.map(n => `<label><input type="checkbox" data-scored="${esc(n)}"${sc.includes(n) ? ' checked' : ''}>${esc(n)}</label>`).join('')}</div>${out}`;
}
$('playersBody').addEventListener('change', e => {
  const t = e.target; if (!t.dataset.after && !t.dataset.scored) return;
  const g = S.game, r = g.result = { home: '', away: '', scorers: [], ...(g.result || {}) };
  if (t.dataset.after) r[t.dataset.after] = t.value === '' ? '' : +t.value;
  else r.scorers = t.checked ? [...new Set([...r.scorers, t.dataset.scored])] : r.scorers.filter(x => x !== t.dataset.scored);
  const pk = S.picks.find(p => p.date === g.date && p.home === nm('home') && p.away === nm('away'));
  if (pk && r.home !== '' && r.away !== '') { const h = +r.home, a = +r.away; pk.result = h > a ? 'home' : h < a ? 'away' : pk.outs.includes('draw') ? 'draw' : null; pk.finalScore = `${h}-${a}`; if (pk.scorer) pk.scored = r.scorers.includes(pk.scorer); persist(true); }
  else persist();
  renderAfter();
});
