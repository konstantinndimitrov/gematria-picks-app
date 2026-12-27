/* ---------- Your-settings picks: Today decodes each game with the settings you use (not the official ones),
   keeps the latest decode of every game until kickoff, then never changes it. Those frozen picks are scored
   against the results, so you can see how your settings do next to the official decode. Stored in this browser. ---------- */
const MY_KEY = 'gp-my-picks';
let MY = (() => { try { return JSON.parse(localStorage.getItem(MY_KEY) || '{}'); } catch (e) { return {}; } })();
const mySave = () => { try { localStorage.setItem(MY_KEY, JSON.stringify(MY)); } catch (e) {} };
function mySig() { // a short fingerprint of your settings and of the site's engine and match data: a change in either
  // means games still to play are decoded again (games already started keep the pick frozen before kickoff)
  const s = {}; for (const [k, v] of Object.entries(S.set || {})) if (!/^seeded/.test(k)) s[k] = v;
  const ver = [...document.querySelectorAll('script[src*="js/build/"]')].map(x => (x.getAttribute('src') || '').split('?v=')[1] || '').join('.');
  const t = JSON.stringify(s) + ver; let h = 0; for (let i = 0; i < t.length; i++) h = (h * 31 + t.charCodeAt(i)) | 0; return (h >>> 0).toString(36);
}
function myPrep(p) { // the match and your engine settings for it (cfg() reads the match's sport, so S.game is swapped briefly)
  const g = loadGame(clone(p.game)), keep = S.game; let st;
  S.game = g; try { st = engineSettings(); } finally { S.game = keep; }
  return { g, st };
}
function myShape(X, st, exact) {
  if (!X || X.error || !X.outs) return null;
  const f = k => Object.fromEntries(X.outs.map(o => [o, k(X.outcomes[o])]));
  return { outs: X.outs, labels: f(x => x.label), proj: f(x => exact ? x.proj : +x.proj.toFixed(3)), gap: st.drawGap ?? 10, z: f(x => +x.z.toFixed(2)), lean: X.lean || null, pass: !!X.pass, scorer: X.scorerPick?.name || null, scorePick: X.scorePick?.label || null };
}
function myDecode(p) { const { g, st } = myPrep(p); return myShape(GE.analyze(g, st), st); }
// decoded in the background worker (analyzing.js), so the page never stalls; falls back to the page itself
function myDecodeAsync(p, exact) { const { g, st } = myPrep(p); return (typeof analyzeAsync === 'function' ? analyzeAsync(g, st, true) : Promise.resolve().then(() => GE.analyze(g, st))).then(X => myShape(X, st, exact)); }
// decodes Today's games that haven't started and whose stored pick is missing or from other settings. A settings change
// starts a new run at once (the old one stops); the cards are redrawn as games finish
let myBusy = null, myGen = 0;
function myRefresh(list, done, prog) {
  const sig = mySig(), now = Date.now(); if (myBusy === sig) return;
  // games to play: (re)decode when missing or made with other settings. Games already started: never touch a pick frozen
  // before kickoff; one that started before Today could decode it gets a late pick, shown but not counted in your record
  const todo = list.filter(x => { const e = MY[x.p.id]; return x.t > now ? (!e || e.sig !== sig) : (!e || (e.late && e.sig !== sig)); });
  const gen = ++myGen; myBusy = null; if (!todo.length) { prog && prog(0, 0); return; }
  myBusy = sig; const total = todo.length; let n = 0, last = Date.now();
  const step = () => {
    if (gen !== myGen) return;
    const x = todo.shift();
    if (!x) { myBusy = null; mySave(); prog && prog(total, total); done && done(); return; }
    myDecodeAsync(x.p).then(d => { if (gen !== myGen) return; if (d) MY[x.p.id] = { ...d, sig, late: x.t <= Date.now(), at: new Date().toISOString(), kick: new Date(x.t).toISOString(), sport: x.p.game.sport || 'epl', title: `${x.p.game.home?.name || x.p.game.home} vs ${x.p.game.away?.name || x.p.game.away}` }; },
      () => {}).then(() => { if (gen !== myGen) return; n++; prog && prog(n, total);
      if (todo.length && Date.now() - last > 700) { last = Date.now(); mySave(); done && done(); } step(); });
  };
  step();
}
// a settings change: recalculate your picks now, wherever you are, and redraw the page's cards
let myKickT = 0;
function myKick() {
  clearTimeout(myKickT);
  myKickT = setTimeout(() => {
    if (typeof todayGames !== 'function') return;
    const redraw = () => { if (view === 'today') renderToday(); else if (view === 'live' && typeof renderLive === 'function') renderLive(); };
    myRefresh(todayGames().list, redraw, (n, t) => {
      const el = document.getElementById('myProg') || Object.assign(document.createElement('div'), { id: 'myProg', className: 'myprog' });
      if (!el.isConnected) document.body.appendChild(el);
      if (!t || n >= t) { el.textContent = t ? `Your picks updated · ${t} games` : 'Your picks are up to date'; el.classList.add('on', 'done'); clearTimeout(el._t); el._t = setTimeout(() => el.classList.remove('on'), 1800); }
      else { el.textContent = `Recalculating your picks · ${n} of ${t}`; el.classList.add('on'); el.classList.remove('done'); clearTimeout(el._t); }
    });
    if (view === 'setup' && typeof renderSetup === 'function') renderSetup();
  }, 350);
}
const myTop = e => pickTop(e, S.set.drawGap ?? 10); // your picks: your draw gap (older entries carry none)
// your frozen picks with a final result: from the Track results file, or from a live final on Today
function myScored() {
  const fold = x => String(x).normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim();
  const res = new Map((typeof TRACK_RESULTS !== 'undefined' ? TRACK_RESULTS : []).map(r => [r.id, r]));
  const out = [];
  for (const [id, e] of Object.entries(MY)) {
    let r = res.get(id); const L = typeof LIVE === 'object' && LIVE[id];
    if (!r && L?.state === 'post') r = { h: L.hs, a: L.as, scorers: null };
    if (!r || e.late || Date.parse(e.kick) > Date.now()) continue;
    let result = r.h > r.a ? 'home' : r.a > r.h ? 'away' : 'draw'; if (!e.outs.includes(result)) result = r.h > r.a ? 'home' : 'away';
    const F = typeof OFFICIAL === 'object' ? OFFICIAL[id] : null;
    out.push({ id, e, result, score: `${r.h}-${r.a}`, scored: e.scorer && r.scorers ? r.scorers.some(x => fold(x) === fold(e.scorer)) : null,
      off: F?.proj ? { top: pickTop(F, 10), lean: F.lean, scorer: F.scorer, scored: F.scorer && r.scorers ? r.scorers.some(x => fold(x) === fold(F.scorer)) : null } : null });
  }
  return out.sort((a, b) => b.e.kick.localeCompare(a.e.kick));
}
function myRecordHTML(sport) {
  const all = myScored().filter(x => !sport || sport === 'all' || x.e.sport === sport); if (!all.length) return '';
  const n = all.length, top = all.filter(x => myTop(x.e) === x.result).length, ln = all.filter(x => x.e.lean), lh = ln.filter(x => x.e.lean === x.result).length;
  const sc = all.filter(x => x.scored != null), sh = sc.filter(x => x.scored).length;
  const both = all.filter(x => x.off), otop = both.filter(x => x.off.top === x.result).length, oln = both.filter(x => x.off.lean), olh = oln.filter(x => x.off.lean === x.result).length;
  const osc = both.filter(x => x.off.scored != null), osh = osc.filter(x => x.off.scored).length;
  const diff = all.filter(x => x.off && myTop(x.e) !== x.off.top);
  const row = (l, a, b) => `<tr><td>${l}</td><td class="num"><b>${a}</b></td><td class="num muted">${b}</td></tr>`;
  const of = (k, m) => m ? `${k} of ${m}` : '–';
  return `<details class="more"><summary>Your settings against the official gematria picks</summary><div class="more-in">
    <p class="muted small">Today's picks made with your settings, frozen at kickoff, on ${n} finished game${n === 1 ? '' : 's'} in this browser.</p>
    <div class="scroll"><table class="my-t"><thead><tr><th></th><th>Your settings</th><th>Official</th></tr></thead><tbody>
      ${row('Top pick won', of(top, n), of(otop, both.length))}${row('Clear leans won', of(lh, ln.length), of(olh, oln.length))}${row('Scorer pick scored', of(sh, sc.length), of(osh, osc.length))}</tbody></table></div>
    ${diff.length ? `<details class="more"><summary>Where yours differed from the official pick <span class="num muted">${diff.length}</span></summary><div class="more-in">${diff.map(x => `<div class="my-d"><span>${esc(x.e.title)} <span class="muted small">${esc(x.score)}</span></span><span>${myTop(x.e) === x.result ? '✓' : '✗'} yours ${esc(x.e.labels[myTop(x.e)].replace(/ win$/, ''))} · ${x.off.top === x.result ? '✓' : '✗'} official ${esc(x.e.labels[x.off.top].replace(/ win$/, ''))}</span></div>`).join('')}</div></details>` : ''}</div></details>`;
}
