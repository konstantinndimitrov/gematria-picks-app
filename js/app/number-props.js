/* ---------- number properties (drawer + lookup) ---------- */
function matchPhrases() {
  const g = S.game, c = cfg(), W1 = c.stat ? cap(one(c.stat)).replace(/\b\w/g, x => x.toUpperCase()) : '', out = [];
  const push = (p, src) => { p = String(p || '').trim(); if (p) out.push([p, src]); };
  for (const sd of ['home', 'away']) { push(g[sd].name, 'team'); String(g[sd].aliases || '').split(',').forEach(a => push(a, 'team')); GE.ordered(g.sport) ? push(GE.placeOf(g[sd]), 'team') : push(g[sd].city, 'city'); }
  for (const p of g.people || []) { const fs = S.set.nameForms !== false ? GE.nameForms(p.name) : [{ t: p.name, form: 'full' }]; fs.forEach(f => push(f.t, 'player')); String(p.aliases || '').split(',').forEach(a => push(a, 'player')); if (W1 && p.name) { push(`${p.name} ${W1}`, 'player'); const su = fs.find(f => f.form === 'surname'); if (su) push(`${su.t} ${W1}`, 'player'); } }
  for (const f of S.set.twins !== false ? S.set.famous || [] : []) push(f.name, 'famous person');
  for (const p of (g.phrases || []).slice(GE.ordered(g.sport) ? 1 : 0)) push(p, 'match phrase');
  if (R && !R.error) { push(R.weekday, 'date'); }
  for (const p of S.set.library || []) push(p, 'library');
  return out;
}
function propsHTML(n) {
  const p = GE.props(n);
  const tag = p.primeIdx ? `${GE.ord(p.primeIdx)} prime number` : p.compIdx ? `${GE.ord(p.compIdx)} composite number` : '';
  const isL = Object.entries(p.is || {}).filter(([, k]) => k).map(([k, i]) => `${GE.ord(i)} ${k.toLowerCase()} number`);
  const eq = []; for (const [ph, src] of matchPhrases()) for (const [k, x] of onCiphers()) if (GE.gem(ph, k) === n) eq.push(`<li><b>${esc(ph)}</b> · ${x.short} <span class="muted">(${esc(src)})</span></li>`);
  const inMatch = R && !R.error ? R.base.filter(b => b.n === n).map(b => `<li>${esc(b.t)}</li>`).concat(R.outs.flatMap(o => R.outcomes[o].entries.filter(e => e.n === n).map(e => `<li>${esc(R.outcomes[o].label)}: ${esc(e.t)}</li>`))) : [];
  const fac = p.factors.length ? p.factors.map(([b, e]) => e > 1 ? `${b}<sup>${e}</sup>` : b).join(' × ') : String(n);
  return `<div class="bign">${n}</div>${tag ? `<div class="ptag">${tag}</div>` : ''}${isL.length ? `<div class="muted">${isL.join(' · ')}</div>` : ''}
    <h3>Words equal to ${n}</h3>${eq.length ? `<ul>${eq.join('')}</ul>` : '<p class="muted small">None in this match or your library.</p>'}
    ${gmDossierHTML(n)}
    ${inMatch.length ? `<h3>In this match</h3><ul>${inMatch.join('')}</ul>` : ''}
    <h3>Links</h3><ul>${GE.links(n, {}).map(l => `<li>${esc(l.t)} → ${nb(l.n)}</li>`).join('')}</ul>
    <h3>The ${GE.ord(n)}…</h3><table>${Object.entries(p.nth).filter(([, v]) => v != null).map(([k, v]) => `<tr><td>${k.replace(' #', '')}</td><td class="n">${nb(v)}</td></tr>`).join('')}</table>
    <h3>Divisors</h3><p>${n} = ${fac}</p>${p.divisors ? `<p class="muted small">${p.divisors.length} divisors, sum ${nb(p.divSum)}: ${p.divisors.slice(0, 60).map(nb).join(', ')}${p.divisors.length > 60 ? ' …' : ''}</p>` : ''}
    <p class="muted small">Digit sum ${nb(p.digitSum)} · Reversed ${nb(p.reversed)}</p>
    <h3>Other bases</h3><table><thead><tr><th class="n">Read as base</th><th>System</th><th class="n">Written in base</th></tr></thead><tbody>${['Octal', 'Duodecimal', 'Hexadecimal', 'Binary'].map(k => `<tr><td class="n">${p.from[k] != null && !Number.isNaN(p.from[k]) ? nb(p.from[k]) : '–'}</td><td>${k}</td><td class="n">${esc(p.to[k])}</td></tr>`).join('')}</tbody></table>`;
}
function openProps(n) {
  n = Math.floor(Math.abs(+n)); if (!Number.isFinite(n)) return;
  const dr = $('drawer'); $('drawBody').innerHTML = propsHTML(n); $('drawNum').value = n;
  const host = $('pSheet')?.open ? $('pSheet') : $('lkMenu')?.open ? $('lkMenu') : document.body; if (dr.parentElement !== host) host.appendChild(dr); // above the player sheet when it is open
  if (dr.hidden) { dr.hidden = false; dr._ret = document.activeElement; requestAnimationFrame(() => requestAnimationFrame(() => dr.classList.add('on'))); }
  dr.scrollTop = 0; $('drawClose').focus({ preventScroll: true });
}
function closeProps() { const dr = $('drawer'); if (dr.hidden) return; dr.classList.remove('on'); setTimeout(() => { if (!dr.classList.contains('on')) dr.hidden = true; }, motionOff() ? 0 : 380); dr._ret?.focus?.(); }
document.addEventListener('click', e => { const b = e.target.closest('[data-num]'); if (b) { e.preventDefault(); openProps(+b.dataset.num); } });
document.addEventListener('keydown', e => { if (e.key === 'Escape') closeProps(); });
$('drawClose').addEventListener('click', closeProps);
$('drawNum').addEventListener('change', e => { if (e.target.value !== '') openProps(+e.target.value); });
$('look').addEventListener('input', e => {
  const v = e.target.value.trim(), out = $('lookOut');
  if (!v) { out.innerHTML = ''; return; }
  if (/^\d+$/.test(v)) { out.innerHTML = `<div class="props">${propsHTML(+v)}</div>`; return; }
  out.innerHTML = `<div class="look">${onCiphers().map(([k, x]) => `<div><b>${nb(GE.gem(v, k))}</b>${x.short}</div>`).join('')}</div>`;
});
