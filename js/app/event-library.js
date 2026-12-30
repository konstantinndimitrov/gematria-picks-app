/* ---------- event library ---------- */
function renderEvents() {
  const st = S.set, G = GE.EV_GROUPS, evs = st.events || [], f = ($('evFind')?.value || '').trim().toLowerCase();
  const cnt = k => evs.filter(e => e.group === k).length;
  $('evBody').innerHTML = `<div class="checks"><label><input type="checkbox" id="evUse"${st.useEvents ? ' checked' : ''}>Use event dates in predictions</label></div>
    <h3 style="margin:12px 0 6px">Groups</h3><div class="checks">${Object.entries(G).filter(([k]) => k === 'mine' || cnt(k)).map(([k, l]) => `<label><input type="checkbox" data-evg="${k}"${(st.evGroups || {})[k] !== false ? ' checked' : ''}>${l} <span class="muted small">(${cnt(k)})</span></label>`).join('')}</div>
    <h3 style="margin:16px 0 6px">Add an event</h3><div class="grid"><label>Name<input id="evName" placeholder="e.g. Club's last title"></label><label>Date<input id="evDate" type="date"></label>
      <label>Group<select id="evGroup">${Object.entries(G).map(([k, l]) => `<option value="${k}"${k === 'mine' ? ' selected' : ''}>${l}</option>`).join('')}</select></label>
      <div style="align-self:end;display:flex;gap:10px;align-items:center"><label style="display:flex;gap:6px;align-items:center;color:var(--ink)"><input type="checkbox" id="evAnnual">Every year</label><button class="pri" id="evAdd">Add</button></div></div>
    <div class="grid" style="margin-top:14px"><input id="evFind" placeholder="Search events" value="${esc(f)}" aria-label="Search events"><div><button id="evReset">Remove all events</button></div></div>
    ${Object.entries(G).map(([k, l]) => { const rows = evs.map((e, i) => [e, i]).filter(([e]) => e.group === k && (!f || e.name.toLowerCase().includes(f))); if (!rows.length) return '';
      return `<h3 style="margin:16px 0 4px">${l}</h3><div class="scroll"><table><tbody>${rows.map(([e, i]) => `<tr><td style="width:44px"><input type="checkbox" data-evon="${i}"${e.on !== false ? ' checked' : ''} aria-label="Use ${esc(e.name)}"></td><td>${esc(e.name)}</td><td class="n">${e.annual ? 'Every ' + esc(String(e.date).slice(5)) : esc(e.date)}</td><td class="n"><button class="link" data-evdel="${i}">Remove</button></td></tr>`).join('')}</tbody></table></div>`; }).join('')}`;
}
$('evBody').addEventListener('change', e => {
  const t = e.target, st = S.set;
  if (t.id === 'evUse') st.useEvents = t.checked; else if (t.dataset.evg) { st.evGroups = st.evGroups || {}; st.evGroups[t.dataset.evg] = t.checked; } else if (t.dataset.evon) st.events[+t.dataset.evon].on = t.checked; else return;
  touch();
});
$('evBody').addEventListener('input', e => { if (e.target.id === 'evFind') { const pos = e.target.selectionStart; renderEvents(); const f = $('evFind'); f.focus(); f.setSelectionRange(pos, pos); } });
$('evBody').addEventListener('click', e => {
  const t = e.target;
  if (t.id === 'evAdd') { const name = $('evName').value.trim(), date = $('evDate').value; if (!name || !date) return toast('Add a name and a date'); S.set.events.push({ id: 'u' + Date.now().toString(36), name, date, group: $('evGroup').value, on: true, annual: $('evAnnual').checked }); renderEvents(); touch(); toast('Event added'); }
  if (t.dataset.evdel) { S.set.events.splice(+t.dataset.evdel, 1); renderEvents(); touch(); }
  if (t.id === 'evReset') { S.set.events = []; S.set.evGroups = {}; renderEvents(); touch(); toast('Event list cleared'); }
});
