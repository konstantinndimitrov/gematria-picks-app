/* ===== Gematria engine · Players: each player's own decode, link levels and strength ===== */
// called by analyze() (js/engine/analyze.js) with what it has worked out for the match; returns every player and the scorer pick
function decodePlayers(ctx) {
  const { PRIMARY, W1, base, baseline, d, dayWords, ents, facts, famous, g, gt, jerseys, label, left, lwOf, makeScore, nameOf, nameVals, outs, phrase, ranked, rd, s, stat, strength, w1 } = ctx;
  // athletes in the famous people list: a player is never linked to another player's birthday
  const OTHER_PLAYERS = new Set(['Michael Jordan', 'LeBron James', 'Kobe Bryant', 'Tom Brady', 'Babe Ruth', 'Tiger Woods', 'Roger Federer', 'Serena Williams', 'Pele', 'Diego Maradona', 'Cristiano Ronaldo', 'Lionel Messi', 'David Beckham', 'Wayne Gretzky', 'Mario Lemieux', 'Sidney Crosby', 'Gordie Howe', 'Bobby Orr', 'Jaromir Jagr']);
  const NOT_PERSONAL = new Set(['teamdate', 'ann', 'echo']);
  // events reach players only from Skull and Bones (and its Bonesmen, Yale, Russell, Taft) and 9/11 (WTC, bin Laden); every other event stays with the teams
  const PLAYER_EV = /skull and bones|bonesm[ae]n|yale founded|huntington russell|alphonso taft|9\/11|world trade center|\bwtc\b|bin laden/i;
  // a player's decode uses only his own sources (birthday, goals, games, jersey, milestones, his spans) and the match day itself
  // (weekday, date numerology, day of year, Moon and Sun, the phrase library, Skull and Bones / 9/11 events). Nothing about the teams:
  // no team names, venue, team results, club history, season start, key dates, coaches or team records.
  const DAY_CATS = new Set(['datec', 'doy', 'num', 'sky', 'lib', 'venue']);
  // wider ties (user's choice, 18 Dec 2026, Gematrinator-style touchdown decodes): his own team's name and city, its founding date,
  // and every event reach the player too. Off with s.playerWide === false (back to Skull and Bones / 9/11 only, no team sources)
  const wide = s.playerWide !== false, evPass = b => wide || PLAYER_EV.test(b.t || '');
  // his age never counts toward his goals (user's choice, 27 Dec 2026)
  const ownOf = p => b => b.person ? b.person === p.name && b.cat !== 'age' : DAY_CATS.has(b.cat) || (String(b.cat || '').startsWith('ev_') && evPass(b))
    || (wide && b.owner === p.side && (b.cat === 'team' || (b.cat === 'club' && /founded|awarded|approved/.test(b.t || ''))));
  const scorers = [];
  // link levels: numbers by source, to measure how rare a kind of match is around a number
  const baseByN = new Map(); for (const b of base) { if (!baseByN.has(b.n)) baseByN.set(b.n, []); baseByN.get(b.n).push(b); }
  const kindAt = (n, kind, ok) => (baseByN.get(n) || []).some(b => b.cat === kind && ok(b));
  // rarity = share of the 30 nearest numbers that also have a source of this kind (0 = only this number, 1 = everywhere)
  const rarity = (n, kind, ok) => { let c = 0, t = 0; for (let k = Math.max(1, n - 15); k <= n + 15; k++) { if (k === n) continue; t++; if (kindAt(k, kind, ok)) c++; } return t ? c / t : 1; };
  // gold needs a direct match with a source about this match; events, library words and the sky stay bronze, prime/composite steps reach silver at most
  const CORE = new Set(['team', 'name', 'datec', 'doy', 'num', 'season', 'teamdate', 'club', 'pmile', 'bday', 'kin', 'drought', 'count', 'jersey', 'phrase', 'venue']);
  const LEVEL = (r, cat, hop) => !CORE.has(cat) ? 'bronze' : hop ? (r < 0.1 ? 'silver' : 'bronze') : r < 0.1 ? 'gold' : r < 0.3 ? 'silver' : 'bronze';
  const isPlayer = p => roleOf(p) === 'player';
  // a coach's birthday spans and age only count for team records, never for players
  const coachBday = b => b.role === 'coach' && (b.cat === 'bday' || b.cat === 'age');
  // timespan rule (user's choice, 18 Dec 2026): a player can score on any day, so a word or name matching a number proves nothing alone.
  // A player's record or name link only counts when that number is also a timespan to the match day (his birthday, debut, last goal,
  // a Skull and Bones / 9/11 date, or the day of the year). Off with s.playerSpans === false.
  const spanRule = s.playerSpans !== false;
  const isSpan = b => !!b.span || b.cat === 'doy';
  if (stat) for (const p of g.people || []) {
    if (!isPlayer(p)) continue;
    if (!p.name) continue;
    const L = [];
    const oppN = nameOf(p.side === 'home' ? 'away' : 'home'), venue = p.side === 'away' ? 'on the road' : 'at home';
    if (has(p.gs)) L.push({ n: +p.gs + 1, t: `${p.name} can reach ${+p.gs + 1} ${stat} this season`, kind: 'Season' });
    if (has(p.ga)) L.push({ n: +p.ga + 1, t: `${p.name} can score career ${w1} #${+p.ga + 1}`, kind: 'Career' });
    if (has(p.gsVs)) L.push({ n: +p.gsVs + 1, t: `${p.name} can score ${w1} #${+p.gsVs + 1} vs ${oppN} this season`, kind: `vs ${oppN}, season` });
    if (has(p.gaVs)) L.push({ n: +p.gaVs + 1, t: `${p.name} can score ${w1} #${+p.gaVs + 1} vs ${oppN} all-time`, kind: `vs ${oppN}, all-time` });
    if (has(p.gsVenue)) L.push({ n: +p.gsVenue + 1, t: `${p.name} can score ${w1} #${+p.gsVenue + 1} ${venue} this season`, kind: `${venue}, season` });
    if (has(p.gsClub)) L.push({ n: +p.gsClub + 1, t: `${p.name} can score ${w1} #${+p.gsClub + 1} for ${nameOf(p.side === 'away' ? 'away' : 'home')}`, kind: 'Club' });
    if (has(p.gaVenue)) L.push({ n: +p.gaVenue + 1, t: `${p.name} can score ${w1} #${+p.gaVenue + 1} ${venue} all-time`, kind: `${venue}, all-time` });
    if (has(p.draft) && +p.draft >= 1 && s.birthLinks !== false) L.push({ n: +p.draft, t: `${p.name} was the ${ord(+p.draft)} pick in his draft`, kind: 'Draft' });
    for (const part of String(p.tallies || '').split(',')) {
      const m = /^\s*(.*?)\s*(\d+)\s*$/.exec(part); if (!m) continue;
      L.push({ n: +m[2] + 1, t: `${p.name} can score ${m[1] || 'other'} ${w1} #${+m[2] + 1}`, kind: m[1] || 'other' });
    }
    const list = L.filter(e => e.n >= 1).map(e => ({ ...e, share: 1, key: e.t }));
    if (!list.length) continue;
    const ow = p.side === 'home' || p.side === 'away' ? p.side : null;
    // personal decode: only this player's own sources, plus match-day, library, event and team-name sources
    const own = ownOf(p);
    const mine = h => !h.nw && own(h);
    const sfn0 = makeScore(mine), NOPE = { pts: 0, raw: {}, hits: [] };
    const sfn = !spanRule ? sfn0 : n => { const q = sfn0(n); return q.hits.some(isSpan) ? q : NOPE; };
    const st = strength(list, ow, null, sfn), bl = baseline(list, ow, st.C, s.trials || 300, sfn);
    const matches = []; list.forEach((e, i) => { const q = sfn(e.n); if (q.pts) matches.push({ e, sc: q, str: st.per[i] }); });
    const jc = jerseys.find(x => x.name === p.name), jb = jc ? 0.5 * lwOf('jersey') : 0;
    // his name (every form) against the match-day numbers and his own spans to the match
    const forms = s.nameForms !== false ? nameForms(p.name) : [{ t: p.name, form: 'full' }];
    const allForms = [...forms, ...String(p.aliases || '').split(',').map(x => x.trim()).filter(Boolean).map(t => ({ t, form: 'alias' }))];
    if (s.nameTrans !== false) for (const f of nameTrans(p.name)) if (!allForms.some(x => x.t === f.t)) allForms.push(f);
    if (W1) for (const f of forms.filter(x => x.form === 'full' || x.form === 'surname')) allForms.push({ t: `${f.t} ${W1}`, form: 'goal' });
    if (W1 === 'Goal' && s.goalPhrases !== false && roleOf(p) === 'player') for (const t of goalPhrases(p, forms)) if (!allForms.some(f => f.t === t)) allForms.push({ t, form: 'goal' });
    const pv = nameVals(allForms);
    const dayName = [];
    if (s.nameDay !== false) {
      const dayNums = new Map(); let rank = 0; const put = (n, l) => { if (n >= 1 && !dayNums.has(n)) dayNums.set(n, { l, r: rank }); };
      // his own spans first (birthday, last goals), then the season, then the date itself
      for (const b of base) if (b.fam != null && b.person === p.name && PRIMARY.has(b.form)) put(b.n, b.t);
      rank = 1;
      // the date calculator rows above "Days left in year" first, then "Days left", the day of the month and the rest
      const dnLab = x => x.kind === 'doy' ? lc1(x.t) : `date numerology ${x.n} (${x.t})`;
      rank = 2; dateNums(gt).forEach((x, i) => { if (i <= 5) put(x.n, dnLab(x)); });
      rank = 2.5; for (const [n, l] of facts) put(n, l); dateNums(gt).forEach((x, i) => { if (i > 5) put(x.n, dnLab(x)); });
      rank = 3; for (const [n, l] of dayWords) put(n, `the match day: ${l}`);
      const evNums = new Map();
      if (s.goalPhrases !== false) for (const b of base) if (b.fam != null && !b.person && String(b.cat).startsWith('ev_') && own(b) && PRIMARY.has(b.form) && b.n >= 10 && !evNums.has(b.n)) evNums.set(b.n, b.t);
      const seenDN = new Set();
      for (const [n, rs0] of pv) {
        const cands = [[n, '']];
        if (s.dropZeros !== false && n > 100 && /0/.test(String(n))) { const z = +String(n).replace(/0/g, ''); if (z) cands.push([z, `, ${n} without zeros is ${z},`]); }
        for (const [c, how] of cands) {
          let reads = rs0, day = null, r = 0;
          if (dayNums.has(c)) { day = dayNums.get(c).l; r = dayNums.get(c).r; }
          else { reads = rs0.filter(x => x.form === 'goal'); if (reads.length && evNums.has(c)) { day = evNums.get(c); r = 4; } }
          const k = c + '|' + day; if (!day || seenDN.has(k)) continue; seenDN.add(k);
          dayName.push({ n: c, reads, how, day, rank: r });
        }
      }
      dayName.sort((a, b) => a.rank - b.rank || a.n - b.n);
    }
    const twins = [];
    for (const f of famous) {
      if (f.name.trim().toLowerCase() === p.name.trim().toLowerCase()) continue;
      for (const [d, how] of OTHER_PLAYERS.has(f.name) ? [] : [[f.after, 'after'], [f.before, 'before']]) if (d >= 1 && f.vals.has(d) && pv.has(d)) twins.push({ n: d, famous: f.name, born: f.born, how, mine: pv.get(d), theirs: f.vals.get(d) });
    }
    // his own spans (birthday, last goals) that land on a match-day number, directly or without zeros
    const spanDay = [], seenSD = new Set();
    if (s.nameDay !== false) for (const b of base) {
      if (b.fam == null || b.person !== p.name) continue;
      const cands = [[b.n, '']]; if (b.n > 100 && /0/.test(String(b.n))) cands.push([+String(b.n).replace(/0/g, ''), `${b.n} without zeros is `]);
      for (const [c, how] of cands) if (c >= 1 && facts.has(c) && !seenSD.has(b.t)) { seenSD.add(b.t); spanDay.push({ n: c, span: b.t, text: `${cap1(b.t)}: ${how}${c}, ${facts.get(c)}.` }); }
    }
    // the story in his name: a symbol in the name opens a theme of words and dates
    const story = [], echo = [], deep = [], seenS = new Set(), low = allForms.map(f => f.t.toLowerCase()).join(' | ');
    if (s.stories !== false) for (const th of s.themes || []) {
      const every = (th.triggers || []).includes('*'); // '*' opens the theme for every player, but only his own name or shirt counts
      if (!every && !(th.triggers || []).some(t => low.includes(t))) continue;
      const wv = nameVals((th.words || []).map(t => ({ t, form: 'symbol' })));
      if (!every && has(p.jersey)) for (const r of wv.get(+p.jersey) || []) if (echo.length < 6) echo.push({ n: +p.jersey, mine: { t: `shirt #${p.jersey}` }, theirs: r });
      if (!every) for (const [v, mine] of pv) for (const r of wv.get(v) || []) if (!mine.some(m => m.t.toLowerCase() === r.t.toLowerCase()) && echo.length < 6 && !echo.some(e => e.theirs.t === r.t)) echo.push({ n: v, mine: mine[0], theirs: r });
      const evs = [], ser = new Map();
      for (const e of th.events || []) {
        if (!wide && !PLAYER_EV.test(e.name || '')) continue;
        const et = pd(e.date); if (isNaN(et)) continue;
        if (e.annual) { const an = anniv(et, gt); if (an.last !== gt) evs.push({ name: e.name, t: an.last }); evs.push({ name: e.name, t: an.next }); continue; }
        if (e.series) { const k = ser.get(e.series) || {}; if (et < gt && (!k.last || et > k.last.t)) k.last = { name: e.name, t: et }; if (et > gt && (!k.next || et < k.next.t)) k.next = { name: e.name, t: et }; ser.set(e.series, k); continue; }
        if (et !== gt) evs.push({ name: e.name, t: et });
      }
      for (const k of ser.values()) { if (k.last) evs.push(k.last); if (k.next) evs.push(k.next); }
      if (every) {
        // a theme open to every player needs depth: 4+ kinds of tie on one number, at least one his own and one from the theme
        const ties = new Map(), tie = (n, kind, text) => { if (!(n >= 10)) return; if (!ties.has(n)) ties.set(n, new Map()); if (!ties.get(n).has(kind)) ties.get(n).set(kind, text); };
        for (const [v, rs] of pv) tie(v, 'name', rd(rs[0]));
        if (has(p.jersey)) tie(+p.jersey, 'shirt', `shirt #${p.jersey}`);
        for (const e of list) tie(e.n, 'goal', e.t);
        for (const [v, rs] of wv) tie(v, 'word', rd(rs[0]));
        for (const e of evs) { const past = e.t < gt, [a, b] = past ? [e.t, gt] : [gt, e.t]; for (const x of spansX(a, b, s.inclusive)) tie(x.n, 'date', `${x.t} ${past ? 'after' : 'before'} ${e.name} (${fmt(e.t)})`); }
        for (const [n, l] of facts) tie(n, 'day', l);
        dateNums(gt).forEach(x => tie(x.n, 'day', `date numerology ${x.n}`));
        for (const [n, m] of ties) { const k = [...m.keys()]; if (k.length >= 4 && k.some(x => x === 'name' || x === 'shirt' || x === 'goal') && k.some(x => x === 'word' || x === 'date')) deep.push({ n, theme: th.name, ties: [...m.values()] }); }
        continue;
      }
      for (const e of evs) {
        const past = e.t < gt, [a, b] = past ? [e.t, gt] : [gt, e.t];
        for (const x of spansX(a, b, s.inclusive)) {
          if (x.n < 10) continue;
          const mine = pv.get(x.n), word = wv.get(x.n), r = mine ? mine[0] : word ? word[0] : null; if (!r) continue;
          const key = x.n + '|' + r.t + (every ? '|' + e.name : ''); if (seenS.has(key)) continue; seenS.add(key);
          story.push({ n: x.n, strong: !!mine, every, theme: th.name, text: `${rd(r)}, and the match is ${x.t} ${past ? 'after' : 'before'} ${e.name} (${fmt(e.t)}).` });
        }
      }
    }
    story.sort((a, b) => b.strong - a.strong || a.n - b.n);
    const all = [], seenA = new Set();
    for (const b of base) {
      if (!pv.has(b.n) || b.n < 10 || !own(b) || (b.person === p.name && b.cat === 'name')) continue;
      const k = b.n + '|' + b.t; if (seenA.has(k)) continue; seenA.add(k);
      all.push({ n: b.n, read: pv.get(b.n)[0], src: b.t, cat: b.cat });
    }
    for (const [v, rs0] of pv) for (const l of links(v, s)) {
      const tg = list.filter(e => e.n === l.n).map(e => e.t);
      if (facts.has(l.n)) tg.push(facts.get(l.n));
      for (const t of tg) { const k = l.n + '|' + rs0[0].t + '|' + t; if (seenA.has(k)) continue; seenA.add(k); all.push({ n: l.n, read: rs0[0], src: `${l.t}, which matches ${t}`, cat: 'link' }); }
    }
    const prio = c => c === 'record' ? 0 : ['pmile', 'bday', 'kin', 'drought', 'datec', 'doy', 'num', 'season', 'teamdate', 'club', 'team', 'ann'].includes(c) ? 1 : 2;
    all.sort((a, b) => prio(a.cat) - prio(b.cat) || a.n - b.n);
    // every link of his name or goal numbers, ranked by how rare that kind of match is (a prime/composite step counts as 3x as common)
    const ok = b => own(b) && !(b.person === p.name && b.cat === 'name'), lv = [], seenL = new Set();
    const addL = (n, mine, b, hop, via) => { const k = n + '|' + mine + '|' + b.t; if (n < 10 || seenL.has(k)) return; seenL.add(k);
      const r = Math.min(1, rarity(n, b.cat, ok) * (hop ? 3 : 1)); lv.push({ n, mine, src: b.t, via, cat: b.cat, r: +r.toFixed(3), level: LEVEL(r, b.cat, hop) }); };
    const myNums = [...[...pv].map(([v, rs0]) => [v, rd(rs0[0])]), ...list.map(e => [e.n, e.t])];
    const spanAt = n => !spanRule || (baseByN.get(n) || []).some(b => ok(b) && isSpan(b));
    const nPV = pv.size;
    myNums.forEach(([v, mine], i) => {
      const okR = b => ok(b) && !(i >= nPV && b.nw); // the goal-count rows come after his name values
      if (spanAt(v)) for (const b of baseByN.get(v) || []) if (okR(b)) addL(v, mine, b, false);
      for (const l of links(v, s)) if (spanAt(l.n)) for (const b of baseByN.get(l.n) || []) if (okR(b)) addL(l.n, mine, b, true, l.t);
    });
    const LO = { gold: 0, silver: 1, bronze: 2 }; lv.sort((a, b) => LO[a.level] - LO[b.level] || a.r - b.r || a.n - b.n);
    const uniq = l => new Set(lv.filter(x => x.level === l).map(x => x.n)).size; // each number counts once per level
    const levels = { gold: uniq('gold'), silver: uniq('silver'), bronze: uniq('bronze'), list: lv.slice(0, 40) };
    levels.score = +(levels.gold + 0.3 * levels.silver).toFixed(2);
    const nd = (spanRule ? 0 : Math.min(3, new Set(dayName.map(x => x.n)).size)) * 0.4 * lwOf('nameday'), tb = Math.min(2, twins.length) * 0.5 * lwOf('twin');
    const sdb = Math.min(2, spanDay.length) * 0.3 * lwOf('nameday'), stb = Math.min(1, story.reduce((a, x) => a + (x.every ? 0 : x.strong ? 0.5 : 0.25), 0)) * lwOf('story'); // themes open to every player only show, never score
    matches.sort((a, b) => (b.str?.v || 0) - (a.str?.v || 0));
    const pf = [];
    for (const x of dayName.slice(0, 3)) pf.push({ nameday: true, n: x.n, text: `${x.reads.slice(0, 2).map(rd).join(', ')}${x.how || ''} matches ${x.day}.`, w: 50 });
    for (const x of story.filter(x => x.strong && !x.every).slice(0, 2)) pf.push({ story: true, n: x.n, text: x.text, w: 70 });
    for (const x of spanDay.slice(0, 2)) pf.push({ spanday: true, n: x.n, text: x.text, w: 55 });
    for (const x of twins.slice(0, 2)) pf.push({ twin: true, n: x.n, text: `Birthday twin: ${rd(x.mine[0])} and ${rd(x.theirs[0])}, and the match is ${x.n} days ${x.how} ${x.famous}'s birthday (born ${x.born}).`, w: 60 });
    if (jc) pf.push({ jersey: true, n: jc.jersey, text: `${p.name} wears #${jc.jersey}: ${jc.why.join('; ')}.` });
    for (const m of matches) for (const h of m.sc.hits) if (h.hop === 0 || h.chainWith) pf.push({ n: m.e.n, chain: !!h.chainWith, text: h.chainWith ? `${cap1(h.t)}: the same span also gives ${h.chainWith.x.n}, ${h.chainWith.fact}. ${m.e.t}.` : `${cap1(h.t)} → ${m.e.t}`, w: h.chainWith ? 100 : h.wt });
    const lgT = pd(p.lastGoal), drought = isNaN(lgT) ? null : Math.round((gt - lgT) / 864e5);
    scorers.push({ name: p.name, side: p.side, label: p.name, drought, entries: list, matches, C: st.C, web: st.web, webSrc: st.webSrc, links: st.links, ...bl, zBase: bl.z, z: bl.z + jb + nd + tb + sdb + stb, zRec: bl.z + jb + nd + tb + sdb + stb, pctRec: bl.pct, gs: has(p.gs) ? +p.gs : 0, jersey: jc || null, dayName, twins, spanDay, story, echo, deep: deep.sort((a, b) => b.ties.length - a.ties.length || a.n - b.n), all, levels, forms: allForms, findings: pf.slice(0, 1).concat(pf.slice(1).sort((a, b) => (b.w || 0) - (a.w || 0))).slice(0, 8) });
  }
  // strength: one third each of record numbers (vs random, with name bonuses), gold/silver name links and season goals,
  // each ranked among this match's players. Over 4 EPL seasons the top player scored 34.9% of the time (records alone 26.5%, random 23.3%)
  if (s.strengthMix !== false && scorers.length > 1) {
    const rk = f => { const v = scorers.map(f); return v.map(x => (v.filter(y => y < x).length + 0.5 * (v.filter(y => y === x).length - 1)) / (v.length - 1)); };
    const a = rk(p => p.zRec), b = rk(p => p.levels.score), c = rk(p => p.gs);
    const m = scorers.map((p, i) => (a[i] + b[i] + c[i]) / 3), mu = m.reduce((x, y) => x + y, 0) / m.length;
    const sd = Math.sqrt(m.reduce((x, y) => x + (y - mu) ** 2, 0) / m.length);
    scorers.forEach((p, i) => { p.mix = { rec: a[i], links: b[i], goals: c[i] }; p.pct = m[i]; p.z = sd > 0 ? (m[i] - mu) / sd : 0; });
  }
  scorers.sort((a, b) => b.z - a.z);
  // form gate (user's choice, 16 Dec 2026): the pick and "Solid" need a league goal this season and, when the date is known,
  // a goal in the last s.formDays days (45). Past seasons: Premier League #1 hit 17.4% -> 20.9% (2025-26), 10.0% -> 15.1% (2026-27); NHL about the same
  const fd = s.formDays ?? 45;
  scorers.forEach(p => { p.form = fd <= 0 || (p.gs > 0 && (p.drought == null || p.drought <= fd)); });
  // "Solid": the few players who stand clearly above this match's field, like a team lean (display only, never changes the scorer pick)
  const solidZ = s.solidZ ?? 1.5, solidMax = s.solidMax ?? 3;
  scorers.forEach(p => { p.solid = false; });
  scorers.filter(p => p.z >= solidZ && p.form).slice(0, solidMax).forEach(p => { p.solid = true; });
  const top = scorers.find(p => p.form), scorerPick = top && top.z >= (s.scorerZ ?? 1.5) ? top : null;
  return { scorers, scorerPick };
}
