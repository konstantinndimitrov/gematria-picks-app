/* ---------- Misses: every finished match the decode got wrong, and which links carried it ----------
   Read-only. It re-runs the untuned decode of each finished prepared match (as the Track record does) and compares the
   outcome the decode put on top with the one that happened, and the scorer pick with the players who scored.
   It never changes weights, percentages or saved picks. */
const MISS = { cache: new Map(), filter: 'all', sport: 'all', busy: false, pre: null };
// Each match is read once: the daily job ships the reads in data/misses.json, and any it lacks are read here and kept in
// this browser. Reads are tied to the engine build (code1.js), so an engine change reads everything again.
const MISS_VER = (() => { const s = document.querySelector('script[src*="build/code1.js"]'); return (s && /v=([\w]+)/.exec(s.src)?.[1]) || 'dev'; })();
const MISS_LS = 'gp-miss';
const missKey = s => JSON.stringify([s.h, s.a, s.res || null, s.scorers || null, 'nums2']); // 'nums2': reads made before the Numbers page are read again
function missStore() { try { const d = JSON.parse(localStorage.getItem(MISS_LS) || 'null'); return d && d.ver === MISS_VER ? d : { ver: MISS_VER, items: {} }; } catch (e) { return { ver: MISS_VER, items: {} }; } }
function missKeep(id, key, slim) { const d = missStore(); d.items[id] = { key, x: slim }; try { localStorage.setItem(MISS_LS, JSON.stringify(d)); } catch (e) {} }
function missLoadPre() {
  if (MISS.pre) return Promise.resolve(MISS.pre);
  return fetch('data/misses.json?v=' + MISS_VER, { cache: 'no-cache' }).then(r => r.ok ? r.json() : null).catch(() => null)
    .then(d => (MISS.pre = d && d.ver === MISS_VER ? d : { ver: MISS_VER, items: {} }));
}
// a read cut down to what the page shows (the full decode of a match is megabytes)
function missSlim(x) {
  if (!x) return null;
  const hit = h => ({ t: h.t, key: h.key, cat: h.cat, chain: h.chain || [] });
  const L = m => m && m.e ? { e: { n: m.e.n, t: m.e.t, key: m.e.key }, str: { v: mPts(m) }, sc: { hits: mHits(m).slice(0, 2).map(hit), raw: {} } } : null;
  const O = {}; for (const k of x.X.outs) { const o = x.X.outcomes[k]; O[k] = { label: o.label, proj: o.proj, matched: o.matched, total: o.total, score: o.score, best: mPts(mByPts(o.matches)[0] || {}) }; }
  const g = x.g;
  // the 7 strongest links of each result, for the Numbers page: [number, what it is, why]
  const nums = Object.fromEntries(x.X.outs.map(k => [k, mByPts(x.X.outcomes[k].matches).filter(m => mPts(m) > 0).slice(0, 7).map(m => [m.e.n, m.e.t, (h => h ? [h.t, ...(h.chain || [])].join(', ') : '')(mHits(m)[0])])]));
  return { ...x, nums, g: { date: g.date, sport: g.sport, home: { name: g.home.name }, away: { name: g.away.name } },
    X: { outs: x.X.outs, outcomes: O, scorePick: x.X.scorePick ? { label: x.X.scorePick.label } : null },
    topLinks: (x.topLinks || []).map(l => ({ m: L(l.m), shared: l.shared })), resLinks: (x.resLinks || []).map(L), shared: (x.shared || []).map(L),
    unmatched: (x.unmatched || []).map(e => ({ t: e.t })), wouldLink: [],
    scorers: x.scorers ? x.scorers.map(s => s.missing ? s : { ...s, best: L(s.best) }) : x.scorers,
    pick: x.pick ? { ...x.pick, best: L(x.pick.best) } : x.pick };
}

