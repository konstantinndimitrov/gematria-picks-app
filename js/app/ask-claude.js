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
function levelsHTML(p) {
  const L = p.levels; if (!L || !L.list.length) return '';
  const row = x => { const m = lvSplit(x.mine);
    return `<li class="lvrow lv-${x.level[0]}"><div class="lvl">${m ? lvSide(x.mine) : `<span class="lvt">${esc(x.mine)}</span>`}</div><div class="lvn">${m ? m.n : x.n}</div><div class="lvr">${lvSide(x.src)}${x.via ? `<span class="lvsub lvvia">${esc(x.via)}</span>` : ''}</div></li>`; };
  const pick = l => { const seen = new Set(); return L.list.filter(x => x.level === l && !seen.has(x.n + x.mine) && seen.add(x.n + x.mine)); };
  const g = pick('gold').slice(0, 8), s = pick('silver').slice(0, 6), b = pick('bronze');
  return `<section class="lvbox"><header class="lvhead"><b>Strongest links</b><span class="lvcounts"><span class="lvc lv-g">${L.gold} gold</span><span class="lvc lv-s">${L.silver} silver</span><span class="lvc lv-b">${L.bronze} bronze</span></span></header>
    <ul class="lvrows">${g.map(row).join('')}${s.map(row).join('')}</ul>${b.length ? `<details class="lvmore"><summary>${L.bronze} bronze links</summary><ul class="lvrows">${b.slice(0, 30).map(row).join('')}</ul></details>` : ''}</section>`;
}
function renderPlayerDetail() {
  const p = R.scorers.find(x => x.name === selPlayer), el = $('pDetail'); if (!p || !el) return;
  const [w] = sword(p.z);
  el.innerHTML = `<h2>${esc(p.name)}</h2><p class="muted small">${esc(nm(p.side))}. ${p.mix ? `Strength ${Math.round(p.pct * 100)} (${w.toLowerCase()} in this match), one third each: record numbers ${pc(p.mix.rec)}, name links ${pc(p.mix.links)} (${p.levels.gold} gold, ${p.levels.silver} silver), season goals ${pc(p.mix.goals)} (${p.gs}). Each part is the share of this match's players he is ahead of. Record numbers alone beat ${pc(p.pctRec)} of random number sets` : `${w} connections, beating ${pc(p.pct)} of random number sets`}${[p.jersey && 'jersey', p.dayName?.length && 'name fits the day', p.spanDay?.length && 'span fits the day', p.story?.length && 'name story', p.twins?.length && 'birthday twin'].filter(Boolean).map((x, i, a) => (i ? (i === a.length - 1 ? ' and ' : ', ') : ', ') + x).join('')}${p.jersey || p.dayName?.length || p.spanDay?.length || p.story?.length || p.twins?.length ? ' bonus included' : ''}.</p>
    ${levelsHTML(p)}
    ${p.deep?.length ? `<div class="jbox jstory"><span class="jnum">${p.deep[0].n}</span><div><b>Deep link</b><div class="muted small">${esc(p.deep[0].theme)}</div>${p.deep.slice(0, 4).map(x => `<div><b class="num">${x.n}</b>: ${x.ties.map(esc).join(' · ')}</div>`).join('')}</div></div>` : ''}
    ${p.story?.length || p.echo?.length ? `<div class="jbox jstory"><span class="jnum">${(p.story[0] || p.echo[0]).n}</span><div><b>The story in his name</b><div class="muted small">${esc(p.story[0]?.theme || '')}</div>${[...new Set(p.echo.map(e => e.n))].map(n => { const es = p.echo.filter(e => e.n === n); return `<div>${esc(`${es[0].mine.ck ? `"${es[0].mine.t}" = ${n} (${GE.CIPHERS[es[0].mine.ck].short})` : `${es[0].mine.t} = ${n}`}, the same as ${es.map(e => `"${e.theirs.t}" (${GE.CIPHERS[e.theirs.ck].short})`).join(', ')}`)}</div>`; }).join('')}${p.story.slice(0, 8).map(x => `<div>${esc(x.text)}</div>`).join('')}</div></div>` : ''}
    ${p.spanDay?.length ? `<div class="jbox"><span class="jnum">${p.spanDay[0].n}</span><div><b>His span fits the day</b>${p.spanDay.slice(0, 4).map(x => `<div>${esc(x.text)}</div>`).join('')}</div></div>` : ''}
    ${p.dayName?.length ? `<div class="jbox"><span class="jnum">${p.dayName[0].n}</span><div><b>His name fits the day</b>${p.dayName.slice(0, 6).map(x => `<div>${esc(x.reads.slice(0, 3).map(r => `"${r.t}" = ${r.v} (${GE.CIPHERS[r.ck].short})`).join(', '))}${esc(x.how || '')} matches ${esc(x.day)}</div>`).join('')}</div></div>` : ''}
    ${p.twins?.length ? `<div class="jbox"><span class="jnum">${p.twins[0].n}</span><div><b>Birthday twin</b>${p.twins.slice(0, 4).map(x => `<div>${esc(`"${x.mine[0].t}" = ${x.n} (${GE.CIPHERS[x.mine[0].ck].short}) and "${x.theirs[0].t}" = ${x.n} (${GE.CIPHERS[x.theirs[0].ck].short}). The match is ${x.n} days ${x.how} ${x.famous}'s birthday (born ${x.born}).`)}</div>`).join('')}</div></div>` : ''}
    ${p.all?.length ? `<details><summary>Find everything: ${p.all.length} numbers in this match equal his name</summary><ul class="small">${p.all.slice(0, 80).map(x => `<li>${esc(`"${x.read.t}" = ${x.read.v} (${GE.CIPHERS[x.read.ck].short})`)} <span class="muted">=</span> ${esc(x.src)}</li>`).join('')}</ul></details>` : ''}
    <div class="askrow"><button data-ask="story">Ask Claude for the story</button><select id="storyLang" aria-label="Language"><option value="en">English</option><option value="bg">Български</option></select></div><div id="storyOut" class="small" style="white-space:pre-wrap;margin:8px 0" aria-live="polite"></div>
    ${p.forms?.length > 1 ? `<details><summary>Name forms read</summary><p class="small">${p.forms.map(f => `${esc(f.t)} <span class="muted">(${esc(GE.FORM_LABEL[f.form] || f.form)})</span>`).join(' · ')}</p></details>` : ''}
    ${p.jersey ? `<div class="jbox"><span class="jnum">#${p.jersey.jersey}</span><div><b>Jersey decode</b>${p.jersey.why.map(x => `<div>${esc(x)}</div>`).join('')}</div></div>` : ''}
    ${p.findings.length ? `<h3 style="margin:16px 0 4px">Key decodes</h3>${p.findings.map(f => `<div class="find"><span class="num">${nb(f.n)}</span><div>${f.chain ? '<span class="tag ch">chain</span>' : ''}${f.link ? '<span class="tag jt">link</span>' : ''}${f.jersey ? '<span class="tag jt">jersey</span>' : ''}${f.nameday ? '<span class="tag jt">name</span>' : ''}${f.twin ? '<span class="tag jt">twin</span>' : ''}${f.story ? '<span class="tag jt">story</span>' : ''}${f.spanday ? '<span class="tag jt">span</span>' : ''}<div class="t">${esc(f.text)}</div></div></div>`).join('')}` : ''}
    ${p.matches.length ? `<h3 style="margin:16px 0 4px">His connection map</h3><p class="muted small">Only his own sources and the match day. Select any word or number to zoom in.</p>${mapHTML(p.name)}
      <h3 style="margin:14px 0 4px">All connections</h3>${p.matches.map(connItem).join('')}` : '<p class="muted">None of his numbers connect yet. Add his birthday, last goal dates and jersey.</p>'}
    ${p.entries.filter(e => !p.matches.some(m => m.e === e)).length ? `<details><summary>Numbers with no connection</summary><ul class="small">${p.entries.filter(e => !p.matches.some(m => m.e === e)).map(e => `<li>${esc(e.t)}</li>`).join('')}</ul></details>` : ''}`;
  el.classList.remove('swap'); void el.offsetWidth; el.classList.add('swap'); stagger(el, '.find');
  if (webData?.label !== p.name) webFocus = null;
  webData = p.matches.length ? { label: p.name, matches: p.matches, ctx: 'player' } : null; webVB = null; drawWeb();
}
$('playersBody').addEventListener('click', e => {
  const ab = e.target.closest('[data-ask="story"]'); if (ab) { askStory(ab); return; }
  const b = e.target.closest('[data-player]'); if (!b) return;
  const name = b.dataset.player; selPlayer = selPlayer === name && !b.classList.contains('pbanner') ? null : name; // a card toggles its drop-down; the banner always opens the pick
  webFocus = null; renderPlayers();
  const head = [...document.querySelectorAll('#playersBody .pc-head')].find(x => x.dataset.player === selPlayer);
  if (head) head.scrollIntoView?.({ behavior: reduceMotion() ? 'auto' : 'smooth', block: 'start' });
});
