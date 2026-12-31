/* ===== Gematria engine · The match decode: sources, records, outcomes, scores and players ===== */
/* --- main analysis ---
   1. decode every word, date and number around the match (signals), then link them by prime/composite position
   2. list the record numbers each possible result would create
   3. cross-reference: score each record number by the signals that hit it, with convergence, web, team affinity and span-chain bonuses
   4. refill the records with random nearby numbers to get the chance level, then project each result
   5. do the same for scorelines and for goalscorers */
// a person is a coach or a player; files can say so, otherwise anyone with no playing stats is a coach
const PLAYER_KEYS = ['careerDebut', 'careerFirstGoal', 'cg', 'debut', 'signed', 'firstGoal', 'gpClub', 'gsClub', 'jersey', 'gs', 'ga', 'gsVs', 'gaVs', 'gsVenue', 'gaVenue', 'lastGoal', 'lastVs', 'lastHome', 'lastAway', 'lastOther', 'tallies', 'gpVs'];
const roleOf = p => p.role === 'coach' || p.role === 'player' ? p.role : PLAYER_KEYS.some(k => p[k] !== '' && p[k] != null) ? 'player' : 'coach';
// NHL: which teams played the day before this match (from their last win and last loss)
function playedYesterday(g) {
  const out = { home: false, away: false }; if (g?.sport !== 'nhl' || !/^\d{4}-\d\d-\d\d$/.test(g.date || '')) return out;
  const y = new Date(Date.parse(g.date + 'T00:00:00Z') - 864e5).toISOString().slice(0, 10);
  for (const sd of ['home', 'away']) out[sd] = g[sd]?.lastWin === y || g[sd]?.lastLoss === y;
  return out;
}
/* coach and arena links come after records, team names and points (user's choice, 23 Dec 2026): half weight, so a coach's name or an
   arena date hitting directly (1.5) stays below a team name two steps away (1.69); no bonus as an extra kind of source; listed last */
const LATE_W = 0.5, LATE_DATE = /\b(head coach|coach|manager)\b|\b(arena|stadium|centre|center|garden|park|field|place)\b.*\bopened\b/i;
/* THE USER'S ORDER OF LINKS, NHL and NBA (29 Dec 2026, chosen pair by pair; tools/link_order_test.js holds the answers): how much
   link h counts on record line e under result o. Sources: a count from the two teams' last meeting, any other last win or loss, a team
   name, the start of the season; theme phrases, today's date, events and coaches are weak, except a phrase on an
   all-time number. Lines: a win-loss record or an all-time win or loss is worth more, points and overtime losses less. Win to win and loss to loss beat a crossed pair. */