// finished matches: the shipped results, then results you marked yourself on prepared matches
function missSources() {
  const out = [], seen = new Set();
  for (const r of (typeof TRACK_RESULTS !== 'undefined' ? TRACK_RESULTS : [])) {
    const pr = PRESETS.find(p => p.id === r.id); if (!pr) continue;
    seen.add(r.id); out.push({ id: r.id, pr, h: r.h, a: r.a, scorers: r.scorers });
  }
  for (const p of S.picks) {
    if (!p.result || String(p.id).startsWith('seed-')) continue;
    const pr = PRESETS.find(x => x.game.date === p.date && x.game.home.name === p.home && x.game.away.name === p.away);
    if (!pr || seen.has(pr.id)) continue;
    const m = /^(\d+)\s*-\s*(\d+)$/.exec(p.finalScore || '');
    seen.add(pr.id); out.push({ id: pr.id, pr, h: m ? +m[1] : null, a: m ? +m[2] : null, res: p.result, scorers: p.actualScorers || null });
  }
  return out.sort((x, y) => String(y.pr.game.date).localeCompare(String(x.pr.game.date)));
}

const mFold = x => String(x).normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/\s*\(own goal\)\s*/, '').trim();
const mPts = m => m.str?.v ?? m.sc?.pts ?? 0; // the strength the decode itself uses (record = date and own-name boosts included)
const mHits = m => (m.sc?.hits || []);
const mLate = m => mHits(m).length > 0 && S.set.lateCA !== false && mHits(m).every(h => h.late); // stands only on a coach or the arena: listed last
// NHL and NBA (hits carry src, the user's order of links): the line with the best single link first; elsewhere the line with the most strength
const mTop = m => mHits(m)[0]?.src != null ? mHits(m)[0].wt * (m.e.share ?? 1) : mPts(m);
const mByPts = ms => [...ms].sort((a, b) => mLate(a) - mLate(b) || mTop(b) - mTop(a) || mPts(b) - mPts(a));
// what the match pages show first in the NHL and NBA: a team name landing on a season win-loss record (user's choice, 31 Dec 2026; display only)
const mNamed = m => GE.ordered(S.game?.sport) && mHits(m)[0]?.cat === 'team' && /^\d+\|[wlc]/.test(m.e.key) && !/all-time/i.test(m.e.t);
const mShow = ms => mByPts(ms).sort((a, b) => mNamed(b) - mNamed(a));
const mHitTxt = h => esc(h.t) + (h.chain?.length ? ` <span class="ms-step">${h.chain.map(esc).join(', ')}</span>` : '');
// a link = the entry's number plus the reason it matched; the same link can be counted for two outcomes
const mSig = m => m.e.n + '|' + (mHits(m)[0]?.key || mHits(m)[0]?.t || '');
function mCats(o) {
  const t = {};
  for (const m of o.matches) for (const [k, v] of Object.entries(m.sc?.raw || {})) t[k] = (t[k] || 0) + v;
  return t;
}
function mFindPlayer(list, name) {
  const f = mFold(name), last = f.split(' ').pop();
  let i = list.findIndex(s => mFold(s.name) === f);
  if (i < 0) i = list.findIndex(s => { const g = mFold(s.name); return g.split(' ').pop() === last && g[0] === f[0]; });
  return i;
}

// your settings that check fewer link types than the site's defaults (the Misses page uses your settings, like the Decode page)
function missNarrow() {
  const st = S.set, D = DEF_SET, out = [];
  if ((+st.hops || 0) < D.hops) out.push(['hops', 'Link depth is set to exact matches only, so one-step links are not checked (173 is the 40th prime, so "Canadiens" = 173 reaches 40)']);
  if (D.composites && st.composites === false) out.push(['composites', 'Composite links are off (57 is the 40th composite)']);
  if (D.primeChain && st.primeChain === false) out.push(['primeChain', 'Prime chains are off']);
  if (D.useEvents && !st.useEvents) out.push(['useEvents', 'Events are switched off, so no event links are checked']);
  else { const g = Object.entries(st.evGroups || {}).filter(([, v]) => v === false).map(([k]) => GE.EV_GROUPS[k] || k); if (g.length) out.push(['evGroups', `Event groups switched off: ${g.join(', ')}`]); }
  const ci = Object.keys(D.ciphers).filter(k => D.ciphers[k] && !(st.ciphers || {})[k]).map(k => GE.CIPHERS[k]?.name || k); if (ci.length) out.push(['ciphers', `Ciphers switched off: ${ci.join(', ')}`]);
  const ca = Object.entries(st.cats || {}).filter(([, v]) => v === false).map(([k]) => GE.CATS[k] || k); if (ca.length) out.push(['cats', `Sources switched off: ${ca.join(', ')}`]);
  return out;
}
// the same match with the default linking (your own library, events and themes kept)
function missDefaultSettings(g) {
  const b = btSettings(g, S.set.trials || 300, false, []), D = DEF_SET;
  return { ...b, hops: Math.max(+b.hops || 0, D.hops), composites: b.composites !== false || D.composites, primeChain: b.primeChain !== false || D.primeChain, useEvents: true,
    ciphers: { ...(b.ciphers || {}), ...Object.fromEntries(Object.entries(D.ciphers).filter(([, v]) => v)) }, cats: Object.fromEntries(Object.entries(b.cats || {}).filter(([, v]) => v !== false)),
    events: (S.set.events || []).filter(e => e.on !== false) };
}

