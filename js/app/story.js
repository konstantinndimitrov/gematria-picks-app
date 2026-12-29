/* ---------- The match page's text: the decode written like a plot, one number after another; the rest is under All links ---------- */
// "Predators's" -> "Predators'"; the ciphers and the dates in brackets stay in All links
const ptPlain = t => cap1(npDates(t)).replace(/s's\b/g, "s'").replace(/^"(.+?)" = (\d+) \([^)]*\)$/, '$1 = $2');
const ptSource = h => [ptPlain(h.t), ...(h.chain || []).map(cap1)];
// "Avalanche (at home) can drop to 12-3 (wins-losses)" -> "Avalanche can drop to 12-3 at home"
const ptLine = t => { const m = /^(.+?) \(([^)]+)\) (.+)$/.exec(t.replace(' (wins-losses)', '')); return !m ? t : m[2] === 'season' ? `${m[1]} ${m[3]}` : /^(at home|on the road|all-time)$/.test(m[2]) ? `${m[1]} ${m[3]} ${m[2]}` : `${m[1]} ${m[3]} (${m[2]})`; };
// a result's best links as short verses: one source, then the lines it lands on. NHL and NBA leave weak sources out (h.src, see analyze.js)
function ptVerses(O, max) {
  const by = new Map();
  for (const m of mByPts(O.matches)) {
    const h = mHits(m)[0]; if (!h || mPts(m) <= 0 || h.src < 1) continue;
    const k = ptSource(h).join('|'), v = by.get(k); if (v) { if (v.to.length < 2) v.to.push(ptLine(m.e.t)); } else if (by.size < max) by.set(k, { from: ptSource(h), to: [ptLine(m.e.t)] });
  }
  return [...by.values()];
}
function storyHTML(R) {
  if (!R || R.error || !R.outs) return '<p class="muted">No decode yet.</p>';
  return `<article class="ptx" id="ptx">${R.ranked.map((o, i) => { const O = R.outcomes[o], V = ptVerses(O, i ? 3 : 5);
    return `<section data-pt="${o}"><h2>${esc(O.label)}</h2>${V.map(v => `<p>${v.from.map(esc).join('<br>')}<br><b>${v.to.map(esc).join('<br>')}</b></p>`).join('') || '<p class="muted">Nothing strong lands here.</p>'}</section>`; }).join('')}</article>`;
}
// open the text, or the full lists under it, from anywhere
function ptGo(what, o) {
  const el = what === 'why' ? $('ptAll') : o ? document.querySelector(`#ptx [data-pt="${o}"]`) : $('ptx'); if (!el) return;
  if (el.tagName === 'DETAILS') el.open = true;
  el.scrollIntoView({ behavior: motionOff() ? 'auto' : 'smooth', block: 'start' });
}
// how many key numbers point to one result only
function keyFlag(R) {
  if (!R?.keyNums) return '';
  const parts = R.outs.filter(o => R.outcomes[o].keys).map(o => `${o === 'draw' ? 'Draw' : nm(o)} ${R.outcomes[o].keys}`);
  return parts.length ? esc(parts.join(', ')) : '';
}
