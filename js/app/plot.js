/* ---------- Plot: story links that are tied to the teams (shown on its own; never changes the pick) ---------- */
function plotLinks() {
  const g = S.game, seen = new Set(), out = [];
  const coaches = (g.people || []).filter(p => p.role === 'coach' && p.name).map(p => ({ p, last: p.name.trim().split(/\s+/).slice(-1)[0] }));
  for (const k of R.ranked) for (const m of R.outcomes[k]?.matches || []) for (const h of m.sc.hits || []) {
    if (h.hop) continue; // only exact links
    const c = coaches.find(c => h.t.includes(c.p.name) || h.t.includes(`"${c.last}"`)); let kind = '', why = '';
    if (c) { kind = 'coach'; why = `${c.p.name}, ${nm(c.p.side)} coach`; }
    else if (h.cat === 'team' && /^"/.test(h.t) && h.owner) { kind = 'name'; why = `${nm(h.owner)}'s name`; }
    else continue;
    const key = m.e.t + '|' + h.t; if (seen.has(key)) continue; seen.add(key);
    out.push({ o: k, kind, n: m.e.n, rec: m.e.t, link: h.t, why });
  }
  return out;
}
let plotOpen = false, plTab = 'teams';
function plotHTML() {
  const L = plotLinks(), K = { coach: 'Coach', name: 'Name' }, order = { name: 0, coach: 1 };
  const by = R.ranked.map(o => ({ o, rows: L.filter(x => x.o === o).sort((a, b) => order[a.kind] - order[b.kind]) })).filter(x => x.rows.length);
  const pk = (() => { try { return pagePeaks().length; } catch (e) { return 0; } })(); const ot = (() => { try { return otPoints().length; } catch (e) { return 0; } })();
  return `<details class="plot" id="plotBox"${plotOpen ? ' open' : ''}>
    <summary><span class="pl-t">Plot</span><span class="pl-c">${L.length + pk + ot ? '' : '<i>none found</i>'}</span></summary>
    <div class="pl-body">${plotOpen ? plotBodyHTML(L, by, K) : ''}</div></details>`;
}
// the body (in tabs: teams, the people around the match, numbers and, once it is played, the result) is only built when the box is opened
function plotBodyHTML(L, by, K) {
  const teams = () => `${peakHTML()}${otHTML()}<h3 class="pl-h">Team stories</h3><p class="muted small">Shown on its own. It does not change the pick or the shares.</p>
    ${by.map(({ o, rows }) => `<h3 style="--c:${OC[o]}">If ${esc(R.outcomes[o].label)}</h3><ul class="pl-list">${rows.map(x => `<li class="pk-${x.kind}">
      <span class="pl-k">${K[x.kind]}</span><div><b>${esc(x.rec)}</b><span class="pl-l">${esc(x.link)}</span><small>${esc(x.why)}</small></div></li>`).join('')}</ul>`).join('') || '<p class="muted">No story links for this match yet.</p>'}
    ${anchorsHTML()}${doublesHTML()}`;
  const after = gmAfterHTML(), tabs = [['teams', 'Teams', teams], ['people', 'People', gmPeopleHTML], ['numbers', 'Numbers', gmNumbersHTML], ...(after ? [['after', 'After the match', () => after]] : [])];
  const on = tabs.find(t => t[0] === plTab) || tabs[0];
  return `<div class="pl-tabs" role="tablist" aria-label="Plot">${tabs.map(t => `<button type="button" role="tab" data-pltab="${t[0]}" aria-selected="${t === on}">${t[1]}</button>`).join('')}</div><div role="tabpanel">${on[2]()}</div>`;
}
document.addEventListener('click', e => { const b = e.target.closest('[data-pltab]'); if (!b) return; plTab = b.dataset.pltab; const box = $('plotBox'), tmp = document.createElement('div'); tmp.innerHTML = plotHTML(); box.replaceWith(tmp.firstElementChild); $('plotBox').querySelector(`[data-pltab="${plTab}"]`)?.focus({ preventScroll: true }); });
document.addEventListener('toggle', e => { if (e.target.id !== 'plotBox') return; plotOpen = e.target.open; const b = e.target.querySelector('.pl-body');
  if (plotOpen && b && !b.childElementCount && R) { const tmp = document.createElement('div'); tmp.innerHTML = plotHTML(); e.target.replaceWith(tmp.firstElementChild); } }, true);

/* ---------- helpers for the Plot pages and the number search ---------- */
const ST_DAY = 864e5, stD = s => new Date(s + 'T12:00:00Z');
function storyCiphers() { const on = Object.keys(CIPHERS).filter(k => (S.set.ciphers || {})[k]); return on.length ? on : ['ord', 'red', 'rev', 'rred']; }
// every value of a phrase in the chosen ciphers: [{n, k}]
const vals = (p, ks) => ks.map(k => ({ n: gem(p, k), k })).filter(x => x.n > 0);
const cn = k => CIPHERS[k]?.short || k;
// the numbers a person brings to the game: next milestone, current total, next season number, a coach's age, jersey
function personNumbers(p, sport) {
  const N = [], add = (n, what, main, rec) => { n = +n; if (Number.isInteger(n) && n > 0) N.push({ n, what, main: !!main, rec: !!rec, unit }); };
  const unit = p.role === 'coach' ? 'win' : p.gw != null && p.gw !== '' ? 'win' : sport === 'mlb' ? 'home run' : sport === 'nba' ? 'point' : 'goal';
  const total = p.role === 'coach' ? p.cw : p.gw != null && p.gw !== '' ? p.gw : p.ga;
  if (total !== '' && total != null && +total >= 0 && !(p.role === 'player' && +p.ga === 0 && (p.gw == null || p.gw === ''))) {
    add(+total + 1, `next career ${unit} is his ${ord(+total + 1)}`, true, true); N[N.length - 1].goalNo = true; add(+total, `on ${total} career ${unit}s`, false, true);
  }
  if (p.role === 'player' && +p.gs >= 0 && p.gs !== '' && p.gs != null && !(p.gw != null && p.gw !== '')) { const nba = sport === 'nba'; add(+p.gs + 1, `next ${unit} is his ${ord(+p.gs + 1)} of the season`, nba, true); if (nba) { N[N.length - 1].goalNo = true; N[N.length - 1].season = true; } }
  if (p.born && p.role === 'coach') { const b = stD(p.born), g = stD(S.game.date); let a = g.getUTCFullYear() - b.getUTCFullYear(); if (g < new Date(Date.UTC(g.getUTCFullYear(), b.getUTCMonth(), b.getUTCDate(), 12))) a--; add(a, `${a} years old`); }
  if (p.jersey) add(p.jersey, `wears ${p.jersey}`);
  // which game this is for him: career, against this opponent, at home / on the road (counts are games before this one)
  const opp = nm(p.side === 'home' ? 'away' : 'home'), venue = p.side === 'home' ? 'home' : 'road', gm = (v, what) => { if (v !== '' && v != null && +v >= 0) { add(+v + 1, what(+v + 1), false, true); N[N.length - 1] && (N[N.length - 1].game = true); } };
  gm(p.cg, n => `${ord(n)} career game${p.role === 'coach' ? ' as head coach' : ''}`);
  gm(p.cgVs, n => `${ord(n)} game vs ${opp}`);
  gm(p.cgVenue, n => `${ord(n)} ${venue} game`);
  // career goals at home / on the road (Plot-only field gaHR, so the scorer decode is unchanged)
  if (p.role === 'player' && p.gaHR !== '' && p.gaHR != null && +p.gaHR >= 0) { const n = +p.gaHR + 1; add(n, `next ${venue} goal is his ${ord(n)} career ${venue} goal`, false, true); N[N.length - 1].goalNo = true; }
  return N;
}
const big = k => !/red/i.test(k) && !/red/i.test(CIPHERS[k]?.name || ''); // the ciphers with big numbers (codes.js)

/* ---------- Peak links: the rule lives in the engine (js/engine/analyze.js) and counts in the decode ---------- */
function pagePeaks(RR = R) { if (!RR || !RR.outcomes) return []; return RR.peaks || GE.peakLinks(RR, S.game); }

/* ---------- overtime / shootout (rule from the 12 Dec results; marked only, never weighted) ----------
   In hockey a team's losses count regulation only, so "stay on N losses" also comes true when it loses
   in overtime or a shootout. When that is a team's strongest record, a point for it is decoded. */
function otPoints(RR = R) {
  if (!RR || !RR.outcomes || !cfg().otl) return [];
  const out = [];
  for (const side of ['home', 'away']) {
    const top = (RR.outcomes[side]?.matches || [])[0];
    if (top && /can stay on \d+ losses$/.test(top.e.t)) out.push({ side, m: top, ot: (RR.outcomes[side === 'home' ? 'away' : 'home']?.matches || []).filter(m => m.e.t.startsWith(nm(side)) && /OT loss/.test(m.e.t)) });
  }
  return out;
}
function otHTML() {
  let L = []; try { L = otPoints(); } catch (e) {}
  if (!L.length) return '';
  return `<h3 class="pl-h">Overtime / shootout</h3><p class="muted small">Losses here count regulation only, so a team that loses in overtime or a shootout also stays on its losses and gets a point. When that is a team's strongest record, the decode reads a point for it. Marked only: it doesn't change the pick or the shares.</p>
  <ul class="pl-list">${L.map(p => `<li class="pk-ot"><span class="pl-k">OT/SO</span><div><b>Leans to a point for ${esc(nm(p.side))}</b><span class="pl-l">Strongest record: ${esc(p.m.e.t)}. It comes true with a ${esc(nm(p.side))} win or an overtime/shootout loss.</span>${p.ot.length ? `<small>Also decoded: ${esc(p.ot.map(m => m.e.t).join('; '))}</small>` : ''}</div></li>`).join('')}</ul>`;
}
let pkCache = { R: null, v: [] };
const isPeak = (o, h) => { if (pkCache.R !== R) pkCache = { R, v: pagePeaks() }; return !!(pkCache.v.pkKeys && pkCache.v.pkKeys.has(o + '|' + h.key)); };
function peakHTML() {
  let L = []; try { L = pagePeaks(); } catch (e) {}
  if (!L.length) return '';
  return `<h3 class="pl-h">Peak links</h3><p class="muted small">Two forms. A team's season record equals the time since a past meeting of the two teams, pointing to the same winner as that meeting (11 Dec: 3 of 4 games, right each time). Or the date of a past meeting, read as a number, lands on the records of one result only (12 Dec). If meeting dates point to different results, none counts. The record a Peak link lands on counts again in the decode (Settings → Picks).</p>
  <ul class="pl-list">${L.map(p => `<li class="pk-peak"><span class="pl-k">Peak</span><div><b>${esc(p.m.e.t)}</b><span class="pl-l">${esc(p.h.t)}</span><small>Points to: ${esc(R.outcomes[p.o].label)} · ${esc(p.why)}</small></div></li>`).join('')}</ul>`;
}
