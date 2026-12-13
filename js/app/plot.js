/* ---------- Plot: story links that are tied to the teams (shown on its own; never changes the pick) ---------- */
const PROV = ['Alberta', 'British Columbia', 'Manitoba', 'Ontario', 'Quebec', 'Nova Scotia', 'Saskatchewan'];
const EV_KEYS = Object.keys(EVENT_TIES).sort((a, b) => b.length - a.length);
const reEsc = s => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

// everything that names a team: name, nicknames, city, state, country, arena and league
function teamWords(side) {
  const g = S.game, t = g[side], city = t.city || '', venue = side === 'home' ? (g.phrases || [])[0] || '' : '';
  const country = PROV.some(p => city.includes(p)) ? 'Canada' : /England|Scotland|Wales/.test(city) ? 'England' : '';
  return [t.name, t.aliases, city, country, venue, SPORTS[g.sport]?.label || ''].join(' | ');
}
function plotLinks() {
  const g = S.game, words = { home: teamWords('home'), away: teamWords('away') }, seen = new Set(), out = [];
  const coaches = (g.people || []).filter(p => p.role === 'coach' && p.name).map(p => ({ p, last: p.name.trim().split(/\s+/).slice(-1)[0] }));
  const tie = ev => { for (const side of ['home', 'away']) for (const tag of EVENT_TIES[ev].tags) if (new RegExp(`\\b${reEsc(tag)}\\b`, 'i').test(words[side])) return { side, tag, note: EVENT_TIES[ev].notes?.[tag] || '' }; return null; };
  // Plot runs its own check with every tagged event switched on, so the event settings can't hide a story.
  // It's display only: the main decode (R) is left as it is.
  const names = new Set(), evs = [];
  for (const e of [...(S.set.events || []), ...EVENTS_DEFAULT]) if (EVENT_TIES[e.name] && !names.has(e.name) && tie(e.name)) { names.add(e.name); evs.push({ ...e, on: true }); }
  let P = R; try { P = GE.analyze(clone(g), { ...engineSettings(), useEvents: true, evGroups: {}, events: evs }); } catch (e) {}
  for (const k of R.ranked) for (const m of P.outcomes[k]?.matches || []) for (const h of m.sc.hits || []) {
    if (h.hop) continue; // only exact links
    let kind = '', why = '';
    if (/^ev_/.test(h.cat)) {
      const ev = EV_KEYS.find(e => h.t.includes(e)); const t = ev && tie(ev); if (!t) continue;
      kind = 'event'; why = `${nm(t.side)}: ${t.note || t.tag}`;
    } else {
      const c = coaches.find(c => h.t.includes(c.p.name) || h.t.includes(`"${c.last}"`));
      if (c) { kind = 'coach'; why = `${c.p.name}, ${nm(c.p.side)} coach`; }
      else if (h.cat === 'team' && /^"/.test(h.t) && h.owner) { kind = 'name'; why = `${nm(h.owner)}'s name`; }
      else continue;
    }
    const key = m.e.t + '|' + h.t; if (seen.has(key)) continue; seen.add(key);
    out.push({ o: k, kind, n: m.e.n, rec: m.e.t, link: h.t, why });
  }
  return out;
}
let plotOpen = false;
function plotHTML() {
  const L = plotLinks(), K = { event: 'Event', coach: 'Coach', name: 'Name' }, order = { event: 0, coach: 1, name: 2 };
  const by = R.ranked.map(o => ({ o, rows: L.filter(x => x.o === o).sort((a, b) => order[a.kind] - order[b.kind]) })).filter(x => x.rows.length);
  const counts = Object.keys(K).map(k => [k, L.filter(x => x.kind === k).length]).filter(([, n]) => n), pk = (() => { try { return peakLinks().length; } catch (e) { return 0; } })(); const ot = (() => { try { return otPoints().length; } catch (e) { return 0; } })();
  return `<details class="plot" id="plotBox"${plotOpen ? ' open' : ''}>
    <summary><span class="pl-t">Plot</span><span class="pl-s">Player milestones tied to story themes, and links tied to these teams</span>
      <span class="pl-c">${pk ? `<i class="pk-peak">${pk} peak</i>` : ''}${ot ? `<i class="pk-ot">${ot} OT/SO</i>` : ''}${counts.map(([k, n]) => `<i class="pk-${k}">${n} ${K[k].toLowerCase()}${n > 1 ? 's' : ''}</i>`).join('') || (pk || ot ? '' : '<i>none found</i>')}</span></summary>
    <div class="pl-body">${peakHTML()}${otHTML()}${storiesHTML()}${firstHTML()}<h3 class="pl-h">Team stories</h3><p class="muted small">Shown on its own. It does not change the pick or the shares. An event only appears when it belongs to one of the teams (its city, state, country, nickname or arena).</p>
    ${by.map(({ o, rows }) => `<h3 style="--c:${OC[o]}">If ${esc(R.outcomes[o].label)}</h3><ul class="pl-list">${rows.map(x => `<li class="pk-${x.kind}">
      <span class="pl-k">${K[x.kind]}</span><div><b>${esc(x.rec)}</b><span class="pl-l">${esc(x.link)}</span><small>${esc(x.why)}</small></div></li>`).join('')}</ul>`).join('') || '<p class="muted">No story links for this match yet.</p>'}</div></details>`;
}
document.addEventListener('toggle', e => { if (e.target.id === 'plotBox') plotOpen = e.target.open; }, true);

/* ---------- Player stories: a player's or coach's next milestone checked against the story themes ---------- */
const ST_DAY = 864e5, stD = s => new Date(s + 'T12:00:00Z');
function storyCiphers() { const on = Object.keys(CIPHERS).filter(k => (S.set.ciphers || {})[k]); return on.length ? on : ['ord', 'red', 'rev', 'rred']; }
// every value of a phrase in the chosen ciphers: [{n, k}]
const vals = (p, ks) => ks.map(k => ({ n: gem(p, k), k })).filter(x => x.n > 0);
const cn = k => CIPHERS[k]?.short || k;
// the numbers a person brings to the game: next milestone, current total, next season number, age, jersey
function personNumbers(p, sport) {
  const N = [], add = (n, what, main, rec) => { n = +n; if (Number.isInteger(n) && n > 0) N.push({ n, what, main: !!main, rec: !!rec, unit }); };
  const unit = p.role === 'coach' ? 'win' : p.gw != null && p.gw !== '' ? 'win' : sport === 'mlb' ? 'home run' : 'goal';
  const total = p.role === 'coach' ? p.cw : p.gw != null && p.gw !== '' ? p.gw : p.ga;
  if (total !== '' && total != null && +total >= 0 && !(p.role === 'player' && +p.ga === 0 && (p.gw == null || p.gw === ''))) {
    add(+total + 1, `next career ${unit} is his ${ord(+total + 1)}`, true, true); N[N.length - 1].goalNo = true; add(+total, `on ${total} career ${unit}s`, false, true);
  }
  if (p.role === 'player' && +p.gs >= 0 && p.gs !== '' && p.gs != null && !(p.gw != null && p.gw !== '')) add(+p.gs + 1, `next goal is his ${ord(+p.gs + 1)} of the season`, false, true);
  if (p.born) { const b = stD(p.born), g = stD(S.game.date); let a = g.getUTCFullYear() - b.getUTCFullYear(); if (g < new Date(Date.UTC(g.getUTCFullYear(), b.getUTCMonth(), b.getUTCDate(), 12))) a--; add(a, `${a} years old`); }
  if (p.jersey) add(p.jersey, `wears ${p.jersey}`);
  // which game this is for him: career, against this opponent, at home / on the road (counts are games before this one)
  const opp = nm(p.side === 'home' ? 'away' : 'home'), venue = p.side === 'home' ? 'home' : 'road', gm = (v, what) => { if (v !== '' && v != null && +v >= 0) { add(+v + 1, what(+v + 1), false, true); N[N.length - 1] && (N[N.length - 1].game = true); } };
  gm(p.cg, n => `${ord(n)} career game${p.role === 'coach' ? ' as head coach' : ''}`);
  gm(p.cgVs, n => `${ord(n)} game vs ${opp}`);
  gm(p.cgVenue, n => `${ord(n)} ${venue} game`);
  // career goals at home / on the road (Plot-only field gaHR, so the scorer decode is unchanged)
  if (p.role === 'player' && p.gaHR !== '' && p.gaHR != null && +p.gaHR >= 0) { const n = +p.gaHR + 1; add(n, `next ${venue} goal is his ${ord(n)} career ${venue} goal`, false, true); N[N.length - 1].goalNo = true; }
  return N;
}
// the ways the game date sits from a theme date: years since, days/weeks/months to or from its anniversary
function spansTo(ds, gd) {
  const d = stD(ds), md = ds.slice(4), yr = gd.getUTCFullYear(), out = [];
  let last = stD(yr + md); if (last > gd) last = stD((yr - 1) + md); const next = stD(stD(yr + md) > gd ? yr + md : (yr + 1) + md);
  const yrs = last.getUTCFullYear() - d.getUTCFullYear(), after = Math.round((gd - last) / ST_DAY), before = Math.round((next - gd) / ST_DAY);
  if (yrs > 0) out.push({ n: yrs, kind: 'yrs', rest: after, t: after ? `${yrs} years, ${after} days after` : `exactly ${yrs} years after` });
  if (after > 0) out.push({ n: after, kind: 'd', t: `${after} days after the anniversary of` });
  if (before > 0) out.push({ n: before, kind: 'd', t: `${before} days before the anniversary of` });
  if (after > 0 && after % 7 === 0) out.push({ n: after / 7, kind: 'w', t: `exactly ${after / 7} weeks after the anniversary of` });
  if (before > 0 && before % 7 === 0) out.push({ n: before / 7, kind: 'w', t: `exactly ${before / 7} weeks before the anniversary of` });
  // the whole span since the date itself (not its anniversary): days, exact weeks, exact months
  const tot = Math.round((gd - d) / ST_DAY);
  if (tot > 0) { out.push({ n: tot, kind: 'tot', t: `${tot} days since` }); if (tot % 7 === 0) out.push({ n: tot / 7, kind: 'tot', t: `exactly ${tot / 7} weeks since` }); }
  if (tot > 0 && d.getUTCDate() === gd.getUTCDate()) { const tm = (gd.getUTCFullYear() - d.getUTCFullYear()) * 12 + gd.getUTCMonth() - d.getUTCMonth(); if (tm > 0) out.push({ n: tm, kind: 'tot', t: `exactly ${tm} months since` }); }
  if (d.getUTCDate() === gd.getUTCDate()) { // same day of the month: whole months
    const ma = (gd.getUTCFullYear() - last.getUTCFullYear()) * 12 + gd.getUTCMonth() - last.getUTCMonth(), mb = 12 - ma;
    if (ma > 0 && ma < 12) { out.push({ n: ma, kind: 'm', t: `exactly ${ma} months after the anniversary of` }); out.push({ n: mb, kind: 'm', t: `exactly ${mb} months before the anniversary of` }); }
  }
  return out;
}
function playerStories() {
  const g = S.game, ks = storyCiphers(), gd = stD(g.date), out = [];
  for (const p of (g.people || []).filter(p => p.name && (p.role === 'coach' || p.role === 'player'))) {
    const nums = personNumbers(p, g.sport); if (!nums.some(x => x.main)) continue;
    const forms = [...new Set([p.name, p.name.split(/\s+/).slice(-1)[0], ...String(p.aliases || '').split(',').map(s => s.trim())].filter(s => s && s.length > 2))];
    const nameVals = forms.flatMap(f => vals(f, ks).map(v => ({ ...v, f })));
    for (const T of STORY_THEMES) {
      const links = [], seen = new Set(), push = (t, w, r, gn) => { if (!seen.has(t)) { seen.add(t); links.push({ t, w, r: !!r, gn: !!gn }); } };
      const phr = T.phrases.flatMap(ph => vals(ph, ks).map(v => ({ ...v, ph })));
      for (const x of nums) {
        for (const [n, lab] of T.keys) if (n === x.n) push(`${x.what} = ${n} (${lab})`, x.main ? 3 : 2, x.rec, x.goalNo);
        for (const v of phr) if (v.n === x.n && v.n >= 10) push(`${x.what} ↔ "${v.ph}" = ${v.n} (${cn(v.k)})`, x.main ? 2 : 1, x.rec, x.goalNo);
      }
      for (const a of nameVals) for (const b of phr) if (a.n === b.n && a.n >= 20) push(`"${a.f}" = ${a.n} (${cn(a.k)}) = "${b.ph}" (${cn(b.k)})`, 1);
      for (const a of nameVals) for (const [n, lab] of T.keys) if (a.n === n && n >= 10) push(`"${a.f}" = ${n} (${cn(a.k)}) (${lab})`, 1);
      // "N years, D days": the leftover days must tie to the player too, or the link does not count
      const restTie = d => nums.find(x => x.n === d) || nameVals.find(a => a.n === d && d >= 10);
      for (const [dn, ds] of T.dates.filter(([dn]) => /skull and bones|bonesm[ae]n|yale founded|huntington russell|alphonso taft|9\/11|world trade center|\bwtc\b|bin laden/i.test(dn))) for (const sp0 of spansTo(ds, gd)) {
        let sp = sp0;
        if (sp.kind === 'yrs' && sp.rest) { const r = restTie(sp.rest); if (!r) continue; sp = { ...sp, t: `${sp.t.replace(/ after$/, '')} (${sp.rest} = ${r.what || `"${r.f}" (${cn(r.k)})`}) after` }; }
        for (const x of nums) if (sp.n === x.n && (sp.kind === 'tot' ? x.rec && sp.n >= 10 : x.game ? sp.n >= 2 : sp.kind === 'yrs' ? sp.n >= 10 : sp.n > 0)) push(`${x.what}: ${sp.t} ${dn}`, x.game ? (sp.kind === 'yrs' ? 2 : 3) : x.main || x.goalNo ? 3 : 1, x.rec, x.goalNo);
        for (const a of nameVals) if ((sp.kind === 'yrs' || sp.kind === 'tot') && sp.n === a.n && sp.n >= 10) push(`"${a.f}" = ${sp.n} (${cn(a.k)}): ${sp.t} ${dn}`, 1);
      }
      const score = links.reduce((s, l) => s + l.w, 0);
      if (links.some(l => l.r) && links.length >= 3 && score >= 5) { // a story must touch the record itself
        const m = nums.find(x => x.main), key = T.keys.find(([n]) => n === m.n);
        out.push({ p, T, links: links.sort((a, b) => b.gn - a.gn || b.r - a.r || b.w - a.w), score, goal: links.filter(l => l.gn), game: links.filter(l => l.r && /\d(st|nd|rd|th) (career |home |road )?game.*: /.test(l.t) && !/↔/.test(l.t)).sort((a, b) => b.w - a.w)[0], head: `${p.name} can ${m.unit === 'win' ? 'earn' : m.unit === 'home run' ? 'hit' : 'score'} career ${m.unit} ${m.n}${key ? ` (${key[1]})` : ''}` });
      }
    }
  }
  return out.sort((a, b) => b.score - a.score);
}
function storiesHTML() {
  let L = []; try { L = playerStories(); } catch (e) {}
  if (!L.length) return '<h3 class="pl-h">Player stories</h3><p class="muted small">No player or coach milestone ties to a story theme here yet. Stories need career totals (goals, wins) in the match file.</p>';
  return `<h3 class="pl-h">Player stories</h3><ul class="pl-list">${L.slice(0, 8).map(s => `<li class="pk-story"><span class="pl-k">${esc(s.T.name.split(' /')[0])}</span><div>
    <b>${esc(s.head)}</b>${s.game ? `<span class="pl-l">Span: ${esc(s.game.t.split(':')[0])} – ${esc(s.game.t.split(': ').slice(1).join(': '))}</span>` : ''}<span class="pl-l pl-goal">${s.goal.length ? `Goal # ties: ${s.goal.length}` : 'No tie to the goal number found'}</span><small>${esc(nm(s.p.side))} · ${s.links.length} links</small><ul class="pl-sub">${s.links.map(l => `<li${l.gn ? ' class="gn"' : ''}>${esc(l.t)}</li>`).join('')}</ul></div></li>`).join('')}</ul>`;
}

/* ---------- First goalscorer: first-goal phrases checked against each player (display only) ---------- */
const big = k => !/red/i.test(k) && !/red/i.test(CIPHERS[k]?.name || '');
function firstScorerStories() {
  const g = S.game, ks = storyCiphers(), out = [];
  const fp = FIRST_PHRASES.map(ph => ({ ph, v: Object.fromEntries(ks.map(k => [k, gem(ph, k)])) }));
  const themeVals = STORY_THEMES.flatMap(T => [...T.phrases.flatMap(ph => ks.map(k => ({ n: gem(ph, k), k, ph, T }))), ...T.keys.map(([n, lab]) => ({ n, k: null, ph: lab, T }))]);
  for (const p of (g.people || []).filter(p => p.role === 'player' && p.name && (p.gw == null || p.gw === ''))) {
    if (+p.ga === 0 && p.ga !== '' && p.ga != null && !(+p.gs > 0)) continue; // goalies kept as ga 0 in older files
    const forms = [...new Set([p.name, p.name.split(/\s+/).slice(-1)[0], ...String(p.aliases || '').split(',').map(s => s.trim())].filter(s => s && s.length > 2))];
    const nums = personNumbers(p, g.sport).filter(x => x.n >= 10);
    const nameBig = forms.flatMap(f => ks.filter(big).map(k => ({ n: gem(f, k), k, f }))).filter(v => v.n >= 60);
    const links = [], seen = new Set(), push = (t, w) => { if (!seen.has(t)) { seen.add(t); links.push({ t, w }); } };
    for (const f of fp) {
      for (const nf of forms) {
        const same = ks.filter(k => f.v[k] >= 20 && f.v[k] === gem(nf, k));
        if (same.length >= 2) push(`"${f.ph}" = "${nf}" in ${same.length} ciphers (${same.map(k => `${cn(k)} ${f.v[k]}`).join(', ')})`, 4);
        // single matches only count in the big-number ciphers (reductions collide too often)
        else for (const k of ks.filter(big)) for (const k2 of ks.filter(big)) if (f.v[k] >= 60 && f.v[k] === gem(nf, k2)) push(`"${f.ph}" = ${f.v[k]} (${cn(k)}) = "${nf}" (${cn(k2)})`, 2);
        // the same two numbers in swapped ciphers
        for (const [a, b] of [['red', 'rred'], ['ord', 'rev']]) if (ks.includes(a) && ks.includes(b) && f.v[a] >= 20 && f.v[a] === gem(nf, b) && f.v[b] === gem(nf, a)) push(`"${f.ph}" and "${nf}" swap the same pair: ${f.v[a]} / ${f.v[b]} (${cn(a)} ↔ ${cn(b)})`, 3);
      }
      for (const x of nums) for (const k of ks) if (f.v[k] === x.n && (big(k) || x.n === +p.jersey)) push(`"${f.ph}" = ${x.n} (${cn(k)}) ↔ ${x.what}`, x.game ? 2 : 1);
      // a theme only joins in when the phrase, the theme and the player's own name all share the number
      for (const t of themeVals) for (const k of ks.filter(big)) { const own = nameBig.find(v => v.n === t.n); if (own && f.v[k] === t.n && (!t.k || big(t.k))) push(`"${f.ph}" = ${t.n} (${cn(k)}) = ${t.k ? `"${t.ph}" (${cn(t.k)})` : t.ph} = "${own.f}" (${cn(own.k)}) · ${t.T.name}`, 1); }
    }
    const score = links.reduce((s, l) => s + l.w, 0), strong = links.filter(l => l.w >= 3).length, name = links.filter(l => l.w >= 2).length;
    if (strong >= 1 && name >= 3) out.push({ p, links: links.sort((a, b) => b.w - a.w), score });
  }
  return out.sort((a, b) => b.score - a.score);
}
function firstHTML() {
  let L = []; try { L = firstScorerStories(); } catch (e) {}
  if (!L.length) return '';
  return `<h3 class="pl-h">First goalscorer</h3><ul class="pl-list">${L.slice(0, 4).map(s => `<li class="pk-first"><span class="pl-k">First goal</span><div>
    <b>${esc(s.p.name)} to score first</b><small>${esc(nm(s.p.side))} · ${s.links.length} links</small><ul class="pl-sub">${s.links.slice(0, 10).map(l => `<li>${esc(l.t)}</li>`).join('')}</ul></div></li>`).join('')}</ul>`;
}

/* ---------- Peak links (rule from the 11 Dec results; marked only, never weighted) ----------
   A team's SEASON record lands on the time since a past meeting of the two teams,
   and the result points the same way as that meeting (its winner wins again). */
const H2H_RE = /since (.+?)'s last (win|loss|draw) vs (.+?)(?: at home| on the road)? \(/;
function peakLinks(RR = R) {
  if (!RR || !RR.outcomes) return [];
  const g = S.game, all = [];
  for (const k of RR.outs) for (const m of RR.outcomes[k].matches || []) for (const h of m.sc.hits || []) {
    if (h.hop || h.cat !== 'teamdate' || !h.span) continue;
    const x = h.t.match(H2H_RE); if (x) all.push({ k, m, h, x });
  }
  const out = [], seen = new Set(), keys = [];
  for (const a of all) {
    if (!/\(season\)/.test(a.m.e.t)) continue;
    const [, X, res, Y] = a.x, lastWinner = res === 'draw' ? 'draw' : res === 'win' ? X : Y;
    const winner = a.k === 'draw' ? 'draw' : g[a.k]?.name;
    if (winner !== lastWinner) continue;
    keys.push(a.k + '|' + a.h.key);
    const key = a.k + '|' + a.m.e.key; if (seen.has(key)) continue; seen.add(key);
    out.push({ o: a.k, m: a.m, h: a.h, why: lastWinner === 'draw' ? 'That meeting was a draw, and this points to another draw' : `${lastWinner} won that meeting and win again here` });
  }
  // meeting-date form (rule from the 12 Dec results): the date of a past meeting, read as a number,
  // lands on the records of one result only. That result is the Peak, whoever won the meeting.
  const DATE_RE = /^(.+?)'s last (win|loss|draw) vs (.+?)(?: at home| on the road)? \d+\/\d+ → \d+$/, byT = new Map();
  for (const k of RR.outs) for (const m of RR.outcomes[k].matches || []) for (const h of m.sc.hits || []) {
    if (h.hop || h.cat !== 'teamdate' || h.span || !DATE_RE.test(h.t)) continue;
    if (!byT.has(h.t)) byT.set(h.t, []); byT.get(h.t).push({ k, m, h });
  }
  const one = [...byT.values()].filter(L => new Set(L.map(a => a.k)).size === 1);
  // if one-sided meeting dates point to different results, they cancel out and none is marked
  const dOuts = new Set(one.map(L => L[0].k));
  for (const L of dOuts.size === 1 ? one : []) {
    for (const a of L) {
      keys.push(a.k + '|' + a.h.key);
      const key = a.k + '|' + a.m.e.key; if (seen.has(key)) continue; seen.add(key);
      out.push({ o: a.k, m: a.m, h: a.h, date: true, why: 'The date of that meeting lands only on this result' });
    }
  }
  out.pkKeys = new Set(keys);
  return out;
}

/* ---------- overtime / shootout (rule from the 12 Dec results; marked only, never weighted) ----------
   In hockey a team's losses count regulation only, so "stay on N losses" also comes true when it loses
   in overtime or a shootout. When that is a team's strongest record, a point for it is decoded. */
function otPoints(RR = R) {
  if (!RR || !RR.outcomes || !cfg().otl) return [];
  const out = [];
  for (const side of ['home', 'away']) {
    const top = (RR.outcomes[side]?.matches || [])[0];
    if (top && /can stay on \d+ losses$/.test(top.e.t)) out.push({ side, m: top, ot: (RR.outcomes[side === 'home' ? 'away' : 'home']?.matches || []).filter(m => m.e.t.startsWith(nm(side)) && /OT loss/.test(m.e.t)) });
  }
  return out;
}
function otHTML() {
  let L = []; try { L = otPoints(); } catch (e) {}
  if (!L.length) return '';
  return `<h3 class="pl-h">Overtime / shootout</h3><p class="muted small">Losses here count regulation only, so a team that loses in overtime or a shootout also stays on its losses and gets a point. When that is a team's strongest record, the decode reads a point for it. Marked only: it doesn't change the pick or the shares.</p>
  <ul class="pl-list">${L.map(p => `<li class="pk-ot"><span class="pl-k">OT/SO</span><div><b>Leans to a point for ${esc(nm(p.side))}</b><span class="pl-l">Strongest record: ${esc(p.m.e.t)}. It comes true with a ${esc(nm(p.side))} win or an overtime/shootout loss.</span>${p.ot.length ? `<small>Also decoded: ${esc(p.ot.map(m => m.e.t).join('; '))}</small>` : ''}</div></li>`).join('')}</ul>`;
}
let pkCache = { R: null, v: [] };
const isPeak = (o, h) => { if (pkCache.R !== R) pkCache = { R, v: peakLinks() }; return !!(pkCache.v.pkKeys && pkCache.v.pkKeys.has(o + '|' + h.key)); };
function peakHTML() {
  let L = []; try { L = peakLinks(); } catch (e) {}
  if (!L.length) return '';
  return `<h3 class="pl-h">Peak links</h3><p class="muted small">Two forms. A team's season record equals the time since a past meeting of the two teams, pointing to the same winner as that meeting (11 Dec: 3 of 4 games, right each time). Or the date of a past meeting, read as a number, lands on the records of one result only (12 Dec). If meeting dates point to different results, none is marked. Marked only: it doesn't change the pick or the shares.</p>
  <ul class="pl-list">${L.map(p => `<li class="pk-peak"><span class="pl-k">Peak</span><div><b>${esc(p.m.e.t)}</b><span class="pl-l">${esc(p.h.t)}</span><small>Points to: ${esc(R.outcomes[p.o].label)} · ${esc(p.why)}</small></div></li>`).join('')}</ul>`;
}
