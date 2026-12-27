/* ---------- Today, the game desk: every game of the coming day in one strip, the chosen game below it.
   The chosen game is decoded in the background and kept apart from the loaded match (S.game), so opening Today never
   replaces a match you are working on. Tapping a game in the strip loads it (setup.js pkLoad) and comes back here. ---------- */
const DK = { id: null, g: null, X: null, sig: '', gen: 0, lg: 'all', q: '' };
const dkPreset = id => allPresets().find(p => p.id === id) || null;
const presetOf = g => g && allPresets().find(p => p.game?.date === g.date && p.game.home?.name === g.home?.name && p.game.away?.name === g.away?.name) || null;
// a match's start in your own time; the match date is added when your clock is already on another day
function kickLabel(g) {
  const p = presetOf(g), t = p ? todayKick(p) : NaN; if (isNaN(t)) return [R?.dateLabel || g.date, g.time].filter(Boolean).join(', ');
  const d = new Date(t), iso = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  return `${todayDay(t)}, ${todayTime(t)}${iso !== g.date ? ` (match date ${new Date(g.date + 'T12:00').toLocaleDateString('en-GB', { day: 'numeric', month: 'short' })})` : ''}`;
}
// one colour rule on every match page: gold is the pick; a pass has a leader in plain ink; the other results are slate
function pickInk(X) {
  const st = document.documentElement.style, top = X?.outs && (X.lean || X.ranked[0]); let i = 0;
  for (const o of ['home', 'away', 'draw']) top ? st.setProperty('--' + o, `var(--${o === top ? (X.lean ? 'pick' : 'lead') : i++ ? 'side-2' : 'side-1'})`) : st.removeProperty('--' + o);
}
// the page helpers read S.game and R, so they are pointed at the desk's game while its panel is drawn
function dkWith(f) { const g = S.game, r = R; S.game = DK.g; R = DK.X; try { return f(); } finally { S.game = g; R = r; } }

function dkSelect(id) { DK.id = id; DK.g = DK.X = null; DK.sig = ''; try { history.replaceState(null, '', '#today/' + id); } catch (e) {} }
function dkTake(id, g, X) { DK.id = id; DK.g = g; DK.X = X; DK.sig = mySig(); DK.gen++; } // the loaded match's decode, straight from pkLoad
function dkDecode() {
  const p = dkPreset(DK.id), sig = mySig(); if (!p || (DK.X && DK.sig === sig) || DK.busy === DK.id + sig) return;
  const own = presetOf(S.game); if (own?.id === DK.id && R?.outs && !dirty) return dkTake(DK.id, S.game, R);
  const n = ++DK.gen, { g, st } = myPrep(p); DK.busy = DK.id + sig;
  analyzeAsync(g, st).then(X => { DK.busy = ''; if (n !== DK.gen) return dkDecode(); DK.g = g; DK.X = lockR(X, g); DK.sig = sig; dkPaint(); }, () => { DK.busy = ''; });
}
// hand the desk's game to the match pages without decoding it again
function dkOpenMatch(hash) {
  if (!DK.X) return; if (S.game !== DK.g) { S.game = DK.g; R = DK.X; whyTab = null; setOpen = null; applyTheme(); persist(); }
  location.hash = hash;
}