// since 31 Dec 2026 arenas, cities and states are no source here; the place inside the team's name ("New York" in New York Knicks) counts as a team name
const ORDERED = new Set(['nhl', 'nba']), ARENA_DATE = /\b(arena|stadium|centre|center|garden|park|field|place)\b.*\bopened\b/i, STRONG_LINK = 1, ALL_TIME = /all-time/i, LOW_LINE = /^[po]$/; // points and overtime losses
const placeOf = t => { const n = String(t?.name || '').trim(), a = String(t?.aliases || '').split(',').map(x => x.trim()).filter(x => x && n.endsWith(' ' + x)).sort((x, y) => y.length - x.length)[0]; return a ? n.slice(0, -a.length).trim() : ''; };
function linkSource(h, e) {
  if (h.late) return 0.3;
  if (h.cat === 'teamdate') return !h.span ? 0.8 : / vs /.test(h.t) ? 2.4 : 1.4;
  if (h.cat === 'team') return 1.3;
  if (h.cat === 'season') return 1.1;
  if (h.cat === 'club') return 0.8;
  return h.cat === 'lib' && ALL_TIME.test(e.t) && !LOW_LINE.test(e.key.split('|')[1]) ? 1.8 : 0.3;
}
function linkOrder(h, e, o, tiers = true) {
  const f = e.key.split('|')[1], last = h.cat === 'teamdate' && h.span ? /'s last (win|loss)\b/.exec(h.t)?.[1] : null;
  const same = last && !LOW_LINE.test(f) && h.owner === e.side && (last === 'win') === (o === e.side);
  // the user's rounds of 30 Dec 2026: the opponent's name beats the team's own and equals the team's last win or loss; days, weeks and months count the same
  const src = linkSource(h, e), opp = h.cat === 'team' && src >= STRONG_LINK && h.owner && h.owner !== e.side, form = tiers && h.fam != null ? 1 / (SPAN_TIER[h.form] || 1) : 1;
  return src * (opp ? 1.6 : 1) * form * (LOW_LINE.test(f) ? 0.4 : /^c/.test(f) || ALL_TIME.test(e.t) ? 1.3 : 1) * (same ? 1.5 : 1);
}
function analyze(g, s) {
  const ordered = ORDERED.has(g.sport);
  const cips = Object.keys(CIPHERS).filter(k => s.ciphers[k]);
  const gt = pd(g.date);
  if (isNaN(gt)) return { error: 'Set a match date.' };
  const stat = s.stat || '', W1 = word(stat), w1 = W1.toLowerCase();
  const base = [], fams = new Map();
  let famId = 0;
  let curLate = false; // reading an arena or a coach date (coach and arena come after records, team names and points)
  let curPerson = null, curRole = null, curEw = 1; // curEw: age weight of the event being read (evAge)
  const add = (n, t, cat, owner = null, key = t, fam = null, form = null, meta = null) => {
    if (!Number.isInteger(n) || n < 1 || s.cats[cat] === false) return; // exact whole numbers only, nothing rounded
    const late = curLate || (!!curPerson && curRole === 'coach');
    if ((late && s.dropLate) || (s.dropKeys && s.dropKeys.includes(key))) return; // What if (tools menu): sources switched off for one trial
    const x = { n, t, cat, owner, key, fam, form, person: curPerson, role: curPerson ? curRole : null, ...(curEw !== 1 ? { ew: curEw } : {}), ...(late ? { late: true } : {}), ...(meta || {}) };
    base.push(x); if (fam != null) fams.get(fam).members.push(x);
  };
  const satOK = (k, v) => (k !== 'sat' && k !== 'rsat') || v >= (s.satMin ?? 300);
  const variants = p => { const out = [p]; if (/ and /i.test(p)) out.push(p.replace(/ and /gi, ' & ')); if (/&/.test(p)) out.push(p.replace(/\s*&\s*/g, ' and ')); return out; };
  const phrase = (p, cat, owner = null) => { p = String(p || '').trim(); if (!p) return; for (const v of variants(p)) for (const k of cips) if (satOK(k, gem(v, k))) add(gem(v, k), `"${v}" = ${gem(v, k)} (${CIPHERS[k].short})`, cat, owner, `"${v}"`, null, null, { ph: v, ck: k }); };
  // a span family: every form of one span (days, weeks+days, months+days...) so chains can be found
  const spanFam = (a, b, label, cat, owner, ext, meta = {}) => {
    const id = famId++; fams.set(id, { id, label, from: a, to: b, members: [], ...meta });
    const seenN = new Set(); for (const x of (ext ? spansX : spans)(a, b, s.inclusive)) { if (seenN.has(x.n)) continue; seenN.add(x.n); add(x.n, `${x.t} ${label}`, cat, owner, `${x.t} ${label}`, id, x.form, { ...meta, span: { from: a, to: b, read: x.t } }); }
  };
  const dateAsNum = (t, label, cat, owner) => { const [M, D] = md2(t); add(+`${M}${D}`, `${label} ${M}/${D} → ${M}${D}`, cat, owner); if (M !== D) add(+`${D}${M}`, `${label} ${D}/${M} → ${D}${M}`, cat, owner); };
  const teams = { home: g.home || {}, away: g.away || {} };
  const nameOf = side => teams[side].name || (side === 'home' ? 'Home' : 'Away');
  for (const side of ['home', 'away']) { const t = teams[side], ow = s.nameSwap ? (side === 'home' ? 'away' : 'home') : side; phrase(t.name, 'team', ow); for (const a of String(t.aliases || '').split(',')) phrase(a, 'team', ow); phrase(ordered ? placeOf(t) : t.city, 'team', ow); } // nameSwap: each team's names credited to the other (Swap check)
  if (s.useLib) for (const p of s.library || []) phrase(p, 'lib');

  // the date itself
  const d = new Date(gt), wd = WD[d.getUTCDay()], mo = MONTHS[d.getUTCMonth()], dn = d.getUTCDate(), M = d.getUTCMonth() + 1;
  phrase(wd, 'datec'); phrase(`${mo} ${ord(dn)}`, 'datec'); phrase(`${mo} ${dn}`, 'datec');
  const ruler = RULER[wd]; if (ruler) phrase(ruler, 'datec'); if (ruler) for (const k of cips) if (satOK(k, gem(ruler, k))) add(gem(ruler, k), `${wd} is ruled by ${ruler}: "${ruler}" = ${gem(ruler, k)} (${CIPHERS[k].short})`, 'datec', null, `"${ruler}"`);
  dateAsNum(gt, 'match date', 'datec');
  (g.phrases || []).forEach((p, i) => { if (ordered && !i) return; curLate = i === 0; phrase(p, 'phrase'); }); // the first phrase is the venue
  curLate = true;
  // a neutral-site venue (VENUES): its city, country and words, shared by both teams
  const VEN = (!ordered && s.venueOn !== false && typeof VENUES !== 'undefined') ? VENUES[String((g.phrases || [])[0] || '').trim()] : null;
  if (VEN) for (const w of [VEN.city, VEN.country, ...(VEN.words || [])]) phrase(w, 'venue');
  curLate = false;
  const facts = new Map();
  const fact = (n, label) => { if (n >= 1 && !facts.has(n)) facts.set(n, label); };
  // date calculator rows: the five numerologies and the day of year (above "Days left in year") weigh DCALC_TOP, the rest 1
  dateNums(gt).forEach((x, i) => { if (x.kind !== 'doy') add(x.n, `${x.n} date numerology: ${x.t}`, 'num', null, undefined, null, null, { dw: i < 5 ? DCALC_TOP : 1 }); if (!x.kind && i < 5) fact(x.n, `date numerology ${x.n}`); });
  const dy = doy(gt), left = diy(gt) - dy;
  add(dy, `${ord(dy)} day of the year`, 'doy', null, undefined, null, null, { dw: DCALC_TOP }); add(left, `${left} days left in the year`, 'doy', null, undefined, null, null, { dw: 1 }); add(dn, `the ${ord(dn)} of the month`, 'doy', null, undefined, null, null, { dw: 1 });
  fact(dn, `the ${ord(dn)} of the month`); fact(dy, `day ${dy} of the year`); fact(left, `${left} days left in the year`);
  // the match-day numbers spelled out and decoded ("one hundred sixteen")
  for (const [n, l] of [...facts]) if (n >= 10 && n < 10000) { const w = numWords(n); for (const k of cips) { const v = gem(w, k); if (satOK(k, v)) add(v, `${l} in words: "${w}" = ${v} (${CIPHERS[k].short})`, 'num', null, `"${w}"`, null, null, { ph: w, ck: k, nw: true }); } }

  // people
  for (const p of g.people || []) {
    if (!p.name) continue;
    curPerson = p.name; curRole = roleOf(p);
    const ow = p.side === 'home' || p.side === 'away' ? p.side : null, opp = nameOf(p.side === 'home' ? 'away' : 'home');
    const forms = s.nameForms !== false ? nameForms(p.name) : [{ t: p.name, form: 'full' }];
    for (const f of forms) phrase(f.t, 'name', ow);
    for (const a of String(p.aliases || '').split(',')) phrase(a, 'name', ow);
    if (s.nameTrans !== false && curRole === 'player') for (const f of nameTrans(p.name)) phrase(f.t, 'name', ow); // George = Jorge
    if (W1 && (has(p.gs) || has(p.ga) || p.tallies)) { phrase(`${p.name} ${W1}`, 'name', ow); const sur = forms.find(f => f.form === 'surname'); if (sur) phrase(`${sur.t} ${W1}`, 'name', ow); }
    if (W1 === 'Goal' && s.goalPhrases !== false && curRole === 'player') for (const t of goalPhrases(p, forms)) if (!new RegExp(` ${W1}$`).test(t) || !(has(p.gs) || has(p.ga) || p.tallies)) phrase(t, 'name', ow);
    if (has(p.jersey)) add(+p.jersey, `${p.name} wears #${p.jersey}`, 'jersey', ow);
    if (has(p.gp)) add(+p.gp + 1, `${p.name}'s ${ord(+p.gp + 1)} game this season`, 'count', ow);
    if (has(p.cg) && curRole === 'player') add(+p.cg + 1, `${p.name}'s ${ord(+p.cg + 1)} career game`, 'count', ow);
    if (has(p.draft) && +p.draft >= 1 && curRole === 'player') add(+p.draft, `${p.name} was the ${ord(+p.draft)} pick in his draft`, 'pmile', ow, undefined, null, null, { pOnly: true });
    if (has(p.gpVs)) add(+p.gpVs + 1, `${p.name}'s ${ord(+p.gpVs + 1)} game vs ${opp}`, 'count', ow);
    if (has(p.gpClub)) add(+p.gpClub + 1, `${p.name}'s ${ord(+p.gpClub + 1)} game for ${nameOf(p.side === 'away' ? 'away' : 'home')}`, 'count', ow);
    // signing dates (p.signed) are kept in the data but never connected
    for (const [k, lab] of [['debut', 'club debut'], ['firstGoal', `first ${w1 || 'goal'} for the club`], ['careerDebut', 'first career game'], ['careerFirstGoal', `first career ${w1 || 'goal'}`]]) {
      const t = pd(p[k]); if (isNaN(t) || t >= gt) continue;
      const lbl = `${p.name}'s ${lab}`;
      spanFam(t, gt, `since ${lbl} (${fmt(t)} → ${fmt(gt)})`, 'pmile', ow, true);
      const an = anniv(t, gt);
      if (an.last === gt) add(an.yearsLast, `match is on the ${ord(an.yearsLast)} anniversary of ${p.name}'s ${lab}`, 'pmile', ow);
      else if (an.last !== t) spanFam(an.last, gt, `after the anniversary of ${p.name}'s ${lab} (${fmt(an.last)} → ${fmt(gt)})`, 'pmile', ow, false);
      spanFam(gt, an.next, `before the anniversary of ${p.name}'s ${lab} (${fmt(gt)} → ${fmt(an.next)})`, 'pmile', ow, false);
    }
    const bt = pd(p.born);
    if (!isNaN(bt) && bt < gt) {
      const an = anniv(bt, gt);
      add(an.yearsLast, `${p.name} is ${an.yearsLast} years old`, 'age', ow);
      if (an.last === gt) add(an.yearsLast, `match is on ${p.name}'s ${ord(an.yearsLast)} birthday`, 'bday', ow);
      else spanFam(an.last, gt, `after ${p.name}'s birthday (${fmt(an.last)} → ${fmt(gt)})`, 'bday', ow, false);
      spanFam(gt, an.next, `before ${p.name}'s birthday (${fmt(gt)} → ${fmt(an.next)})`, 'bday', ow, false);
      dateAsNum(bt, `${p.name} born`, 'bday', ow);
      spanFam(bt, gt, `since ${p.name} was born (${fmt(bt)} → ${fmt(gt)})`, 'bday', ow, true);
      { const by = new Date(bt).getUTCFullYear(), bd = doy(bt); add(by, `${p.name} was born in ${by}`, 'bday', ow); add(bd, `${p.name} was born on day ${bd} of the year`, 'bday', ow); add(diy(bt) - bd, `${p.name} was born with ${diy(bt) - bd} days left in the year`, 'bday', ow); }
    }
    // birth ties (user's choice, 19 Dec 2026, Gematrinator-style): a player's birth against his own coach's and every
    // person born in the event library ("Pope Francis born"), in every unit; and being born on one of their birthdays. Player decode only.
    // Never against another player's birthday (user's choice, 27 Dec 2026).
    if (s.birthLinks !== false && curRole === 'player' && !isNaN(bt)) {
      const P = { pOnly: true }, ties = [];
      for (const q of g.people || []) {
        if (q === p || !q.name || q.side !== p.side) continue; const qt = pd(q.born); if (isNaN(qt)) continue;
        if (roleOf(q) === 'coach') ties.push([qt, `coach ${q.name}`, true]);
      }
      if (s.useEvents !== false) for (const e of s.events || []) { const m = /^(.*?)\s+born$/i.exec(String(e.name || '').trim()); const et = pd(e.date); if (m && !isNaN(et) && (s.evGroups || {})[e.group] !== false) ties.push([et, m[1], true]); }
      for (const [qt, who, ext] of ties) {
        if (qt === bt) continue;
        const [a, b] = qt < bt ? [qt, bt] : [bt, qt], rel = qt < bt ? `after ${who}` : `before ${who}`;
        spanFam(a, b, `${p.name} was born ${rel} (${fmt(qt)} / ${fmt(bt)})`, 'kin', ow, ext, P);
        const ad = new Date(a), bd2 = new Date(b);
        if (ad.getUTCMonth() === bd2.getUTCMonth() && ad.getUTCDate() === bd2.getUTCDate()) { const yrs = bd2.getUTCFullYear() - ad.getUTCFullYear(); add(yrs, qt < bt ? `${p.name} was born on ${who}'s ${ord(yrs)} birthday` : `${who} was born on ${p.name}'s ${ord(yrs)} birthday`, 'kin', ow, undefined, null, null, P); }
      }
    }
    const goalDates = [];
    if (p.lastGoal) goalDates.push([p.lastGoal, `${p.name}'s last ${w1 || 'goal'}`]);
    if (p.lastVs) goalDates.push([p.lastVs, `${p.name}'s last ${w1 || 'goal'} vs ${opp}`]);
    if (p.lastHome) goalDates.push([p.lastHome, `${p.name}'s last ${w1 || 'goal'} at home`]);
    if (p.lastAway) goalDates.push([p.lastAway, `${p.name}'s last ${w1 || 'goal'} away`]);
    for (const part of String(p.lastOther || '').split(',')) { const m = /^(.*?)\s*(\d{4}-\d{2}-\d{2})\s*$/.exec(part.trim()); if (m) goalDates.push([m[2], `${p.name}'s last ${w1 || 'goal'} ${m[1] || ''}`.trim()]); }
    for (const [ds, lab] of goalDates) { const t = pd(ds); if (!isNaN(t) && t < gt) spanFam(t, gt, `since ${lab} (${fmt(t)} → ${fmt(gt)})`, 'drought', ow, true); }
    curPerson = null; curRole = null;
  }
  // team result dates
  const TD = [['lastWin', 'last win'], ['lastLoss', 'last loss'], ['lastDraw', 'last draw'], ['lastWinVenue', 'last win {ven}'], ['lastLossVenue', 'last loss {ven}'], ['lastDrawVenue', 'last draw {ven}'],
    ['lastWinVs', 'last win vs {opp}'], ['lastLossVs', 'last loss vs {opp}'], ['lastDrawVs', 'last draw vs {opp}'], ['lastWinVsVenue', 'last win vs {opp} {ven}'], ['lastLossVsVenue', 'last loss vs {opp} {ven}']];
  for (const side of ['home', 'away']) for (const [k, lab] of TD) {
    const t = pd(teams[side][k]); if (isNaN(t) || t >= gt) continue;
    const l = lab.replace('{opp}', nameOf(side === 'home' ? 'away' : 'home')).replace('{ven}', side === 'home' ? 'at home' : 'on the road');
    dateAsNum(t, `${nameOf(side)}'s ${l}`, 'teamdate', side);
    spanFam(t, gt, `since ${nameOf(side)}'s ${l} (${fmt(t)} → ${fmt(gt)})`, 'teamdate', side, true);
  }
  // key dates and the event library
  const dated = [...(g.keyDates || []).filter(k => k.label && !(ordered && ARENA_DATE.test(k.label))).map(k => ({ name: k.label, date: k.date, cat: 'ann' })), ...(s.events || []).map(e => ({ name: e.name, date: e.date, cat: 'ev_' + (e.group || 'mine'), annual: e.annual })), ...((VEN && VEN.dates) || []).map(x => ({ name: x.label, date: x.date, cat: 'venue' }))];
  for (const e of dated) {
    const et = pd(e.date); if (isNaN(et)) continue; curLate = e.cat === 'venue' || (e.cat === 'ann' && LATE_DATE.test(e.name));
    // Events library: near events weigh more, old ones less; a match exactly on the anniversary keeps the top weight
    if (s.evDecay !== false && e.cat.startsWith('ev_')) {
      const an = anniv(et, gt), on = an.last === gt && (e.annual || an.yearsLast >= 1);
      curEw = on ? 1.5 : evAge(e.annual ? Math.min(diff(an.last, gt), diff(gt, an.next)) : Math.abs(diff(et, gt)));
    }
    if (!e.annual) {
      if (et < gt) spanFam(et, gt, `since ${e.name} (${fmt(et)} → ${fmt(gt)})`, e.cat, null, true);
      else if (et > gt) spanFam(gt, et, `before ${e.name} (${fmt(gt)} → ${fmt(et)})`, e.cat, null, true);
    }
    if (et < gt || e.annual) {
      const an = anniv(et, gt);
      if (an.last === gt) add(e.annual ? dn : an.yearsLast, e.annual ? `match is on ${e.name}` : `match is on the ${ord(an.yearsLast)} anniversary of ${e.name}`, e.cat, null, undefined, null, null, e.annual ? null : { span: { from: et, to: gt, read: `${an.yearsLast} years` } });
      else if (e.annual || an.last !== et) spanFam(an.last, gt, `after ${e.annual ? '' : 'the anniversary of '}${e.name} (${fmt(an.last)} → ${fmt(gt)})`, e.cat, null, false);
      spanFam(gt, an.next, `before ${e.annual ? '' : `the ${ord(an.yearsNext)} anniversary of `}${e.name} (${fmt(gt)} → ${fmt(an.next)})`, e.cat, null, false);
    }
    const eDoy = doy(et), eLeft = diy(et) - eDoy;
    add(eDoy, `${e.name} fell on day ${eDoy} of the year`, e.cat); add(eLeft, `${e.name} fell with ${eLeft} days left in the year`, e.cat);
    dateAsNum(et, e.name, e.cat);
    if (!e.annual) add(new Date(et).getUTCFullYear(), `${e.name} in ${new Date(et).getUTCFullYear()}`, e.cat);
    curEw = 1; curLate = false;
  }
  // club history: founded, stadium, trophies and other club dates (from the Clubs library)
  const clubDate = (label, ds, cat, owner, person) => {
    const v = String(ds || '').trim(); if (!v) return;
    if (/^\d{4}$/.test(v)) { const age = d.getUTCFullYear() - +v; if (age >= 1) add(age, `${label} ${v}: ${age} years`, cat, owner); return; }
    const et = pd(v); if (isNaN(et) || et >= gt) return;
    spanFam(et, gt, `since ${label} (${fmt(et)} → ${fmt(gt)})`, cat, owner, true);
    const an = anniv(et, gt);
    if (an.last === gt) add(an.yearsLast, `match is on the ${ord(an.yearsLast)} anniversary of ${label}`, cat, owner);
    else if (an.last !== et) spanFam(an.last, gt, `after the anniversary of ${label} (${fmt(an.last)} → ${fmt(gt)})`, cat, owner, false);
    spanFam(gt, an.next, `before the ${ord(an.yearsNext)} anniversary of ${label} (${fmt(gt)} → ${fmt(an.next)})`, cat, owner, false);
    if (an.yearsLast >= 1) add(an.yearsLast, `${an.yearsLast} years since ${label}`, cat, owner);
    dateAsNum(et, label, cat, owner);
  };
  if (s.clubsOn !== false) for (const side of ['home', 'away']) {
    const c = (s.clubs || {})[teams[side].name]; if (!c) continue; const nm0 = nameOf(side);
    curLate = true; if (c.stadium && !ordered) phrase(c.stadium, 'club', side); curLate = false;
    clubDate(`${nm0} founded`, c.founded, 'club', side);
    { const fy = +String(c.founded || '').slice(0, 4); if (fy > 1000) add(fy, `${nm0} founded in ${fy}`, 'club', side); }
    curLate = true; if (c.stadium && !ordered) clubDate(`${c.stadium} opened`, c.opened, 'club', side);
    for (const x of c.dates || []) if (x.label && !(ordered && ARENA_DATE.test(x.label))) { curLate = LATE_DATE.test(x.label); clubDate(x.label, x.date, 'club', side); }
    curLate = false;
  }
  // franchise founding (TEAM_FOUNDED, exact days only): for the player decode only (user's choice, 18 Dec 2026), never the team pick
  if (s.playerWide !== false && typeof TEAM_FOUNDED !== 'undefined') for (const side of ['home', 'away']) {
    const f = TEAM_FOUNDED[teams[side].name]; if (!f || /^\d{4}-\d{2}-\d{2}$/.test(String(((s.clubs || {})[teams[side].name] || {}).founded || ''))) continue; // a club entry with an exact day already covers it
    const et = pd(f[0]); if (isNaN(et) || et >= gt) continue; const P = { pOnly: true }, an = anniv(et, gt);
    spanFam(et, gt, `since ${f[1]} (${fmt(et)} → ${fmt(gt)})`, 'club', side, true, P);
    if (an.last === gt) add(an.yearsLast, `match is on the ${ord(an.yearsLast)} anniversary of ${f[1]}`, 'club', side, undefined, null, null, P);
    else if (an.last !== et) spanFam(an.last, gt, `after the anniversary of ${f[1]} (${fmt(an.last)} → ${fmt(gt)})`, 'club', side, false, P);
    spanFam(gt, an.next, `before the ${ord(an.yearsNext)} anniversary of ${f[1]} (${fmt(gt)} → ${fmt(an.next)})`, 'club', side, false, P);
  }
  // season start for this league, and each team's first game of the season
  const ssT = (s.seasonStarts || []).map(pd).filter(t => !isNaN(t) && t <= gt && gt - t < 330 * DAY).sort((a, b) => b - a)[0];
  if (ssT != null) { if (ssT === gt) add(1, 'match is on the opening day of the season', 'season'); else spanFam(ssT, gt, `since the season started (${fmt(ssT)} → ${fmt(gt)})`, 'season', null, true); }
  for (const side of ['home', 'away']) { const t = pd(teams[side].firstGame); if (!isNaN(t) && t < gt && gt - t < 330 * DAY) spanFam(t, gt, `since ${nameOf(side)}'s first game of the season (${fmt(t)} → ${fmt(gt)})`, 'season', side, true); }
  // next match (look-ahead): today's new records are checked against the next game's date and opponent, like any other source
  for (const side of ['home', 'away']) {
    const nx = teams[side].next || {}, nt = pd(nx.date); if (isNaN(nt) || nt <= gt) continue;
    const lab = `${nameOf(side)}'s next match${nx.opp ? ` vs ${nx.opp}` : ''} (${fmt(nt)})`, opp = String(nx.opp || '').trim();
    if (opp) for (const k of cips) { const v = gem(opp, k); if (satOK(k, v)) add(v, `next opponent "${opp}" = ${v} (${CIPHERS[k].short})`, 'ahead', side, `"${opp}"`, null, null, { ph: opp, ck: k }); }
    dateNums(nt).forEach(x => add(x.n, `${lab}: ${x.kind === 'doy' ? lc1(x.t) : `date numerology ${x.t}`}`, 'ahead', side));
    dateAsNum(nt, lab, 'ahead', side);
    spanFam(gt, nt, `until ${lab}`, 'ahead', side, false);
  }
  for (const c of g.numbers || []) if (c.label && has(c.value) && !/ (division|conference|league) position$/i.test(c.label)) /* the user's rule: a place in the table is not a source */ add(+c.value, `${c.label} = ${c.value}`, 'custom');

  // which span forms are forced by the calendar (e.g. days since the last day of last month = today's date)
  const forced = (f, x) => {
    if (x.form !== 'd' || f.to !== gt) return false;
    const fd = new Date(f.from), lastOfPrev = Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), 0);
    if (s.inclusive) return (fd.getUTCDate() === 1 && fd.getUTCMonth() === d.getUTCMonth() && fd.getUTCFullYear() === d.getUTCFullYear() && x.n === dn) || (f.from === Date.UTC(d.getUTCFullYear(), 0, 1) && x.n === dy);
    return (f.from === lastOfPrev && x.n === dn) || (fd.getUTCMonth() === 11 && fd.getUTCDate() === 31 && fd.getUTCFullYear() === d.getUTCFullYear() - 1 && x.n === dy);
  };
  const PRIMARY = new Set(['d', 'md', 'wd', 'w', 'm', 'yd', 'ymd']);
  // chain partner: another form of the same span that lands on a date fact
  const chainOf = h => {
    if (h.fam == null || s.chains === false || s.cats.chain === false) return null;
    const f = fams.get(h.fam);
    for (const x of f.members) if (x !== h && x.n !== h.n && PRIMARY.has(x.form) && facts.has(x.n) && !forced(f, x)) return { x, fact: facts.get(x.n) };
    return null;
  };

  // link expansion
  const sig = base.map(b => ({ ...b, hop: 0, chain: [] }));
  let frontier = sig.slice();
  for (let h = 1; h <= s.hops; h++) {
    const next = [];
    for (const x of frontier) for (const l of links(x.n, s)) next.push({ ...x, n: l.n, hop: h, chain: [...x.chain, l.t] });
    for (const x of next) sig.push(x); frontier = next; // a loop, not push(...next): big hop lists overflow the stack in the worker
  }
  // prime chains: 127 is the 31st prime, 31 is the 11th prime, 11 is the 5th prime... every step is checked like any other number
  const pcRaw = [];
  if (s.primeChain !== false && s.hops >= 1) {
    const seenPC = new Set();
    for (const b of base) {
      if (b.n <= 10 || !isPrime(b.n) || seenPC.has(b.key + '|' + b.n)) continue; seenPC.add(b.key + '|' + b.n);
      const steps = []; let n = b.n, chain = [];
      while (isPrime(n) && steps.length < 6) {
        const k = pIdx[n]; if (k < (s.minNum ?? 8)) break; const t = `${n} is the ${ord(k)} prime`; chain = [...chain, t]; steps.push({ n: k, t });
        if (steps.length >= 2 && !(s.hops >= 2 && steps.length === 2)) sig.push({ ...b, n: k, hop: 2, chain, pchain: true });
        n = k;
      }
      pcRaw.push({ src: b, steps });
    }
  }
  const byNum = new Map();
  for (const x of sig) { if (!byNum.has(x.n)) byNum.set(x.n, []); byNum.get(x.n).push(x); }

  const LK = Math.min(1, Math.max(0.25, s.linkWeight ?? 0.75)), W = [3, 3 * LK, 3 * LK * LK], lw = s.learned || {};
  // sources strong enough that a one-link connection from them is shown as a key decode
  const STRONG = new Set(['team', 'datec', 'num', 'doy', 'teamdate', 'season', 'club', 'phrase', 'ann', 'venue']);
  const lwOf = c => s.learn && !ordered ? (lw[c] ?? 1) : 1;
  // date calculator rows (num/doy with dw) share one learned factor, so the top rows always outweigh "Days left in year" and below
  const lwDate = (lwOf('num') + lwOf('doy')) / 2, srcW = h => h.dw ? h.dw * lwDate : lwOf(h.cat);
  const teamSource = h => !h.nw && !h.pOnly && (!h.person || (h.role === 'coach' ? s.teamUsesCoaches !== false : s.teamUsesPlayers === true));
  /* rarity: how crowded the numbers around n are with this match's own direct sources. 1 at 100; crowded two-digit numbers go
     down to 0.6, thin three- and four-digit ones up to 1.6. Read from the 15 numbers around n, not from n itself, so a number
     where many sources meet is not punished for it. */
  const rarC = new Map(), crowd = n => { let c = 0, k = 0; for (let q = Math.max(1, n - 7); q <= n + 7; q++) { k++; c += new Set((byNum.get(q) || []).filter(h => h.hop === 0 && teamSource(h)).map(h => h.t)).size; } return c / k; };
  const crowd100 = crowd(100);
  const rar = n => { if (ordered || s.rarity === false || !crowd100) return 1; if (!rarC.has(n)) { const c = crowd(n); rarC.set(n, c ? Math.min(1.6, Math.max(0.6, (crowd100 / c) ** 0.3)) : 1.6); } return rarC.get(n); };
  /* THE WEIGHT OF ONE LINK (results and scores):
     step (direct 3, then x linkWeight per step) x rule record (Track record) x event age x span tier x rarity of the number.
     plain = the player decode: step and date rows only, as before */
  const makeScore = (filter, plain) => { const cache = new Map(); return function scoreNum(n) {
    if (cache.has(n)) return cache.get(n);
    const hits = (byNum.get(n) || []).filter(h => !filter || filter(h)), direct = new Set(hits.filter(h => h.hop === 0).map(h => h.t)), seen = new Set();
    const out = { pts: 0, raw: {}, hits: [] };
    for (const h of hits.slice().sort((a, b) => a.hop - b.hop)) {
      if (h.hop > 0 && direct.has(h.t)) continue;
      const key = h.t + '|' + h.hop; if (seen.has(key)) continue; seen.add(key);
      const wt = plain ? W[h.hop] * (h.dw || 1) : W[h.hop] * srcW(h) * (h.ew || 1) * (s.spanTiers !== false && h.fam != null ? SPAN_TIER[h.form] || 1 : 1) * rar(n) * (s.lateCA !== false && h.late ? LATE_W : 1), ch = chainOf(h);
      const cw = ch ? 1.5 * (plain ? 1 : lwOf('chain') * (s.lateCA !== false && h.late ? LATE_W : 1)) : 0;
      out.pts += wt; out.raw[h.cat] = (out.raw[h.cat] || 0) + W[h.hop];
      if (ch) { out.pts += cw; out.raw.chain = (out.raw.chain || 0) + 1.5; }
      out.hits.push({ ...h, wt, cw, chainWith: ch });
    }
    if (!plain && s.lateCA !== false) out.hits.sort((a, b) => !!a.late - !!b.late);
    cache.set(n, out); return out;
  }; };
  const scoreNum = makeScore(teamSource);
  const chance = n => { let t = 0, c = 0; for (let k = Math.max(1, n - 15); k <= n + 15; k++) { if (k === n) continue; c++; t += scoreNum(k).pts; } return c ? t / c : 0; };

  // jersey numbers checked against the match date (directly or one prime/composite step) and the player's own record
  const dayWords = new Map();
  for (const w of [wd, ruler].filter(Boolean)) for (const k of cips) { const v = gem(w, k); if (satOK(k, v) && !dayWords.has(v)) dayWords.set(v, `"${w}" = ${v} (${CIPHERS[k].short})`); }
  const dayFact = n => facts.get(n) || dayWords.get(n) || null;
  const jerseys = [];
  for (const p of g.people || []) {
    if (!p.name || !has(p.jersey) || s.cats.jersey === false) continue;
    const j = +p.jersey, found = [];
    for (const b of base) if (b.person === p.name && b.fam != null && b.n === j && PRIMARY.has(b.form) && !found.some(x => x.includes(b.t))) found.push(`#${j} = ${b.t}`);
    { const os = p.side === 'away' ? 'home' : 'away', ot = teams[os] || {}; for (const w of [ot.name, ...String(ot.aliases || '').split(',')].map(x => String(x || '').trim()).filter(Boolean)) for (const k of cips) if (gem(w, k) === j) found.push(`#${j} = opponent "${w}" = ${j} (${CIPHERS[k].short})`); }
    if (dayFact(j)) found.push(`#${j} matches ${dayFact(j)}`);
    for (const l of links(j, { composites: s.composites })) if (dayFact(l.n)) found.push(`${l.t}, which matches ${dayFact(l.n)}`);
    for (const r of g.records || []) if (r.who && r.who.trim().toLowerCase() === p.name.trim().toLowerCase() && has(r.w) && has(r.l) && +`${r.w}${r.l}` === j) found.push(`#${j} matches his ${r.split || ''} record ${r.w}-${r.l}`.replace('  ', ' '));
    if (found.length) jerseys.push({ name: p.name, side: p.side, jersey: j, why: found.slice(0, 3) });
  }

  // outcomes
  const outs = s.draws ? ['home', 'draw', 'away'] : ['home', 'away'];
  const label = o => o === 'draw' ? 'Draw' : `${nameOf(o)} win`;
  const ents = {};
  for (const o of outs) {
    const L = [];
    (g.records || []).forEach((r, i) => {
      if (r.side !== 'home' && r.side !== 'away') return;
      const who = `${r.who || nameOf(r.side)}${r.split ? ` (${r.split})` : ''}`;
      const res = o === r.side ? 'W' : o === 'draw' ? 'D' : 'L';
      const w = +r.w, dd = +r.d, l = +r.l, ot = +r.o, ti = +r.t;
      const push = (f, n, t, alt = 1) => L.push({ key: `${i}|${f}|${n}`, n, t: `${who} ${t}`, alt, side: r.side });
      const useO = s.otl && has(r.o);
      if (has(r.w)) res === 'W' ? push('w', w + 1, `can improve to ${w + 1} wins`) : push('w', w, `can stay on ${w} wins`);
      if (s.draws && has(r.d)) res === 'D' ? push('d', dd + 1, `can reach ${dd + 1} draws`) : push('d', dd, `can stay on ${dd} draws`);
      if (has(r.l)) res === 'L' ? push('l', l + 1, `can drop to ${l + 1} losses`) : push('l', l, `can stay on ${l} losses`);
      if (useO) res === 'L' ? push('o', ot + 1, `can reach ${ot + 1} OT losses (if it goes to overtime)`, 0.5) : push('o', ot, `can stay on ${ot} OT losses`);
      const h2h = /\bvs\b|all-time|h2h|head/i.test(r.split || '');
      const pts0 = has(r.pts) ? +r.pts : (!h2h && s.ptsWin && has(r.w) && (!s.draws || has(r.d)) ? s.ptsWin * w + (s.draws ? s.ptsDraw * dd : 0) + (useO ? (s.ptsOtl || 0) * ot : 0) + (has(r.t) ? (s.ptsTie || 0) * ti : 0) : null);
      if (pts0 != null && !r.noPts && (s.ptsWin || has(r.pts))) {
        const pw = s.ptsWin || 2, pdw = s.ptsDraw || 1;
        const p = pts0 + (res === 'W' ? pw : res === 'D' ? pdw : 0);
        push('p', p, res === 'L' ? `can stay on ${p} points` : `can move to ${p} points`);
        if (res === 'L' && s.otl && s.ptsOtl) push('p', pts0 + s.ptsOtl, `can move to ${pts0 + s.ptsOtl} points with an OT loss`, 0.5);
      }
      if (s.concat && has(r.w) && has(r.l)) {
        const nw = res === 'W' ? w + 1 : w, nd = res === 'D' ? dd + 1 : dd, nl = res === 'L' ? l + 1 : l;
        const verb = res === 'W' ? 'improve' : res === 'D' ? 'go' : 'drop';
        if (s.draws && has(r.d)) push('c', +`${nw}${nd}${nl}`, `can ${verb} to ${nw}-${nd}-${nl}`);
        if (useO) push('c', +`${nw}${nl}${ot}`, `can ${verb} to ${nw}-${nl}-${ot}`);
        push('c2', +`${nw}${nl}`, `can ${verb} to ${nw}-${nl}${s.draws || useO ? ' (wins-losses)' : ''}`);
        // unbeaten, the record reads wins-draws: Arsenal 7-1-0 at home is "7-1" ("Manchester United" = 71)
        if (s.draws && has(r.d) && nl === 0 && nd > 0) push('c3', +`${nw}${nd}`, `can ${verb} to ${nw}-${nd} (unbeaten)`);
        // the record reads exactly as the match date (12-19 on 12/19, or 19-12): rare, so it counts like the game's strongest link
        const [MM, DD] = md2(gt);
        if ((nw === MM && nl === DD) || (nw === DD && nl === MM)) L[L.length - 1].mirror = `record ${nw}-${nl} = match date ${MM}/${DD}`;
      }
    });
    // runs: games without a win / without a loss, wins / losses in a row (from the season's results)
    for (const [i, r] of (g.streaks || []).entries()) {
      if (r.side !== 'home' && r.side !== 'away') continue;
      const who = r.who || nameOf(r.side), res = o === r.side ? 'W' : o === 'draw' ? 'D' : 'L';
      const push = (f, n, t) => { if (n >= 2) L.push({ key: `run${i}|${f}|${n}`, n, t: `${who} ${t}`, alt: 1, side: r.side }); };
      const wl = +r.winless || 0, ub = +r.unbeaten || 0, ws = +r.wins || 0, ls = +r.losses || 0;
      if (has(r.winless)) res === 'W' ? push('wl', wl, `can end a ${wl}-game winless run`) : push('wl', wl + 1, `can go ${wl + 1} games without a win`);
      if (has(r.unbeaten)) res === 'L' ? push('ub', ub, `can end a ${ub}-game unbeaten run`) : push('ub', ub + 1, `can go ${ub + 1} games unbeaten`);
      if (has(r.wins)) res === 'W' ? push('ws', ws + 1, `can win ${ws + 1} in a row`) : push('ws', ws, `can end a ${ws}-game winning run`);
      if (has(r.losses)) res === 'L' ? push('ls', ls + 1, `can lose ${ls + 1} in a row`) : push('ls', ls, `can end a ${ls}-game losing run`);
    }
    // both teams on the same season record after this result (Forest 4-6-6 with a win, Everton 4-6-6 with a loss)
    {
      const sr = side => (g.records || []).find(r => r.side === side && /^season$/i.test(r.split || '') && has(r.w) && has(r.l));
      const H = sr('home'), A = sr('away');
      if (H && A) {
        const after = (r, side) => { const res = o === side ? 'W' : o === 'draw' ? 'D' : 'L'; const useD = s.draws && has(r.d), useO = !s.draws && s.otl && has(r.o);
          return [+r.w + (res === 'W'), ...(useD ? [+r.d + (res === 'D')] : []), +r.l + (res === 'L'), ...(useO ? [+r.o] : [])]; };
        const x = after(H, 'home'), y = after(A, 'away');
        if (x.join('-') === y.join('-')) {
          const how = side => o === side ? 'a win' : o === 'draw' ? 'a draw' : 'a loss';
          L.push({ key: `same|${x.join('-')}`, n: +x.join(''), t: `${nameOf('home')} (with ${how('home')}) and ${nameOf('away')} (with ${how('away')}) can both sit on ${x.join('-')}`, alt: 1, side: 'home' });
        }
      }
    }
    ents[o] = L.filter(e => e.n >= s.minNum);
  }
  const cnt = new Map();
  for (const o of outs) for (const e of ents[o]) cnt.set(e.key, (cnt.get(e.key) || 0) + 1);

  /* cross-reference strength of a set of numbers for one result:
     best hit per rule type in full, more of the same type at 35%; ×1.25 per extra rule type meeting on a number;
     +0.75 for each extra number one source reaches (web); team affinity ×1.25 / ×0.9; span chains add 1.5 */
  // per-number contribution is fixed for a given result, so it is worked out once and reused by every random trial
  const infoCache = new Map();
  // NHL and NBA: the same hits weighed for one record line, strongest first
  const byLine = (e, sfn) => ordered && sfn === scoreNum && !!e.side;
  const forLine = (sc, e, o) => ({ ...sc, hits: sc.hits.map(h => { const k = linkOrder(h, e, o, s.spanTiers !== false); return { ...h, wt: h.wt * k, cw: h.cw * k, src: linkSource(h, e) }; }).sort((a, b) => b.wt - a.wt) });
  function numInfo(n, win, sfn, e) {
    let m = infoCache.get(sfn); if (!m) infoCache.set(sfn, m = new Map());
    const line = byLine(e, sfn), ck = win + '|' + n + (line ? `|${e.side}|${e.key.split('|')[1]}|${ALL_TIME.test(e.t)}` : ''); if (m.has(ck)) return m.get(ck);
    const sc = line ? forLine(sfn(n), e, win) : sfn(n); let r = null;
    if (sc.hits.length) {
      const byCat = {}; let chainB = 0; const keys = new Set();
      for (const h of sc.hits) {
        const al = !line && s.affinity && h.owner && win && win !== 'draw' ? (h.owner === win ? 1.25 : 0.9) : 1;
        const weak = line && h.src < STRONG_LINK /* these count once together, so a pile of them never beats a good link */, kind = weak ? 'weak' : s.lateCA !== false && h.late ? 'late' : h.cat; (byCat[kind] = byCat[kind] || []).push(h.wt * al);
        if (weak) continue;
        if (h.chainWith) chainB += h.cw;
        keys.add(h.key);
      }
      let sum = 0, k = 0;
      for (const c in byCat) { const ws = byCat[c].sort((x, y) => y - x); sum += ws[0]; if (c === 'weak') continue; sum += 0.35 * ws.slice(1).reduce((x, y) => x + y, 0); if (c !== 'late') k++; }
      const conv = line ? 1 /* two links on one number add up, to about one strong link */ : 1 + 0.25 * Math.min(Math.max(k, 1) - 1, 4);
      // owners of team-name hits (name, nickname, city): such a hit on that same team's record counts more (strength below)
      const own = [...new Set(sc.hits.filter(h => h.cat === 'team' && h.owner).map(h => h.owner))];
      // proof kinds (user's choice, 21 Dec 2026): the match day itself (days left / day of the year) and either team's name
      const doy = sc.hits.some(h => h.cat === 'doy'), team = own.length > 0;
      r = { base: sum * conv + chainB, k, conv, nh: sc.hits.length, chains: sc.hits.filter(h => h.chainWith).length, keys: [...keys], own, doy, team };
    }
    m.set(ck, r); return r;
  }
  function strength(list, win, nums, sfn = scoreNum, fast = false) {
    let C = 0, links = 0; const src = new Map(), per = [];
    for (let i = 0; i < list.length; i++) {
      const e = list[i], n = nums ? nums[i] : e.n, inf = numInfo(n, win, sfn, e);
      if (!inf) { if (!fast) per.push(null); continue; }
      // a team's own name/nickname/city landing on its own record ("Bolts" = 31, the 11th prime, on Tampa's 11 losses): ×1.5 (user's choice, 20 Dec 2026)
      const ownT = e.side && inf.own.includes(e.side);
      // on a result's count or record: its own team's name ×1.5, the other team's name ×1.35, the match day's place in the year ×1.5 more
      // ("11th win with 11 days left in the year", "7-1 at home" = "Manchester United" 71). The random baseline gets the same rule.
      const proof = !e.side || byLine(e, sfn) ? 1 : (ownT ? 1.5 : inf.team ? 1.35 : 1) * (inf.doy ? 1.5 : 1);
      const v = (e.share ?? 1) * inf.base * proof;
      C += v; links += inf.nh;
      for (const key of inf.keys) src.set(key, (src.get(key) || 0) + 1);
      if (!fast) per.push({ v, k: inf.k, conv: inf.conv, chains: inf.chains, ownT, proof });
    }
    let web = 0; const webSrc = [];
    for (const [key, cnt] of src) if (cnt > 1) { web += 0.75 * (cnt - 1); if (!fast) webSrc.push({ key, count: cnt }); }
    if (!fast) webSrc.sort((x, y) => y.count - x.count);
    return { C: C + web, web, links, per, webSrc };
  }
  let seed = 0; for (const ch of `${g.date}|${nameOf('home')}|${nameOf('away')}`) seed = (seed * 31 + ch.charCodeAt(0)) >>> 0;
  const rnd = () => { seed = (seed + 0x6D2B79F5) >>> 0; let t = seed; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  function baseline(list, win, C, trials = s.trials || 300, sfn = scoreNum, keep = false) {
    if (!list.length) return { mu: 0, sd: 0, z: 0, pct: 0.5 };
    const vals = [];
    for (let t = 0; t < trials; t++) {
      const nums = list.map(e => { let k; do { k = e.n - 15 + Math.floor(rnd() * 31); } while (k === e.n || k < 1); return k; });
      vals.push(strength(list, win, nums, sfn, true).C);
    }
    const mu = vals.reduce((a, b) => a + b, 0) / vals.length, sd = Math.sqrt(vals.reduce((a, b) => a + (b - mu) ** 2, 0) / vals.length);
    const below = vals.filter(v => v < C).length, ties = vals.filter(v => v === C).length;
    return { mu, sd, z: sd > 0 ? (C - mu) / sd : 0, pct: (below + ties / 2) / vals.length, ...(keep ? { vals } : {}) };
  }

  const outcomes = {}, bvals = {};
  for (const o of outs) {
    const list = ents[o]; let score = 0, exp = 0; const raw = {}, matches = [];
    for (const e of list) {
      e.share = e.alt / cnt.get(e.key);
      const sc = scoreNum(e.n); exp += chance(e.n) * e.share;
      if (sc.pts) { score += sc.pts * e.share; for (const c in sc.raw) raw[c] = (raw[c] || 0) + sc.raw[c] * e.share; }
    }
    const st = strength(list, o), { vals: bv, ...bl } = baseline(list, o, st.C, undefined, undefined, true); bvals[o] = bv;
    list.forEach((e, i) => { const sc = byLine(e, scoreNum) ? forLine(scoreNum(e.n), e, o) : scoreNum(e.n); if (sc.pts) matches.push({ e, sc, str: st.per[i] }); });
    const byN = new Map(); for (const e of list) { if (!byN.has(e.n)) byN.set(e.n, []); byN.get(e.n).push(e); }
    const echoes = [];
    if (s.cats.echo !== false) for (const [n, es] of byN) if (new Set(es.map(x => x.key.split('|')[0])).size > 1) { echoes.push({ n, es }); raw.echo = (raw.echo || 0) + 1; }
    matches.sort((a, b) => (b.str?.v || 0) - (a.str?.v || 0));
    outcomes[o] = { label: label(o), entries: list, matches, echoes, score, expected: exp, edge: score - exp, raw, C: st.C, web: st.web, webSrc: st.webSrc, links: st.links, ...bl,
      matched: new Set(matches.map(m => m.e.n)).size, total: new Set(list.map(e => e.n)).size };
  }
  // exact record = match date (user's choice, 20 Dec 2026): that link is raised to the game's strongest link
  {
    const top = Math.max(0, ...outs.flatMap(o => outcomes[o].matches.map(m => m.str?.v || 0)));
    for (const o of outs) {
      const O = outcomes[o]; let add = 0;
      for (const e of O.entries) {
        if (!e.mirror) continue;
        let m = O.matches.find(x => x.e === e);
        if (!m) { m = { e, sc: scoreNum(e.n), str: { v: 0, k: 1, conv: 1, chains: 0 } }; O.matches.push(m); }
        const v0 = m.str?.v || 0; if (top <= v0) continue;
        m.str = { ...(m.str || {}), v: top, mirror: e.mirror }; add += top - v0;
      }
      if (!add) continue;
      O.C += add; O.mirror = add; O.matches.sort((a, b) => (b.str?.v || 0) - (a.str?.v || 0));
      const v = bvals[o]; O.z = O.sd > 0 ? (O.C - O.mu) / O.sd : 0;
      if (v && v.length) O.pct = (v.filter(x => x < O.C).length + v.filter(x => x === O.C).length / 2) / v.length;
    }
  }
  // numbers learn (since 30 Dec 2026, the user's choice): every link on a number counts more or less by that number's record in finished
  // games (s.numW, js/app/number-record.js). The chance level stays as it was, so a number that keeps missing pulls its result down
  if (s.numW) for (const o of outs) {
    const O = outcomes[o]; let add = 0;
    for (const m of O.matches) { const f = s.numW[m.e.n], v = m.str?.v || 0; if (!f || !v) continue; m.str = { ...m.str, v: v * f, numW: f }; add += v * (f - 1); }
    if (!add) continue;
    O.C += add; O.learned = add; O.matches.sort((a, b) => (b.str?.v || 0) - (a.str?.v || 0));
    const v = bvals[o]; O.z = O.sd > 0 ? (O.C - O.mu) / O.sd : 0;
    if (v && v.length) O.pct = (v.filter(x => x < O.C).length + v.filter(x => x === O.C).length / 2) / v.length;
  }
  // Peak links count in the decode (user's choice, 15 Dec 2026): the record a Peak link lands on counts again, times s.peakW
  const peaks = peakLinks({ outs, outcomes }, g), pW = s.peakW ?? 1;
  if (pW > 0) {
    const done = new Set();
    for (const p of peaks) {
      const k = p.o + '|' + p.m.e.key; if (done.has(k)) continue; done.add(k);
      const O = outcomes[p.o], add = pW * (p.m.str?.v || 0); O.C += add; O.peak = (O.peak || 0) + add;
    }
    for (const o of outs) {
      const O = outcomes[o], v = bvals[o]; if (!O.peak) continue;
      O.z = O.sd > 0 ? (O.C - O.mu) / O.sd : 0;
      if (v && v.length) O.pct = (v.filter(x => x < O.C).length + v.filter(x => x === O.C).length / 2) / v.length;
    }
  }
  const T = s.temp || 2.5;
  const ex = outs.map(o => Math.exp((outcomes[o].entries.length ? outcomes[o].z : 0) / T)), tot = ex.reduce((a, b) => a + b, 0);
  outs.forEach((o, i) => { outcomes[o].proj = ex[i] / tot; });
  const ranked = outs.slice().sort((a, b) => outcomes[b].proj - outcomes[a].proj);
  // a draw is the pick only with a clear lead: the 4-season backtest showed the decode picks too many draws (docs/MISS-PATTERNS.md)
  if (ranked[0] === 'draw' && ranked.length > 1 && (outcomes.draw.proj - outcomes[ranked[1]].proj) * 100 < (s.drawGap ?? 10)) ranked.splice(0, 2, ranked[1], 'draw');
  // rested team first (since 27 Dec 2026): when only the leader played the day before, the pick moves to the other team. Over
  // three NHL seasons such a leader was right 42% of the time (174 of 410), the rested team 58%
  const ty = s.tiredPass !== false ? playedYesterday(g) : null, tp = ranked[0], op = tp === 'home' ? 'away' : 'home';
  const tired = ty && ty[tp] && !ty[op] && outs.includes(op) ? tp : null; if (tired) { ranked.splice(ranked.indexOf(op), 1); ranked.unshift(op); }
  /* patterns next (since 30 Dec 2026, the user's choice): the side most of the match's patterns point to is the pick (s.patSide, NHL), whoever
     leads the links. Only the rested team stands above them: over three seasons it beat the patterns in 69 of 126 games where they disagreed */
  const pt = s.patLead !== false && s.patSide, turned = pt && !tired && pt !== tp && outs.includes(pt) && !(ty && ty[pt] && !ty[tp]) ? tp : null; if (turned) { ranked.splice(ranked.indexOf(pt), 1); ranked.unshift(pt); }
  const gap = ranked.length > 1 ? (outcomes[ranked[0]].proj - outcomes[ranked[1]].proj) * 100 : 0;
  const topO = outcomes[ranked[0]];
  /* differential scoring: every result has its own weighted total (C) and its own chance level (mu, the same records with random
     nearby numbers), so home, draw and away compare fairly although they hold different numbers of records. The
     leading result, the rested team or the patterns' side, is always the pick (since 27 Dec 2026 there is no Pass); the checks it fails are kept as its doubts, and a
     pick without any is a clear one. */
  for (const o of outs) {
    const O = outcomes[o]; O.wsum = O.C; O.lift = O.mu > 0 ? O.C / O.mu : 1;
    // two ciphers: a number only this result creates, hit directly by two different words in two different ciphers
    O.confluence = null;
    for (const e of O.entries) {
      if (cnt.get(e.key) !== 1) continue;
      const hs = scoreNum(e.n).hits.filter(h => h.hop === 0 && h.ck && h.ph);
      for (const a of hs) { const b = hs.find(x => x.ck !== a.ck && x.ph.toLowerCase() !== a.ph.toLowerCase()); if (b) { O.confluence = { n: e.n, a: a.t, b: b.t }; break; } }
      if (O.confluence) break;
    }
  }
  const nextLift = Math.max(...outs.filter(o => o !== ranked[0]).map(o => outcomes[o].lift)), margin = topO && nextLift > 0 ? (topO.lift / nextLift - 1) * 100 : 0;
  const doubts = tired ? [`${g[tired].name} played yesterday, so the pick goes to the rested team`] : turned ? [`the patterns point to ${g[ranked[0]].name}, so the pick goes there`] : [];
  if (topO?.entries.length) {
    if (gap < (s.leanGap ?? 10)) doubts.push(`share lead under ${s.leanGap ?? 10} points`);
    if (topO.z < (s.minZ ?? 1)) doubts.push('links no stronger than chance');
    if (margin < (s.passMargin ?? 10)) doubts.push(`weighted total less than ${s.passMargin ?? 10}% ahead`);
    if (s.twoCiphers !== false && !topO.confluence) doubts.push('no number confirmed by two ciphers');
  }
  const lean = ranked[0] || null, clear = topO?.entries.length && !doubts.length ? lean : null;

  // scorelines: each score read as a number (winner first, and home first), judged like the results
  let scores = [], scorePick = null;
  const sc0 = s.scoreCfg;
  if (sc0 && s.scoresOn !== false) {
    const vals = sc0.list || Array.from({ length: (sc0.max ?? 5) + 1 }, (_, i) => i);
    const trials = vals.length > 14 ? 60 : 120;
    for (const h of vals) for (const a of vals) {
      const o = h > a ? 'home' : h < a ? 'away' : 'draw';
      if (!outs.includes(o) || (sc0.maxTotal && !sc0.list && h + a > sc0.maxTotal)) continue;
      const hi = Math.max(h, a), lo = Math.min(h, a), L = [];
      const n1 = +`${hi}${lo}`, n2 = +`${h}${a}`;
      if (n1 >= 1) L.push({ n: n1, t: `${hi}-${lo} read as ${n1}`, share: 1 });
      if (n2 !== n1 && n2 >= 1) L.push({ n: n2, t: `${h}-${a} (home first) read as ${n2}`, share: 1 });
      if (!L.length) { scores.push({ h, a, o, label: `${h}-${a}`, C: 0, z: 0, pct: 0.5, matches: [] }); continue; }
      const st = strength(L, o), bl = baseline(L, o, st.C, trials);
      const matches = []; L.forEach((e, i) => { const q = scoreNum(e.n); if (q.pts) matches.push({ e, sc: q, str: st.per[i] }); });
      scores.push({ h, a, o, label: `${h}-${a}`, C: st.C, ...bl, matches });
    }
    scores.sort((x, y) => y.z - x.z || y.C - x.C);
    scorePick = scores.find(x => x.o === (lean || ranked[0])) || null;
  }

  // name values of a person in every form and cipher: value -> list of readings
  const nameVals = (forms) => { const m = new Map(); for (const f of forms) for (const k of cips) { const v = gem(f.t, k); if (v < 1 || !satOK(k, v)) continue; if (!m.has(v)) m.set(v, []); m.get(v).push({ ...f, ck: k, v }); } return m; };
  const rd = r => `"${r.t}" = ${r.v} (${CIPHERS[r.ck].short})`;
  // famous people: the game is N days from their birthday, and N is also one of their name values
  const famous = [];
  if (s.twins !== false) for (const f of s.famous || []) {
    const bt = pd(f.born); if (!f.name || isNaN(bt) || bt >= gt) continue;
    const an = anniv(bt, gt), after = diff(an.last, gt), before = diff(gt, an.next);
    famous.push({ name: f.name, born: f.born, after: after + (s.inclusive ? 1 : 0), before: before + (s.inclusive ? 1 : 0), vals: nameVals(nameForms(f.name).filter(x => x.form === 'full' || x.form === 'surname')) });
  }
  // goalscorers: decoded in js/engine/players.js
  const { scorers, scorerPick } = decodePlayers({ PRIMARY, W1, base, baseline, d, dayWords, ents, facts, famous, g, gt, jerseys, label, left, lwOf: () => 1, makeScore: f => makeScore(f, true), nameOf, nameVals, outs, phrase, ranked, rd, s, stat, strength, w1 });

  // key findings, written as sentences: chains first, then the strongest exact matches
  const findings = [];
  for (const o of outs) for (const m of outcomes[o].matches) for (const h of m.sc.hits) {
    const via = h.chain.length ? ` (${h.chain.join(' → ')})` : '';
    if (h.chainWith) findings.push({ o, n: m.e.n, w: 100 + h.wt, chain: true, text: `${cap1(h.t)}: the same span also gives ${h.chainWith.x.n}, ${h.chainWith.fact}. ${m.e.t}${via ? ' ' + via : ''}.` });
    else if (h.hop === 0) findings.push({ o, n: m.e.n, w: h.wt * (m.str?.conv || 1) * m.e.share, text: `${cap1(h.t)} → ${m.e.t}` });
    else if (h.hop === 1 && STRONG.has(h.cat)) findings.push({ o, n: m.e.n, link: true, w: h.wt * (m.str?.conv || 1) * m.e.share * (h.owner && h.owner === o ? 1.25 : 1) * (h.cat === 'team' ? 1.5 : 1), text: `${cap1(h.t)}, and ${h.chain[0]} → ${m.e.t}` });
  }
  const seenF = new Set();
  const fs0 = findings.sort((a, b) => b.w - a.w).filter(f => { const k = f.text; if (seenF.has(k)) return false; seenF.add(k); return true; });
  const fch = fs0.filter(f => f.chain), fj = fs0.filter(f => f.jersey), fl = fs0.filter(f => f.link), fx = fs0.filter(f => !f.chain && !f.jersey && !f.link);
  const findingsTop = [...fch.slice(0, 4), ...fj.slice(0, 3), ...fl.slice(0, 4), ...fch.slice(4), ...fx, ...fl.slice(4)].slice(0, 12);

  // every one-link connection from a team's own names (Chelsea = 37, the 12th prime, Forest to 12 points)
  const teamLinks = [], seenTL = new Set();
  for (const o of outs) for (const m of outcomes[o].matches) for (const h of m.sc.hits) if (h.hop === 1 && h.cat === 'team') {
    const text = `${cap1(h.t)}, and ${h.chain[0]} → ${m.e.t}`; if (seenTL.has(text)) continue; seenTL.add(text);
    teamLinks.push({ o, n: m.e.n, own: h.owner === o, text });
  }
  teamLinks.sort((a, b) => b.own - a.own || a.n - b.n);
  const themes = [], baseBy = new Map();
  for (const b of base) { if (!baseBy.has(b.n)) baseBy.set(b.n, []); baseBy.get(b.n).push(b); }
  const xref = [];
  {
    const meet = new Map();
    for (const x of sig) { if (x.n < s.minNum || !teamSource(x)) continue; if (!meet.has(x.n)) meet.set(x.n, new Map()); const m = meet.get(x.n); if (!m.has(x.key)) m.set(x.key, x); else if (x.hop < m.get(x.key).hop) m.set(x.key, x); }
    for (const [n, m] of meet) {
      const srcs = [...m.values()], cats = new Set(srcs.map(x => x.cat));
      if (srcs.length < 2 || cats.size < 2) continue;
      const feeds = outs.flatMap(o => outcomes[o].entries.filter(e => e.n === n).map(e => ({ o, label: outcomes[o].label, t: e.t })));
      xref.push({ n, srcs: srcs.sort((a, b) => a.hop - b.hop), cats: cats.size, feeds, w: srcs.reduce((a, x) => a + W[x.hop], 0) * (1 + 0.25 * Math.min(cats.size - 1, 4)) });
    }
    xref.sort((a, b) => (b.feeds.length > 0) - (a.feeds.length > 0) || b.w - a.w);
  }
  const primeChains = [];
  for (const c of pcRaw) {
    if (!teamSource(c.src)) continue;
    let hits = 0, fed = 0;
    const steps = c.steps.map(st => {
      if (st.n < s.minNum) return { ...st, srcs: [], feeds: [] };
      const srcs = [...new Set((baseBy.get(st.n) || []).filter(x => x.key !== c.src.key && teamSource(x)).map(x => x.t))].slice(0, 4);
      const feeds = outs.flatMap(o => outcomes[o].entries.filter(e => e.n === st.n).map(e => ({ o, label: outcomes[o].label, t: e.t })));
      hits += srcs.length + feeds.length; fed += feeds.length; return { ...st, srcs, feeds };
    });
    if (hits) primeChains.push({ src: c.src, steps, hits, fed });
  }
  primeChains.sort((a, b) => (b.fed > 0) - (a.fed > 0) || b.hits - a.hits || b.steps.length - a.steps.length);
  /* key numbers (triangulation): a record or score number reached by 3+ different KINDS of source,
     e.g. a name in a cipher + a date span + the date numerology. Prime/composite steps count as a bridge.
     Shown as a marker and in the Story; it does not change the shares. */
  const KIND = x => x.nw ? 'Number words' : x.ph ? 'Gematria' : x.fam != null ? 'Date spans' : (x.cat === 'num' || x.cat === 'doy' || x.cat === 'datec') ? 'Date numerology' : /^ev_|^ann$|^club$|^season$/.test(x.cat) ? 'Event dates' : 'Counts';
  const feedsOf = new Map(), feed = (n, f) => { if (!feedsOf.has(n)) feedsOf.set(n, []); feedsOf.get(n).push(f); };
  for (const o of outs) for (const e of outcomes[o].entries) feed(e.n, { o, label: outcomes[o].label, t: e.t, rec: true });
  for (const sc of scores) { const hi = Math.max(sc.h, sc.a), lo = Math.min(sc.h, sc.a), n1 = +`${hi}${lo}`, n2 = +`${sc.h}${sc.a}`; feed(n1, { o: sc.o, label: `${sc.label} score`, t: `${hi}-${lo} read as ${n1}` }); if (n2 !== n1) feed(n2, { o: sc.o, label: `${sc.label} score`, t: `${sc.h}-${sc.a} (home first) read as ${n2}` }); }
  const keyNums = [];
  for (const [n, fd] of feedsOf) {
    // 20+ only (small numbers meet three kinds by chance); the three kinds must be direct and include a name in a cipher and a date
    if (n < Math.max(20, s.minNum ?? 8)) continue;
    const m = new Map(); for (const x of byNum.get(n) || []) { if (!teamSource(x) || x.hop > 1) continue; const k0 = x.key; if (!m.has(k0) || x.hop < m.get(k0).hop) m.set(k0, x); }
    const srcs = [...m.values()], kinds = new Set(srcs.filter(x => !x.hop).map(KIND));
    if (kinds.size < 3 || !kinds.has('Gematria') || !(kinds.has('Date spans') || kinds.has('Date numerology'))) continue;
    const os = new Set(fd.filter(f => f.rec).map(f => f.o));
    keyNums.push({ n, kinds: [...kinds], srcs: srcs.sort((x, y) => x.hop - y.hop || KIND(x).localeCompare(KIND(y))).map(x => ({ t: x.t, kind: x.hop ? 'Prime bridge' : KIND(x), cat: x.cat, hop: x.hop, chain: x.chain, owner: x.owner })), feeds: fd, outs: [...os], w: kinds.size * 10 + Math.min(srcs.length, 12) });
  }
  keyNums.sort((x, y) => y.w - x.w || x.n - y.n);
  for (const o of outs) outcomes[o].keys = keyNums.filter(k => k.outs.length === 1 && k.outs[0] === o).length;
  return { keyNums: keyNums.slice(0, 24), base, outs, outcomes, ranked, lean, clear, tired, moved: tired || turned, pass: false, doubts, margin, gap, peaks, scorers, scorerPick, primeChains: primeChains.slice(0, 30), scores: scores.slice(0, 12), scoresAll: scores, teamLinks, scorePick, findings: findingsTop, jerseys, themes, xref: xref.slice(0, 40), temp: T,
    ruler, weekday: wd, dateLabel: fmt(gt), doy: dy, left };
}

