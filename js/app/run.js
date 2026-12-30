/* ---------- run the engine ---------- */
const applyTheme = () => { document.documentElement.dataset.sport = sectionOf(S.game?.sport || 'epl'); };
// one-time: add newer default events and phrases to settings saved before they existed (the user's own edits stay)
function addNewDefaults(st) {
  if (st.playerSpans === undefined) st.playerSpans = true; if (st.playerWide === undefined) st.playerWide = true;
  if (!st.no1832) { st.no1832 = true; st.events = (st.events || []).filter(e => !(e.name === 'Skull and Bones founded' && e.date === '1832-12-01')); } // a guessed day, removed 25 Dec 2026
  if (st.addedIgnatius) return; st.addedIgnatius = true;
  st.events = st.events || []; for (const e of EVENTS_DEFAULT) if (/^(ig|pi)\d$/.test(e.id) && !st.events.some(x => x.id === e.id)) st.events.push({ ...e });
  st.library = st.library || []; for (const w of ['Ignatius of Loyola', 'Loyola', 'Pi Day', 'Three point one four']) if (!st.library.some(x => x.toLowerCase() === w.toLowerCase())) st.library.push(w);
}
const engineSettings = official => { const c = cfg(), st = S.set; addNewDefaults(st); addLeagueDefaults(st); return { ...st, patSide: ptLead(S.game), numW: st.numLearn !== false ? numWeights(S.game.date) : null, library: libUsed(st), draws: c.draws, otl: !!c.otl, ptsWin: c.ptsWin, ptsDraw: c.ptsDraw, ptsOtl: c.ptsOtl || 0, ptsTie: c.ptsTie || 0, stat: c.stat, scoreCfg: c.scoreCfg || null, learned: st.ruleConf !== false ? ruleWeights(S.game.date, official === true) : {}, temp: st.tune === true ? CAL.T : 2.5, themes: [...SYMBOLS, ...(st.myThemes || [])], seasonStarts: (st.seasonStarts || {})[S.game.sport] || [],
  events: st.useEvents ? (st.events || []).filter(e => e.on !== false && (st.evGroups || {})[e.group] !== false) : [] }; };
const ready = () => S.game.home.name && S.game.away.name;
function run() {
  LW = ruleWeightsOf(learn()); calibrate();
  R = lockR(GE.analyze(S.game, engineSettings()), S.game);
  applyTheme(); renderStrip(); renderCtx(); if (isMatch(view)) pickInk(R);
  if (view === 'prediction') renderPrediction();
  if (view === 'players') renderPlayers();
  updateSteps();
  if (fxWant) { fxWant = false; if (R && ready()) playAnalyzing(); } // no match on screen: skip it, so a later sport switch never starts it
}
