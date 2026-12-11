/* ---------- famous people (birthday twins) ---------- */
function renderFamous() {
  const st = S.set, list = st.famous || [], f = ($('famFind')?.value || '').trim(), fn = /^\d+$/.test(f) ? +f : null, cs = onCiphers();
  const rows = list.map((p, i) => [p, i, cs.map(([k]) => GE.gem(p.name, k))]).filter(([p, , v]) => !f || (fn != null ? v.includes(fn) : p.name.toLowerCase().includes(f.toLowerCase())));
  $('famBody').innerHTML = `<div class="checks"><label><input type="checkbox" id="famUse"${st.twins !== false ? ' checked' : ''}>Look for birthday twins in player decodes</label></div>
    <div class="grid" style="margin:12px 0"><input id="famName" placeholder="Name" aria-label="Famous person's name"><input id="famBorn" type="date" aria-label="Birthday"><div style="display:flex;gap:8px"><button id="famAdd" class="pri">Add person</button><button id="famReset">Reset list</button></div></div>
    <input id="famFind" placeholder="Search by name or number" aria-label="Search famous people" value="${esc(f)}" style="max-width:320px">
    <div class="scroll" style="margin-top:12px"><table><thead><tr><th>Name</th><th>Born</th>${cs.map(([, x]) => `<th class="n">${esc(x.short)}</th>`).join('')}<th></th></tr></thead><tbody>${rows.map(([p, i, vals]) => `<tr><td>${esc(p.name)}</td><td class="num" style="white-space:nowrap">${esc(p.born)}</td>${vals.map(v => `<td class="n">${nb(v)}</td>`).join('')}<td><button class="link" data-famdel="${i}" aria-label="Remove ${esc(p.name)}">Remove</button></td></tr>`).join('')}</tbody></table></div>
    <p class="small muted" style="margin-top:8px">${list.length} people. Surname values count too.</p>`;
}
$('famBody').addEventListener('click', e => {
  const t = e.target, st = S.set;
  if (t.id === 'famAdd') { const name = $('famName').value.trim(), born = $('famBorn').value; if (!name || !born) return toast('Add a name and a birthday'); st.famous = st.famous || []; if (!st.famous.some(x => x.name.toLowerCase() === name.toLowerCase())) st.famous.push({ name, born }); renderFamous(); touch(); }
  else if (t.dataset.famdel) { st.famous.splice(+t.dataset.famdel, 1); renderFamous(); touch(); }
  else if (t.id === 'famReset') { st.famous = FAMOUS_DEFAULT.map(x => ({ ...x })); renderFamous(); touch(); toast('Famous people reset'); }
});
$('famBody').addEventListener('change', e => { if (e.target.id === 'famUse') { S.set.twins = e.target.checked; touch(); } });
$('famBody').addEventListener('input', e => { if (e.target.id === 'famFind') { const pos = e.target.selectionStart; renderFamous(); const x = $('famFind'); x.focus(); x.setSelectionRange(pos, pos); } });
