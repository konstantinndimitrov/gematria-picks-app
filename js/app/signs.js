/* ---------- Rare signs (Decode and Today; display only, never changes the pick) ----------
   A coach's career counts tonight: his game number, wins and losses, with this team and including playoffs, each as it stands
   after a win or a loss. A count is a sign when it is a famous number, his own birthday, the exact span to a coach's birthday,
   a number of the day, or the exact value of a name in this match. Counts of 100 and up only, and every hit is exact.
   Shown only when it is rare: a famous number, his birthday, or two of his counts that hit for the same result. It points to a
   team only when two or more counts agree (one count alone picked the winner in 4 of 9 finished games). */
const SG_FAMOUS = { 322: 'Skull and Bones number', 911: '9/11' };
const SG_WORDS = { 666: ['The Beast', 'Mark of the Beast', 'Number of the Beast'], 322: ['Skull and Bones', 'The Order'] };
const sgFamous = n => SG_FAMOUS[n] || (/^(\d)\1\1+$/.test(n) ? n === 666 ? 'the number of the Beast' : `repeating ${String(n)[0]}s` : '');
// every count with the results it holds for: any, win or loss (of his own team)
function sgCounts(p, g) {
  const cg = +p.cg, cw = +p.cw; if (p.cg == null || p.cg === '' || p.cw == null || p.cw === '') return [];
  const K = typeof COACH_COUNTS === 'object' ? COACH_COUNTS[p.name] : null, team = g[p.side].name, x = K && K.t === team ? K : null, out = [], put = (n, when, t) => { if (n >= 100) out.push({ n, when, t }); };
  put(cg + 1, 'any', `${ord(cg + 1)} career game`);
  put(cw + 1, 'win', `career win ${cw + 1}`); put(cw, 'loss', `stays on ${cw} career wins`);
  if (g.sport === 'nba') { const cl = cg - cw; put(cl, 'win', `stays on ${cl} career losses`); put(cl + 1, 'loss', `career loss ${cl + 1}`); } // hockey counts overtime losses apart
  if (x?.pg) { put(cg + 1 + x.pg, 'any', `${ord(cg + 1 + x.pg)} game including playoffs`); put(cw + 1 + x.pw, 'win', `win ${cw + 1 + x.pw} including playoffs`); }
  if (x?.g0) { put(cg + 1 - x.g0, 'any', `${ord(cg + 1 - x.g0)} game with ${team}`); put(cw + 1 - x.w0, 'win', `win ${cw + 1 - x.w0} with ${team}`); put(cw - x.w0, 'loss', `stays on ${cw - x.w0} wins with ${team}`); }
  return out;
}
// exact spans from the match to a birthday, read as numbers: days, weeks and days, months and days
function sgSpans(born, date) {
  const G = stD(date), out = [], at = y => stD(`${y}${born.slice(4)}`), Y = G.getUTCFullYear(), last = at(Y) > G ? at(Y - 1) : at(Y), next = at(Y) > G ? at(Y) : at(Y + 1);
  const months = (a, b) => { let m = (b.getUTCFullYear() - a.getUTCFullYear()) * 12 + b.getUTCMonth() - a.getUTCMonth(), c = new Date(a); c.setUTCMonth(a.getUTCMonth() + m); if (c > b) { m--; c = new Date(a); c.setUTCMonth(a.getUTCMonth() + m); } return [m, Math.round((b - c) / ST_DAY)]; };
  for (const [a, b, w] of [[last, G, 'after'], [G, next, 'before']]) {
    const d = Math.round((b - a) / ST_DAY), wk = Math.floor(d / 7), r = d % 7, [m, md] = months(a, b); if (!d) continue;
    out.push({ n: d, t: `${d} days ${w}` }); if (wk && r) out.push({ n: +`${wk}${r}`, t: `${wk} weeks, ${r} day${r > 1 ? 's' : ''} ${w}` }); if (m && md) out.push({ n: +`${m}${md}`, t: `${m} month${m > 1 ? 's' : ''}, ${md} day${md > 1 ? 's' : ''} ${w}` });
  }
  return out;
}
const SG_MEMO = new Map();
function rareSigns(g) {
  if (!g?.home?.name || !g.date) return [];
  const ks = storyCiphers(), P = (g.people || []).filter(p => p.role === 'coach' && p.name && g[p.side]), key = JSON.stringify([g.date, g.home.name, g.away.name, P, ks]);
  if (SG_MEMO.has(key)) return SG_MEMO.get(key);
  const day = gmDay(g.date), Y = +g.date.slice(0, 4), xm = Math.round((stD(g.date) - stD(`${g.date.slice(5) > '12-25' ? Y : Y - 1}-12-25`)) / ST_DAY), born = P.filter(p => /^\d{4}-\d\d-\d\d$/.test(p.born || ''));
  const spans = born.flatMap(q => sgSpans(q.born, g.date).map(s => ({ n: s.n, t: `${s.t} ${q.name}'s birthday` }))), out = [];
  for (const p of P) {
    const C = sgCounts(p, g), fam = C.filter(c => sgFamous(c.n)).map(c => c.n), words = [g.home.name, g.away.name, ...P.map(q => q.name), ...fam.flatMap(n => SG_WORDS[n] || [])], V = gmVals(words.map(ph => ({ ph })), ks), L = [];
    const [, bm, bd] = (p.born || '').split('-').map(Number);
    for (const c of C) {
      const H = [], f = sgFamous(c.n); let big = false;
      if (f) { H.push(f); big = true; }
      if (bm && (c.n === +`${bm}${bd}` || c.n === +`${bd}${bm}`)) { H.push(`he was born on ${c.n === +`${bm}${bd}` ? `${bm}/${bd}` : `${bd}/${bm}`}`); big = true; }
      if (day.has(c.n)) H.push(day.get(c.n)); if (c.n === xm) H.push(`${xm} days after Christmas`);
      for (const s of spans) if (s.n === c.n) H.push(s.t);
      for (const v of V) if (v.n === c.n) H.push(v.t);
      if (H.length) L.push({ ...c, H: [...new Set(H)], big });
    }
    if (!L.length) continue;
    const w = L.filter(x => x.when === 'win').length, l = L.filter(x => x.when === 'loss').length, any = L.length - w - l, big = L.filter(x => x.big).length;
    if (!big && Math.max(w, l) < 2) continue;
    if (fam.includes(666)) for (const r of (g.records || []).filter(r => r.split === 'season' && r.side === p.side && !(+r.o || +r.t || +r.d))) for (const [a, b, when, t] of [[+r.w + 1, +r.l, 'win', 'improve'], [+r.w, +r.l + 1, 'loss', 'drop']]) if (a === 2 * b) L.push({ n: null, when, t: `${g[p.side].name} ${t} to ${a}-${b}`, H: ['exactly two thirds, 0.666 repeating'] });
    const other = p.side === 'home' ? 'away' : 'home', to = w > l && w > 1 ? p.side : l > w && l > 1 ? other : null;
    out.push({ p, to, score: big * 3 + Math.max(w, l) * 2 + any, L: L.sort((a, b) => !!b.big - !!a.big || (a.when === 'any' ? 0 : 1) - (b.when === 'any' ? 0 : 1)) });
  }
  out.sort((a, b) => b.score - a.score); SG_MEMO.set(key, out); return out;
}
const sgLine = (x, g, p) => { const me = g[p.side].name, op = g[p.side === 'home' ? 'away' : 'home'].name; return `<li>${x.n != null ? `<span class="sg-n num">${nb(x.n)}</span>` : '<span class="sg-n"></span>'}<div><b>${esc(cap(x.t))}</b><small>${x.H.slice(0, 3).map(h => esc(cap(h))).join('. ')}</small>${x.when === 'any' ? '' : `<em>Only if ${esc(x.when === 'win' ? me : op)} win</em>`}</div></li>`; };
function signsHTML() {
  const g = S.game, X = rareSigns(g); if (!X.length) return '';
  return `<section class="sg" aria-label="Rare signs"><h2>Rare sign${X.length > 1 ? 's' : ''}</h2>${X.map(s => `<div class="sg-one"><h3>${esc(s.p.name)}, ${esc(g[s.p.side].name)} coach</h3><ul>${s.L.map(x => sgLine(x, g, s.p)).join('')}</ul>${s.to ? `<p class="sg-to" style="--c:${OC[s.to]}">Points to <b>${esc(g[s.to].name)}</b></p>` : ''}</div>`).join('')}</section>`;
}
// Today: the games of the day that carry one, strongest first
function signsTodayHTML(list) {
  const L = list.filter(x => x.t > Date.now()).map(x => ({ x, s: rareSigns(x.p.game)[0] })).filter(o => o.s).sort((a, b) => b.s.score - a.s.score).slice(0, 3); if (!L.length) return '';
  return `<section class="sg-day"><h2 class="td-h">Rare signs</h2><div class="sg-list">${L.map(({ x, s }) => { const g = x.p.game, t = s.L[0]; return `<button type="button" class="sg-row" data-today="${esc(x.p.id)}"><span class="sg-n num">${t.n}</span><span><b>${esc(g.home.name)} vs ${esc(g.away.name)}</b><small>${esc(s.p.name)}: ${esc(t.t)}. ${esc(cap(t.H[0]))}.${s.to ? ` Points to ${esc(g[s.to].name)}.` : ''}</small></span></button>`; }).join('')}</div></section>`;
}
