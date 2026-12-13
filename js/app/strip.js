/* ---------- projection strip (always visible) ---------- */
function renderStrip() {
  const el = $('stripIn');
  if (!ready() || !R || R.error) { el.innerHTML = `<span class="muted">${R?.error ? esc(R.error) : 'Pick a home and away team below, or load a match file, to see the shares here.'}</span>`; return; }
  const hasRec = R.outcomes[R.outs[0]].entries.length;
  if (!hasRec) { el.innerHTML = `<span class="who">${esc(nm('home'))} vs ${esc(nm('away'))}</span><span class="muted">Add at least one record in step 3 to see the shares.</span>`; return; }
  const top = R.outcomes[R.ranked[0]];
  el.innerHTML = `<span class="who">${esc(nm('home'))} vs ${esc(nm('away'))}</span>
    <div class="pbar" aria-hidden="true">${R.outs.map(o => `<span data-w="${(R.outcomes[o].proj * 100).toFixed(1)}" data-wk="strip-${o}" style="background:${OC[o]}"></span>`).join('')}</div>
    <div class="legend">${R.outs.map(o => `<span><i class="dot" style="background:${OC[o]}"></i>${esc(shortLbl(o))} <b data-count="${R.outcomes[o].proj.toFixed(4)}" data-ck="strip-${o}">${pc(R.outcomes[o].proj)}</b></span>`).join('')}</div>
    <span><b>${R.lean ? `Leans: ${esc(top.label)}` : 'No clear lean'}</b>${typeof noClearRead === 'function' && noClearRead() ? ' <span class="ncr" title="' + esc(noClearRead()) + '">⚠ No clear read</span>' : ''}</span>
    <a href="#decode" tabindex="-1"><button>Open decode</button></a>`;
  animateIn(el);
}
