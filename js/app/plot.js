/* ---------- Plot: story links that are tied to the teams (shown on its own; never changes the pick) ---------- */
const PROV = ['Alberta', 'British Columbia', 'Manitoba', 'Ontario', 'Quebec', 'Nova Scotia', 'Saskatchewan'];
const EV_KEYS = Object.keys(EVENT_TIES).sort((a, b) => b.length - a.length);
const reEsc = s => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

// everything that names a team: name, nicknames, city, state, country, arena and league
function teamWords(side) {
  const g = S.game, t = g[side], city = t.city || '', venue = side === 'home' ? (g.phrases || [])[0] || '' : '';
  const country = PROV.some(p => city.includes(p)) ? 'Canada' : /England|Scotland|Wales/.test(city) ? 'England' : '';
  return [t.name, t.aliases, city, country, venue, SPORTS[g.sport]?.label || ''].join(' | ');
}
function plotLinks() {
  const g = S.game, words = { home: teamWords('home'), away: teamWords('away') }, seen = new Set(), out = [];
  const coaches = (g.people || []).filter(p => p.role === 'coach' && p.name).map(p => ({ p, last: p.name.trim().split(/\s+/).slice(-1)[0] }));
  const tie = ev => { for (const side of ['home', 'away']) for (const tag of EVENT_TIES[ev].tags) if (new RegExp(`\\b${reEsc(tag)}\\b`, 'i').test(words[side])) return { side, tag, note: EVENT_TIES[ev].notes?.[tag] || '' }; return null; };
  // Plot runs its own check with every tagged event switched on, so the event settings can't hide a story.
  // It's display only: the main decode (R) is left as it is.
  const names = new Set(), evs = [];
  for (const e of [...(S.set.events || []), ...EVENTS_DEFAULT]) if (EVENT_TIES[e.name] && !names.has(e.name) && tie(e.name)) { names.add(e.name); evs.push({ ...e, on: true }); }
  let P = R; try { P = GE.analyze(clone(g), { ...engineSettings(), useEvents: true, evGroups: {}, events: evs }); } catch (e) {}
  for (const k of R.ranked) for (const m of P.outcomes[k]?.matches || []) for (const h of m.sc.hits || []) {
    if (h.hop) continue; // only exact links
    let kind = '', why = '';
    if (/^ev_/.test(h.cat)) {
      const ev = EV_KEYS.find(e => h.t.includes(e)); const t = ev && tie(ev); if (!t) continue;
      kind = 'event'; why = `${nm(t.side)}: ${t.note || t.tag}`;
    } else {
      const c = coaches.find(c => h.t.includes(c.p.name) || h.t.includes(`"${c.last}"`));
      if (c) { kind = 'coach'; why = `${c.p.name}, ${nm(c.p.side)} coach`; }
      else if (h.cat === 'team' && /^"/.test(h.t) && h.owner) { kind = 'name'; why = `${nm(h.owner)}'s name`; }
      else continue;
    }
    const key = m.e.t + '|' + h.t; if (seen.has(key)) continue; seen.add(key);
    out.push({ o: k, kind, n: m.e.n, rec: m.e.t, link: h.t, why });
  }
  return out;
}
let plotOpen = false;
function plotHTML() {
  const L = plotLinks(), K = { event: 'Event', coach: 'Coach', name: 'Name' }, order = { event: 0, coach: 1, name: 2 };
  const by = R.ranked.map(o => ({ o, rows: L.filter(x => x.o === o).sort((a, b) => order[a.kind] - order[b.kind]) })).filter(x => x.rows.length);
  const counts = Object.keys(K).map(k => [k, L.filter(x => x.kind === k).length]).filter(([, n]) => n);
  return `<details class="plot" id="plotBox"${plotOpen ? ' open' : ''}>
    <summary><span class="pl-t">Plot</span><span class="pl-s">Story links tied to these teams: events from their city or state, the coaches, the team names</span>
      <span class="pl-c">${counts.map(([k, n]) => `<i class="pk-${k}">${n} ${K[k].toLowerCase()}${n > 1 ? 's' : ''}</i>`).join('') || '<i>none found</i>'}</span></summary>
    <div class="pl-body"><p class="muted small">Shown on its own. It does not change the pick or the shares. An event only appears when it belongs to one of the teams (its city, state, country, nickname or arena).</p>
    ${by.map(({ o, rows }) => `<h3 style="--c:${OC[o]}">If ${esc(R.outcomes[o].label)}</h3><ul class="pl-list">${rows.map(x => `<li class="pk-${x.kind}">
      <span class="pl-k">${K[x.kind]}</span><div><b>${esc(x.rec)}</b><span class="pl-l">${esc(x.link)}</span><small>${esc(x.why)}</small></div></li>`).join('')}</ul>`).join('') || '<p class="muted">No story links for this match yet.</p>'}</div></details>`;
}
document.addEventListener('toggle', e => { if (e.target.id === 'plotBox') plotOpen = e.target.open; }, true);
