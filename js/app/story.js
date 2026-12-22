/* ---------- Story: the decode written up as an article (key number first, then themed sections, one exact calculation per line) ---------- */
const ST_THEMES = [
  ['Skull & Bones', h => /skull|bones|yale|russell|crossbones/i.test(h.t)],
  ['The Jesuits & the Papacy', h => h.cat === 'ev_pap' || /jesuit|loyola|ignatius|pope|vatican|papal|pontiff|catholic|society of jesus/i.test(h.t)],
  ['9/11', h => h.cat === 'ev_s911' || /9\/11|world trade|wtc|twin towers/i.test(h.t)],
  ['Secret societies', h => h.cat === 'ev_soc' || /freemason|illuminati|templar|scottish rite|mason/i.test(h.t)],
  ['Eclipses & the Moon', h => h.cat === 'ev_ecl' || h.cat === 'ev_moon' || h.cat === 'sky'],
  ['The date', h => ['datec', 'num', 'doy'].includes(h.cat)],
  ['The players', h => ['name', 'bday', 'pmile', 'drought', 'count', 'age', 'jersey'].includes(h.cat)],
  ['The clubs', h => ['team', 'teamdate', 'club', 'season', 'ann'].includes(h.cat)],
  ['History & events', h => /^ev_/.test(h.cat) || ['lib', 'phrase', 'custom', 'venue'].includes(h.cat)]
];
const stTheme = h => (ST_THEMES.find(([, f]) => f(h)) || ['Other notes'])[0];
const stN = n => `<button type="button" class="st-n" data-num="${+n}">${+n}</button>`;
const stLine = h => cap1(h.hop ? `${h.t}, and ${h.chain.join(' → ')}` : h.t);

const stMore = (L, html) => L.length ? `<details class="st-more"><summary>${L.length} more</summary>${html(L)}</details>` : '';
function storyHTML(R) {
  if (!R || R.error || !R.outs) return '<p class="muted">No decode yet.</p>';
  const pick = R.lean || R.ranked[0], P = R.outcomes[pick], others = R.outs.filter(o => o !== pick);
  const keys = (R.keyNums || []).filter(k => k.outs.includes(pick) || k.feeds.some(f => !f.rec && f.o === pick));
  const own = keys.filter(k => k.outs.length === 1 && k.outs[0] === pick);
  const lead = own[0] || keys[0] || null, top = P.matches[0];
  const head = lead ? `${P.label}: the ${lead.n} code` : top ? `${P.label}: ${top.e.n} on the board` : P.label;
  const leadFeed = lead ? (lead.feeds.find(f => f.rec && f.o === pick) || lead.feeds.find(f => f.o === pick) || lead.feeds[0]) : null;
  const dek = lead ? `${lead.n} is reached ${lead.kinds.length} ways (${lead.kinds.join(', ').toLowerCase()}) and lands on "${leadFeed.t}".`
    : top ? `The strongest link lands on "${top.e.t}".` : '';
  const keyBlock = k => {
    const fd = k.feeds.filter(f => f.o === pick && f !== leadFeed).slice(0, 3), src = x => `<li><em>${esc(x.kind)}</em>${esc(cap1(x.hop ? `${x.t} (${x.chain.join(' → ')})` : x.t))}</li>`;
    return `<div class="st-key"><div class="st-kn">${stN(k.n)}<span>${k.kinds.length} kinds</span></div><div class="st-kb">
      <ul>${k.srcs.slice(0, 4).map(src).join('')}</ul>${stMore(k.srcs.slice(4, 12), L => `<ul>${L.map(src).join('')}</ul>`)}
      ${fd.length ? `<p class="st-feed">${fd.map(f => `→ ${esc(f.t)}`).join('<br>')}</p>` : ''}</div></div>`;
  };
  // themed sections from the pick's links, strongest first
  const seen = new Set(), sec = new Map();
  for (const m of P.matches) for (const h of m.sc.hits) {
    const line = stLine(h), k = line + '|' + m.e.t; if (seen.has(k)) continue; seen.add(k);
    const th = stTheme(h); if (!sec.has(th)) sec.set(th, { w: 0, rows: [] });
    const x = sec.get(th); x.w += h.wt * (m.e.share ?? 1); x.rows.push({ n: m.e.n, line, rec: m.e.t, w: h.wt * (m.str?.conv || 1) * (m.e.share ?? 1) });
  }
  const order = [...sec.entries()].sort((a, b) => b[1].w - a[1].w), main = order.slice(0, 3), late = order.slice(3, 5), rest = order.slice(5).flatMap(([, x]) => x.rows);
  const list = L => `<ul class="st-rows">${L.map(r => `<li>${stN(r.n)}<div><p>${esc(r.line)}</p><small>→ ${esc(r.rec)}</small></div></li>`).join('')}</ul>`;
  // three rows, each landing on a different result line; nine more open on a click (Links has them all)
  const rows = L => { const s = L.sort((a, b) => b.w - a.w), had = new Set(), first = s.filter(r => { const k = r.n + '|' + r.rec; if (had.has(k)) return false; had.add(k); return true; }).slice(0, 3); return list(first) + stMore(s.filter(r => !first.includes(r)).slice(0, 9), list); };
  const sect = ([t, x]) => `<section class="st-sec"><h3>${esc(t)}</h3>${rows(x.rows)}</section>`;
  const other = others.map(o => { const O = R.outcomes[o], k = (R.keyNums || []).find(x => x.outs.length === 1 && x.outs[0] === o), m = O.matches[0];
    return `<li><b style="color:${OC[o]}">${esc(O.label)}</b> · ${k ? `key number ${stN(k.n)} (${k.kinds.length} kinds)` : 'no key number'}${m ? ` · strongest: ${esc(m.e.t)}` : ''}</li>`; }).join('');
  return `<article class="story" style="--c:${OC[pick]}">
    <header class="st-h"><h2>${esc(head)}</h2>${dek ? `<p class="st-dek">${esc(dek)}</p>` : ''}</header>
    ${own.length || keys.length ? `<section class="st-sec"><h3>Key numbers</h3>${(own.length ? own : keys).slice(0, 3).map(keyBlock).join('')}</section>` : ''}
    ${main.map(sect).join('')}
    ${late.length || rest.length ? `<details class="st-more st-late"><summary>More themes</summary>${late.map(sect).join('')}${rest.length ? sect(['Other notes', { rows: rest }]) : ''}</details>` : ''}
    ${other ? `<section class="st-sec st-oth"><h3>The other side</h3><ul>${other}</ul></section>` : ''}
  </article>`;
}
// marker under the pick: how many key numbers point to one result only
function keyFlag(R) {
  if (!R?.keyNums) return '';
  const parts = R.outs.filter(o => R.outcomes[o].keys).map(o => `${o === 'draw' ? 'Draw' : nm(o)} ${R.outcomes[o].keys}`);
  return parts.length ? esc(parts.join(', ')) : '';
}
