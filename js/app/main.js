/* Start: decode the current match and show the page (loads last) */
for (const job of BOOT) job();
learn(); calibrate(); R = GE.analyze(S.game, engineSettings()); showView();
setTimeout(() => { try { if (seedTrack()) { renderTracker(); run(); } } catch (e) {} }, 400);
