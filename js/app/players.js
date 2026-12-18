/* ---------- players: decoded separately from the match result ---------- */
let selPlayer = null;
function renderPlayers() {
  const body = $('playersBody'), c = cfg();
  if (!ready() || !R || R.error) { body.innerHTML = emptyMatch('No match loaded', 'Load a match file or pick two teams in Setup. Each player is then decoded on his own.'); return; }
  if (!c.stat) { body.innerHTML = `<div class="card"><div class="empty-state"><h2>No player decode for this sport</h2><p class="muted">This sport has no scoring stat set. Choose one in Setup to decode players.</p></div></div>`; return; }
  const ps = R.scorers;
  if (!ps.length) { body.innerHTML = `<div class="card"><div class="empty-state"><h2>No players yet</h2><p class="muted">Add players with their ${esc(c.stat)} in Setup, step 2. Each one is decoded with his own name, birthday, goal dates and jersey.</p><a href="#setup" tabindex="-1"><button class="pri">Add players in Setup</button></a></div></div>`; return; }
  if (selPlayer && !ps.some(p => p.name === selPlayer)) selPlayer = null;
  if (!selPlayer && $('pSheet')?.open) { $('pSheet').close(); document.documentElement.classList.remove('ps-lock'); }
  const sp = R.scorerPick, shirt = p => g0(p.name)?.jersey, g0 = n => (S.game.people || []).find(x => x.name === n);
  // strength ring: 0-100, records + name links + season goals ranked in this match (or share of random sets beaten, if the mix is off)
  const ring = (p, big) => { const r = 22, C = 2 * Math.PI * r, L = C * p.pct; return `<svg class="pring${big ? ' big' : ''}" viewBox="0 0 56 56" aria-hidden="true"><circle cx="28" cy="28" r="${r}" fill="none" stroke="var(--line)" stroke-width="5"/><circle class="pr-arc" cx="28" cy="28" r="${r}" fill="none" stroke="var(--c)" stroke-width="5" stroke-linecap="round" stroke-dasharray="${L.toFixed(1)} ${C.toFixed(1)}" transform="rotate(-90 28 28)"/><text x="28" y="32" text-anchor="middle">${Math.round(p.pct * 100)}</text></svg>`; };
  const card = p => { const open = p.name === selPlayer, j = shirt(p);
    return `<div class="pc${open ? ' open' : ''}${sp === p ? ' pick' : ''}" style="--c:${OC[p.side] || 'var(--draw)'}">
      <button class="pc-head" data-player="${esc(p.name)}" aria-haspopup="dialog">
        <span class="pc-sh num">${j !== '' && j != null ? esc(j) : '–'}</span>
        <span class="pc-main"><span class="pc-nm">${esc(p.name)}${sp === p ? '<em>Pick</em>' : p.solid ? '<em class="solid">Solid</em>' : p.form === false ? `<em class="cold">${p.gs > 0 ? `No goal in ${p.drought} days` : 'No goal this season'}</em>` : ''}</span><span class="pc-top">${esc(pTeaser(p.findings[0]?.text) || 'No connection yet')}</span></span>
        ${ring(p)}<span class="pc-chev" aria-hidden="true"></span></button></div>`; };
  const team = sd => { const tp = ps.filter(p => p.side === sd); return tp.length ? `<section class="pteam" style="--c:${OC[sd]}"><header><b>${esc(nm(sd))}</b><span>${tp.length} player${tp.length === 1 ? '' : 's'}</span></header>${tp.sort((a, b) => b.pct - a.pct).map(card).join('')}</section>` : ''; };
  body.innerHTML = `${sp ? `<button class="pbanner" data-player="${esc(sp.name)}" style="--c:${OC[sp.side] || 'var(--draw)'}"><span class="pb-sh num">#${esc(shirt(sp) ?? '–')}</span><span class="pb-main"><span class="eyebrow">Scorer pick</span><span class="pb-nm">${esc(sp.name)}</span><span class="pb-top">${esc(pTeaser(sp.findings[0]?.text) || '')}</span></span>${ring(sp, true)}</button>` : `<div class="pbanner none"><span class="pb-main"><span class="eyebrow">Scorer pick</span><span class="pb-nm">No clear pick</span></span></div>`}
    ${(() => { const so = ps.filter(p => p.solid); return so.length ? `<div class="psolid"><span class="eyebrow">Solid players</span><div class="psolid-row">${so.map(p => `<button data-player="${esc(p.name)}" style="--c:${OC[p.side] || 'var(--draw)'}"><b>${esc(p.name)}</b><span>${esc(nm(p.side))} · ${Math.round(p.pct * 100)}</span></button>`).join('')}</div><p class="psub">Solid = stands clearly above this match's other players (1.5 or more standard deviations above the average strength), at most 3. The scorer pick is the top one.</p></div>` : `<div class="psolid none"><span class="eyebrow">Solid players</span><p class="psub">No player stands clearly above the rest in this match.</p></div>`; })()}
    <div class="pcols">${team('home')}${team('away')}</div>
    <div class="card" id="afterBox"></div>`;
  renderAfter(); if ($('pSheet')?.open) renderPlayerDetail(); animateIn(body); stagger(body, '.pc');
}
