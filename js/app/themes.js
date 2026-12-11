/* ---------- name themes: a word in a player's name opens its own words and dates ---------- */
const evLines = evs => (evs || []).map(e => `${e.name}, ${e.annual ? e.date.slice(5) : e.date}`).join('\n');
function parseEvLines(t) { return String(t || '').split('\n').map(l => { const m = /^(.*?),?\s*(\d{4}-\d{2}-\d{2}|\d{2}-\d{2})\s*$/.exec(l.trim()); if (!m || !m[1].trim()) return null; const annual = m[2].length === 5; return { name: m[1].trim().replace(/,$/, ''), date: annual ? '2000-' + m[2] : m[2], series: '', annual }; }).filter(Boolean).map((e, _, a) => ({ ...e, series: !e.annual && a.filter(x => x.name === e.name).length > 1 ? e.name : '' })); }
const csv = t => String(t || '').split(',').map(x => x.trim()).filter(Boolean);
function renderThemes() {
  const my = S.set.myThemes || (S.set.myThemes = []);
  const card = (th, i) => `<div class="item"${i == null ? '' : ` data-theme="${i}"`}><div class="row">
    <label class="wide">Theme name<input data-tk="name" value="${esc(th.name)}"${i == null ? ' readonly' : ''}></label>
    <label class="wide">Names that open it (comma separated, part of a name is enough; * = every player, shown only, not scored)<input data-tk="triggers" value="${esc(th.triggers.join(', '))}"${i == null ? ' readonly' : ''}></label>
    <label class="wide">Words to check (comma separated)<textarea rows="2" data-tk="words"${i == null ? ' readonly' : ''}>${esc(th.words.join(', '))}</textarea></label>
    <label class="wide">Dates, one per line: "What, YYYY-MM-DD" (or "What, MM-DD" for every year)<textarea rows="4" data-tk="events"${i == null ? ' readonly' : ''}>${esc(evLines(th.events))}</textarea></label></div>
    ${i == null ? '<p class="small muted">Built in. Copy it to make your own version.</p>' : `<div class="act"><span></span><button class="link" data-thdel="${i}">Remove theme</button></div>`}</div>`;
  $('themeBody').innerHTML = `<div class="checks"><label><input type="checkbox" id="thUse"${S.set.stories !== false ? ' checked' : ''}>Use name themes in player decodes</label></div>
    <h3 style="margin:14px 0 6px">My themes</h3>${my.map((t, i) => card(t, i)).join('') || '<p class="small muted">None yet.</p>'}
    <div style="display:flex;gap:8px;flex-wrap:wrap"><button class="pri" id="thAdd">New theme</button>${SYMBOLS.map((t, i) => `<button data-thcopy="${i}">Copy "${esc(t.name)}"</button>`).join('')}</div>
    <h3 style="margin:18px 0 6px">Built in</h3>${SYMBOLS.map(t => card(t, null)).join('')}`;
}
$('themeBody').addEventListener('change', e => {
  const t = e.target, my = S.set.myThemes;
  if (t.id === 'thUse') { S.set.stories = t.checked; touch(); return; }
  const it = t.closest('[data-theme]'); if (!it || !t.dataset.tk) return; const th = my[+it.dataset.theme];
  const k = t.dataset.tk; th[k] = k === 'name' ? t.value.trim() : k === 'events' ? parseEvLines(t.value) : k === 'triggers' ? csv(t.value).map(x => x.toLowerCase()) : csv(t.value);
  touch(); if (k === 'events') { const n = th.events.length; toast(`${n} date${n === 1 ? '' : 's'} read`); }
});
$('themeBody').addEventListener('click', e => {
  const t = e.target, my = S.set.myThemes;
  if (t.id === 'thAdd') { my.push({ name: 'My theme', triggers: [], words: [], events: [] }); renderThemes(); touch(); }
  else if (t.dataset.thcopy) { const s0 = SYMBOLS[+t.dataset.thcopy]; my.push(clone({ ...s0, name: s0.name + ' (mine)' })); renderThemes(); touch(); }
  else if (t.dataset.thdel) { my.splice(+t.dataset.thdel, 1); renderThemes(); touch(); }
});
