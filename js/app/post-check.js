/* ---------- Post check (Feed): paste a decode and every claim in it is worked out again ----------
   "A = 74", "A = 74 = B", "A = B", "7/26 = 726" and "Aug 24, 2026 to Dec 21, 2026 = 17 weeks" are checked in all ciphers;
   other lines are left to the reader. Then every number is looked up in our own decode of the same match. Stays in this browser. */
const pcMON = 'january february march april may june july august september october november december'.split(' ');
const pcClean = s => s.replace(/[“”„"«»]/g, '').replace(/\p{Extended_Pictographic}|\uFE0F/gu, '').replace(/^[\s\-–—•*:>]+|[\s:;,.!]+$/g, '').trim();
const pcNum = s => /^#?\d{1,3}(,\d{3})+$|^#?\d+$/.test(s) ? +s.replace(/[#,]/g, '') : null;
const pcCiph = (ph, n) => Object.keys(GE.CIPHERS).filter(k => GE.gem(ph, k) === n);
const pcNames = ks => ks.slice(0, 3).map(k => GE.CIPHERS[k].name).join(', ') + (ks.length > 3 ? ` and ${ks.length - 3} more` : '');
function pcDates(s, md) { // full dates in a line, in order; a day without a year takes the year before the match day
  const out = [], add = (i, y, m, d) => { if (m >= 1 && m <= 12 && d >= 1 && d <= 31) { if (!y) { y = +md.slice(0, 4); if (`${y}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}` > md) y--; } out.push({ i, t: Date.UTC(+y, m - 1, d) }); } };
  for (const x of s.matchAll(/\b([A-Za-z]{3,9})\.? (\d{1,2})(?:st|nd|rd|th)?(?:,? (\d{4}))?\b/g)) { const m = pcMON.findIndex(k => k.startsWith(x[1].toLowerCase())); if (m >= 0) add(x.index, x[3], m + 1, +x[2]); }
  for (const x of s.matchAll(/\b(\d{1,2})\/(\d{1,2})(?:\/(\d{4}))?\b/g)) add(x.index, x[3], +x[1], +x[2]);
  for (const x of s.matchAll(/\b(\d{4})-(\d\d)-(\d\d)\b/g)) add(x.index, x[1], +x[2], +x[3]);
  return out.sort((a, b) => a.i - b.i).map(x => x.t);
}
function pcSpan(s, md) {
  const u = /\b(\d[\d,]*)\s*(days?|weeks?|wks?|months?|years?|yrs?)\b/i.exec(s); if (!u) return null;
  const D = pcDates(s, md); if (!D.length) return null; if (D.length === 1) D.push(GE.pd(md));
  const n = +u[1].replace(/,/g, ''), f = u[2][0].toLowerCase(), [a, b] = D[0] < D[1] ? D : [D[1], D[0]]; if (a === b) return null;
  const read = t => { const L = GE.spansX(a, t), x = L.find(x => x.form === f); return x ? x.n : null; }, days = GE.diff(a, b), from = `${GE.fmt(a)} to ${GE.fmt(b)}`;
  if (read(b) === n) return { ok: true, t: `${from} is exactly ${n} ${u[2]}` };
  if (read(b + GE.DAY) === n) return { ok: true, t: `${from} is ${n} ${u[2]} when the end day is counted` };
  return { ok: false, t: `${from} is ${days} days${days % 7 ? `, ${Math.floor(days / 7)} weeks and ${days % 7} days` : `, exactly ${days / 7} weeks`}` };
}
function pcLine(line, md) {
  const span = pcSpan(line, md); if (span) return [span];
  const parts = line.split(/\s*(?:=|≠|→|<->|↔)\s*/).map(pcClean).filter(Boolean); if (parts.length < 2) return [];
  const nums = [], phr = [];
  for (const p of parts) { const L = p.split(/\s*(?:,|&|\/|\band\b)\s*/).map(pcNum); if (pcNum(p) != null) nums.push(pcNum(p)); else if (!/\d\/\d/.test(p) && L.length > 1 && L.every(n => n != null)) nums.push(...L); else phr.push(p.replace(/\s+(both|all|also)$/i, '').replace(/\s*\((?:[^)]*(?:ordinal|reduction|reverse|cipher)[^)]*)\)$/i, '')); }
  const out = [], one = (ph, n) => {
    const ks = pcCiph(ph, n); if (ks.length) return { ok: true, t: `"${ph}" = ${n} (${pcNames(ks)})` };
    const d = /\b(\d{1,2})[\/-](\d{1,2})(?:-(\d{1,2}))?\b/.exec(ph); if (d && (+[d[1], d[2], d[3]].filter(Boolean).join('') === n || +`${d[2]}${d[1]}` === n)) return { ok: true, t: `${d[0]} reads ${n}` };
    const L = ph.split(/\s*(?:,|&|\band\b)\s*/).filter(Boolean); if (L.length > 1 && L.every(x => pcCiph(x, n).length)) return { ok: true, t: L.map(x => `"${x}" = ${n} (${pcNames(pcCiph(x, n))})`).join('; ') };
    const near = ['ord', 'red', 'rev', 'rred'].map(k => `${GE.gem(ph, k)} (${GE.CIPHERS[k].short})`).join(', '); return { ok: false, t: `"${ph}" is not ${n} in any of the ${Object.keys(GE.CIPHERS).length} ciphers. It is ${near}` };
  };
  if (nums.length) for (const p of phr) for (const n of nums) out.push(one(p, n));
  else for (const b of phr.slice(1)) { const a = phr[0], ks = Object.keys(GE.CIPHERS).filter(k => GE.gem(a, k) > 0 && GE.gem(a, k) === GE.gem(b, k)); out.push(ks.length ? { ok: true, t: `"${a}" and "${b}" are both ${ks.slice(0, 3).map(k => `${GE.gem(a, k)} (${GE.CIPHERS[k].name})`).join(' and ')}` } : { ok: false, t: `"${a}" and "${b}" do not share a value in one cipher` }); }
  return out;
}
// the match a post is about: both teams named, else one of them; the latest such match, else the one open now
function pcMatch(txt) {
  const T = ` ${txt.toLowerCase().replace(/[^a-z0-9]+/g, ' ')} `, on = t => [t?.name, ...String(t?.aliases || '').split(',')].some(w => { w = String(w || '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim(); return w.length > 3 && T.includes(` ${w} `); });
  const L = PRESETS.filter(p => p.game).map(p => ({ p, n: on(p.game.home) + on(p.game.away) })).filter(x => x.n).sort((a, b) => b.n - a.n || (a.p.game.date < b.p.game.date ? 1 : -1)); return L[0]?.p || gmPre(S.game) || null;
}
function pcRun(txt) {
  const p = pcMatch(txt), md = p?.game.date || S.game.date, lines = txt.split(/\n+/).map(s => s.trim()).filter(s => /[a-z0-9]/i.test(s)).slice(0, 80);
  // in a line with a date span only the length of the span is looked up, not the days and years of its dates
  return { p, rows: lines.map(l => ({ l, C: pcLine(l, md), N: pcSpan(l, md) ? [+/\b(\d[\d,]*)\s*(?:days?|weeks?|wks?|months?|years?|yrs?)\b/i.exec(l)[1].replace(/,/g, '')].filter(n => n >= 10) : [...new Set([...(l.match(/\d+(?:-\d+)+/g) || []).map(x => +x.replace(/-/g, '')), ...(l.match(/\b\d{1,2}\/\d{1,2}\b(?!\/)/g) || []).map(x => +x.replace('/', '')), ...(l.replace(/\d+(?:[-\/]\d+)+/g, ' ').match(/\d+/g) || []).map(Number)])].filter(n => n >= 10 && n < 100000) })) };
}
function pcHTML(X, D) {
  const all = X.rows.flatMap(r => r.C), ok = all.filter(c => c.ok).length, g = X.p?.game;
  const ours = n => { if (!D) return ''; const e = D.outs.flatMap(o => D.outcomes[o].entries.filter(e => e.n === n).map(e => e.t))[0], b = D.base.find(b => b.n === n); return e || b?.t || ''; };
  return `<p class="pc-sum">${all.length ? `<b>${ok} of ${all.length}</b> claims are right` : 'No line has a claim to work out, such as "Name = 74"'}${g ? `. Match: ${esc(g.home.name)} vs ${esc(g.away.name)}, ${esc(g.date)}` : ''}</p>
    <ul class="pc-list">${X.rows.map(r => { const o = r.N.map(n => [n, ours(n)]).filter(([, t]) => t).slice(0, 3), st = !r.C.length ? 'na' : r.C.every(c => c.ok) ? 'ok' : 'no';
      return `<li class="${st}"><i aria-hidden="true">${st === 'ok' ? '✓' : st === 'no' ? '✗' : '·'}</i><div><b>${esc(r.l)}</b>${r.C.map(c => `<span${c.ok ? '' : ' class="bad"'}>${esc(c.t)}</span>`).join('')}${o.map(([n, t]) => `<small>${nb(n)} in our decode: ${esc(t)}</small>`).join('')}</div></li>`; }).join('')}</ul>`;
}
let pcSeq = 0;
function renderPostCheck() {
  const el = $('postCheck'); if (!el || el.childElementCount) return;
  el.innerHTML = '<form class="card pc-card" data-postcheck><label class="fld"><span>Check a post</span><textarea name="t" rows="5" maxlength="8000" placeholder="Paste the text of a decode, one claim per line"></textarea></label><button type="submit">Check the numbers</button><div class="pc-out" aria-live="polite"></div></form>';
}
document.addEventListener('submit', e => {
  const f = e.target.closest('[data-postcheck]'); if (!f) return; e.preventDefault(); const txt = f.t.value.trim(), out = f.querySelector('.pc-out'); if (!txt) { toast('Paste the text of a post first'); return; }
  const X = pcRun(txt), id = ++pcSeq; out.innerHTML = pcHTML(X, null); if (!X.p) return;
  const g = loadGame(clone(X.p.game)), keep = S.game; let st; S.game = g; try { st = engineSettings(); } finally { S.game = keep; }
  analyzeAsync(g, st).then(D => { if (id === pcSeq && D?.outs) out.innerHTML = pcHTML(X, D); }).catch(() => {});
});