/* ---------- Peak links (rules from the 11 and 12 Dec results) ----------
   1. A team's SEASON record lands on the time since a past meeting of the two teams,
      and the result points the same way as that meeting (its winner wins again).
   2. The date of a past meeting, read as a number, lands on the records of one result only.
      If meeting dates point to different results, they cancel out and none is marked. */
function peakLinks(RR, g) {
  if (!RR || !RR.outcomes) return [];
  const H2H_RE = /since (.+?)'s last (win|loss|draw) vs (.+?)(?: at home| on the road)? \(/;
  const all = [];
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
  const DATE_RE = /^(.+?)'s last (win|loss|draw) vs (.+?)(?: at home| on the road)? \d+\/\d+ → \d+$/, byT = new Map();
  for (const k of RR.outs) for (const m of RR.outcomes[k].matches || []) for (const h of m.sc.hits || []) {
    if (h.hop || h.cat !== 'teamdate' || h.span || !DATE_RE.test(h.t)) continue;
    if (!byT.has(h.t)) byT.set(h.t, []); byT.get(h.t).push({ k, m, h });
  }
  const one = [...byT.values()].filter(L => new Set(L.map(a => a.k)).size === 1);
  const dOuts = new Set(one.map(L => L[0].k));
  for (const L of dOuts.size === 1 ? one : []) for (const a of L) {
    keys.push(a.k + '|' + a.h.key);
    const key = a.k + '|' + a.m.e.key; if (seen.has(key)) continue; seen.add(key);
    out.push({ o: a.k, m: a.m, h: a.h, date: true, why: 'The date of that meeting lands only on this result' });
  }
  out.pkKeys = new Set(keys);
  return out;
}
