/* ---------- Link menu (hidden): Left Shift three times opens it, three times again closes it ----------
   Every link of the open match in one list, filtered by kind (points, record, wins, losses, OT/SO, runs), result, team and
   split, and sorted by strength, number or sources. It only reads the decode; nothing here changes the pick. */
const lmKinds = [['all', 'All'], ['pts', 'Points'], ['rec', 'Record'], ['win', 'Wins'], ['loss', 'Losses'], ['draw', 'Draws'], ['ot', 'OT/SO'], ['run', 'Runs']];
const lmSorts = [['str', 'Strongest'], ['src', 'Most sources'], ['num', 'Number']];
let LM = { kind: 'all', res: 'all', team: 'all', split: 'all', sort: 'str', exact: false, q: '' };
// one row per record number: its kinds, team, split, the results it speaks for and its sources
function lmRows() {
  const rows = new Map(), recs = S.game.records || [];
  for (const o of R.outs) for (const m of R.outcomes[o].matches || []) {
    const pts = mPts(m); if (!(pts > 0)) continue;
    const id = m.e.key + '|' + m.e.t, old = rows.get(id);
    if (old) { old.res.push(o); if (pts > old.pts) { old.pts = pts; old.hits = mHits(m); } continue; }
    const [i, f] = m.e.key.split('|'), run = /^run/.test(i), r = /^\d+$/.test(i) ? recs[+i] : null, ot = f === 'o' || / OT loss/.test(m.e.t);
    const kinds = run ? ['run'] : [({ p: 'pts', w: 'win', l: 'loss', d: 'draw', o: 'ot', c: 'rec', c2: 'rec', c3: 'rec' })[f] || 'rec', ...(ot && f !== 'o' ? ['ot'] : [])];
    rows.set(id, { n: m.e.n, t: m.e.t, pts, hits: mHits(m), res: [o], kinds, team: i === 'same' ? 'both' : m.e.side || 'both', split: run || i === 'same' ? '' : r?.split || 'season' });
  }
  return [...rows.values()];
}
// a typed number must match a whole number (19, not 191); words match anywhere
const lmHas = t => /^\d+$/.test(LM.q) ? new RegExp(`(^|\\D)${LM.q}(\\D|$)`).test(t) : t.toLowerCase().includes(LM.q);
const lmOk = (x, but) => (but === 'kind' || LM.kind === 'all' || x.kinds.includes(LM.kind)) && (but === 'res' || LM.res === 'all' || x.res.includes(LM.res))
  && (but === 'team' || LM.team === 'all' || x.team === LM.team || x.team === 'both') && (but === 'split' || LM.split === 'all' || x.split === LM.split)
  && (!LM.exact || x.hits.some(h => !h.hop)) && (!LM.q || lmHas(String(x.n)) || lmHas(x.t) || x.hits.some(h => lmHas(h.t)));