/* ---- the strip ---- */
function dkResult(x) { // the score of a started game: live from ESPN, else the saved result
  const L = LIVE[x.p.id]; if (L && L.state !== 'pre') return { hs: L.hs, as: L.as, fin: L.state === 'post', txt: L.detail || (L.state === 'post' ? 'Final' : 'Live') };
  const r = (typeof TRACK_RESULTS !== 'undefined' ? TRACK_RESULTS : []).find(q => q.id === x.p.id); return r ? { hs: r.h, as: r.a, fin: true, txt: 'Final' } : null;
}
const dkWon = (r, F) => { const w = r.hs > r.as ? 'home' : r.as > r.hs ? 'away' : 'draw'; return w === 'draw' && !F.outs.includes('draw') ? null : w; };
function dkGame(x) {
  const g = x.p.game, sp = g.sport || 'epl', pk = todayPick(x), r = dkResult(x), on = x.p.id === DK.id, pass = pk && mixedOf(pk.F);
  const row = (t, s) => `<span class="dk-t">${todayLogo(sp, t, 'dk-lg')}<span>${esc(t)}</span>${r ? `<b class="num">${s}</b>` : ''}</span>`;
  const won = r?.fin && pk ? dkWon(r, pk.F) : null, when = r ? r.txt : x.t <= Date.now() ? 'Started' : `${todayDay(x.t) === 'Today' ? '' : todayDay(x.t) + ' '}${todayTime(x.t)}`;
  const say = !pk ? '' : won && !pass ? (won === pk.top ? '<b class="ok">Right</b>' : '<b class="no">Missed</b>') : pass ? 'Pass' : `<b>${Math.round(pk.share * 100)}%</b>`;
  return `<button type="button" class="dk-g" data-today="${esc(x.p.id)}" aria-pressed="${on}">${row(g.home?.name || g.home, r?.hs)}${row(g.away?.name || g.away, r?.as)}
    <span class="dk-f"><span class="${r && !r.fin ? 'dk-on' : ''}">${esc(when)}</span><span>${say}</span></span></button>`;
}
function dkStrip(list) {
  const el = $('dkStrip'); if (!el) return; const sps = [...new Set(list.map(x => x.p.game.sport || 'epl'))]; if (!sps.includes(DK.lg)) DK.lg = 'all';
  const left = el.scrollLeft, had = el.childElementCount, L = DK.lg === 'all' ? list : list.filter(x => (x.p.game.sport || 'epl') === DK.lg);
  $('dkLg').innerHTML = sps.length > 1 ? [['all', 'All'], ...sps.map(s => [s, SPORTS[s]?.label || s])].map(([k, l]) => `<button type="button" data-dk-lg="${k}" aria-pressed="${k === DK.lg}">${esc(l)}</button>`).join('') : '';
  el.innerHTML = L.length ? L.map(dkGame).join('') : '<p class="muted">No games in the next day and a half.</p>';
  if (had) el.scrollLeft = left; else { const on = el.querySelector('[aria-pressed=true]'); if (on) el.scrollLeft = on.offsetLeft - (el.clientWidth - on.offsetWidth) / 2; }
}

