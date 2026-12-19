/* Default settings and app state */
const DEF_SET = { birthLinks: true, nameTrans: true, playerWide: true, playerSpans: true, mindMap: true, tune: false, strengthMix: true, composites: true, goalPhrases: true, primeChain: true, teamUsesPlayers: false, teamUsesCoaches: true, useEvents: true, events: EVENTS_DEFAULT.map(e => ({ ...e })), evGroups: {}, chains: true, scoresOn: true, figurate: false, perm: false, ciphers: { ord: true, red: true, rev: true, rred: true }, cats: {}, hops: 1, concat: true, dropZeros: true, digitSum: false, mirror: false, inclusive: false, minNum: 8, margin: 2, scorerMargin: 2, learn: true, useLib: true, affinity: true, leanGap: 10, drawGap: 10, minZ: 1, scorerZ: 1.5, library: LIB_DEFAULT.slice(), nameForms: true, nameDay: true, twins: true, stories: true, myThemes: [], linkWeight: 0.75, peakW: 1, formDays: 45, clubsOn: true, clubs: JSON.parse(JSON.stringify(CLUBS_DEFAULT)), famous: FAMOUS_DEFAULT.map(f => ({ ...f })), seasonStarts: JSON.parse(JSON.stringify(SEASON_STARTS)), satMin: 300 };
const DEF_DC = { a: '', b: '', units: { d: true }, incl: false };

let S = { game: blank('epl'), set: clone(DEF_SET), picks: [], dc: clone(DEF_DC) };
let PRESETS = []; // filled by the files in js/matches/, newest first (see index.html)
let R = null, dirty = false, LW = {}, CAL = { T: 2.5, n: 0 };
