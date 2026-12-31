/* ---------- players: decoded separately from the match result ---------- */
let selPlayer = null, afterOpen = false;
document.addEventListener('toggle', e => { if (e.target.classList?.contains('after-d')) afterOpen = e.target.open; }, true);
function renderPlayers() {
  const body = $('playersBody'), c = cfg();
  if (!ready() || !R || R.error) { body.innerHTML = emptyMatch('No match loaded', 'Load a match file or pick two teams in Setup. Each player is then decoded on his own.'); return; }
  if (!c.stat) { body.innerHTML = `<div class="card"><div class="empty-state"><h2>No player decode for this sport</h2><p class="muted">This sport has no scoring stat set. Choose one in Setup to decode players.</p></div></div>`; return; }
  const ps = R.scorers;
  if (!ps.length) { body.innerHTML = `<div class="card"><div class="empty-state"><h2>No players yet</h2><p class="muted">Add players with their ${esc(c.stat)} in Setup, step 2. Each one is decoded with his own name, birthday, goal dates and jersey.</p><a href="#setup" tabindex="-1" onclick="setOpen=true;vDrawn.setup=null"><button class="pri">Add players in Setup</button></a></div></div>`; return; }
  if (selPlayer && !ps.some(p => p.name === selPlayer)) selPlayer = null;
  if (!selPlayer && $('pSheet')?.open) { $('pSheet').close(); document.documentElement.classList.remove('ps-lock'); }
  const sp = R.scorerPick, best = sp && playerLinks(sp, npDates).top[0], teaser = best ? `${best.a}: ${best.b.charAt(0).toLowerCase()}${best.b.slice(1)}` : '', shirt = p => g0(p.name)?.jersey, g0 = n => (S.game.people || []).find(x => x.name === n);
  // strength 0-100: records, name links and season goals ranked in this match (or share of random sets beaten, if the mix is off)
  const str = p => `<span class="pc-str"><i><u style="width:${Math.round(p.pct * 100)}%"></u></i><b class="num">${Math.round(p.pct * 100)}</b></span>`;
  const og = oddsGame();
  const card = p => { const open = p.name === selPlayer, j = shirt(p);
    return `<div class="pc${open ? ' open' : ''}${sp === p ? ' pick' : ''}" style="--c:var(--${sp === p ? 'pick' : 'side-1'})">
      <button class="pc-head" data-player="${esc(p.name)}" aria-haspopup="dialog">
        <span class="pc-sh num">${j !== '' && j != null ? esc(j) : '–'}</span>
        <span class="pc-main"><span class="pc-nm">${esc(p.name)}${sp === p ? '<em>Pick</em>' : p.solid ? '<em class="solid">Solid</em>' : p.form === false ? `<em class="cold">${p.gs > 0 ? `No recent ${one(c.stat)}` : `No ${one(c.stat)} this season`}</em>` : ''}</span></span>
        ${og ? `<span class="pc-odds num">${oddsOf(p.name) || '–'}</span>` : ''}${str(p)}<span class="pc-chev" aria-hidden="true"></span></button></div>`; };
  const mt = S.game.meet, mtl = mt && [`${GE.ord(mt[0])} matchup, ${GE.ord(mt[1])} on a ${new Date(GE.pd(S.game.date)).toLocaleDateString('en-GB', { weekday: 'long', timeZone: 'UTC' })}`, ...R.base.filter(b => b.cat === 'lib' && mt.includes(b.n)).map(b => b.t)].join(' · ');
  const team = sd => { const tp = ps.filter(p => p.side === sd); return tp.length ? `<section class="pteam"><header><b>${esc(nm(sd))}</b>${og ? '<span class="pt-odds">Odds</span>' : ''}<span class="pt-str">Strength</span></header>${tp.sort((a, b) => b.pct - a.pct).slice(0, 5).map(card).join('')}${tp.length > 5 ? `<details class="more"><summary>All players</summary><div class="more-in">${tp.slice(5).map(card).join('')}</div></details>` : ''}</section>` : ''; };
  body.innerHTML = `${sp ? `<button class="pbanner" data-player="${esc(sp.name)}" style="--c:var(--pick)"><span class="pb-sh num">#${esc(shirt(sp) ?? '–')}</span><span class="pb-main"><span class="eyebrow">${scorerWord()} pick</span><span class="pb-nm">${esc(sp.name)}</span><span class="pb-top">${esc(teaser)}</span></span></button>` : `<div class="pbanner none"><span class="pb-main"><span class="eyebrow">${scorerWord()} pick</span><span class="pb-nm">No clear pick</span></span></div>`}
    ${mt ? `<p class="small muted" style="margin:12px 2px 0">${esc(mtl)}</p>` : ''}<div class="pcols">${team('home')}${team('away')}</div>
    ${og ? '<p class="small muted" style="margin:12px 2px 0">Odds: DraftKings, to score anytime. They play no part in the decode.</p>' : ''}
    <details class="more after-d"${afterOpen ? ' open' : ''}><summary>Add the final score</summary><div class="more-in" id="afterBox"></div></details>`;
  renderAfter(); if ($('pSheet')?.open) renderPlayerDetail(); animateIn(body); stagger(body, '.pc');
}
