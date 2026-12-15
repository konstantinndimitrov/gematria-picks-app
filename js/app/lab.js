/* ---------- Rule Lab: the patterns the Misses page finds, tested across whole past seasons ----------
   Each prepared season (data/seasons/, built by tools/build_season.py) is decoded once with the site's default
   settings (tools/build_lab.py), and every match is reduced to a few numbers per outcome: its share, strongest
   single link, total points, points from links no other outcome shares, share of numbers matched and points per
   link group. The rules below are read from those numbers. Nothing here changes weights or percentages; a rule you
   mark only shows as a line on the Decode page. */
const LAB = { idx: null, files: {}, sel: 'all', loading: false, err: '' };

// the decode a fresh browser makes: default settings, nothing tuned
function officialSettings(g, trials = 300, starts = []) {
  const keep = S.set, st = clone(DEF_SET); addNewDefaults(st); addLeagueDefaults(st);
  S.set = st; try { return btSettings(g, trials, false, starts); } finally { S.set = keep; }
}
const r1 = v => Math.round(v * 10) / 10;

// one decoded match -> the numbers the rules read
function labFromX(X) {
  const O = X.outcomes, outs = X.outs, sig = {};
  for (const o of outs) sig[o] = new Set(O[o].matches.map(mSig));
  const f = { outs, lean: X.lean || null, top: outs.reduce((a, b) => O[b].proj > O[a].proj ? b : a), p: {}, b: {}, t: {}, u: {}, m: {}, c: {} };
  for (const o of outs) {
    const x = O[o], others = outs.filter(k => k !== o);
    f.p[o] = Math.round(x.proj * 1000) / 1000; f.b[o] = r1(mPts(mByPts(x.matches)[0] || {})); f.t[o] = r1(x.score); f.m[o] = [x.matched, x.total];
    f.u[o] = r1(x.matches.filter(m => !others.some(k => sig[k].has(mSig(m)))).reduce((s, m) => s + mPts(m), 0));
    f.c[o] = Object.fromEntries(Object.entries(mCats(x)).filter(([, v]) => v >= 0.05).map(([k, v]) => [k, r1(v)]));
  }
  return f;
}
function labFeatures(m, starts) {
  const g = loadGame(cleanGame(clone(m.game))), X = GE.analyze(g, officialSettings(g, 300, starts));
  if (X.error || !X.outs) return null;
  const f = labFromX(X), r = m.result, res = r.home > r.away ? 'home' : r.home < r.away ? 'away' : 'draw';
  f.d = g.date; f.res = X.outs.includes(res) ? res : null; f.fs = `${r.home}-${r.away}`;
  const list = X.scoresAll || []; const si = list.findIndex(s => String(s.label).replace(/\s/g, '') === f.fs); f.sr = si < 0 ? 0 : si + 1; f.sp = X.scorePick ? String(X.scorePick.label).replace(/\s/g, '') : null;
  const ranked = [...X.scorers].sort((a, b) => b.z - a.z), goals = (r.scorers || []).filter(n => !/own goal/i.test(n));
  const uniq = [...new Set(goals.map(mFold))];
  f.s = { n: ranked.length, pick: X.scorerPick ? mFold(X.scorerPick.name) : null, r: uniq.map(u => mFindPlayer(ranked, u) + 1),
    hit: X.scorerPick ? uniq.some(u => mFindPlayer([X.scorerPick], u) === 0) : null };
  return f;
}

