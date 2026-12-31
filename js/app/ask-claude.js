/* ---------- ask Claude (needs the sample permission; hidden when not available) ---------- */
let SAMPLE = null; const askReady = (async () => { try { SAMPLE = window.claude?.use ? await window.claude.use('sample') : null; } catch (e) { SAMPLE = null; } document.body.classList.toggle('can-ask', !!SAMPLE); })();
const askErr = e => e?.code === 'not_granted' ? 'Claude is switched off for this page (Permissions menu).' : e?.code === 'rate_limited' ? 'Too many requests. Try again in a minute.' : 'Claude did not answer. Try again.';
async function askFill(i, btn) {
  const g = S.game, p = g.people?.[i]; if (!p?.name || !SAMPLE) return toast(p?.name ? 'Ask Claude is not available here' : 'Type the name first');
  const st = cfg().stat || 'goals', club = nm(p.side === 'away' ? 'away' : 'home');
  const prompt = `Give facts about the ${SPORTS[g.sport]?.label || ''} player or coach "${p.name}" of ${club}, as they stood just BEFORE ${g.date}. Reply with JSON only, these keys, null when you are not sure (never guess):
{"role":"player|coach","born":"YYYY-MM-DD","jersey":number,"signed":"YYYY-MM-DD date he joined ${club}","debut":"YYYY-MM-DD first competitive game for ${club}","firstGoal":"YYYY-MM-DD first ${st} for ${club}","gpClub":number games for ${club} all competitions,"gsClub":number ${st} for ${club} all competitions,"gs":number league ${st} this season,"ga":number career ${st} all clubs,"gp":number career games,"lastGoal":"YYYY-MM-DD his last ${st}","aliases":"nicknames, comma separated"}`;
  btn.disabled = true; const old = btn.textContent; btn.textContent = 'Asking Claude…';
  try {
    const r = await SAMPLE.json(prompt, { modelTier: 'complex' }), filled = [];
    const okDate = v => /^\d{4}-\d{2}-\d{2}$/.test(String(v || '')) && String(v) < g.date;
    for (const k of ['born', 'signed', 'debut', 'firstGoal', 'lastGoal']) if ((p[k] === '' || p[k] == null) && okDate(r?.[k])) { p[k] = r[k]; filled.push(k); }
    for (const k of ['jersey', 'gpClub', 'gsClub', 'gs', 'ga', 'gp']) if ((p[k] === '' || p[k] == null) && Number.isFinite(+r?.[k]) && r[k] !== null && r[k] !== '') { p[k] = Math.max(0, Math.round(+r[k])); filled.push(k); }
    if (!p.aliases && typeof r?.aliases === 'string') { p.aliases = r.aliases.slice(0, 200); filled.push('aliases'); }
    if (!p.role && (r?.role === 'player' || r?.role === 'coach')) p.role = r.role;
    touch(); renderSetup(); toast(filled.length ? `Filled ${filled.length} fields from Claude's memory. Check them: recent stats can be out of date` : 'Claude was not sure of anything new');
  } catch (e) { toast(askErr(e)); } finally { btn.disabled = false; btn.textContent = old; }
}
// the player sheet: a centred panel over the page (a full-height sheet on phones); closing puts him back in the list
function pSheet() {
  let d = $('pSheet'); if (d) return d;
  d = document.createElement('dialog'); d.id = 'pSheet'; d.className = 'psheet'; d.setAttribute('aria-labelledby', 'psTitle');
  d.innerHTML = '<div class="ps-card" id="pDetail"></div>'; document.body.appendChild(d);
  d.addEventListener('cancel', e => { e.preventDefault(); if ($('drawer') && !$('drawer').hidden) return; closePlayer(); });
  d.addEventListener('click', e => { if (e.target === d || e.target.closest('[data-psclose]')) { closePlayer(); return; } });
  return d;
}
function openPlayer(name, from) {
  selPlayer = name; const d = pSheet(); renderPlayerDetail();
  const r = from?.getBoundingClientRect?.();
  if (r) { d.style.setProperty('--ox', `${r.left + r.width / 2 - innerWidth / 2}px`); d.style.setProperty('--oy', `${r.top + r.height / 2 - innerHeight / 2}px`); }
  d.classList.remove('closing'); if (!d.open) d.showModal(); document.documentElement.classList.add('ps-lock');
  d.querySelector('.ps-card').scrollTop = 0; d.querySelector('[data-psclose]')?.focus({ preventScroll: true });
}
function closePlayer() {
  const d = $('pSheet'); if (!d?.open || d.classList.contains('closing')) return; const name = selPlayer;
  const done = () => { const dr = $('drawer'); if (dr && dr.parentElement === d) { dr.classList.remove('on'); dr.hidden = true; document.body.appendChild(dr); }
    d.classList.remove('closing'); d.close(); document.documentElement.classList.remove('ps-lock'); selPlayer = null;
    const head = [...document.querySelectorAll('#playersBody [data-player]')].find(x => x.dataset.player === name && x.classList.contains('pc-head'));
    if (head) { head.focus({ preventScroll: true }); head.scrollIntoView?.({ behavior: 'auto', block: 'nearest' }); const pc = head.closest('.pc'); pc?.classList.remove('back'); void pc?.offsetWidth; pc?.classList.add('back'); } };
  if (motionOff() || reduceMotion()) { done(); return; }
  d.classList.add('closing'); setTimeout(done, 170);
}
function renderPlayerDetail() {
  const p = R.scorers.find(x => x.name === selPlayer), el = $('pDetail'); if (!p || !el) return;
  const who = (S.game.people || []).find(x => x.name === p.name) || {}, st = cfg().stat || 'goals', has = v => v !== '' && v != null, w1 = one(st);
  const fdate = d => { const x = new Date(d + 'T12:00:00Z'); return isNaN(x) ? d : x.toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' }); };
  const tot = who.tot, line = a => a.filter(Boolean).map(f => f.replace(/ /g, '\u00a0')).join(' · ');
  const facts = [line([has(who.gs) && `${who.gs} ${+who.gs === 1 ? w1 : st} this season`, has(who.ga) && `${who.ga} in his career`, tot && tot.gpT < who.cg && `${tot.gT} in ${tot.gpT} games for this team`, who.lastGoal && `last ${w1} ${fdate(who.lastGoal)}`]),
    line([tot && `${tot.pts} ${tot.pts === 1 ? 'point' : 'points'} this season`, tot && `${tot.ptsC} in his career`, who.born && `born ${fdate(who.born)}`, tot && S.game.seasonEnd && `season ends in ${(Date.parse(S.game.seasonEnd) - Date.parse(S.game.date)) / 864e5} days`])].filter(Boolean);
  const tag = R.scorerPick === p ? `<em class="ps-tag">${scorerWord()} pick</em>` : '', rank = [...R.scorers].sort((a, b) => b.pct - a.pct).indexOf(p) + 1;
  const odds = oddsOf(p.name);
  const same = sameNumbers(S.game, who, GE, LEAGUES.nhl.start).slice(0, 3);
  const { top, more } = playerLinks(p, npDates), row = l => `<li><span class="num">${nb(l.n)}</span><div><b>${esc(l.a)}</b><p>${esc(l.b)}</p></div></li>`;
  el.style.setProperty('--c', R.scorerPick === p ? 'var(--pick)' : 'var(--ink)');
  el.innerHTML = `<header class="ps-head">
      <span class="ps-sh num">${has(who.jersey) ? esc(who.jersey) : '–'}</span>
      <div class="ps-who"><h2 id="psTitle">${esc(p.name)}</h2><p>${esc(nm(p.side))}${tag}</p></div>
      <button class="ps-x" data-psclose aria-label="Close"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg></button>
    </header>
    <div class="ps-str"><p><span>Strength</span><b class="num">${Math.round(p.pct * 100)}</b><span>· ${GE.ord(rank)} of ${R.scorers.length} players</span></p><i><u style="width:${Math.round(p.pct * 100)}%"></u></i>${odds ? `<p class="ps-odds"><span>Odds to score anytime</span><b class="num">${odds}</b><span>· DraftKings</span></p>` : ''}${facts.length ? `<p class="ps-facts">${facts.map(f => esc(cap(f))).join('<br>')}</p>` : ''}</div>
    ${same.length ? `<section class="ps-same"><h3>Same number</h3><ul class="ps-links">${same.map(x => `<li><span class="num">${nb(x.n)}</span><p>${x.items.map(t => esc(cap(t))).join('<br>')}</p></li>`).join('')}</ul></section>` : ''}
    ${top.length ? `<section><h3>Why he could score</h3><ul class="ps-links">${top.map(row).join('')}</ul></section>` : '<p class="muted">None of his numbers connect yet.</p>'}
    ${more.length ? `<details class="ps-more"><summary>More links</summary><ul class="ps-links">${more.map(row).join('')}</ul></details>` : ''}`;
}
$('playersBody').addEventListener('click', e => {
  const b = e.target.closest('[data-player]'); if (!b) return;
  openPlayer(b.dataset.player, b.closest('.pc') || b);
});
