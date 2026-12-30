/* ---------- run the engine ---------- */
const applyTheme = () => { document.documentElement.dataset.sport = sectionOf(S.game?.sport || 'epl'); };
// one-time changes to settings saved by an older version
function addNewDefaults(st) {
  if (st.playerSpans === undefined) st.playerSpans = true; if (st.playerWide === undefined) st.playerWide = true;
  if (!st.noWorld) { // one time, 30 Dec 2026: world events and the Pi, Jesuit and Pope phrases are no source; what you added yourself stays
    st.noWorld = true; const ev = new Set([...EVENTS_DEFAULT.map(e => e.name), 'Skull and Bones founded']), ph = new Set(LIB_GONE.map(x => x.toLowerCase()));
    st.events = (st.events || []).filter(e => !ev.has(e.name)); st.library = (st.library || []).filter(x => !ph.has(String(x).toLowerCase()));
  }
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
