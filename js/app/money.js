/* ---------- "Follow the money": DraftKings bet and money splits for the match on screen ----------
   data/splits.json is written every 30 minutes by tools/splits.py (the add-games job) */
let MONEY_DATA = null;
async function moneyLoad() {
  try { const r = await fetch('data/splits.json?t=' + Math.floor(Date.now() / 6e5), { cache: 'no-cache' }); if (r.ok) MONEY_DATA = await r.json(); } catch (e) {}
  const el = document.getElementById('moneyCard'); if (el) el.outerHTML = moneyHTML();
}

// DraftKings writes "EDM Oilers", "Man Utd", "Brighton"; our names are "Edmonton Oilers", "Manchester United", "Brighton & Hove Albion"
const MONEY_ALIAS = { utd: 'united', spurs: 'tottenham', wolves: 'wolverhampton', 'nott\'m': 'nottingham', forest: 'forest' };
function moneyTokens(n) { return String(n).toLowerCase().replace(/&/g, ' ').replace(/[^a-z0-9' ]/g, ' ').split(/\s+/).filter(Boolean); }
function moneySame(dk, ours) {
  const d = String(dk).replace(/^[A-Z]{2,3}\s+(?=[A-Z][a-z])/, ''), want = moneyTokens(d).map(w => MONEY_ALIAS[w] || w), have = moneyTokens(ours);
  return want.length > 0 && want.every(w => have.some(h => h.startsWith(w) || w.startsWith(h) && h.length > 2));
}
function moneyFind() {
  const g = S.game, list = MONEY_DATA?.sports?.[g.sport]; if (!list || !g.home?.name || !g.away?.name) return null;
  const [, mo, dd] = String(g.date || '').split('-').map(Number), day = `${mo}/${dd}`;
  return list.find(e => moneySame(e.home, g.home.name) && moneySame(e.away, g.away.name) && (e.when.includes(' ' + day + ' ') || e.when.includes(' ' + day)))
    || list.find(e => moneySame(e.home, g.away.name) && moneySame(e.away, g.home.name) && e.when.includes(' ' + day)) || null;
}

const moneyDec = o => { const n = parseFloat(String(o).replace('+', '')); return !isFinite(n) || !n ? null : n > 0 ? 1 + n / 100 : 1 + 100 / -n; };
const moneyShort = s => String(s).replace(/^[A-Z]{2,3}\s+(?=[A-Z][a-z])/, '');
function moneySay(m) {
  const [a, b] = m.rows, top = a.bets >= b.bets ? a : b, mt = a.money >= b.money ? a : b, nm = r => moneyShort(r.sel);
  let t = top.bets >= 80 ? `Almost everyone is on ${nm(top)}.` : top.bets >= 60 ? `Most bets are on ${nm(top)}.` : 'Bets are split.';
  if (mt !== top && mt.money >= 55) t += ` The bigger money is on ${nm(mt)}: ${mt.money}% of the money from ${mt.bets}% of bets.`;
  else if (mt.money - mt.bets >= 15) t += ` Bigger bets on ${nm(mt)}: ${mt.money}% of the money from ${mt.bets}% of bets.`;
  return t;
}
// which result costs the book least: each side's payout = its share of the money × its decimal odds
function moneyBest(m) {
  const r = m.rows.map(x => ({ x, pay: moneyDec(x.odds) == null ? null : x.money / 100 * moneyDec(x.odds) }));
  if (r.some(v => v.pay == null) || !m.rows.some(x => x.money > 0)) return null;
  return r.sort((a, b) => a.pay - b.pay)[0].x;
}

function moneyHTML() {
  const e = MONEY_DATA && moneyFind();
  if (!e) return '<div id="moneyCard"></div>';
  const g = S.game, sideCol = sel => moneySame(moneyShort(sel).replace(/\s[-+]?\d.*$/, ''), g.home.name) ? 'var(--home)' : moneySame(moneyShort(sel).replace(/\s[-+]?\d.*$/, ''), g.away.name) ? 'var(--away)' : /^over/i.test(sel) ? 'var(--accent)' : 'var(--ink-3)';
  const bar = (lab, k, m) => { const [a, b] = m.rows, sum = (a[k] + b[k]) || 1, w = a[k] / sum * 100;
    return `<div class="mn-row"><span class="mn-k">${lab}</span><span class="mn-v">${a[k]}%</span><span class="mn-bar"><i style="width:${w.toFixed(1)}%;background:${sideCol(a.sel)}"></i><i style="width:${(100 - w).toFixed(1)}%;background:${sideCol(b.sel)}"></i></span><span class="mn-v">${b[k]}%</span></div>`; };
  const ml = e.markets.find(m => m.name === 'Moneyline'), tot = e.markets.find(m => m.name === 'Total');
  const bestML = !isFootball(g.sport) && ml ? moneyBest(ml) : null, bestT = tot ? moneyBest(tot) : null; // soccer has no draw split, so no estimate there
  const best = bestML || bestT ? `By our estimate, the sportsbook does best if ${[bestML && `${moneyShort(bestML.sel)} win${/s$/.test(moneyShort(bestML.sel)) ? '' : 's'}`, bestT && `the game goes ${/^over/i.test(bestT.sel) ? 'over' : 'under'} ${bestT.sel.replace(/^\D+/, '')}`].filter(Boolean).join(' and ')}.` : '';
  const upd = MONEY_DATA.updated ? new Date(MONEY_DATA.updated).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) : '';
  return `<div id="moneyCard" class="mn">
    <h3>Follow the money${e.closed ? ' <small class="mn-closed">Last splits before the game</small>' : ''}</h3>
    ${e.markets.map(m => `<div class="mn-m"><div class="mn-h"><b>${esc(m.name)}</b><span><em style="color:${sideCol(m.rows[0].sel)}">${esc(moneyShort(m.rows[0].sel))}</em> <small>${esc(m.rows[0].odds)}</small> vs <em style="color:${sideCol(m.rows[1].sel)}">${esc(moneyShort(m.rows[1].sel))}</em> <small>${esc(m.rows[1].odds)}</small></span></div>
      ${bar('Bets', 'bets', m)}${bar('Money', 'money', m)}<p class="mn-say">${esc(moneySay(m))}</p></div>`).join('')}
    ${best ? `<p class="mn-best">${esc(best)}</p>` : ''}
    <p class="mn-src">Bets: share of bets placed. Money: share of money wagered. DraftKings${upd ? `, updated ${upd}` : ''}.${best ? ' The estimate uses the money shares and the odds, not sportsbook figures.' : ''}</p>
  </div>`;
}
BOOT.push(moneyLoad);
setInterval(() => { if (!document.hidden) moneyLoad(); }, 10 * 60 * 1000);
