/* ---------- tools: date calculator, library ---------- */
const TOOLS = [['library', 'Phrases'], ['clubs', 'Clubs'], ['seasons', 'Seasons'], ['lookup', 'Ciphers & number lookup'], ['dates', 'Date calculator']];
function renderTools() {
  $('toolTabs').innerHTML = TOOLS.map(([k, l]) => `<button role="tab" data-tool="${k}" aria-selected="${toolTab === k}">${l}</button>`).join('');
  for (const [k] of TOOLS) $('tool-' + k).hidden = k !== toolTab;
  if (toolTab === 'dates') renderDates(); if (toolTab === 'library') renderLib(); if (toolTab === 'clubs') renderClubs(); if (toolTab === 'seasons') renderSeasons();
}
$('toolTabs').addEventListener('click', e => { const b = e.target.closest('[data-tool]'); if (b) { toolTab = b.dataset.tool; renderTools(); } });
function datePicks() {
  const g = S.game, gt = GE.pd(g.date), L = [['Match date', g.date], ['Today', today()]], iso = t => new Date(t).toISOString().slice(0, 10), st = one(cfg().stat || 'goals');
  for (const p of g.people || []) {
    if (!p.name) continue; const bt = GE.pd(p.born);
    if (!isNaN(bt)) { L.push([`${p.name}: born`, p.born]); if (!isNaN(gt) && bt < gt) { const an = GE.anniv(bt, gt); L.push([`${p.name}: last birthday`, iso(an.last)], [`${p.name}: next birthday`, iso(an.next)]); } }
    if (p.lastGoal) L.push([`${p.name}: last ${st}`, p.lastGoal]); if (p.lastVs) L.push([`${p.name}: last ${st} vs opponent`, p.lastVs]);
  }
  for (const k of g.keyDates || []) { const kt = GE.pd(k.date); if (isNaN(kt) || !k.label) continue; L.push([k.label, k.date]); if (!isNaN(gt) && kt < gt) { const an = GE.anniv(kt, gt); if (an.last !== kt) L.push([`${k.label}: last anniversary`, iso(an.last)]); L.push([`${k.label}: next anniversary`, iso(an.next)]); } }
  return L;
}
function dateCard(w) {
  const v = S.dc[w], t = GE.pd(v);
  return `<span class="dc-k">${w === 'a' ? 'From' : 'To'}</span><div class="big">${isNaN(t) ? 'Pick a date' : esc(GE.fmt(t))}</div><label>Date<input type="date" data-dc="${w}" value="${esc(v)}"></label>
    <label>Or fill from<select data-pick="${w}"><option value="">Choose…</option>${datePicks().map(([l, d]) => `<option value="${esc(d)}">${esc(l)} · ${esc(d)}</option>`).join('')}</select></label>`;
}
const numTable = t => `<div><h3 class="dn-h">${esc(GE.fmt(t))}</h3><table class="ntab">${GE.dateNums(t).map(r => `<tr class="${r.kind || ''}"><td>${esc(r.t)}</td><td class="n">${nb(r.n)}</td></tr>`).join('')}</table></div>`;
function renderDates(typed) {
  // until you pick a date yourself, the first follows the open match and the second follows today (so a new day moves it on)
  const dc = S.dc; if (dc.aMine === undefined) dc.aMine = !!dc.a && dc.a !== S.game.date; // older saves: a first date other than the match's was picked by you
  if (!dc.aMine || !dc.a) { dc.a = S.game.date || today(); dc.aMine = false; } if (!dc.bMine || !dc.b) { dc.b = today(); dc.bMine = false; }
  for (const w of ['a', 'b']) { // a field you are typing in is kept, so the cursor moves on from month to day to year
    const el = $(w === 'a' ? 'dcA' : 'dcB'), big = w === typed && el.querySelector('.big');
    if (big) big.textContent = GE.fmt(GE.pd(dc[w])); else el.innerHTML = dateCard(w);
  }
  const a = GE.pd(dc.a), b = GE.pd(dc.b);
  if (isNaN(a) || isNaN(b)) { $('dRes').innerHTML = '<p class="empty">Pick two dates.</p>'; $('dTabs').innerHTML = ''; return; }
  const [lo, hi] = a <= b ? [a, b] : [b, a], bd = GE.breakdown(lo, hi, dc.units, dc.incl), D = GE.durations(lo, hi, dc.incl);
  const part = (n, u) => `${nb(n)}<small>${u}${n === 1 ? '' : 's'}</small>`;
  const main = [bd.y != null && part(bd.y, 'Year'), bd.m != null && part(bd.m, 'Month'), bd.w != null && part(bd.w, 'Week'), bd.d != null && part(bd.d, 'Day')].filter(Boolean).join(' ');
  $('dRes').innerHTML = `<div class="muted">Time between</div><div class="span" data-n="${[bd.y, bd.m, bd.w, bd.d].filter(x => x != null).length}">${main || '–'}</div>${bd.rest ? `<div class="muted small">plus ${bd.rest} day${bd.rest === 1 ? '' : 's'}</div>` : ''}
    <div class="units">${[['y', 'Years'], ['m', 'Months'], ['w', 'Weeks'], ['d', 'Days']].map(([k, l]) => `<label><input type="checkbox" data-unit="${k}"${dc.units[k] ? ' checked' : ''}>${l}</label>`).join('')}<label><input type="checkbox" id="dcIncl"${dc.incl ? ' checked' : ''}>Include end date</label></div>
    <button class="dc-swap" id="dcSwap"><span aria-hidden="true">⇄</span> Swap dates</button>`;
  $('dTabs').innerHTML = numTable(a) + numTable(b);
}
$('tool-dates').addEventListener('change', e => {
  const t = e.target; if (t.dataset.dc && !t.value) return; // half typed
  if (t.dataset.dc) { S.dc[t.dataset.dc] = t.value; S.dc[t.dataset.dc + 'Mine'] = !!t.value; } else if (t.dataset.pick && t.value) { S.dc[t.dataset.pick] = t.value; S.dc[t.dataset.pick + 'Mine'] = true; }
  else if (t.dataset.unit) S.dc.units[t.dataset.unit] = t.checked; else if (t.id === 'dcIncl') S.dc.incl = t.checked; else return;
  renderDates(t.dataset.dc); persist();
});
// a page left open past midnight: the second date moves on to the new day when you come back to it
let dcDay = today(); const dcRoll = () => { if (dcDay === today()) return; dcDay = today(); const el = $('tool-dates'); if (el && !el.hidden && el.offsetParent) renderDates(); };
document.addEventListener('visibilitychange', () => { if (!document.hidden) dcRoll(); }); setInterval(dcRoll, 60e3);
$('tool-dates').addEventListener('click', e => { if (e.target.id === 'dcSwap') { [S.dc.a, S.dc.b] = [S.dc.b, S.dc.a]; S.dc.aMine = S.dc.bMine = true; renderDates(); persist(); } });
function renderLib() {
  $('libUse').checked = !!S.set.useLib; $('libGen').checked = S.set.skipGeneric !== false;
  { const g = (S.set.library || []).filter(genericPhrase), k = g.filter(p => libSkips(S.set, p)).length; $('libGenNote').textContent = g.length ? `${g.length} generic, ${k} skipped` : 'none in your list'; }
  const gen = p => { const why = genericPhrase(p); return why && S.set.skipGeneric !== false ? ` <span class="muted small">${why}</span> <button class="link" data-libkeep="${esc(p)}">${libSkips(S.set, p) ? 'Skipped · use anyway' : 'Used · skip'}</button>` : ''; };
  const cs = onCiphers(), f = $('libFind').value.trim(), fn = f === '' ? null : +f;
  const rows = (S.set.library || []).map((p, i) => [p, i, cs.map(([k]) => GE.gem(p, k))]).filter(([, , v]) => fn == null || v.includes(fn));
  $('libTable').innerHTML = `<thead><tr><th>Phrase</th>${cs.map(([, x]) => `<th class="n">${esc(x.short)}</th>`).join('')}<th></th></tr></thead><tbody>${rows.map(([p, i, vals]) => `<tr><td>${esc(p)}${gen(p)}</td>${vals.map(v => `<td class="n"${fn === v ? ' style="font-weight:700;color:var(--pri)"' : ''}>${nb(v)}</td>`).join('')}<td><button class="link" data-libdel="${i}">Remove</button></td></tr>`).join('') || `<tr><td colspan="${cs.length + 2}" class="empty">${fn == null ? 'The library is empty.' : `No phrase equals ${fn}.`}</td></tr>`}</tbody>`;
}
$('libGen').addEventListener('change', e => { S.set.skipGeneric = e.target.checked; renderLib(); touch(); });
$('libTable').addEventListener('click', e => { const b = e.target.closest('[data-libkeep]'); if (!b) return; const k = b.dataset.libkeep.toLowerCase(), l = S.set.libKeep || []; S.set.libKeep = l.includes(k) ? l.filter(x => x !== k) : [...l, k]; renderLib(); touch(); });
$('libUse').addEventListener('change', e => { S.set.useLib = e.target.checked; touch(); });
const libAdd = () => { const v = $('libNew').value.trim(); if (!v) return; S.set.library = S.set.library || []; if (!S.set.library.some(x => x.toLowerCase() === v.toLowerCase())) S.set.library.push(v); $('libNew').value = ''; renderLib(); touch(); };
$('libAdd').addEventListener('click', libAdd);
$('libNew').addEventListener('keydown', e => { if (e.key === 'Enter') libAdd(); });
$('libReset').addEventListener('click', () => { S.set.library = LIB_DEFAULT.slice(); renderLib(); touch(); toast('Library reset'); });
$('libFind').addEventListener('input', renderLib);
$('libTable').addEventListener('click', e => { const b = e.target.closest('[data-libdel]'); if (b) { S.set.library.splice(+b.dataset.libdel, 1); renderLib(); touch(); } });