// the analysis of one finished match
function missAnalyze(src) {
  const g = loadGame(clone(src.pr.game));
  // always the official decode (the site's default settings), so every browser reads the same misses
  const X = GE.analyze(g, officialSettings(g, 300, []));
  if (X.error || !X.outs) return null;
  const res = src.res || (src.h == null ? null : src.h > src.a ? 'home' : src.h < src.a ? 'away' : 'draw');
  // a draw that the sport can't end in (NHL overtime) is already folded into home/away by the score
  const result = X.outs.includes(res) ? res : null;
  const top = X.ranked[0]; // the pick as the Decode page shows it (a draw needs its lead)
  const O = X.outcomes, out = { id: src.id, g, X, result, top, lean: X.clear, score: src.h == null ? null : `${src.h}-${src.a}` };
  out.teamMiss = !!result && top !== result;

  if (out.teamMiss) {
    const A = O[result], T = O[top];
    const ca = mCats(A), ct = mCats(T), keys = [...new Set([...Object.keys(ca), ...Object.keys(ct)])];
    const delta = keys.map(k => ({ k, d: (ct[k] || 0) - (ca[k] || 0), a: ca[k] || 0, t: ct[k] || 0 })).filter(x => Math.abs(x.d) >= 0.05);
    out.forPick = delta.filter(x => x.d > 0).sort((a, b) => b.d - a.d);
    out.forResult = delta.filter(x => x.d < 0).sort((a, b) => a.d - b.d);
    const sigA = new Map(A.matches.map(m => [mSig(m), m]));
    out.topLinks = mByPts(T.matches).slice(0, 5).map(m => ({ m, shared: sigA.has(mSig(m)) }));
    out.resLinks = mByPts(A.matches).slice(0, 5);
    out.shared = T.matches.filter(m => sigA.has(mSig(m)));
    out.sharedPts = out.shared.reduce((t, m) => t + mPts(m), 0);
    const bestA = mPts(mByPts(A.matches)[0] || {}), bestT = mPts(mByPts(T.matches)[0] || {});
    out.bestA = bestA; out.bestT = bestT; out.singleToResult = bestA > bestT;
    const hit = new Set(A.matches.map(m => m.e.key));
    out.unmatched = A.entries.filter(e => !hit.has(e.key));
    // numbers with no link under your settings that the default linking does reach
    out.wouldLink = [];
    if (false) { // the page now reads the official decode, so there is nothing extra to link
      try {
        const D = GE.analyze(loadGame(clone(src.pr.game)), missDefaultSettings(g)).outcomes?.[result];
        const byKey = new Map((D?.matches || []).map(m => [m.e.key, m]));
        out.wouldLink = out.unmatched.map(e => byKey.get(e.key)).filter(Boolean);
      } catch (e) {}
    }
  }
  if (out.score) {
    const list = X.scoresAll || X.scores || [];
    const i = list.findIndex(s => String(s.label).replace(/\s/g, '') === out.score);
    out.scoreRank = i < 0 ? null : i + 1; out.scoreCount = list.length;
    out.scoreMiss = !!X.scorePick && String(X.scorePick.label).replace(/\s/g, '') !== out.score;
  }
  if (src.scorers) {
    const ranked = [...X.scorers].sort((a, b) => b.z - a.z);
    const pick = X.scorerPick;
    const goals = src.scorers.filter(n => !/own goal/i.test(n)), own = src.scorers.filter(n => /own goal/i.test(n));
    const uniq = [...new Set(goals.map(mFold))].map(f => goals.find(n => mFold(n) === f));
    out.scorers = uniq.map(n => {
      const i = mFindPlayer(ranked, n); if (i < 0) return { name: n, missing: true };
      const s = ranked[i], best = mByPts(s.matches)[0];
      return { name: s.name, side: s.side, rank: i + 1, of: ranked.length, z: s.z, solid: !!s.solid, links: s.matches.length, best, goals: goals.filter(x => mFold(x) === mFold(n)).length };
    });
    out.own = own;
    out.pick = pick ? { name: pick.name, z: pick.z, links: pick.matches.length, best: mByPts(pick.matches)[0], side: pick.side } : null;
    out.scorerMiss = !!pick && !goals.some(n => mFold(n) === mFold(pick.name) || mFindPlayer([pick], n) === 0);
    // the pick's best link also carried a player who did score
    const pSig = out.pick?.best ? mSig(out.pick.best) : null;
    out.sameLink = pSig ? out.scorers.filter(s => !s.missing && s.best && mSig(s.best) === pSig && mFold(s.name) !== mFold(pick.name)).map(s => s.name) : [];
  }
  out.any = out.teamMiss || out.scorerMiss;
  return out;
}