/* ---------- the rules ---------- */
const argmax = (outs, v) => { let best = null, bv = -Infinity, tie = false; for (const o of outs) { const x = v(o); if (x > bv) { bv = x; best = o; tie = false; } else if (x === bv) tie = true; } return tie || bv <= 0 ? null : best; };
const LAB_RULES = [
  { id: 'top', name: 'Decode top', say: 'the result with the biggest share', pick: f => f.top },
  { id: 'lean', name: 'Clear picks only', say: 'the decode top, only when it is a clear lean', pick: f => f.lean },
  { id: 'single', name: 'Strongest single link', say: 'the result holding the strongest single link', pick: f => argmax(f.outs, o => f.b[o]) },
  { id: 'unique', name: 'Links no other result shares', say: 'the result with the most points from links counted for it alone', pick: f => argmax(f.outs, o => f.u[o]) },
  { id: 'rate', name: 'Most of its numbers matched', say: 'the result that matched the biggest share of its numbers', pick: f => argmax(f.outs, o => f.m[o][1] ? f.m[o][0] / f.m[o][1] : 0) },
  { id: 'total', name: 'Most total points', say: 'the result with the most link points before random comparison', pick: f => argmax(f.outs, o => f.t[o]) },
  { id: 'home', name: 'Home team (reference)', say: 'always the home team, to compare against', pick: f => 'home' },
  { id: 'topHome', name: 'Decode top when it is the home team', say: 'the decode top, only when it is the home team', pick: f => f.top === 'home' ? 'home' : null },
  { id: 'topAway', name: 'Decode top when it is the away team', say: 'the decode top, only when it is the away team', pick: f => f.top === 'away' ? 'away' : null }
];
const labCatRule = k => ({ id: 'cat:' + k, name: `More points from ${GE.CATS[k] || k}`, say: `the result with the most points from ${GE.CATS[k] || k}`, pick: f => argmax(f.outs, o => f.c[o]?.[k] || 0) });
function labRuleById(id) { return LAB_RULES.find(r => r.id === id) || (id.startsWith('cat:') ? labCatRule(id.slice(4)) : null); }
function labEval(feats, rule) {
  let n = 0, k = 0, mu = 0, tk = 0;
  for (const f of feats) {
    if (!f.res) continue; const o = rule.pick(f); if (!o) continue;
    n++; k += o === f.res; mu += 1 / f.outs.length; tk += f.top === f.res;
  }
  return { n, k, mu, tk };
}
function labAll(feats) {
  const cats = new Set(); for (const f of feats) for (const o of f.outs) for (const c of Object.keys(f.c[o] || {})) cats.add(c);
  const main = LAB_RULES.map(r => ({ r, ...labEval(feats, r) }));
  const cat = [...cats].map(c => { const r = labCatRule(c); return { r, ...labEval(feats, r) }; }).filter(x => x.n >= 30).sort((a, b) => b.k / b.n - a.k / a.n);
  const sc = { picks: 0, hits: 0, scorers: 0, top3: 0, top8: 0, missing: 0, players: 0, games: 0 };
  for (const f of feats) {
    if (!f.s) continue; sc.games++; sc.players += f.s.n;
    if (f.s.hit != null) { sc.picks++; sc.hits += f.s.hit; }
    for (const r of f.s.r) { sc.scorers++; if (!r) sc.missing++; else { if (r <= 3) sc.top3++; if (r <= 8) sc.top8++; } }
  }
  const sp = feats.filter(f => f.sp && f.res), spk = sp.filter(f => f.sp === f.fs).length;
  return { main, cat, sc, score: { n: sp.length, k: spk } };
}

/* ---------- data ---------- */
async function labLoad() {
  if (LAB.idx || LAB.loading) return; LAB.loading = true;
  try {
    LAB.idx = (await fetch('data/seasons/index.json?v=' + Date.now().toString(36).slice(0, 5)).then(r => r.json())).filter(x => x.lab);
    await Promise.all(LAB.idx.map(async x => { LAB.files[x.lab] = await fetch('data/seasons/' + x.lab).then(r => r.json()); }));
  } catch (e) { LAB.err = 'The prepared seasons could not be loaded.'; LAB.idx = LAB.idx || []; }
  LAB.loading = false;
  if (view === 'misses') renderMisses(); if (view === 'prediction') renderPrediction();
}
const labFeats = sel => LAB.idx ? LAB.idx.filter(x => sel === 'all' || x.lab === sel).flatMap(x => LAB.files[x.lab]?.feats || []) : [];

