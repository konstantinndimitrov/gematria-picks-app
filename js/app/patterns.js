/* ---------- Pattern recognition: every match is read as a set of signs, and signs that came together before are recognised ----------
   A sign is one exact match between a number of a team (its next win, its losses, days since its last win and so on) and a number
   of the match (its name, the opponent's name, the date, the day of the year, the opponent's record). A pattern is one sign or two
   signs together. It counts when it came true in most of its games, not in all of them, so many matches have none. tools/patterns.py reads the same signs from thousands of finished games and writes js/data/patterns.js. */
const PT_NUM = {
  nW: 'win number tonight', sW: 'home or road win number tonight', nL: 'losses, if it wins', xL: 'loss number, if it loses', gp: 'game number of the season',
  dW: 'days since its last win', dL: 'days since its last loss', vW: 'days since it last beat this opponent', vL: 'days since it last lost to this opponent', fG: 'days since its season began'
};
const PT_AIM = { own: 'its own name', opp: "the opponent's name", date: 'the date', dom: 'the day of the month', doy: 'the day of the year, or the days left', oW: "the opponent's win number", oL: "the opponent's loss number" };
const PT_VAL = new Map();
function ptNames(t, us) { // full name; American teams also by nickname and city
  const k = t.name + us; if (PT_VAL.has(k)) return PT_VAL.get(k);
  const nick = us ? String(t.aliases || '').split(',')[0].trim() : '', city = nick && t.name.endsWith(nick) ? t.name.slice(0, -nick.length).trim() : '';
  const v = new Set([t.name, nick, city].filter(Boolean).flatMap(n => ['ord', 'red', 'rev', 'rred'].map(c => GE.gem(n, c)))); PT_VAL.set(k, v); return v;
}
const ptDays = (a, b) => a && b ? Math.round((GE.pd(b) - GE.pd(a)) / 864e5) : null;
// the signs of one team: Map of sign -> its number
function ptSigns(g, side) {
  const other = side === 'home' ? 'away' : 'home', me = g[side], op = g[other], us = ['nhl', 'nba', 'nfl', 'mlb'].includes(g.sport), out = new Map();
  const rec = (s, all) => (g.records || []).find(r => r.side === s && (all ? r.split === 'season' : /^(at home|on the road)$/.test(r.split))), n = v => +v || 0;
  const A = rec(side, true), B = rec(side, false), O = rec(other, true), K = {}, T = {}; if (!A || !me?.name || !op?.name || !g.date) return out;
  K.nW = n(A.w) + 1; K.nL = n(A.l); K.xL = n(A.l) + 1; K.gp = n(A.w) + n(A.l) + n(A.d) + n(A.o) + n(A.t) + 1; if (B) K.sW = n(B.w) + 1;
  for (const [k, f] of [['dW', 'lastWin'], ['dL', 'lastLoss'], ['vW', 'lastWinVs'], ['vL', 'lastLossVs'], ['fG', 'firstGame']]) { const d = ptDays(me[f], g.date); if (d > 0) K[k] = d; }
  const [y, m, d] = g.date.split('-').map(Number), yy = y % 100, dg = x => String(x).split('').reduce((a, b) => a + +b, 0), doy = ptDays(`${y - 1}-12-31`, g.date), len = ptDays(`${y - 1}-12-31`, `${y}-12-31`);
  T.own = ptNames(me, us); T.opp = ptNames(op, us); T.dom = new Set([d]); T.doy = new Set([doy, len - doy]);
  T.date = new Set([m + d + 20 + yy, m + d + dg(y), m + d + yy, dg(m) + dg(d) + dg(y), m + d, +`${m}${d}`, +`${d}${m}`]);
  if (O) { T.oW = new Set([n(O.w), n(O.w) + 1]); T.oL = new Set([n(O.l) + 1]); }
  for (const k in K) for (const t in T) {
    if (K[k] < 5 || (k === 'gp' && (t === 'oW' || t === 'oL')) || (k[0] === 'd' && t === 'dom')) continue;
    if (T[t].has(K[k])) out.set(`${k}.${t}`, K[k]);
  }
  return out;
}
const ptSignText = s => { const [k, t] = s.split('.'); return `${PT_NUM[k]} is ${PT_AIM[t]}`; };