// patterns across every miss in view
function missPatterns(list) {
  const team = list.filter(x => x.teamMiss), sc = list.filter(x => x.scorerMiss);
  const cat = {};
  for (const x of team) {
    for (const d of x.forPick) { const c = cat[d.k] ||= { pick: 0, res: 0, nPick: 0, nRes: 0 }; c.pick += d.d; c.nPick++; }
    for (const d of x.forResult) { const c = cat[d.k] ||= { pick: 0, res: 0, nPick: 0, nRes: 0 }; c.res -= d.d; c.nRes++; }
  }
  const side = {}; for (const x of team) { const k = `${x.top}>${x.result}`; side[k] = (side[k] || 0) + 1; }
  const buckets = { '1 to 3': 0, '4 to 8': 0, '9 to 20': 0, '21 and lower': 0, 'not in the list': 0 };
  const bestCat = {}, pickCat = {};
  for (const x of list) {
    for (const s of x.scorers || []) {
      if (s.missing) { buckets['not in the list']++; continue; }
      buckets[s.rank <= 3 ? '1 to 3' : s.rank <= 8 ? '4 to 8' : s.rank <= 20 ? '9 to 20' : '21 and lower']++;
      const c = mHits(s.best || {})[0]?.cat; if (c) bestCat[c] = (bestCat[c] || 0) + 1;
    }
  }
  for (const x of sc) { const c = mHits(x.pick?.best || {})[0]?.cat; if (c) pickCat[c] = (pickCat[c] || 0) + 1; }
  return {
    n: list.length, team: team.length, scorer: sc.length,
    leanMiss: team.filter(x => x.lean).length, withResult: list.filter(x => x.result).length,
    single: team.filter(x => x.singleToResult).length, shared: team.filter(x => x.shared.length).length,
    matchRate: team.filter(x => { const A = x.X.outcomes[x.result], T = x.X.outcomes[x.top]; return A.matched / A.total > T.matched / T.total; }).length,
    cat, side, buckets, bestCat, pickCat, sameLink: sc.filter(x => x.sameLink.length).length,
    scoreMiss: list.filter(x => x.scoreMiss).length, scoreN: list.filter(x => x.score && x.X.scorePick).length
  };
}