function lmDraw() {
  const d = $('lkMenu'), all = lmRows(), splits = [...new Set(all.map(x => x.split).filter(Boolean))];
  // a choice kept from another match that this one does not have goes back to All
  if (LM.kind !== 'all' && !all.some(x => x.kinds.includes(LM.kind))) LM.kind = 'all'; if (LM.res !== 'all' && !R.outs.includes(LM.res)) LM.res = 'all'; if (LM.split !== 'all' && !splits.includes(LM.split)) LM.split = 'all';
  const chips = (key, label, list) => { const L = list.map(([v, t]) => [v, t, all.filter(x => lmOk(x, key) && (v === 'all' || (key === 'kind' ? x.kinds.includes(v) : key === 'res' ? x.res.includes(v) : key === 'team' ? x.team === v || x.team === 'both' : x.split === v))).length]);
    return `<div class="lm-f"><span id="lm-${key}">${label}</span><div class="pk-chips" role="group" aria-labelledby="lm-${key}">${L.map(([v, t, n]) => `<button type="button" class="pk-chip" data-lm="${key}" data-v="${esc(v)}" aria-pressed="${LM[key] === v}">${esc(t)} <span>${n}</span></button>`).join('')}</div></div>`; };
  const f = document.activeElement?.closest?.('#lkMenu [data-lm]'), back = f && [f.dataset.lm, f.dataset.v];
  d.querySelector('.lm-top').innerHTML = `<h2>Links</h2><p>${esc(nm('home'))} vs ${esc(nm('away'))}</p>`;
  d.querySelector('.lm-filters').innerHTML = chips('kind', 'Kind', lmKinds.filter(([v]) => v === 'all' || all.some(x => x.kinds.includes(v)))) + chips('res', 'Result', [['all', 'All'], ...R.outs.map(o => [o, R.outcomes[o].label])])
    + chips('team', 'Record of', [['all', 'Both'], ['home', nm('home')], ['away', nm('away')]]) + (splits.length > 1 ? chips('split', 'Where', [['all', 'All'], ...splits.map(s => [s, cap(s)])]) : '')
    + `<div class="lm-f"><span id="lm-sort">Sort</span><div class="pk-chips" role="group" aria-labelledby="lm-sort">${lmSorts.map(([v, t]) => `<button type="button" class="pk-chip" data-lm="sort" data-v="${v}" aria-pressed="${LM.sort === v}">${t}</button>`).join('')}<button type="button" class="pk-chip" data-lm="exact" data-v="1" aria-pressed="${LM.exact}">Exact links only</button></div></div>`;
  if (back) d.querySelector(`[data-lm="${back[0]}"][data-v="${CSS.escape(back[1])}"]`)?.focus({ preventScroll: true });
  lmList(all);
}
function lmList(all = lmRows()) {
  const L = all.filter(x => lmOk(x)).sort((a, b) => (LM.sort === 'num' ? a.n - b.n : LM.sort === 'src' ? b.hits.length - a.hits.length : 0) || b.pts - a.pts);
  const row = x => { let H = LM.exact ? x.hits.filter(h => !h.hop) : x.hits; if (LM.q) H = [...H.filter(h => lmHas(h.t)), ...H.filter(h => !lmHas(h.t))]; // what you searched for comes first
    return `<li style="--c:${x.res.length === 1 ? OC[x.res[0]] : 'var(--accent)'}"><span class="lm-n num">${nb(x.n)}</span><div class="lm-b"><b>${esc(x.t)}</b><em>${x.res.map(o => esc(R.outcomes[o].label)).join(', ')}</em><small>${H.slice(0, 3).map(dxHit).join('<br>')}</small>${H.length > 3 ? `<details><summary>${H.length - 3} more</summary><small>${H.slice(3).map(dxHit).join('<br>')}</small></details>` : ''}</div><span class="lm-p num">${mN(x.pts)}<small>strength</small></span></li>`; };
  $('lkMenu').querySelector('.lm-list').innerHTML = L.length ? L.map(row).join('') : '<li class="lm-none">No links match these filters.</li>';
  $('lkMenu').querySelector('.lm-count').textContent = `${L.length} of ${all.length} links`;
}
function lmToggle() {
  let d = $('lkMenu'); if (d?.open) { d.close(); return; }
  if ($('pSheet')?.open || document.querySelector('dialog[open]')) return;
  if (!R || R.error || !R.outs) { toast('Open a match first'); return; }
  if (!d) {
    d = document.createElement('dialog'); d.id = 'lkMenu'; d.className = 'lm'; d.setAttribute('aria-label', 'Links of this match');
    d.innerHTML = '<header class="lm-hd"><div class="lm-top"></div><button type="button" data-lm-close>Close</button></header><div class="lm-filters"></div><div class="lm-bar"><input type="search" class="lm-q" placeholder="Find a word or number" aria-label="Find a word or number"><span class="lm-count" aria-live="polite"></span></div><ul class="lm-list"></ul>';
    document.body.appendChild(d);
    d.addEventListener('click', e => {
      if (e.target === d || e.target.closest('[data-lm-close]')) { d.close(); return; }
      const b = e.target.closest('[data-lm]'); if (!b) return; const k = b.dataset.lm; if (k === 'exact') LM.exact = !LM.exact; else LM[k] = b.dataset.v; lmDraw(); d.querySelector('.lm-list').scrollTop = 0;
    });
    d.querySelector('.lm-q').addEventListener('input', e => { LM.q = e.target.value.trim().toLowerCase(); lmDraw(); });
    d.addEventListener('cancel', e => { if (!$('drawer').hidden) e.preventDefault(); }); // Esc closes the number drawer first
    d.addEventListener('close', () => { if (d.contains($('drawer'))) { $('drawer').hidden = true; $('drawer').classList.remove('on'); document.body.appendChild($('drawer')); } });
  }
  lmDraw(); d.showModal();
}
// Left Shift pressed and let go three times, each within 0.6 s of the last, with no other key or click in between
{
  let n = 0, last = 0, clean = false;
  addEventListener('keydown', e => { if (e.code !== 'ShiftLeft') { n = 0; clean = false; } else if (!e.repeat) clean = true; }, true);
  addEventListener('pointerdown', () => { n = 0; clean = false; }, true);
  addEventListener('keyup', e => {
    if (e.code !== 'ShiftLeft' || !clean) return; clean = false; const t = performance.now(); n = t - last < 600 ? n + 1 : 1; last = t;
    if (n === 3) { n = 0; lmToggle(); }
  }, true);
}
