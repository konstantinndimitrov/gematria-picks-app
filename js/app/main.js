/* Start: decode the current match and show the page (loads last) */
{ const rp = renderPrediction, rl = renderPlayers; // remember what each page was last drawn from (views.js vKey)
  renderPrediction = function () { const r = rp.apply(this, arguments); vDrawn.prediction = vKey(); return r; };
  { const rs = renderSetup; renderSetup = function () { const r = rs.apply(this, arguments); vDrawn.setup = vKeyS(); return r; }; }
  renderPlayers = function () { const r = rl.apply(this, arguments); vDrawn.players = vKey(); return r; }; }
for (const job of BOOT) job();
LW = ruleWeightsOf(learn()); calibrate(); R = lockR(GE.analyze(S.game, engineSettings()), S.game); showView();
// the "Analyzing" animation: once per session when the site opens on a match; with no match open it is skipped, so a sport switch never starts it
if (fxWant) { fxWant = false; if (ready() && view === 'prediction') playAnalyzing(); }
// warm up the pages you are not on (first renders are the slow ones), one per idle moment
(() => { const idle = window.requestIdleCallback || (f => setTimeout(f, 200)); const todo = [['setup', renderSetup], ['prediction', renderPrediction], ['players', renderPlayers], ['today', renderToday]].filter(([v]) => v !== view);
  const step = () => { const t = todo.shift(); if (!t) return; if (t[0] !== view) { try { t[1](); } catch (e) {} } idle(step, { timeout: 1500 }); }; setTimeout(() => idle(step, { timeout: 1500 }), 900); })();
setTimeout(() => { try { if (seedTrack()) { renderTracker(); run(); } } catch (e) {} }, 400);
