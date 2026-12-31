/* ---------- a player's links in plain words: { n, a: what it is, b: what it fits }, strongest kind first ---------- */
function playerLinks(p, spans = t => t) {
  const sur = p.name.split(' ').slice(1).join(' ') || p.name, out = [], seen = new Set();
  const cap = t => t.charAt(0).toUpperCase() + t.slice(1);
  const say = t => cap(spans(String(t || '')).split(p.name).join(sur).replace(/s's\b/g, "s'").trim()
    .replace(/"([^"]+)" = (\d+) \([^()]*\)/g, '“$1” = $2').replace(/^(?:\d+ )?date numerology:?(?: \d+)? \(?(.*?)\)?$/, (_, x) => `the date: ${x}`)
    .replace(/date numerology (\d+)$/, 'the date ($1)').replace(' → ', ' = ')
    .replace(/anniversary of (.+?) (?:awarded|founded)$/, 'anniversary of the $1 franchise'));
  const goal = t => cap(spans(t).replace(`${p.name} `, '').replace(/^can (?:score|reach) /, ''));
  const mine = t => t.startsWith('"') ? say(t) : goal(t), weak = t => /date numerology|of the month|left in the year|day of (the )?year|the match day|was born after|"(\w+day|Mercury|Venus|Mars|Jupiter|Saturn)"/.test(t);
  // a translated first name (Miguel for Michael) comes after his real one
  const real = p.name.split(' ')[0], tr = new Set((p.forms || []).filter(f => f.form === 'trans' && !f.t.startsWith(real)).map(f => f.t));
  const add = (r, n, a, b, src) => { const k = n + '|' + spans(src).replace(/ (at home|away|on the road)$/, ''); if (/ pick in his draft/.test(a) || seen.has(k)) return; seen.add(k); out.push({ r: weak(src) ? 6 : tr.has(/“(.+?)”/.exec(a)?.[1]) ? 5.5 : r, n, a, b, src }); };
  if (p.jersey) for (const w of p.jersey.why) add(/matchup/.test(w) ? 0 : 2, p.jersey.jersey, `He wears #${p.jersey.jersey}`, say(w.replace(/^#\d+ (?:= |matches )/, '')), w);
  for (const x of p.dayName) add(/matchup/.test(x.day) ? 0 : x.rank <= 0 ? 3 : 6, x.n, `“${x.reads[0].t}” = ${x.reads[0].v}${x.how ? `, or ${x.n} without zeros` : ''}`, say(x.day), x.day);
  for (const m of p.matches) for (const h of m.sc.hits) if (h.hop < 2 && h.t !== m.e.t) add(h.cat === 'meet' ? 0 : ['lib', 'num', 'doy'].includes(h.cat) ? 6 : h.hop ? 5 : 1, m.e.n, goal(m.e.t), say(h.t) + (h.hop ? `, and ${h.chain[0]}` : ''), h.t);
  for (const x of p.levels.list) if (x.level !== 'bronze') add(x.level === 'gold' ? 4 : 5, x.n, mine(x.mine), say(x.src) + (x.via ? `, and ${x.via}` : ''), x.src);
  out.sort((a, b) => a.r - b.r);
  // up front: at most four, one per number and one per source; date sums and theme phrases only when little else fits
  const top = [], ns = new Set(), ss = new Set();
  for (const l of out) if (top.length < (l.r < 6 ? 4 : 2) && !ns.has(l.n) && !ss.has(l.src)) { top.push(l); ns.add(l.n); ss.add(l.src); }
  return { top, more: out.filter(l => !top.includes(l)).slice(0, 8) };
}
