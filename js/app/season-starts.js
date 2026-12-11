/* ---------- season start dates per league ---------- */
function renderSeasons() {
  const ss = S.set.seasonStarts || (S.set.seasonStarts = clone(SEASON_STARTS));
  $('seaBody').innerHTML = Object.entries(SPORTS).map(([k, p]) => `<div class="item"><h3 style="margin:0 0 6px">${esc(p.label)}</h3>
    ${(ss[k] || []).length ? `<ul class="srows">${(ss[k] || []).slice().sort().map(d => `<li><span class="num">${esc(GE.fmt(GE.pd(d)))}</span><button class="link" data-seadel="${k}|${esc(d)}" aria-label="Remove ${esc(d)}">Remove</button></li>`).join('')}</ul>` : '<p class="small muted">No dates yet.</p>'}
    <div style="display:flex;gap:8px;flex-wrap:wrap;align-items:end"><label>Opening day<input type="date" data-seanew="${k}"></label><button data-seaadd="${k}">Add date</button></div></div>`).join('') +
    `<div style="margin-top:12px"><button id="seaReset">Reset to the default dates</button></div>`;
}
$('seaBody').addEventListener('click', e => {
  const t = e.target, ss = S.set.seasonStarts;
  if (t.dataset.seaadd) { const k = t.dataset.seaadd, v = document.querySelector(`[data-seanew="${k}"]`).value; if (!v) return toast('Pick a date'); ss[k] = [...new Set([...(ss[k] || []), v])]; renderSeasons(); touch(); }
  else if (t.dataset.seadel) { const [k, d] = t.dataset.seadel.split('|'); ss[k] = (ss[k] || []).filter(x => x !== d); renderSeasons(); touch(); }
  else if (t.id === 'seaReset') { S.set.seasonStarts = clone(SEASON_STARTS); renderSeasons(); touch(); toast('Season dates reset'); }
});