// the patterns of this match that usually came true, each with the team it points to. The same pair seen from both teams counts once
function ptFind(g) {
  const D = typeof PATTERNS === 'object' && PATTERNS[g?.sport], out = []; if (!D || !g.home?.name || !g.away?.name || !g.date) return out;
  const X = { home: ptSigns(g, 'home'), away: ptSigns(g, 'away') }, done = new Set();
  for (const side of ['home', 'away']) {
    const other = side === 'home' ? 'away' : 'home', S = [...X[side].keys(), ...[...X[other].keys()].map(k => '~' + k)].sort((a, b) => a < b ? -1 : 1);
    const put = k => {
      const r = D[k.join(' + ')], signs = k.map(x => [x[0] === '~' ? other : side, x.replace('~', '')]), id = signs.map(x => x.join()).sort().join('|'); if (!r || done.has(id)) return;
      done.add(id); out.push({ to: r[2] > 0 ? side : other, n: r[0], k: r[1], t: signs.map(([s, x]) => ({ who: g[s].name, n: X[s].get(x), t: ptSignText(x) })) });
    };
    S.forEach((a, i) => { if (a[0] !== '~') put([a]); S.slice(i + 1).forEach(b => { if (a[0] !== '~' || b[0] !== '~') put([a, b]); }); });
  }
  return out.sort((a, b) => b.k / b.n - a.k / a.n);
}
// the side most of them point to ('' when they are split)
const ptSide = L => { const d = L.reduce((s, x) => s + (x.to === 'home' ? 1 : -1), 0); return d > 0 ? 'home' : d < 0 ? 'away' : ''; };
// the side that leads the pick. Only for matches after the patterns were learnt: earlier ones taught them, so there they would "predict" what they saw
const ptLead = g => typeof PATTERNS === 'object' && g?.date > PATTERNS.since ? ptSide(ptFind(g)) : '';
// the live record: finished games after the patterns were learnt
let PT_TRIAL = null;
function ptTrial() {
  if (PT_TRIAL) return PT_TRIAL; const res = new Map((typeof TRACK_RESULTS !== 'undefined' ? TRACK_RESULTS : []).map(r => [r.id, r])); let n = 0, k = 0;
  for (const p of PRESETS) { const r = res.get(p.id), g = p.game; if (!r || g.date <= PATTERNS.since || !PATTERNS[g.sport]) continue; const s = ptSide(ptFind(g)); if (s) { n++; k += s === (r.h > r.a ? 'home' : 'away'); } }
  return PT_TRIAL = { n, k };
}
function ptNote(to) {
  const g = S.game, y = GE.playedYesterday(g), o = to === 'home' ? 'away' : 'home';
  if (g.date <= PATTERNS.since) return 'This match helped teach the pattern, so it proves nothing here.';
  return !to ? 'They are split, so the pick stays with the links.' : R.lean === to ? 'The pick follows the patterns.' : y[to] && !y[o] ? 'The pick stays with the rested team, which comes first.' : R.saved ? 'The pick was saved before patterns counted.' : 'Patterns are off in Settings.';
}
function patternsHTML() {
  const g = S.game, L = ptFind(g); if (!L.length) return ''; const to = ptSide(L), T = ptTrial();
  return `<section class="pt" aria-label="Patterns"><h2>Pattern recognised</h2><p>${to ? `Points to <b style="--c:${OC[to]}">${esc(g[to].name)}</b>` : 'Points both ways'}</p>
    <ul>${L.slice(0, 3).map(x => `<li>${x.t.map(s => `<div><span class="sg-n num">${s.n}</span><b>${esc(s.who)}: ${esc(s.t)}</b></div>`).join('')}<small>Came true in ${x.k} of ${x.n} past games.</small></li>`).join('')}</ul>
    <p>${ptNote(to)}${T.n ? ` Right in ${T.k} of ${T.n} games so far.` : ''}</p></section>`;
}
