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
function renderPlayerDetail() {
  const p = R.scorers.find(x => x.name === selPlayer), el = $('pDetail'); if (!p || !el) return;
  const [w] = sword(p.z), who = (S.game.people || []).find(x => x.name === p.name) || {}, st = cfg().stat || 'goals';
  const rank = [...R.scorers].sort((a, b) => b.pct - a.pct).indexOf(p) + 1;
  const bar = (lab, v, note) => `<div class="pbar-row"><span class="pbar-lab">${lab}</span><span class="pbar-track"><span style="width:${Math.round(v * 100)}%"></span></span><b class="num">${pc(v)}</b>${note ? `<span class="pbar-note">${note}</span>` : ''}</div>`;
  const fdate = d => { const x = new Date(d + 'T12:00:00Z'); return isNaN(x) ? d : x.toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' }); };
  const facts = [who.jersey !== '' && who.jersey != null && `#${who.jersey}`, who.gs !== '' && who.gs != null && `${who.gs} ${st} this season`, who.ga !== '' && who.ga != null && `${who.ga} career`, who.lastGoal && `last ${st === 'goals' ? 'goal' : st} ${fdate(who.lastGoal)}`, who.born && `born ${fdate(who.born)}`].filter(Boolean);
  const bonus = [p.jersey && 'jersey', p.dayName?.length && 'name fits the day', p.spanDay?.length && 'span fits the day', p.story?.length && 'name story', p.twins?.length && 'birthday twin'].filter(Boolean);
  const glance = `<section class="pglance"><div class="pg-top"><div><span class="eyebrow">Strength</span><div class="pg-big"><b class="num">${Math.round(p.pct * 100)}</b><span>/ 100</span></div></div><div class="pg-say"><b>${esc(w)}</b> in this match<br><span class="muted">#${rank} of ${R.scorers.length} players${R.scorerPick === p ? ' · <b>scorer pick</b>' : ''}</span></div></div>
    ${p.mix ? `<div class="pbars">${bar('Record numbers', p.mix.rec, 'how well the numbers he can reach today connect')}${bar('Name links', p.mix.links, `${p.levels.gold} gold, ${p.levels.silver} silver`)}${bar('Season ' + st, p.mix.goals, `${p.gs} this season`)}</div><p class="psub">Each bar is the share of this match's players he is ahead of; the strength is the average of the three.${bonus.length ? ` Bonus included for: ${bonus.join(', ')}.` : ''}</p>` : `<p class="psub">${esc(w)} connections, beating ${pc(p.pct)} of random number sets.</p>`}
    ${facts.length ? `<div class="pfacts">${facts.map(f => `<span>${esc(f)}</span>`).join('')}</div>` : ''}
    ${p.matches.length ? `<div class="preach"><span class="eyebrow">What he can reach today</span>${p.matches.slice(0, 3).map(m => `<div class="preach-r"><b class="num">${m.e.n}</b><span>${esc(m.e.t)}</span><span class="muted">${m.sc?.hits?.length ?? ''} links</span></div>`).join('')}</div>` : ''}</section>`;
  const special = [
    p.story?.length || p.echo?.length ? `<div class="jbox jstory"><span class="jnum">${(p.story[0] || p.echo[0]).n}</span><div><b>The story in his name</b><div class="muted small">${esc(p.story[0]?.theme || '')}</div>${[...new Set(p.echo.map(e => e.n))].map(n => { const es = p.echo.filter(e => e.n === n); return `<div>${esc(`${es[0].mine.ck ? `"${es[0].mine.t}" = ${n} (${GE.CIPHERS[es[0].mine.ck].short})` : `${es[0].mine.t} = ${n}`}, the same as ${es.map(e => `"${e.theirs.t}" (${GE.CIPHERS[e.theirs.ck].short})`).join(', ')}`)}</div>`; }).join('')}${p.story.slice(0, 8).map(x => `<div>${esc(x.text)}</div>`).join('')}</div></div>` : '',
    p.deep?.length ? `<div class="jbox jstory"><span class="jnum">${p.deep[0].n}</span><div><b>Deep link</b><div class="muted small">${esc(p.deep[0].theme)}</div>${p.deep.slice(0, 4).map(x => `<div><b class="num">${x.n}</b>: ${x.ties.map(esc).join(' · ')}</div>`).join('')}</div></div>` : '',
    p.dayName?.length ? `<div class="jbox"><span class="jnum">${p.dayName[0].n}</span><div><b>His name fits the day</b><div class="muted small">A reading of his name equals a span or number of this match day.</div>${p.dayName.slice(0, 6).map(x => `<div>${esc(x.reads.slice(0, 3).map(r => `"${r.t}" = ${r.v} (${GE.CIPHERS[r.ck].short})`).join(', '))}${esc(x.how || '')} matches ${esc(x.day)}</div>`).join('')}</div></div>` : '',
    p.spanDay?.length ? `<div class="jbox"><span class="jnum">${p.spanDay[0].n}</span><div><b>His span fits the day</b><div class="muted small">A span from one of his dates equals a number of the day.</div>${p.spanDay.slice(0, 4).map(x => `<div>${esc(x.text)}</div>`).join('')}</div></div>` : '',
    p.twins?.length ? `<div class="jbox"><span class="jnum">${p.twins[0].n}</span><div><b>Birthday twin</b><div class="muted small">His name and a famous person's name share a number, and the match sits that many days from that person's birthday.</div>${p.twins.slice(0, 4).map(x => `<div>${esc(`"${x.mine[0].t}" = ${x.n} (${GE.CIPHERS[x.mine[0].ck].short}) and "${x.theirs[0].t}" = ${x.n} (${GE.CIPHERS[x.theirs[0].ck].short}). The match is ${x.n} days ${x.how} ${x.famous}'s birthday (born ${x.born}).`)}</div>`).join('')}</div></div>` : '',
    p.jersey ? `<div class="jbox"><span class="jnum">#${p.jersey.jersey}</span><div><b>Jersey decode</b>${p.jersey.why.map(x => `<div>${esc(x)}</div>`).join('')}</div></div>` : ''].join('');
  const nSpecial = [p.story?.length || p.echo?.length, p.deep?.length, p.dayName?.length, p.spanDay?.length, p.twins?.length, p.jersey].filter(Boolean).length;
  const tags = f => [f.chain && 'chain', f.link && 'link', f.jersey && 'jersey', f.nameday && 'name', f.twin && 'twin', f.story && 'story', f.spanday && 'span'].filter(Boolean).map(t => `<span class="tag ${t === 'chain' ? 'ch' : 'jt'}">${t}</span>`).join('');
  const unlinked = p.entries.filter(e => !p.matches.some(m => m.e === e));
  el.innerHTML = `<h2 class="pd-name">${esc(p.name)}</h2><p class="muted small pd-team">${esc(nm(p.side))}</p>
    ${glance}
    ${levelsHTML(p)}
    ${pSec('Special links', 'Story, name, span, birthday and jersey links that add a bonus.', nSpecial, special, true)}
    ${pSec('Key decodes', 'His strongest single readings, best first.', p.findings.length, p.findings.map(f => `<div class="find"><span class="num">${nb(f.n)}</span><div>${tags(f)}<div class="t">${esc(f.text)}</div></div></div>`).join(''), true)}
    ${pSec('Connection map', 'Only his own sources and the match day. Select any word or number to zoom in.', null, p.matches.length ? mapHTML(p.name) : '', false, 'pMapSec')}
    ${pSec('Records he can reach today', 'Each number he can reach in this game, with everything that connects to it.', p.matches.length, p.matches.map(connItem).join(''), false)}
    ${pSec('Every number that equals his name', 'All numbers in this match that equal a reading of his name, rare or not.', p.all?.length, p.all?.length ? `<ul class="small">${p.all.slice(0, 80).map(x => `<li>${esc(`"${x.read.t}" = ${x.read.v} (${GE.CIPHERS[x.read.ck].short})`)} <span class="muted">=</span> ${esc(x.src)}</li>`).join('')}</ul>` : '', false)}
    ${pSec('Name forms read', 'The versions of his name the decode reads.', p.forms?.length, p.forms?.length > 1 ? `<p class="small">${p.forms.map(f => `${esc(f.t)} <span class="muted">(${esc(GE.FORM_LABEL[f.form] || f.form)})</span>`).join(' · ')}</p>` : '', false)}
    ${pSec('Numbers with no connection', 'His numbers today that nothing links to.', unlinked.length, unlinked.length ? `<ul class="small">${unlinked.map(e => `<li>${esc(e.t)}</li>`).join('')}</ul>` : '', false)}
    ${p.matches.length ? '' : '<p class="muted">None of his numbers connect yet. Add his birthday, last goal dates and jersey.</p>'}
    <div class="askrow"><button data-ask="story">Ask Claude for the story</button><select id="storyLang" aria-label="Language"><option value="en">English</option><option value="bg">Български</option></select></div><div id="storyOut" class="small" style="white-space:pre-wrap;margin:8px 0" aria-live="polite"></div>`;
  el.classList.remove('swap'); void el.offsetWidth; el.classList.add('swap'); stagger(el, '.find');
  if (webData?.label !== p.name) webFocus = null;
  webData = p.matches.length ? { label: p.name, matches: p.matches, ctx: 'player' } : null; webVB = null;
  $('pMapSec')?.addEventListener('toggle', e => { if (e.target.open) drawWeb(); });
}
$('playersBody').addEventListener('click', e => {
  const lt = e.target.closest('[data-lvtab]'); if (lt) { const box = lt.closest('.lvbox'); box.dataset.show = lt.dataset.lvtab; box.querySelectorAll('[data-lvtab]').forEach(x => { x.classList.toggle('on', x === lt); x.setAttribute('aria-pressed', x === lt); }); return; }
  const ab = e.target.closest('[data-ask="story"]'); if (ab) { askStory(ab); return; }
  const b = e.target.closest('[data-player]'); if (!b) return;
  const name = b.dataset.player; selPlayer = selPlayer === name && !b.classList.contains('pbanner') ? null : name; // a card toggles its drop-down; the banner always opens the pick
  webFocus = null; renderPlayers();
  const head = [...document.querySelectorAll('#playersBody .pc-head')].find(x => x.dataset.player === selPlayer);
  if (head) head.scrollIntoView?.({ behavior: reduceMotion() ? 'auto' : 'smooth', block: 'start' });
});
