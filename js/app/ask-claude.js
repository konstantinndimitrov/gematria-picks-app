/* ---------- ask Claude (needs the sample permission; hidden when not available) ---------- */
let SAMPLE = null; const askReady = (async () => { try { SAMPLE = window.claude?.use ? await window.claude.use('sample') : null; } catch (e) { SAMPLE = null; } document.body.classList.toggle('can-ask', !!SAMPLE); })();
const askErr = e => e?.code === 'not_granted' ? 'Claude is switched off for this page (Permissions menu).' : e?.code === 'rate_limited' ? 'Too many requests. Try again in a minute.' : 'Claude did not answer. Try again.';
async function askStory(btn) {
  const p = R?.scorers.find(x => x.name === selPlayer), out = $('storyOut'); if (!p || !SAMPLE || !out) return;
  const lang = $('storyLang')?.value === 'bg' ? 'Bulgarian' : 'English', g = S.game;
  const facts = [...p.findings.map(f => f.text), ...(p.story || []).slice(0, 8).map(x => x.text), ...(p.echo || []).map(e => `"${e.mine.t}" = ${e.n}, same as "${e.theirs.t}"`), ...(p.all || []).slice(0, 25).map(x => `"${x.read.t}" = ${x.n} (${GE.CIPHERS[x.read.ck].short}) = ${x.src}`)];
  const prompt = `You write short gematria decodes of football matches in the style of Gematrinator: a story that ties a player's name to the date and events. Write in ${lang}, plain words, 120-180 words, no emoji, no betting advice. Use ONLY the facts below; do not invent numbers or dates. End with one sentence saying these links were found by the app and are not predictions.
Match: ${nm('home')} vs ${nm('away')}, ${g.date}. Player: ${p.name} (${nm(p.side)}).
Facts:
- ${facts.join('\n- ')}`;
  btn.disabled = true; out.textContent = 'Thinking…';
  try { const r = await SAMPLE(prompt, { onText: ({ text }) => { out.textContent = text; }, cache: false }); out.textContent = r.text; }
  catch (e) { out.textContent = askErr(e); } finally { btn.disabled = false; }
}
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
// links by level: gold = rare and about this match, silver = fairly rare or one prime/composite step, bronze = common
// each link is one row: his phrase | the number | what it matches
const lvSplit = t => { const m = /^"(.+)" = (\d+) \((.+)\)$/.exec(t || ''); return m ? { main: m[1], n: +m[2], sub: m[3] } : null; };
function lvSide(t) {
  const q = lvSplit(t); if (q) return `<span class="lvq">${esc(q.main)}</span><span class="lvsub">${esc(q.sub)}</span>`;
  const d = /^(.*?) \(([^()]*→[^()]*)\)$/.exec(t || '');
  return d ? `<span class="lvt">${esc(d[1])}</span><span class="lvsub">${esc(d[2])}</span>` : `<span class="lvt">${esc(t)}</span>`;
}
// one link as a plain sentence: NAME "phrase" (cipher) / MATCHES what it equals
function levelsHTML(p) {
  const L = p.levels; if (!L || !L.list.length) return '';
  const side = (t, lab) => { const q = lvSplit(t), d = !q && /^(.*?) \(([^()]*→[^()]*)\)$/.exec(t || '');
    return `<div class="lvline"><span class="lvlab">${lab}</span><span class="lvbody">${q ? `<span class="lvq">“${esc(q.main)}”</span> <span class="lvpill">${esc(q.sub)}</span>` : `<span class="lvt">${esc(d ? d[1] : t)}</span>${d ? `<span class="lvsub">${esc(d[2])}</span>` : ''}`}</span></div>`; };
  const row = x => { const m = lvSplit(x.mine);
    return `<li class="lvrow lv-${x.level[0]}"><div class="lvn">${m ? m.n : x.n}</div><div class="lvbodies">${side(x.mine, m ? 'His name' : 'His number')}${side(x.src, 'Matches')}${x.via ? `<div class="lvline"><span class="lvlab">Via</span><span class="lvbody lvsub">${esc(x.via)}</span></div>` : ''}</div></li>`; };
  const pick = l => { const seen = new Set(); return L.list.filter(x => x.level === l && !seen.has(x.n + x.mine) && seen.add(x.n + x.mine)); };
  const g = pick('gold').slice(0, 12), s = pick('silver').slice(0, 12), b = pick('bronze').slice(0, 30);
  const first = g.length ? 'g' : s.length ? 's' : 'b';
  const tab = (k, lab, n, shown) => !n ? '' : !shown ? `<span class="lvc lv-off" title="Common links are counted but not listed">${n} ${lab}</span>` : `<button class="lvc lv-${k}${k === first ? ' on' : ''}" data-lvtab="${k}" aria-pressed="${k === first}">${n} ${lab}${shown < n ? ` <small>(top ${shown})</small>` : ''}</button>`;
  return `<section class="lvbox" data-show="${first}"><header class="lvhead"><div><b>Strongest links</b><div class="psub">Where a reading of his name equals a number from this match.</div></div></header>
    <div class="lvcounts" role="group" aria-label="Link level">${tab('g', 'gold', L.gold, g.length)}${tab('s', 'silver', L.silver, s.length)}${tab('b', 'bronze', L.bronze, b.length)}</div>
    <p class="lvlegend"><b>Gold</b> rare and about this match · <b>Silver</b> fairly rare · <b>Bronze</b> common</p>
    <ul class="lvrows">${[...g, ...s, ...b].map(row).join('')}</ul></section>`;
}
const pSec = (title, sub, n, body, open, id) => body ? `<details class="psec"${open ? ' open' : ''}${id ? ` id="${id}"` : ''}><summary><span class="psec-t"><b>${title}</b>${n != null ? `<span class="pcount">${n}</span>` : ''}</span>${sub ? `<span class="psub">${sub}</span>` : ''}</summary><div class="psec-b">${body}</div></details>` : '';
// the card's one-line teaser: "phrase" = n → what it matches
function pTeaser(t) { const m = /^"(.+)" = (\d+) \(([^)]+)\) matches (.+?)(?: \([^()]*→[^()]*\))?$/.exec(t || ''); return m ? `“${m[1]}” = ${m[2]} → ${m[4]}` : t; }
// the player sheet: a centred panel over the page (a full-height sheet on phones); closing puts him back in the list
function pSheet() {
  let d = $('pSheet'); if (d) return d;
  d = document.createElement('dialog'); d.id = 'pSheet'; d.className = 'psheet'; d.setAttribute('aria-labelledby', 'psTitle');
  d.innerHTML = '<div class="ps-card" id="pDetail"></div>'; document.body.appendChild(d); webRO.observe(d);
  d.addEventListener('cancel', e => { e.preventDefault(); if (($('drawer') && !$('drawer').hidden) || d.querySelector('.webwrap.full')) return; closePlayer(); });
  d.addEventListener('click', e => { if (e.target === d || e.target.closest('[data-psclose]')) { closePlayer(); return; } pClick(e); });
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
    const fm = d.querySelector('.webwrap.full'); if (fm) setFull(fm, false);
    d.classList.remove('closing'); d.close(); document.documentElement.classList.remove('ps-lock'); selPlayer = null; webFocus = null;
    const head = [...document.querySelectorAll('#playersBody [data-player]')].find(x => x.dataset.player === name && x.classList.contains('pc-head'));
    if (head) { head.focus({ preventScroll: true }); head.scrollIntoView?.({ behavior: 'auto', block: 'nearest' }); const pc = head.closest('.pc'); pc?.classList.remove('back'); void pc?.offsetWidth; pc?.classList.add('back'); } };
  if (motionOff() || reduceMotion()) { done(); return; }
  d.classList.add('closing'); setTimeout(done, 170);
}
function renderPlayerDetail() {
  const p = R.scorers.find(x => x.name === selPlayer), el = $('pDetail'); if (!p || !el) return;
  const [w] = sword(p.z), who = (S.game.people || []).find(x => x.name === p.name) || {}, st = cfg().stat || 'goals', col = OC[p.side] || 'var(--draw)';
  const rank = [...R.scorers].sort((a, b) => b.pct - a.pct).indexOf(p) + 1, score = Math.round(p.pct * 100);
  const fdate = d => { const x = new Date(d + 'T12:00:00Z'); return isNaN(x) ? d : x.toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' }); };
  const one = st === 'goals' ? 'goal' : st.replace(/s$/, '');
  const facts = [who.gs !== '' && who.gs != null && `${who.gs} ${st} this season`, who.ga !== '' && who.ga != null && `${who.ga} career`, who.lastGoal && `Last ${one} ${fdate(who.lastGoal)}`, who.born && `Born ${fdate(who.born)}`].filter(Boolean);
  const badge = R.scorerPick === p ? '<em class="ps-tag">' + scorerWord() + ' pick</em>' : p.solid ? '<em class="ps-tag solid">Solid</em>' : p.form === false ? `<em class="ps-tag cold">${p.gs > 0 ? `No ${one} in ${p.drought} days` : `No ${one} this season`}</em>` : '';
  const R2 = 30, C = 2 * Math.PI * R2;
  const ring = `<svg class="ps-ring" viewBox="0 0 72 72" aria-hidden="true"><circle cx="36" cy="36" r="${R2}" fill="none" stroke="var(--line)" stroke-width="6"/><circle cx="36" cy="36" r="${R2}" fill="none" stroke="var(--c)" stroke-width="6" stroke-linecap="round" stroke-dasharray="${(C * p.pct).toFixed(1)} ${C.toFixed(1)}" transform="rotate(-90 36 36)"/></svg>`;
  const tile = (lab, v, note) => `<div class="ps-tile"><span>${lab}</span><b class="num">${Math.round(v * 100)}</b><i style="--v:${Math.round(v * 100)}%"></i>${note ? `<small>${note}</small>` : ''}</div>`;
  const tiles = p.mix ? `<div class="ps-tiles">${tile('Records', p.mix.rec, `${p.matches.length} of ${p.entries.length} linked`)}${tile('Name links', p.mix.links, `${p.levels.gold} gold, ${p.levels.silver} silver`)}${tile(`Season ${st}`, p.mix.goals, `${p.gs} ${p.gs === 1 ? one : st}`)}</div>` : '';
  const why = (p.findings || []).slice(0, 3);
  const reach = p.matches.slice(0, 3);
  const special = [
    p.story?.length || p.echo?.length ? `<div class="jbox jstory"><span class="jnum">${(p.story[0] || p.echo[0]).n}</span><div><b>The story in his name</b><div class="muted small">${esc(p.story[0]?.theme || '')}</div>${[...new Set(p.echo.map(e => e.n))].map(n => { const es = p.echo.filter(e => e.n === n); return `<div>${esc(`${es[0].mine.ck ? `"${es[0].mine.t}" = ${n} (${GE.CIPHERS[es[0].mine.ck].short})` : `${es[0].mine.t} = ${n}`}, the same as ${es.map(e => `"${e.theirs.t}" (${GE.CIPHERS[e.theirs.ck].short})`).join(', ')}`)}</div>`; }).join('')}${p.story.slice(0, 8).map(x => `<div>${esc(x.text)}</div>`).join('')}</div></div>` : '',
    p.deep?.length ? `<div class="jbox jstory"><span class="jnum">${p.deep[0].n}</span><div><b>Deep link</b><div class="muted small">${esc(p.deep[0].theme)}</div>${p.deep.slice(0, 4).map(x => `<div><b class="num">${x.n}</b>: ${x.ties.map(esc).join(' · ')}</div>`).join('')}</div></div>` : '',
    p.dayName?.length ? `<div class="jbox"><span class="jnum">${p.dayName[0].n}</span><div><b>His name fits the day</b>${p.dayName.slice(0, 6).map(x => `<div>${esc(x.reads.slice(0, 3).map(r => `"${r.t}" = ${r.v} (${GE.CIPHERS[r.ck].short})`).join(', '))}${esc(x.how || '')} matches ${esc(x.day)}</div>`).join('')}</div></div>` : '',
    p.spanDay?.length ? `<div class="jbox"><span class="jnum">${p.spanDay[0].n}</span><div><b>His span fits the day</b>${p.spanDay.slice(0, 4).map(x => `<div>${esc(x.text)}</div>`).join('')}</div></div>` : '',
    p.twins?.length ? `<div class="jbox"><span class="jnum">${p.twins[0].n}</span><div><b>Birthday twin</b>${p.twins.slice(0, 4).map(x => `<div>${esc(`"${x.mine[0].t}" = ${x.n} (${GE.CIPHERS[x.mine[0].ck].short}) and "${x.theirs[0].t}" = ${x.n} (${GE.CIPHERS[x.theirs[0].ck].short}). The match is ${x.n} days ${x.how} ${x.famous}'s birthday (born ${x.born}).`)}</div>`).join('')}</div></div>` : '',
    p.jersey ? `<div class="jbox"><span class="jnum">#${p.jersey.jersey}</span><div><b>Jersey decode</b>${p.jersey.why.map(x => `<div>${esc(x)}</div>`).join('')}</div></div>` : ''].join('');
  const nSpecial = [p.story?.length || p.echo?.length, p.deep?.length, p.dayName?.length, p.spanDay?.length, p.twins?.length, p.jersey].filter(Boolean).length;
  const unlinked = p.entries.filter(e => !p.matches.some(m => m.e === e));
  el.style.setProperty('--c', col);
  el.innerHTML = `<header class="ps-head">
      <span class="ps-sh num">${who.jersey !== '' && who.jersey != null ? esc(who.jersey) : '–'}</span>
      <div class="ps-who"><h2 id="psTitle">${esc(p.name)}</h2><p>${esc(nm(p.side))}${badge}</p></div>
      <button class="ps-x" data-psclose aria-label="Close"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg></button>
    </header>
    <section class="ps-hero">
      <div class="ps-score">${ring}<b class="num">${score}</b></div>
      <div class="ps-say"><b>${esc(w)}</b><span>#${rank} of ${R.scorers.length} players</span></div>
      ${tiles}
    </section>
    ${facts.length ? `<div class="ps-facts">${facts.map(f => `<span>${esc(f)}</span>`).join('')}</div>` : ''}
    ${why.length ? `<section class="ps-sec"><h3>Best links</h3>${why.map(f => `<div class="ps-row"><b class="num">${esc(f.n)}</b><span>${esc(f.text)}</span></div>`).join('')}</section>` : '<p class="muted ps-none">None of his numbers connect yet.</p>'}
    ${reach.length ? `<section class="ps-sec"><h3>He can reach today</h3>${reach.map(m => `<div class="ps-row"><b class="num">${m.e.n}</b><span>${esc(m.e.t)}</span><small>${m.sc?.hits?.length ?? 0} links</small></div>`).join('')}</section>` : ''}
    <details class="ps-more"><summary>All details</summary><div class="ps-more-b">
      ${levelsHTML(p)}
      ${pSec('Special links', '', nSpecial, special, false)}
      ${pSec('Every decode', '', p.findings.length, p.findings.map(f => `<div class="find"><span class="num">${nb(f.n)}</span><div class="t">${esc(f.text)}</div></div>`).join(''), false)}
      ${pSec('Connection map', '', null, p.matches.length ? mapHTML(p.name, true) : '', false, 'pMapSec')}
      ${pSec('Every record he can reach', '', p.matches.length, p.matches.map(connItem).join(''), false)}
      ${pSec('Numbers equal to his name', '', p.all?.length, p.all?.length ? `<ul class="small">${p.all.slice(0, 80).map(x => `<li>${esc(`"${x.read.t}" = ${x.read.v} (${GE.CIPHERS[x.read.ck].short})`)} <span class="muted">=</span> ${esc(x.src)}</li>`).join('')}</ul>` : '', false)}
      ${pSec('Numbers with no link', '', unlinked.length, unlinked.length ? `<ul class="small">${unlinked.map(e => `<li>${esc(e.t)}</li>`).join('')}</ul>` : '', false)}
      <div class="askrow"><button data-ask="story">Ask Claude for the story</button><select id="storyLang" aria-label="Language"><option value="en">English</option><option value="bg">Български</option></select></div><div id="storyOut" class="small" style="white-space:pre-wrap;margin:8px 0" aria-live="polite"></div>
    </div></details>`;
  if (webData?.label !== p.name) webFocus = null;
  webData = p.matches.length ? { label: p.name, matches: p.matches, ctx: 'player' } : null; webVB = null;
  $('pMapSec')?.addEventListener('toggle', e => { if (e.target.open) drawWeb(); });
}
// clicks inside the list or the sheet
function pClick(e) {
  const lt = e.target.closest('[data-lvtab]'); if (lt) { const box = lt.closest('.lvbox'); box.dataset.show = lt.dataset.lvtab; box.querySelectorAll('[data-lvtab]').forEach(x => { x.classList.toggle('on', x === lt); x.setAttribute('aria-pressed', x === lt); }); return true; }
  const ab = e.target.closest('[data-ask="story"]'); if (ab) { askStory(ab); return true; }
  return false;
}
$('playersBody').addEventListener('click', e => {
  if (pClick(e)) return;
  const b = e.target.closest('[data-player]'); if (!b) return;
  openPlayer(b.dataset.player, b.closest('.pc') || b);
});
