/* ---------- clubs: founded, stadium, trophies and other club dates ---------- */
let clubSel = '';
function renderClubs() {
  const cl = S.set.clubs || (S.set.clubs = clone(CLUBS_DEFAULT)), g = S.game, teams = (SPORTS[g.sport]?.teams || []).map(([n]) => n);
  const names = [...new Set([g.home.name, g.away.name, ...teams, ...Object.keys(cl)].filter(Boolean))];
  if (!clubSel || !names.includes(clubSel)) clubSel = g.home.name || names[0] || '';
  const c = cl[clubSel] || {};
  $('clubBody').innerHTML = `<div class="grid"><label>Club<select id="clubSel">${names.map(n => `<option${n === clubSel ? ' selected' : ''}>${esc(n)}</option>`).join('')}</select></label></div>
    ${clubSel ? `<div class="grid" style="margin-top:12px">
      <label>Founded (date, or just the year)<input data-club="founded" value="${esc(c.founded || '')}" placeholder="1905-03-10 or 1865"></label>
      <label>Stadium<input data-club="stadium" value="${esc(c.stadium || '')}"></label>
      <label>Stadium opened (date or year)<input data-club="opened" value="${esc(c.opened || '')}" placeholder="2019-04-03 or 1898"></label></div>
    <h3 style="margin:16px 0 6px">Other club dates</h3><p class="muted small">Last title, last trophy, cup finals, famous wins.</p>
    ${(c.dates || []).length ? `<ul class="srows">${c.dates.map((x, i) => `<li><span>${esc(x.label)} <span class="num muted">${esc(x.date)}</span></span><button class="link" data-clubdel="${i}" aria-label="Remove ${esc(x.label)}">Remove</button></li>`).join('')}</ul>` : '<p class="small muted">None yet.</p>'}
    <div class="grid"><input id="clubLab" placeholder="What happened, e.g. Won the FA Cup" aria-label="What happened"><input id="clubDate" type="date" aria-label="Date"><div><button id="clubAdd">Add date</button></div></div>` : '<p class="muted">Pick teams in Setup first.</p>'}
    <div style="margin-top:12px"><button id="clubReset">Reset all clubs to the default data</button></div>`;
}
$('clubBody').addEventListener('change', e => {
  const t = e.target; if (t.id === 'clubSel') { clubSel = t.value; renderClubs(); return; }
  if (t.dataset.club) { const cl = S.set.clubs; cl[clubSel] = { ...(cl[clubSel] || {}), [t.dataset.club]: t.value.trim() }; touch(); }
});
$('clubBody').addEventListener('click', e => {
  const t = e.target, cl = S.set.clubs;
  if (t.id === 'clubAdd') { const label = $('clubLab').value.trim(), date = $('clubDate').value; if (!label || !date) return toast('Add what happened and a date'); const c = cl[clubSel] = { ...(cl[clubSel] || {}) }; c.dates = [...(c.dates || []), { label, date }]; renderClubs(); touch(); }
  else if (t.dataset.clubdel) { cl[clubSel].dates.splice(+t.dataset.clubdel, 1); renderClubs(); touch(); }
  else if (t.id === 'clubReset') { S.set.clubs = clone(CLUBS_DEFAULT); renderClubs(); touch(); toast('Club data reset'); }
});