/* ---------- Misses page card ---------- */
const lp = (k, n) => n ? `${(k / n * 100).toFixed(1)}%` : '–';
function labRow(x, marks) {
  const d = x.n ? x.k / x.n - x.tk / x.n : 0, on = !!marks[x.r.id];
  return `<tr><td><b class="lab-nm">${esc(x.r.name)}</b><div class="ms-why">Picks ${esc(x.r.say)}.</div></td><td class="n">${x.n.toLocaleString()}</td><td class="n">${x.k.toLocaleString()} <span class="muted">${lp(x.k, x.n)}</span></td>
    <td class="n">${lp(x.mu, x.n)}</td><td class="n">${x.r.id === 'top' ? '–' : `${lp(x.tk, x.n)} <span class="${d > 0 ? 'lab-up' : d < 0 ? 'lab-dn' : 'muted'}">${d > 0 ? '+' : ''}${(d * 100).toFixed(1)}</span>`}</td>
    <td>${x.r.id === 'top' ? '' : `<button class="${on ? 'pri' : ''}" data-labmark="${esc(x.r.id)}" aria-pressed="${on}">${on ? 'Marked' : 'Mark on Decode'}</button>`}</td></tr>`;
}
function labCardHTML() {
  if (!LAB.idx) { labLoad(); return `<div class="card"><h2 class="sec-title">Rule Lab</h2><p class="muted">Loading the prepared seasons…</p></div>`; }
  if (!LAB.idx.length) return `<div class="card"><h2 class="sec-title">Rule Lab</h2><p class="muted">${esc(LAB.err || 'No prepared seasons yet.')}</p></div>`;
  const feats = labFeats(LAB.sel), A = labAll(feats), marks = S.set.labMarks || {};
  const pill = (k, l) => `<button role="tab" data-labsel="${esc(k)}" aria-selected="${LAB.sel === k}">${l}</button>`;
  const head = '<thead><tr><th>Rule</th><th class="n">Games it picks</th><th class="n">Right</th><th class="n">Guessing</th><th class="n">Decode top, same games</th><th></th></tr></thead>';
  const sc = A.sc;
  return `<div class="card lab"><h2 class="sec-title">Rule Lab: the patterns, tested across whole seasons</h2>
    <p class="small muted lab-intro">Every match of each season was decoded with the site's default settings, using only what was known before it. A rule picks one result per match (or skips it on a tie); "Right" is how often that result happened. "Decode top, same games" is the decode's own top result on exactly those games, and the coloured number is the gap in points. Marking a rule adds a line to the Decode page; it never changes the shares.</p>
    <div class="pills" role="tablist" aria-label="Season">${pill('all', 'All seasons')}${LAB.idx.map(x => pill(x.lab, `${esc(x.name)} <span class="muted">${x.games}</span>`)).join('')}</div>
    <div class="scroll"><table class="ms-tab lab-t">${head}<tbody>${A.main.filter(x => x.n).map(x => labRow(x, marks)).join('')}</tbody></table></div>
    <details class="more"><summary>By link group <span class="num muted">${A.cat.length}</span></summary><div class="more-in"><p class="small muted">The result with more points from one group of links. Groups that pick in fewer than 30 games are left out.</p>
      <div class="scroll"><table class="ms-tab lab-t">${head}<tbody>${A.cat.map(x => labRow(x, marks)).join('')}</tbody></table></div></div></details>
    <h3 class="ms-h" style="margin-top:var(--s4)">Scorers and scores</h3>
    <ul class="ms-find"><li>Scorer picks that scored: <b>${sc.hits.toLocaleString()} of ${sc.picks.toLocaleString()}</b> (${lp(sc.hits, sc.picks)}).</li>
      <li>Players who scored and were ranked 1 to 3 in their game: <b>${lp(sc.top3, sc.scorers)}</b>; 1 to 8: <b>${lp(sc.top8, sc.scorers)}</b>. A game lists ${sc.games ? (sc.players / sc.games).toFixed(1) : '–'} players on average, so ranks 1 to 3 are ${sc.players ? lp(3 * sc.games, sc.players) : '–'} of them.</li>
      <li>Players who scored but were not in the player list: ${sc.missing.toLocaleString()} of ${sc.scorers.toLocaleString()}.</li>
      <li>Score picks exactly right: <b>${A.score.k} of ${A.score.n}</b> (${lp(A.score.k, A.score.n)}).</li></ul>
    <p class="small muted">${LAB.idx.filter(x => LAB.sel === 'all' || x.lab === LAB.sel).map(x => `${esc(x.name)}: ${x.games} games, decoded ${esc(LAB.files[x.lab]?.built || '')}`).join('. ')}.</p></div>`;
}

/* ---------- Decode page: lines for the rules you marked ---------- */
function labMarksHTML() {
  const ids = Object.keys(S.set.labMarks || {}).filter(k => S.set.labMarks[k]); if (!ids.length || !R?.outs) return '';
  if (!LAB.idx) { labLoad(); return ''; }
  const f = labFromX(R), all = labFeats('all');
  const rows = ids.map(id => { const r = labRuleById(id); if (!r) return ''; const o = r.pick(f), e = labEval(all, r);
    return `<li><b>${esc(r.name)}</b>: ${o ? `<span style="color:${OC[o]}">${esc(R.outcomes[o].label)}</span>` : '<span class="muted">no pick (tie)</span>'} <span class="muted small">right ${lp(e.k, e.n)} in ${e.n.toLocaleString()} past games, decode top ${lp(e.tk, e.n)}</span></li>`; }).join('');
  return rows ? `<div class="labmarks"><div class="lbl">Your marked rules</div><ul>${rows}</ul></div>` : '';
}

document.addEventListener('click', e => {
  const s = e.target.closest('[data-labsel]'); if (s) { LAB.sel = s.dataset.labsel; renderMisses(); return; }
  const m = e.target.closest('[data-labmark]'); if (!m) return;
  const id = m.dataset.labmark; S.set.labMarks = { ...(S.set.labMarks || {}) };
  if (S.set.labMarks[id]) delete S.set.labMarks[id]; else S.set.labMarks[id] = true;
  persist(); renderMisses(); toast(S.set.labMarks[id] ? 'Marked: it shows on the Decode page' : 'Mark removed');
});

/* ---------- build: run by tools/lab.html in a fresh browser (default settings) ---------- */
async function labBuild(file, report) {
  const o = await fetch('data/seasons/' + file).then(r => r.json());
  const ms = o.matches, open = ms.reduce((a, m) => !a || m.game.date < a ? m.game.date : a, '');
  const feats = [];
  for (let i = 0; i < ms.length; i++) {
    try { const f = labFeatures(ms[i], open ? [open] : []); if (f) feats.push(f); } catch (e) {}
    if (i % 10 === 0) { report(i, ms.length); await new Promise(r => setTimeout(r, 0)); }
  }
  return { name: o.league, sport: o.sport, games: ms.length, built: new Date().toISOString().slice(0, 10), settings: 'default', feats };
}
