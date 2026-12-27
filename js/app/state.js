/* Default settings and app state */
const DEF_SET = { birthLinks: true, nameTrans: true, playerWide: true, playerSpans: true, mindMap: true, tune: false, strengthMix: true, composites: true, goalPhrases: true, primeChain: true, teamUsesPlayers: false, teamUsesCoaches: true, useEvents: true, events: EVENTS_DEFAULT.map(e => ({ ...e })), evGroups: {}, chains: true, scoresOn: true, figurate: false, perm: false, ciphers: { ord: true, red: true, rev: true, rred: true }, cats: {}, hops: 1, concat: true, dropZeros: true, digitSum: false, mirror: false, inclusive: false, minNum: 8, margin: 2, scorerMargin: 2, learn: true, useLib: true, affinity: true, leanGap: 10, drawGap: 10, minZ: 1, scorerZ: 1.5, library: LIB_DEFAULT.slice(), nameForms: true, nameDay: true, twins: true, stories: true, myThemes: [], linkWeight: 0.75, peakW: 1, formDays: 45, clubsOn: true, clubs: JSON.parse(JSON.stringify(CLUBS_DEFAULT)), famous: FAMOUS_DEFAULT.map(f => ({ ...f })), seasonStarts: JSON.parse(JSON.stringify(SEASON_STARTS)), satMin: 300,
  ruleConf: true, rarity: true, twoCiphers: true, tiredPass: true, lateCA: true, passMargin: 10, evDecay: true, spanTiers: true, skipGeneric: true, libKeep: [] };
const DEF_DC = { a: '', b: '', units: { d: true }, incl: false };

let S = { game: blank('epl'), set: clone(DEF_SET), picks: [], dc: clone(DEF_DC) };
let PRESETS = []; // filled by the files in js/matches/, newest first (see index.html)
let R = null, dirty = false, LW = {}, CAL = { T: 2.5, n: 0 };
// the pick from stored shares, by the same rule as the Decode page: the biggest share, except that a draw needs to lead
// the next result by the draw gap (settings, default 10 points); otherwise the next result is the pick
// "Mixed": the decode does not separate the results: top two within 10 points, or the leader no better than chance (z < 0).
// On our 128 decoded games with results (Nov-Dec 2026) these went 50% against 57% for the rest
const MIX_GAP = 10, MIX_Z = 0;
// decodes made since 22 Dec 2026 carry the engine's own answer (pass); older frozen ones keep the Mixed rule
const mixedOf = E => { if (typeof E?.pass === 'boolean') return E.pass; if (!E?.proj || !E.outs || E.outs.length < 2) return false; const r = E.outs.slice().sort((a, b) => E.proj[b] - E.proj[a]), z = E.z?.[r[0]];
  return (E.proj[r[0]] - E.proj[r[1]]) * 100 < MIX_GAP || (z != null && z < MIX_Z); };
const pickWord = E => mixedOf(E) ? 'Pass' : 'Pick';
const gemWord = (g = S.game) => typeof spOn === 'function' && spOn(presetOf(g)) ? 'Gematria pick' : 'Pick'; // NHL and NBA: the decode's own pick, next to the site's (site-pick.js)
// (picks made since 27 Dec 2026 say it themselves: the rested team can be the pick with the smaller share)
const pickTop = (E, gap) => { if (E.lean && E.pass === false) return E.lean; const r = E.outs.slice().sort((a, b) => E.proj[b] - E.proj[a]), gp = E.gap ?? gap ?? 10;
  return r[0] === 'draw' && r.length > 1 && (E.proj.draw - E.proj[r[1]]) * 100 < gp ? r[1] : r[0]; };
