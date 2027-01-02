/* ---------- run the engine ---------- */
const applyTheme = () => { document.documentElement.dataset.sport = sectionOf(S.game?.sport || 'epl'); };
// one-time changes to settings saved by an older version
function addNewDefaults(st) {
  if (st.playerSpans === undefined) st.playerSpans = true; if (st.playerWide === undefined) st.playerWide = true;
  if (!st.noThemes) { // one time, 1 Jan 2027: the Pi, Jesuit, Pope and secret society phrases are no source; what you added yourself stays
    st.noThemes = true; const ph = new Set(LIB_GONE.map(x => x.toLowerCase()));
    st.library = (st.library || []).filter(x => !ph.has(String(x).toLowerCase()));
  }
}
// the win odds saved with the official pick: every page decodes with the same ones, however the market moves later
const pickOdds = g => (typeof OFFICIAL === 'object' && OFFICIAL[allPresets().find(p => p.game?.date === g.date && p.game.home?.name === g.home?.name && p.game.away?.name === g.away?.name)?.id]?.odds) || null;
const engineSettings = official => { const c = cfg(), st = S.set; addNewDefaults(st); addLeagueDefaults(st); return { ...st, patSide: ptLead(S.game), odds: pickOdds(S.game), numW: st.numLearn !== false ? numWeights(S.game.date) : null, library: libUsed(st), draws: c.draws, otl: !!c.otl, ptsWin: c.ptsWin, ptsDraw: c.ptsDraw, ptsOtl: c.ptsOtl || 0, ptsTie: c.ptsTie || 0, stat: c.stat, scoreCfg: c.scoreCfg || null, learned: st.ruleConf !== false ? ruleWeights(S.game.date, official === true) : {}, temp: st.tune === true ? CAL.T : 2.5, seasonStarts: (st.seasonStarts || {})[S.game.sport] || [] }; };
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