/* ---- the chosen game ---- */
const dkNum = m => `<li><span class="num">${nb(m.e.n)}</span><div>${esc(m.e.t)}${mHits(m)[0] ? `<small>${dxHit(mHits(m)[0])}</small>` : ''}</div></li>`;
const dkLinks = (o, n) => { const seen = new Set(); return mByPts(DK.X.outcomes[o].matches || []).filter(m => mPts(m) > 0 && !seen.has(m.e.t) && seen.add(m.e.t)).slice(0, n).map(dkNum).join(''); };
function dkMain() {
  const el = $('dkMain'), p = dkPreset(DK.id); if (!el) return; if (!p) { el.innerHTML = ''; return; }
  const g = p.game, sp = g.sport || 'epl', x = { p, t: todayKick(p), F: typeof OFFICIAL === 'object' ? OFFICIAL[p.id] : null }, X = DK.X, pk = todayPick(x), r = dkResult(x);
  const outs = X?.outs || pk?.F.outs || ['home', 'away'], proj = o => site?.by === 'model' ? (o === site.top ? site.share : 1 - site.share) : X ? X.outcomes[o].proj : pk?.F.proj[o], site = X ? sitePick(p, spGem(X)) : pk?.site, top = site ? site.top : X ? X.lean || X.ranked[0] : pk?.top, lean = site ? site.top : X ? X.lean : pk && !mixedOf(pk.F) ? pk.top : null;
  pickInk(X && !site ? X : pk || X ? { outs, lean, ranked: [top] } : null);
  const pct = o => proj(o) == null ? '' : `<b class="num" style="color:var(--${o})">${pc(proj(o))}</b>`;
  const tm = sd => `<div class="dk-tm">${todayLogo(sp, g[sd].name, 'dk-logo')}<div><span>${esc(g[sd].name)}${tiredMark(g, sd)}</span>${pct(sd)}</div></div>`;
  const mid = r ? `<span>${esc(r.txt)}</span><b class="num">${r.hs}–${r.as}</b>` : `<span>${todayDay(x.t)}</span><b class="num">${todayTime(x.t)}</b>`;
  const order = ['home', 'draw', 'away'].filter(o => outs.includes(o)), name = o => o === 'draw' ? 'Draw' : g[o].name;
  const bar = proj('home') == null ? '' : `<div class="dk-bar" role="img" aria-label="${esc(order.map(o => `${name(o)} ${pc(proj(o))}`).join(', '))}">${order.map(o => `<i style="flex:${proj(o)};background:var(--${o})"></i>`).join('')}</div>${outs.includes('draw') ? `<p class="dk-draw">Draw ${pc(proj('draw'))}</p>` : ''}`;
  const won = r?.fin && pk ? dkWon(r, pk.F) : null, over = won && lean ? (won === lean ? '<span class="ok">Right</span>' : '<span class="no">Missed</span>') : '';
  const head = !top ? '' : lean ? `${site?.strong ? 'Strong pick' : 'Pick'}: ${esc(name(lean))} ${over}` : 'Pass';
  const why = site ? spWhy(site, name) : [lean && outs.includes('draw') && lean !== 'draw' && proj('draw') > proj(lean) ? `Close call: the draw has ${pc(proj('draw'))}, but needs a 10-point lead to be the pick.` : X?.tired ? `${X.doubts[0]}.` : X?.doubts?.length && (lean ? `Close call: ${X.doubts[0]}.` : cap(X.doubts.join(', ')) + '.'),
    lean && isFootball(sp) && 'Football picks are on trial: they have not beaten guessing yet.'].filter(Boolean).join(' ');
  const main = `<div class="dk-vs">${tm('home')}<div class="dk-mid">${mid}</div>${tm('away')}</div>${bar}<div class="dk-pick"><h2>${head}</h2>${why ? `<p>${esc(why)}</p>` : ''}</div>`;
  if (!X) { el.innerHTML = `<section class="dk-p">${main}<div class="skel" aria-label="Decoding"><i></i><i></i><i></i></div></section><aside class="dk-p"><div class="skel" aria-hidden="true"><i></i><i></i><i></i></div></aside>`; return; }
  el.innerHTML = dkWith(() => {
    const c = cfg(), s = X.scorerPick, opp = X.ranked.find(o => o !== top), past = X.tired || site?.by === 'model' ? null : dxPastStat(X), sw = !site && (isFootball(sp) || sp === 'nhl') ? swRead(p.id) : null, mn = moneyOn(top);
    const score = X.scorePick && top !== spGem(X).top ? (X.scoresAll || []).find(q => q.o === top) : X.scorePick;
    const kv = [score && ['Predicted score', esc(score.label)], past?.top.n && ['Similar games won', `${pc(past.top.k / past.top.n)} of ${past.top.n.toLocaleString()}`], mn != null && [`Money on ${esc(name(top))}`, mn + '%'],
      sw?.sure && ['Strong winner', `${esc(name(sw.top))}, ${Math.round(sw.share * 100)}%`]].filter(Boolean);
    const L = dkLinks(top, 4), A = opp && dkLinks(opp, 2);
    const side = sd => { const ps = (X.scorers || []).filter(q => q.side === sd).sort((a, b) => b.pct - a.pct).slice(0, 5); return ps.length ? `<div><h2>${esc(g[sd].name)} scorers</h2>${ps.map(q => `<button type="button" class="dk-pl" data-dk-pl="${esc(q.name)}" style="--c:${s === q ? 'var(--pick)' : 'var(--side-1)'}"><span class="num">${esc((DK.g.people || []).find(z => z.name === q.name)?.jersey ?? '')}</span><span>${esc(q.name)}</span><i><u style="width:${Math.round(q.pct * 100)}%"></u></i><span class="num">${Math.round(q.pct * 100)}</span></button>`).join('')}</div>` : ''; };
    const H = side('home'), W = side('away');
    return `<section class="dk-p">${main}${L ? `<h3>${site?.by === 'model' ? 'Codes for' : 'Why'} ${esc(name(top))}${lean ? '' : ' leads'}</h3><ul class="dk-l">${L}</ul><button type="button" class="link" data-dk-go="why">All links</button>` : ''}</section>
      <aside class="dk-p">${c.stat ? `<h3>${sp === 'nba' ? 'Top scorer' : 'Likely scorer'}</h3>${s ? `<button type="button" class="dk-sc" data-dk-pl="${esc(s.name)}">${esc(s.name)}</button><p>${esc(g[s.side]?.name || '')}</p>` : '<p>No clear pick</p>'}` : ''}
        ${kv.length ? `<dl>${kv.map(([k, v]) => `<div><dt>${k}</dt><dd class="num">${v}</dd></div>`).join('')}</dl>` : ''}
        ${A ? `<h3>${site?.by === 'model' ? 'Codes for' : 'For'} ${esc(name(opp))}</h3><ul class="dk-l">${A}</ul>` : ''}
        <button type="button" class="pri dk-cta" data-dk-go="story">Read the full story</button></aside>
      ${H || W ? `<section class="dk-p dk-w">${H}${W}</section>` : ''}`;
  });
}