/* ---------- page ---------- */
const mCatName = k => GE.CATS[k] || k;
const mN = v => (Math.round(v * 10) / 10).toFixed(1);
function mLink(m, extra = '') {
  const hs = mHits(m).slice(0, 2).map(mHitTxt).join('<br>');
  return `<li><div class="ms-lk"><b>${esc(m.e.t)}</b>${extra}<span class="ms-pts">${mN(mPts(m))}</span></div>${hs ? `<div class="ms-why">${hs}</div>` : ''}</li>`;
}
function mCatBars(rows, max, cls) {
  if (!rows.length) return '<p class="muted small">None</p>';
  return rows.slice(0, 5).map(r => `<div class="ms-cb"><span>${esc(mCatName(r.k))}</span><div class="ms-tr"><div class="ms-fl ${cls}" style="width:${(Math.abs(r.d) / max * 100).toFixed(1)}%"></div></div><span class="ms-v">${mN(Math.abs(r.d))}</span></div>`).join('');
}
let msAll = false;
function missCard(x) {
  const X = x.X, O = X.outcomes, g = x.g, head = [];
  if (x.teamMiss) head.push(`<span class="tag ms-bad">Result missed</span>`);
  if (x.scorerMiss) head.push(`<span class="tag ms-bad">Scorer missed</span>`);
  if (x.result && !x.teamMiss) head.push(`<span class="tag ms-ok">Result right</span>`);
  const sum = `<summary><span class="ms-main"><span class="ms-date">${new Date(g.date + 'T12:00').toLocaleDateString('en-GB', { day: 'numeric', month: 'short' })}</span><span class="ms-title">${esc(g.home.name)} vs ${esc(g.away.name)}</span>
    <span class="ms-line">Decode: ${esc(O[x.top].label)}${x.lean ? '' : ' (close call)'}</span>
    <span class="ms-line">Result: ${x.result ? esc(O[x.result].label) : 'not marked'}${x.score ? ` ${esc(x.score)}` : ''}</span></span><span class="ms-tags">${head.join('')}</span></summary>`;
  const parts = [];
  // outcomes side by side
  parts.push(`<div class="scroll"><table class="ms-tab"><thead><tr><th>Outcome</th><th class="n">Share</th><th class="n">Links matched</th><th class="n">Total points</th><th class="n">Strongest link</th></tr></thead><tbody>${
    X.outs.map(k => { const o = O[k]; const t = k === x.result ? '<span class="tag ms-ok">Result</span>' : k === x.top ? '<span class="tag ms-bad">Decode top</span>' : '';
      return `<tr><td>${t}${esc(o.label)}</td><td class="n">${pc(o.proj)}</td><td class="n">${o.matched} of ${o.total}</td><td class="n">${mN(o.score)}</td><td class="n">${mN(o.best ?? mPts(mByPts(o.matches)[0] || {}))}</td></tr>`; }).join('')}</tbody></table></div>`);
  if (x.teamMiss) {
    const find = [];
    if (x.singleToResult) find.push(`The strongest single link of the match (${mN(x.bestA)}) pointed to ${esc(O[x.result].label)}, but ${esc(O[x.top].label)} won on total points.`);
    if (x.shared.length) find.push(`${x.shared.length} link${x.shared.length > 1 ? 's' : ''} (${mN(x.sharedPts)} points) counted for both ${esc(O[x.top].label)} and ${esc(O[x.result].label)}.`);
    const A = O[x.result], T = O[x.top];
    if (A.matched / A.total > T.matched / T.total) find.push(`${esc(A.label)} matched a bigger share of its numbers (${A.matched} of ${A.total}) than ${esc(T.label)} (${T.matched} of ${T.total}).`);
    if (x.forPick[0]) find.push(`The biggest gap in favour of the decode top came from ${esc(mCatName(x.forPick[0].k))} (${mN(x.forPick[0].d)} points).`);
    if (x.forResult[0]) find.push(`The biggest gap in favour of the result came from ${esc(mCatName(x.forResult[0].k))} (${mN(-x.forResult[0].d)} points).`);
    parts.push(`<ul class="ms-find">${find.map(f => `<li>${f}</li>`).join('')}</ul>`);
    const max = Math.max(...x.forPick.map(r => r.d), ...x.forResult.map(r => -r.d), 1);
    parts.push(`<div class="ms-two"><div><h3>Groups that favoured ${esc(O[x.top].label)}</h3>${mCatBars(x.forPick, max, 'p')}</div><div><h3>Groups that favoured ${esc(O[x.result].label)}</h3>${mCatBars(x.forResult, max, 'r')}</div></div>`);
    parts.push(`<div class="ms-two"><div><h3>Links that carried ${esc(O[x.top].label)}</h3><ul class="ms-links">${x.topLinks.map(l => mLink(l.m, l.shared ? '<span class="tag">Also counted for the result</span>' : '')).join('')}</ul></div>
      <div><h3>Strongest links for ${esc(O[x.result].label)}</h3><ul class="ms-links">${x.resLinks.map(m => mLink(m)).join('') || '<li class="muted">None</li>'}</ul>
      ${x.unmatched.length ? `<p class="muted small">No link with your settings for ${x.unmatched.length} of its numbers: ${x.unmatched.slice(0, 6).map(e => esc(e.t)).join('; ')}${x.unmatched.length > 6 ? '; …' : ''}</p>` : ''}
      ${x.wouldLink.length ? `<h3 class="ms-h">Linked with the default settings</h3><ul class="ms-links">${mByPts(x.wouldLink).map(m => mLink(m)).join('')}</ul>` : ''}</div></div>`);
  }
  if (x.score && x.X.scorePick) parts.push(`<p class="ms-score">Score pick ${esc(X.scorePick.label)}. The real score, ${esc(x.score)}, ${x.scoreRank ? `ranked ${x.scoreRank} of ${x.scoreCount} among` : 'was not among'} the decode's scores.</p>`);
  if (x.scorers) {
    const p = x.pick;
    const rows = x.scorers.map(s => s.missing ? `<tr><td>${esc(s.name)}</td><td colspan="4" class="muted">Not in the player list, so the decode could not read him</td></tr>`
      : `<tr><td>${esc(s.name)}${s.goals > 1 ? ` <span class="muted small">${s.goals} goals</span>` : ''}${s.solid ? ' <span class="tag ch">Solid</span>' : ''}</td><td class="n">${s.rank} of ${s.of}</td><td class="n">${s.z.toFixed(2)}</td><td class="n">${s.links}</td><td>${s.best ? `${esc(s.best.e.t)}<div class="ms-why">${s.best && mHits(s.best)[0] ? mHitTxt(mHits(s.best)[0]) : ''}</div>` : '<span class="muted">No link</span>'}</td></tr>`).join('');
    parts.push(`<h3 class="ms-h">Scorers</h3>${p ? `<p class="small">Scorer pick <b>${esc(p.name)}</b> (strength ${p.z.toFixed(2)}, ${p.links} link${p.links === 1 ? '' : 's'})${p.best ? `, carried by ${esc(p.best.e.t)}: ${mHits(p.best)[0] ? mHitTxt(mHits(p.best)[0]) : ''}` : ''}. ${x.scorerMiss ? 'He did not score.' : 'He scored.'}</p>` : ''}
      ${x.sameLink.length ? `<p class="small">The same link also carried ${x.sameLink.map(esc).join(', ')}, who scored.</p>` : ''}
      <div class="scroll"><table class="ms-tab"><thead><tr><th>Scored</th><th class="n">Rank</th><th class="n">Strength</th><th class="n">Links</th><th>Best link</th></tr></thead><tbody>${rows || '<tr><td colspan="5" class="muted">No goals</td></tr>'}</tbody></table></div>
      ${x.own.length ? `<p class="muted small">Own goal${x.own.length > 1 ? 's' : ''} not counted: ${x.own.map(n => esc(n.replace(/\s*\(own goal\)/i, ''))).join(', ')}</p>` : ''}`);
  }
  // first what matters: the links that carried the wrong side and the ones that pointed to the real result
  const li = m => `<li><div class="ms-lk"><b>${esc(m.e.t)}</b></div>${mHits(m)[0] ? `<div class="ms-why">${npDates(mHitTxt(mHits(m)[0]))}</div>` : ''}</li>`;
  const short = x.teamMiss ? `<div class="ms-two"><div><h3>What led to ${esc(O[x.top].label)}</h3><ul class="ms-links">${x.topLinks.slice(0, 3).map(l => li(l.m)).join('')}</ul></div>
      <div><h3>What pointed to ${esc(O[x.result].label)}</h3><ul class="ms-links">${x.resLinks.slice(0, 3).map(li).join('') || '<li class="muted">Nothing</li>'}</ul></div></div>` : '';
  const who = x.scorerMiss ? `<p class="small">Scorer pick <b>${esc(x.pick.name)}</b> ${x.pr?.game?.sport === 'nba' ? 'was not the top scorer' : 'did not score'}.${x.scorers.length ? ` Scored: ${x.scorers.map(q => esc(q.name)).join(', ')}.` : ''}</p>` : '';
  return `<details class="ms-card">${sum}<div class="ms-body">${short}${who}<details class="more"><summary>Full analysis</summary><div class="more-in">${parts.join('')}</div></details></div></details>`;
}
function missSummary(P, list) {
  const side = Object.entries(P.side).sort((a, b) => b[1] - a[1]).map(([k, n]) => { const [t, r] = k.split('>'), w = { home: 'home win', away: 'away win', draw: 'draw' }; return `<li>Decode top <b>${w[t]}</b>, result <b>${w[r]}</b>: ${n}</li>`; }).join('');
  const cats = Object.entries(P.cat), max = Math.max(1, ...cats.map(([, c]) => Math.max(c.pick, c.res)));
  const catRows = (key, n, cls) => cats.filter(([, c]) => c[key] > 0).sort((a, b) => b[1][key] - a[1][key]).slice(0, 6)
    .map(([k, c]) => `<div class="ms-cb"><span>${esc(mCatName(k))}</span><div class="ms-tr"><div class="ms-fl ${cls}" style="width:${(c[key] / max * 100).toFixed(1)}%"></div></div><span class="ms-v">${mN(c[key])} <span class="muted">in ${c[n]}</span></span></div>`).join('') || '<p class="muted small">None</p>';
  const b = Object.entries(P.buckets).map(([k, n]) => `<li>Rank ${k}: <b>${n}</b></li>`).join('').replace('Rank not in the list', 'Not in the list');
  const cl = o => Object.entries(o).sort((a, b) => b[1] - a[1]).slice(0, 5).map(([k, n]) => `${esc(mCatName(k))} ${n}`).join(', ') || 'none';
  return `${P.team ? `<div class="card"><h2 class="sec-title">Across the missed results</h2>
      <ul class="ms-find"><li>The strongest single link pointed to the real result in <b>${P.single} of ${P.team}</b>.</li>
      <li>A link counted for both the decode top and the real result in <b>${P.shared} of ${P.team}</b>.</li>
      <li>The real result matched a bigger share of its numbers in <b>${P.matchRate} of ${P.team}</b>.</li>
      <li>${P.leanMiss} of the ${P.team} were clear picks; the rest were close calls.</li></ul>
      <h3 class="ms-h">Side</h3><ul class="ms-plain">${side}</ul>
      <div class="ms-two"><div><h3>Groups that most often favoured the wrong result</h3>${catRows('pick', 'nPick', 'p')}</div><div><h3>Groups that most often favoured the real result</h3>${catRows('res', 'nRes', 'r')}</div></div>
      <p class="muted small">Points are the gap between the two outcomes in each missed match, added up; "in N" is how many misses it happened in.</p></div>` : ''}
    ${list.some(x => x.scorers) ? `<div class="card"><h2 class="sec-title">Across the scorers</h2>
      <h3 class="ms-h">Where the players who scored were ranked</h3><ul class="ms-plain">${b}</ul>
      <ul class="ms-find"><li>Best link of the players who scored, by group: ${cl(P.bestCat)}.</li><li>Best link of the missed scorer picks, by group: ${cl(P.pickCat)}.</li>
      <li>In <b>${P.sameLink} of ${P.scorer}</b> missed scorer picks, the pick's best link also carried a player who scored.</li></ul></div>` : ''}`;
}
// every finished match, read; null while it is still loading (the page is drawn again when done). Misses and Numbers share it
const msDraw = () => view === 'misses' ? renderMisses() : view === 'numbers' ? renderNumbers() : null;
function missReads(body) {
  if (!MISS.pre) { body.innerHTML = '<div class="card"><p class="muted">Loading the finished matches…</p></div>'; missLoadPre().then(msDraw); return null; }
  const src = missSources();
  // shipped and saved reads first (the page reads the official decode, so they hold for every browser)
  const mine = missStore();
  for (const s of src) { if (MISS.cache.has(s.id)) continue; const k = missKey(s), it = [MISS.pre.items?.[s.id], mine.items[s.id]].find(q => q && q.key === k); if (it) MISS.cache.set(s.id, it.x); }
  if (!src.length) { body.innerHTML = '<div class="card"><p class="empty">No finished matches yet. Results added to the Track record show up here.</p></div>'; return null; }
  const todo = src.filter(s => !MISS.cache.has(s.id));
  if (todo.length) {
    const say = () => `Reading ${src.length - todo.length} of ${src.length} finished matches…`;
    body.innerHTML = `<div class="card"><p class="muted" data-ms-wait>${say()}</p></div>`;
    if (MISS.busy) return null; MISS.busy = true;
    const step = () => {
      const s = todo.shift();
      let x = null; try { x = missSlim(missAnalyze(s)); } catch (e) {}
      MISS.cache.set(s.id, x); if (x) missKeep(s.id, missKey(s), x);
      if (todo.length && ['misses', 'numbers'].includes(view)) { document.querySelectorAll('[data-ms-wait]').forEach(p => { p.textContent = say(); }); setTimeout(step, 0); }
      else { MISS.busy = false; msDraw(); }
    };
    setTimeout(step, 0); return null;
  }
  return src.map(s => MISS.cache.get(s.id)).filter(Boolean);
}
function renderMisses() {
  const body = $('missBody'); if (!body) return;
  const all = missReads(body); if (!all) return;
  const sports = [...new Set(all.map(x => x.g.sport))];
  if (MISS.sport !== 'all' && !sports.includes(MISS.sport)) MISS.sport = 'all';
  const inSport = all.filter(x => MISS.sport === 'all' || x.g.sport === MISS.sport);
  const shown = inSport.filter(x => MISS.filter === 'team' ? x.teamMiss : MISS.filter === 'scorer' ? x.scorerMiss : x.any);
  const pill = (grp, k, l) => `<button role="tab" data-ms="${grp}" data-k="${k}" aria-selected="${MISS[grp] === k}">${l}</button>`;
  body.innerHTML = `<div class="ms-bar"><div class="pills" role="tablist" aria-label="Which misses">${pill('filter', 'all', 'All misses')}${pill('filter', 'team', 'Result missed')}${pill('filter', 'scorer', 'Scorer missed')}</div>
    ${sports.length > 1 ? `<div class="pills" role="tablist" aria-label="Sport">${pill('sport', 'all', 'All sports')}${sports.map(s => pill('sport', s, esc(SPORTS[s]?.label || s))).join('')}</div>` : ''}</div>
    ${(() => { const n = missNarrow(); return n.length ? `<div class="card ms-warn"><h2 class="sec-title">Your Decode page checks fewer links than this page</h2><ul class="ms-find">${n.map(([, t]) => `<li>${esc(t)}</li>`).join('')}</ul><p class="small">This page always reads the official decode (the site's default settings), the same for everyone. Your own settings are narrower, so your Decode page can show other shares. Change it in <a href="#settings">Settings</a>.</p></div>` : ''; })()}
    <h2 class="sec-title ms-list-h">${shown.length} missed</h2>
    ${(msAll ? shown : shown.slice(0, 10)).map(missCard).join('') || '<div class="card"><p class="empty">Nothing missed here.</p></div>'}
    ${!msAll && shown.length > 10 ? '<button type="button" data-ms-all>Show all</button>' : ''}
    <details class="more" id="msPat"${msPat ? ' open' : ''}><summary>Patterns and rule tests</summary><div class="more-in">${msPat ? msPatHTML(inSport) : ''}</div></details>`;
}
// the patterns across every miss and the Rule Lab: built only when opened
let msPat = false;
const msPatHTML = a => { const l = a.filter(x => x.any); return `${missSummary(missPatterns(l), l)}${typeof labCardHTML === 'function' ? labCardHTML() : ''}`; };
document.addEventListener('toggle', e => { if (e.target.id !== 'msPat') return; const was = msPat; msPat = e.target.open; if (msPat && !was) renderMisses(); }, true);
document.addEventListener('click', e => {
  if (e.target.closest('[data-ms-all]')) { msAll = true; renderMisses(); return; }
  const b = e.target.closest('[data-ms]'); if (!b) return;
  MISS[b.dataset.ms] = b.dataset.k; renderMisses();
});
