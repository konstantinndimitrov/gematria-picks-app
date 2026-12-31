/* ---------- Numbers: how often each number pointed to the real result ----------
   Reads the 7 strongest links of every result in each finished match (missSlim in misses.js). A number counts once per match,
   and only when it stood for one result alone. The decode learns from the same record (numWeights): from NUM_MIN matches a number
   that beats guessing counts more and one that doesn't counts less, pulled towards x1 while its record is short, as rule types are. */
const NUM = { sport: 'all', all: new Set() }, NUM_MIN = 10; // fewer matches than this say nothing yet
// the numbers of one match that stood for one result alone: number -> [that result, its first link]
function numMarks(x) {
  const at = new Map(); if (!x.result || !x.nums) return at;
  for (const o of x.X.outs) for (const [n, t, why] of x.nums[o] || []) { if (!at.has(n)) at.set(n, {}); at.get(n)[o] ||= { t, why }; }
  for (const [n, os] of at) { const k = Object.keys(os); if (k.length === 1) at.set(n, [k[0], os[k[0]]]); else at.delete(n); }
  return at;
}
// what the decode learns from, one row per match: [date, how many results, numbers that hit, numbers that missed] (js/data/number-learn.js, written by tools/build_misses.py)
function numRowsOf(reads) {
  return reads.map(x => { const h = [], m = []; for (const [n, [o]] of numMarks(x)) (o === x.result ? h : m).push(n); return [x.g.date, x.X.outs.length, h.sort((a, b) => a - b), m.sort((a, b) => a - b)]; })
    .filter(r => r[2].length + r[3].length).sort((a, b) => JSON.stringify(a) < JSON.stringify(b) ? -1 : 1);
}
// each number's weight for a match on this date. Only matches at least two days older count: they are all finished before the
// morning build, so the pick saved in the morning and the one on the page learn from the same matches
function numWeights(date) {
  if (typeof NUMBER_LEARN !== 'object' || !date) return null;
  const last = new Date(Date.parse(date + 'T00:00Z') - 2 * 864e5).toISOString().slice(0, 10), st = {};
  for (const [d, k, H, M] of NUMBER_LEARN) if (d <= last) for (const [L, w] of [[H, 1], [M, 0]]) for (const n of L) { const s = st[n] ||= { n: 0, w: 0, base: 0 }; s.n++; s.w += w; s.base += 1 / k; }
  return ruleWeightsOf(st, NUM_MIN);
}
function numStats(reads) {
  const by = new Map();
  for (const x of reads) {
    for (const [n, [o, link]] of numMarks(x)) {
      const s = by.get(n) || by.set(n, { n, w: 0, c: 0, base: 0, L: [] }).get(n), hit = o === x.result;
      s.c++; s.w += hit; s.base += 1 / x.X.outs.length; s.L.push({ hit, g: x.g, score: x.score, ...link });
    }
  }
  return [...by.values()].map(s => ({ ...s, edge: (s.w - s.base) / Math.sqrt(s.c) })); // edge: how far from guessing, for its number of matches
}
function numRow(s) {
  return `<details class="nb"><summary><b>${s.n}</b><div class="tr"><div class="fl" style="width:${(s.w / s.c * 100).toFixed(1)}%"></div><div class="mid" style="left:${(s.base / s.c * 100).toFixed(1)}%"></div></div><span>${s.w} hit, ${s.c - s.w} missed</span></summary>
    ${NUM.w?.[s.n] ? `<p class="nb-w">Its links count ×${NUM.w[s.n].toFixed(2)} in the picks, from its record in all sports.</p>` : ''}<ul class="ms-links">${(NUM.all.has(s.n) ? s.L : s.L.slice(0, 10)).map(l => `<li><div class="ms-lk"><b>${esc(nice(l.g.date).replace(/ \d{4}$/, ''))}, ${esc(l.g.home.name)} ${esc(l.score || 'vs')} ${esc(l.g.away.name)}</b><span class="td-hit ${l.hit ? 'ok">✓ Hit' : 'no">✗ Missed'}</span></div><div class="ms-why">${esc(l.t)}${l.why ? `<br>${esc(l.why)}` : ''}</div></li>`).join('')}</ul>${s.L.length > 10 && !NUM.all.has(s.n) ? `<button type="button" data-nb-all="${s.n}">Show all</button>` : ''}</details>`;
}
function renderNumbers() {
  const body = $('numBody'); if (!body) return;
  const all = missReads(body); if (!all) return;
  NUM.w = S.set.numLearn !== false ? numWeights(new Date().toISOString().slice(0, 10)) : null;
  const sec = x => sectionOf(x.g.sport), sports = Object.keys(SECTIONS).filter(k => all.some(x => sec(x) === k));
  const L = numStats(NUM.sport === 'all' ? all : all.filter(x => sec(x) === NUM.sport)), ok = L.filter(s => s.c >= NUM_MIN);
  const up = ok.filter(s => s.edge > 0).sort((a, b) => b.edge - a.edge).slice(0, 8), down = ok.filter(s => s.edge < 0).sort((a, b) => a.edge - b.edge).slice(0, 8);
  const list = (t, l) => `<div class="card"><h2 class="sec-title">${t}</h2>${l.map(numRow).join('') || '<p class="empty">Not enough finished matches yet.</p>'}</div>`;
  body.innerHTML = `${sports.length > 1 ? `<div class="pills" role="tablist" aria-label="Sport">${[['all', 'All sports'], ...sports.map(k => [k, SECTIONS[k]])].map(([k, l]) => `<button type="button" role="tab" data-nb="${k}" aria-selected="${NUM.sport === k}">${esc(l)}</button>`).join('')}</div>` : ''}
    <p class="nb-note">A number hits when its link pointed to the real result. The line on each bar is what guessing would get. The decode learns from this: numbers that hit count more in the next picks, numbers that miss count less.</p>
    <div class="nb-two">${list('Hitting', up)}${list('Missing', down)}</div>
    <details class="more"><summary>All numbers</summary><div class="more-in">${ok.sort((a, b) => a.n - b.n).map(numRow).join('')}</div></details>
    <details class="more"><summary>Too early to say</summary><div class="more-in">${L.filter(s => s.c < NUM_MIN).sort((a, b) => a.n - b.n).map(numRow).join('')}</div></details>`;
}
document.addEventListener('click', e => { // the rest of one number's matches, without closing what is open
  const b = e.target.closest('[data-nb-all]'); if (!b) return; const n = +b.dataset.nbAll, d = b.closest('.nb'), all = missReads($('numBody')); if (!all) return;
  NUM.all.add(n); const T = view === 'league' && teamOfHash(), s = numStats(T ? teamGames(all, T) : NUM.sport === 'all' ? all : all.filter(x => sectionOf(x.g.sport) === NUM.sport)).find(x => x.n === n);
  d.outerHTML = numRow(s).replace('<details class="nb"', '<details class="nb" open');
});
document.addEventListener('click', e => { const b = e.target.closest('[data-nb]'); if (!b) return; NUM.sport = b.dataset.nb; renderNumbers(); });