function renderToday() {
  const el = $('todayBody'); if (!el) return; const { list, all } = todayGames(), now = Date.now();
  if (!$('dkStrip')) el.innerHTML = `<header class="dk-hd"><h1 id="dkDay"></h1><div class="dk-find"><input id="dkQ" type="search" placeholder="Search a team, player or number" aria-label="Search a team, player or number" autocomplete="off"><div id="dkRes" hidden></div></div><a class="btn" href="#setup">Add a match</a></header>
    <div class="dk-lgs" id="dkLg" role="group" aria-label="League"></div><div class="dk-strip" id="dkStrip"></div><div class="dk-main" id="dkMain"></div>
    <details class="more dk-more" id="dkMore"><summary>Today's numbers</summary><div class="more-in" id="dkMoreIn"></div></details>`;
  $('dkDay').textContent = new Date().toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long' });
  const want = decodeURIComponent(location.hash.split('/')[1] || ''), own = presetOf(S.game)?.id;
  if (view === 'today' && want && want !== DK.id && dkPreset(want)) dkSelect(want);
  if (!DK.id || !(list.some(x => x.p.id === DK.id) || dkPreset(DK.id))) { const d = list.find(x => x.p.id === own && x.t > now - 4 * 3600e3) || list.find(x => x.t > now) || list[0] || all[0]; DK.id = d ? d.p.id : null; }
  dkStrip(list); dkMain();
  if ($('dkMore').open) dkMoreFill();
  if (view !== 'today') return;
  dkDecode(); if (DK.X) dkMain();
  liveTick(); myRefresh(list, () => { if (view === 'today') { dkStrip(todayGames().list); if (!DK.X) dkMain(); } });
}
function dkPaint() { if (view === 'today') { dkStrip(todayGames().list); dkMain(); } }
function dkMoreFill() { const { list } = todayGames(); $('dkMoreIn').innerHTML = npHTML() + signsTodayHTML(list) + gmDayHTML(list) || '<p class="muted">Nothing special today.</p>'; npFill(); }

/* ---- search: teams and players of the prepared games, or a number in the chosen game ---- */
function dkFind() {
  const box = $('dkRes'), q = liveFold(DK.q), n = nfNum(DK.q); if (!q && n == null) { box.hidden = true; return; }
  const out = [], now = Date.now(), all = todayGames().all.slice().sort((a, b) => Math.abs(a.t - now) - Math.abs(b.t - now));
  if (n != null && DK.X) out.push(`<button type="button" data-dk-n="${esc(DK.q)}">Find ${n} in this match</button><button type="button" data-num="${n}">Everything about ${n}</button>`);
  else if (q.length > 1) for (const x of all) {
    const g = x.p.game, t = [g.home?.name, g.away?.name].some(s => liveFold(s).includes(q)), who = !t && (g.people || []).find(z => z.name && liveFold(z.name).includes(q)); if (!t && !who) continue;
    out.push(`<button type="button" data-today="${esc(x.p.id)}">${who ? `${esc(who.name)}: ` : ''}${esc(g.home.name)} vs ${esc(g.away.name)}<small>${todayDay(x.t)}</small></button>`); if (out.length > 7) break;
  }
  box.innerHTML = out.join('') || '<p>No team or player found.</p>'; box.hidden = false;
}
document.addEventListener('input', e => { if (e.target.id === 'dkQ') { DK.q = e.target.value.trim(); dkFind(); } });
document.addEventListener('keydown', e => { if (e.target.id !== 'dkQ') return; if (e.key === 'Enter') $('dkRes').querySelector('button')?.click(); if (e.key === 'Escape') $('dkRes').hidden = true; });
document.addEventListener('toggle', e => { if (e.target.id === 'dkMore' && e.target.open) dkMoreFill(); }, true);
document.addEventListener('click', e => {
  const t = e.target, box = $('dkRes'); if (box && !t.closest('.dk-find')) box.hidden = true;
  const lg = t.closest('[data-dk-lg]'); if (lg) { DK.lg = lg.dataset.dkLg; $('dkStrip').scrollLeft = 0; return dkStrip(todayGames().list); }
  const go = t.closest('[data-dk-go]'); if (go) { dTab = go.dataset.dkGo; vDrawn.prediction = null; return dkOpenMatch('decode'); }
  const n = t.closest('[data-dk-n]'); if (n) { nfQ = n.dataset.dkN; vDrawn.prediction = null; box.hidden = true; dkOpenMatch('decode'); return setTimeout(() => $('nfIn')?.scrollIntoView({ block: 'center' }), 60); }
  const pl = t.closest('[data-dk-pl]'); if (pl) { dkOpenMatch('players'); return setTimeout(() => openPlayer(pl.dataset.dkPl), 60); }
  const c = t.closest('[data-today]'); if (!c) return; if (box) box.hidden = true;
  if (c.dataset.today === DK.id && view === 'today') return; // already on the desk
  pkLoad(c.dataset.today);
});
