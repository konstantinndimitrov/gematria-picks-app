/* ---------- Plot of the night: the day's strongest official pick (highest share among clear leans still to play),
   decoded once in the background and told in a few sentences from its own top links. Nothing here changes a pick. ---------- */
const NP_CACHE = {};
function npChoose() {
  const now = Date.now();
  const E = x => (typeof MY === 'object' && MY[x.p.id]?.proj) ? MY[x.p.id] : x.F; // your settings' pick when Today has made it
  return todayGames().list.filter(x => x.t > now && E(x)?.lean && E(x).proj).sort((a, b) => E(b).proj[E(b).lean] - E(a).proj[E(a).lean])[0] || null;
}
const npDates = t => String(t || '').replace(/\s*\([A-Z][a-z]{2} [A-Z][a-z]{2} \d{1,2} \d{4} → [A-Z][a-z]{2} [A-Z][a-z]{2} \d{1,2} \d{4}\)/g, '');
function npHit(h) { // '"Jesuit" = 21 (Reduction)' → and “Jesuit” sums to 21 in Reduction; a span → matching exactly 32 weeks before …
  const gm = /^"(.+)" = (\d+) \((.+)\)$/.exec(h.t || '');
  if (gm) return `and “${esc(gm[1])}” sums to <b class="num">${gm[2]}</b> in ${esc(gm[3])}`;
  const t = npDates(h.t); return `matching ${esc(t.charAt(0).toLowerCase() + t.slice(1))}`;
}
function npStory(x) { // decoded in the background worker; a Promise of the story (cached per game and settings)
  const key = x.p.id + '|' + mySig(); if (NP_CACHE[key]) return Promise.resolve(NP_CACHE[key]);
  const g = loadGame(clone(x.p.game)), keep = S.game; let st; S.game = g; try { st = engineSettings(); } finally { S.game = keep; }
  return (typeof analyzeAsync === 'function' ? analyzeAsync(g, st) : Promise.resolve().then(() => GE.analyze(g, st))).then(R2 => npBuild(R2, g, key));
}
function npBuild(R2, g, key) {
  const o = R2.lean || R2.ranked[0], O = R2.outcomes[o]; if (!O) return null;
  const ms = [], used = new Set(); // the two strongest links that rest on different sources
  for (const m of mByPts(O.matches || []).filter(m => mPts(m) > 0)) { const k = mHits(m)[0]?.t || m.e.t; if (used.has(k)) continue; used.add(k); ms.push(m); if (ms.length === 2) break; }
  const h = g.home?.name || g.home, a = g.away?.name || g.away, lab = O.label.replace(/ win$/, '');
  const s = [`<p><b>${esc(h)}</b> host <b>${esc(a)}</b> on ${esc(R2.weekday)}, day <b class="num">${R2.doy}</b> of the year.</p>`];
  ms.forEach(m => { const hh = mHits(m)[0]; s.push(`<p>${esc(m.e.t)}${hh ? `, ${npHit(hh)}` : ''}.</p>`); });
  const sp = R2.scorerPick, f = sp && (sp.findings || []).slice().sort((p, q) => (q.w || 0) - (p.w || 0))[0];
  if (sp) s.push(`<p>The name to watch is <b>${esc(sp.name)}</b>${f ? `: ${esc(npDates(f.text))}` : '.'}</p>`);
  s.push(`<p class="np-end">${R2.lean ? 'The decode leans' : 'No clear lean; the decode favours'} <b>${esc(lab)}</b>, <b class="num">${Math.round(O.proj * 100)}%</b>.</p>`);
  return (NP_CACHE[key] = { lab, html: s.join('') });
}
function npHTML() { return '<section class="np" id="npBox" hidden></section>'; }
function npFill() {
  const box = $('npBox'), x = npChoose(); if (!box || !x) return;
  const go = () => npStory(x).catch(() => null).then(st => { if (!st || !box.isConnected) return;
    box.innerHTML = `<h2 class="td-h">Plot of the night</h2><div class="np-card"><svg class="np-mark" viewBox="0 0 100 100" aria-hidden="true">${[[50, 50], ...[0, 1, 2, 3, 4, 5].map(i => [50 + 16 * Math.cos(i * Math.PI / 3), 50 + 16 * Math.sin(i * Math.PI / 3)])].map(([cx, cy]) => `<circle cx="${cx.toFixed(1)}" cy="${cy.toFixed(1)}" r="16"/>`).join('')}<circle cx="50" cy="50" r="32"/></svg><div class="np-body">${st.html}</div>
      <button type="button" class="np-open" data-today="${esc(x.p.id)}">Open the decode →</button></div>`;
    box.hidden = false; });
  (window.requestIdleCallback || (f => setTimeout(f, 300)))(go, { timeout: 1500 });
}
