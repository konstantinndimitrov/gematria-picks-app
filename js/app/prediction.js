/* ---------- prediction ---------- */
const reason = h => `<li>${h.hop === 0 ? '<span class="tag">exact</span>' : `<span class="tag ${h.hop === 1 ? 'l' : 'l2'}">via ${h.hop === 1 ? 'link' : '2 links'}</span>`}${h.chainWith ? '<span class="tag ch">chain</span>' : ''}<b>${esc(h.t)}</b>${h.chain.length ? ' → ' + esc(h.chain.join(' → ')) : ''}${h.chainWith ? ` <span class="muted">(the same span also gives ${h.chainWith.x.n}, ${esc(h.chainWith.fact)})</span>` : ''}</li>`;
const connItem = m => `<div class="conn"><div class="num">${nb(m.e.n)}</div><div><b>${esc(m.e.t)}</b>
  <div class="muted small">${m.sc.hits.length} connection${m.sc.hits.length > 1 ? 's' : ''}${m.str && m.str.k > 1 ? ` from ${m.str.k} different kinds of source` : ''}</div>
  <ul>${m.sc.hits.slice(0, 3).map(reason).join('')}</ul>${m.sc.hits.length > 3 ? `<details><summary>${m.sc.hits.length - 3} more</summary><ul>${m.sc.hits.slice(3).map(reason).join('')}</ul></details>` : ''}</div></div>`;
function emptyMatch(title, text) { return `<div class="card"><div class="empty-state"><h2>${title}</h2><p class="muted">${text}</p><div style="display:flex;gap:8px;flex-wrap:wrap"><button class="pri" data-act="upload">Load a match file</button><a href="#setup" tabindex="-1"><button>Open Setup</button></a></div></div></div>`; }
// result orbit: one arc per result, sized by its share; tap an arc to open it on the connection map
function orbit() {
  const r = 84, C = 2 * Math.PI * r, gap = 4; let acc = 0;
  const arcs = R.outs.map((o, i) => { const x = R.outcomes[o], len = Math.max(0, x.proj * C - gap), a = `<g class="arc${whyTab === o ? ' on' : ''}" data-why="${o}" tabindex="0" role="button" style="--i:${i}" aria-label="${esc(x.label)}: ${pc(x.proj)}"><circle cx="100" cy="100" r="${r}" fill="none" stroke="${OC[o]}" stroke-width="16" stroke-linecap="butt" stroke-dasharray="${len.toFixed(1)} ${C.toFixed(1)}" stroke-dashoffset="${(-acc).toFixed(1)}" transform="rotate(-90 100 100)"/></g>`; acc += x.proj * C; return a; }).join('');
  const top = R.outcomes[R.ranked[0]];
  return `<div class="orbit${arcPicked ? ' picked' : ''}"><svg viewBox="0 0 200 200" aria-hidden="false" role="group" aria-label="Result shares"><g class="rings"><circle cx="100" cy="100" r="62"/><circle cx="100" cy="100" r="98" stroke-dasharray="2 6"/></g>${arcs}</svg>
    <div class="core"><b class="num" style="color:${OC[R.ranked[0]]}">${pc(top.proj)}</b><span>${esc(top.label)}</span><em>beats ${pc(top.pct)}</em></div></div>`;
}
function dotPlot() {
  return `<div class="dplot" role="img" aria-label="How each result beats random number sets: ${R.outs.map(o => `${esc(R.outcomes[o].label)} ${pc(R.outcomes[o].pct)}`).join(', ')}">
    <div class="dlbl">How each result beats random <span class="muted">(50% = chance)</span></div>
    <div class="dtrack"><span class="dmid"></span>${R.outs.map((o, i) => `<span class="ddot" style="left:${(R.outcomes[o].pct * 100).toFixed(1)}%;--c:${OC[o]};--i:${i}" title="${esc(R.outcomes[o].label)}: beats ${pc(R.outcomes[o].pct)}"></span>`).join('')}</div>
    <div class="dscale"><span>0%</span><span>50%</span><span>100%</span></div>
    <ul class="dleg">${R.outs.map(o => `<li><i style="--c:${OC[o]}"></i>${esc(R.outcomes[o].label)} <b class="num">${pc(R.outcomes[o].pct)}</b></li>`).join('')}</ul></div>`;
}
let dTab = 'story', arcPicked = false;
function moveMark(animate = true) {
  const tabs = document.querySelector('#predBody .dtabs'), on = tabs?.querySelector('[aria-selected=true]'), m = tabs?.querySelector('.mark'); if (!on || !m) return;
  // the decode page can be hidden while it renders (under the analysing animation): sizes read 0, so place the pill once it shows
  if (!tabs._ro && window.ResizeObserver) { tabs._ro = new ResizeObserver(() => { if (tabs.offsetWidth) moveMark(false); }); tabs._ro.observe(tabs); }
  if (!on.offsetWidth) return;
  if (!animate) m.style.transition = 'none';
  m.style.width = on.offsetWidth + 'px'; m.style.transform = `translateX(${on.offsetLeft}px)`;
  if (!tabs.style.getPropertyValue('--mx')) tabs.style.setProperty('--mx', on.offsetLeft + on.offsetWidth / 2 + 'px');
  if (tabs.scrollWidth > tabs.clientWidth && (on.offsetLeft < tabs.scrollLeft || on.offsetLeft + on.offsetWidth > tabs.scrollLeft + tabs.clientWidth)) tabs.scrollTo({ left: on.offsetLeft - (tabs.clientWidth - on.offsetWidth) / 2, behavior: animate ? 'smooth' : 'auto' }); // a narrow screen: keep the chosen tab in view
  if (!animate) requestAnimationFrame(() => { m.style.transition = ''; });
}
function setDTab(k) {
  dTab = k; const body = $('predBody');
  body.querySelectorAll('[data-dtab]').forEach(b => b.setAttribute('aria-selected', b.dataset.dtab === k));
  body.querySelectorAll('.pane').forEach(p => { const on = p.dataset.pane === k; p.hidden = !on; if (on && !motionOff()) { p.classList.remove('enter'); void p.offsetWidth; p.classList.add('enter'); } });
  moveMark(); if (k === 'map') { webVB = null; drawWeb(); } if (k === 'mind') drawMind(); if (k === 'scores') animOnce(body.querySelector('.smap'), 'sc'); if (k === 'why') stagger(body, '.pane[data-pane=why] .find'); if (k === 'story') stagger(body, '.story .st-sec');
}
