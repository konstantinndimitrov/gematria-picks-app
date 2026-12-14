/* Start: decode the current match and show the page (loads last) */
for (const job of BOOT) job();
learn(); calibrate(); R = GE.analyze(S.game, engineSettings()); showView();
// the "Analyzing" animation: once per session when the site opens on a match; with no match open it is skipped, so a sport switch never starts it
if (fxWant) { fxWant = false; if (ready() && view === 'prediction') playAnalyzing(); }
setTimeout(() => { try { if (seedTrack()) { renderTracker(); run(); } } catch (e) {} }, 400);
