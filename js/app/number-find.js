/* ---------- Find a number in the loaded match (Decode page) ----------
   Reads only what the decode already holds: each result's numbers, the names and words, the match facts and dates, the players.
   Exact matches only. It never changes the pick. */
let nfQ = '';
const nfNum = q => { const s = String(q).trim().replace(/(?<=\d)[\s,.:/–-]+(?=\d)/g, ''); return /^\d{1,7}$/.test(s) && +s > 0 ? +s : null; }; // 1,457 is 1457 and 14-3 is 143
function nfFind(n) {
  const g = S.game, seen = new Set(), out = [], fresh = t => { const k = String(t).toLowerCase(); return !seen.has(k) && !!seen.add(k); };
  const sec = (h, L) => { L = L.filter(x => fresh(x.t)); if (L.length) out.push({ h, L }); };
  for (const o of R.ranked) sec(`If ${R.outcomes[o].label}`, R.outcomes[o].entries.filter(e => e.n === n).map(e => { const m = R.outcomes[o].matches.find(m => m.e === e || m.e.n === n && m.e.t === e.t), h = m && mHits(m)[0]; return { t: e.t, c: OC[o], s: h ? cap(npDates(h.t)) : '' }; }));
  const W = matchPhrases().flatMap(([p, src]) => onCiphers().filter(([k]) => GE.gem(p, k) === n).map(([k, x]) => ({ src, t: `"${p}" = ${n} (${x.short})` })));
  sec('Teams', W.filter(x => x.src === 'team' || x.src === 'city'));
  sec('Players and coaches', [...(g.people || []).filter(p => p.name).flatMap(p => personNumbers(p, g.sport).filter(x => x.n === n).map(x => ({ t: `${p.name}: ${x.what}` }))),
    ...(g.people || []).filter(p => p.role === 'coach' && g[p.side]).flatMap(p => sgCounts(p, g).filter(x => x.n === n && !personNumbers(p, g.sport).some(y => y.n === n)).map(x => ({ t: `${p.name}: ${x.t}${x.when === 'any' ? '' : x.when === 'win' ? ' (if his team wins)' : ' (if his team loses)'}` }))), ...W.filter(x => x.src === 'player')]);
  sec('Match day and history', R.base.filter(b => b.n === n && b.cat !== 'jersey').map(b => ({ t: cap(npDates(b.t)) })));
  sec('Words', W.filter(x => !['team', 'city', 'player'].includes(x.src)));
  return out;
}
function nfResultHTML() {
  if (!nfQ.trim()) return '';
  const n = nfNum(nfQ); if (n == null) return '<p class="nf-none">Type a whole number, like 33 or 14-3.</p>';
  const F = nfFind(n), li = x => `<li${x.c ? ` style="--c:${x.c}"` : ''}>${esc(x.t)}${x.s ? `<small>${esc(x.s)}</small>` : ''}</li>`;
  return `${F.length ? `<div class="nf-secs">${F.map(({ h, L }) => `<section><h3>${esc(h)}</h3><ul>${L.slice(0, 5).map(li).join('')}</ul>${L.length > 5 ? `<details><summary>Show the rest</summary><ul>${L.slice(5).map(li).join('')}</ul></details>` : ''}</section>`).join('')}</div>` : `<p class="nf-none"><b>${n}</b> is not in this match.</p>`}
    <button type="button" class="link" data-num="${n}">Everything about ${n}</button>`;
}
function nfHTML() {
  return `<section class="nf" role="search"><label for="nfIn">Find a number in this match</label>
    <input id="nfIn" type="search" inputmode="text" autocomplete="off" maxlength="12" placeholder="Number or record" value="${esc(nfQ)}">
    <div id="nfOut" aria-live="polite">${nfResultHTML()}</div></section>`;
}
document.addEventListener('input', e => { if (e.target.id !== 'nfIn') return; nfQ = e.target.value; $('nfOut').innerHTML = nfResultHTML(); });
