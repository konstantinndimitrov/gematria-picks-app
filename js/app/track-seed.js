/* ---------- finished prepared matches: added to the Track record once per browser ---------- */
// final scores and every scorer (ESPN match pages). The pick is the official decode (default settings, nothing learned):
// the one frozen before kickoff when there is one, otherwise a re-run of the prepared match. A pick you already saved for the same match keeps its numbers and only gets the result filled in.
function seedTrack() {
  // once: seeded picks made before the official decode existed are redone with it
  if (S.set.seededOfficial !== 1) { S.picks = S.picks.filter(p => !String(p.id).startsWith('seed-')); S.set.seededTrack = []; S.set.seededOfficial = 1; }
  const done = new Set(S.set.seededTrack || []), todo = TRACK_RESULTS.filter(r => !done.has(r.id)); if (!todo.length) return false;
  const fold = x => String(x).normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim();
  for (const r of todo) {
    const pr = PRESETS.find(p => p.id === r.id); if (!pr) continue;
    const g = loadGame(clone(pr.game)), result = r.h > r.a ? 'home' : r.h < r.a ? 'away' : 'draw', fs = `${r.h}-${r.a}`, hit = n => r.scorers.some(x => fold(x) === fold(n));
    const old = S.picks.find(p => p.date === g.date && p.home === g.home.name && p.away === g.away.name);
    if (old) { if (!old.result && old.outs.includes(result)) old.result = result; if (!old.finalScore) old.finalScore = fs; if (old.scorer && old.scored == null) old.scored = hit(old.scorer); done.add(r.id); continue; }
    try {
      const X = GE.analyze(g, officialSettings(g, 300, [])); if (X.error || !X.outs) continue;
      const o = X.outcomes, f = k => Object.fromEntries(X.outs.map(x => [x, k(o[x])])), scorer = X.scorerPick?.name || null;
      S.picks.push({ v: 2, id: 'seed-' + r.id, sport: g.sport, date: g.date, home: g.home.name, away: g.away.name, outs: X.outs, labels: f(x => x.label), scores: f(x => +x.score.toFixed(2)), edges: f(x => +x.edge.toFixed(2)),
        raw: f(x => x.raw), z: f(x => +x.z.toFixed(3)), proj: f(x => +x.proj.toFixed(3)), lean: X.lean, scorer, scorePick: X.scorePick?.label || null, chain: null,
        finalScore: fs, result: X.outs.includes(result) ? result : null, scored: scorer ? hit(scorer) : null, actualScorers: r.scorers });
      // the official decode frozen before kickoff (js/data/official.js) wins over today's re-run when there is one
      const F = typeof OFFICIAL === 'object' && OFFICIAL[r.id], P = S.picks[S.picks.length - 1];
      if (F && F.outs?.join() === X.outs.join()) { Object.assign(P, { proj: F.proj, z: F.z, lean: F.lean, scorer: F.scorer, scorePick: F.scorePick, frozen: F.at }); P.scored = F.scorer ? hit(F.scorer) : null; }
      done.add(r.id);
    } catch (e) {}
  }
  S.set.seededTrack = [...done]; S.picks.sort((a, b) => String(b.date).localeCompare(String(a.date)));
  persist(true); return true;
}
