/* ---------- finished prepared matches: added to the Track record once per browser ---------- */
// final scores and every scorer (ESPN match pages). The pick is the official decode (default settings, nothing learned):
// the one frozen before kickoff when there is one, otherwise a re-run of the prepared match. A pick you already saved for the same match keeps its numbers and only gets the result filled in.
function seedTrack() {
  // once: seeded picks made before the official decode existed are redone with it
  if (S.set.seededOfficial !== 1) { S.picks = S.picks.filter(p => !String(p.id).startsWith('seed-')); S.set.seededTrack = []; S.set.seededOfficial = 1; }
  const done = new Set(S.set.seededTrack || []), todo = TRACK_RESULTS.filter(r => !done.has(r.id)); if (!todo.length) return false;
  const fold = x => String(x).normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim();
  // games with an official pick frozen before kickoff (js/data/official.js) are added straight from it, with no decode.
  // The rest are decoded in the background thread a few at a time (seedRest), so a first visit never freezes the page
  const rest = []; let added = false;
  for (const r of todo) {
    const pr = PRESETS.find(p => p.id === r.id); if (!pr) continue;
    const g = pr.game, result = r.h > r.a ? 'home' : r.h < r.a ? 'away' : 'draw', fs = `${r.h}-${r.a}`, hit = n => r.scorers.some(x => fold(x) === fold(n));
    const old = S.picks.find(p => p.date === g.date && p.home === g.home.name && p.away === g.away.name);
    if (old) { if (!old.result && old.outs.includes(result)) old.result = result; if (!old.finalScore) old.finalScore = fs; if (old.scorer && old.scored == null) old.scored = hit(old.scorer); done.add(r.id); added = true; continue; }
    const F = typeof OFFICIAL === 'object' && OFFICIAL[r.id];
    if (F?.outs && F.proj) {
      S.picks.push({ v: 2, id: 'seed-' + r.id, sport: g.sport, date: g.date, home: g.home.name, away: g.away.name, outs: F.outs, labels: F.labels, z: F.z, proj: F.proj, lean: F.lean, ...(typeof F.pass === 'boolean' ? { pass: F.pass } : {}),
        scorer: F.scorer || null, scorePick: F.scorePick || null, chain: null, frozen: F.at, finalScore: fs, result: F.outs.includes(result) ? result : null, scored: F.scorer ? hit(F.scorer) : null, actualScorers: r.scorers });
      done.add(r.id); added = true;
    } else rest.push(r);
  }
  S.set.seededTrack = [...done];
  if (added) { S.picks.sort((a, b) => String(b.date).localeCompare(String(a.date))); persist(true); }
  if (rest.length) seedRest(rest, fold);
  return added;
}
let seedBusy = false;
async function seedRest(rest, fold) {
  if (seedBusy) return; seedBusy = true; let n = 0;
  const wait = () => new Promise(r => (window.requestIdleCallback || (f => setTimeout(f, 60)))(r, { timeout: 800 }));
  for (const r of rest) {
    const pr = PRESETS.find(p => p.id === r.id); if (!pr || (S.set.seededTrack || []).includes(r.id)) continue;
    await wait();
    try {
      const g = loadGame(clone(pr.game)), result = r.h > r.a ? 'home' : r.h < r.a ? 'away' : 'draw', hit = x => r.scorers.some(y => fold(y) === fold(x));
      const X = await analyzeAsync(g, officialSettings(g, 300, []), true); if (!X || X.error || !X.outs) continue;
      const f = k => Object.fromEntries(X.outs.map(o => [o, k(X.outcomes[o])])), scorer = X.scorerPick?.name || null;
      S.picks.push({ v: 2, id: 'seed-' + r.id, sport: g.sport, date: g.date, home: g.home.name, away: g.away.name, outs: X.outs, labels: f(x => x.label),
        z: f(x => +(x.z ?? 0).toFixed(3)), proj: f(x => +x.proj.toFixed(3)), lean: X.lean, pass: !!X.pass, raw: f(x => x.raw), scorer, scorePick: X.scorePick?.label || null, chain: null,
        finalScore: `${r.h}-${r.a}`, result: X.outs.includes(result) ? result : null, scored: scorer ? hit(scorer) : null, actualScorers: r.scorers });
      S.set.seededTrack = [...(S.set.seededTrack || []), r.id]; n++;
      if (n % 8 === 0) { S.picks.sort((a, b) => String(b.date).localeCompare(String(a.date))); persist(true); }
    } catch (e) {}
  }
  seedBusy = false;
  if (n) { S.picks.sort((a, b) => String(b.date).localeCompare(String(a.date))); persist(true); try { renderTracker(); } catch (e) {}
    // the new results change what the engine has learned: games still to play are read again, so a card and Decode agree
    for (const e of Object.values(MY)) if (Date.parse(e.kick) > Date.now()) e.sig = '';
    for (const id in pkMine) delete pkMine[id]; pkGen++; pkBusy = null; if (view === 'setup') renderSetup();
    myGen++; myBusy = null; myRefresh(todayGames().list, () => { if (view === 'today') renderToday(); else if (view === 'live') renderLive(); });
  }
}
