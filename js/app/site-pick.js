/* ---------- The pick (NHL and NBA): the model leads, the gematria decides the even games ----------
   The model (tools/strong.py, tools/strong_nba.py) saves its share before the start and follows lineups and injuries until an hour before it. From 52% its team is the pick; under
   52% it can't separate the teams, and the decode decides. The decode itself is untouched: its shares, links, stories and
   its own pick stay on the Match page, and its record is counted apart. Football and games started before SP_SINCE keep the decode's pick.
   Tested on 3,936 NHL games of 2023-24 to 2025-26: this way 56.1%, the decode alone 50.4%, the model alone 57.2%
   (the model of 27 Dec 2026 without lineups; with them it is right in 58.8% on its own, tools/train_models.py). */
const SP_SINCE = Date.parse('2026-12-27T19:55:00Z'), SP_EVEN = 0.52;
const spOn = (p, t = todayKick(p)) => !!p && ['nhl', 'nba'].includes(p.game?.sport) && t >= SP_SINCE;
// gem = { top, share } of the decode. Returns the pick, who made it (model or gematria) and both readings; null when only the decode picks
function sitePick(p, gem) {
  const t = todayKick(p); if (!spOn(p, t)) return null;
  const m = swRead(p.id), ok = m && (m.saved || t > Date.now()) ? m : null; // a share worked out after the start never counts
  return ok && ok.share >= SP_EVEN ? { top: ok.top, share: ok.share, by: 'model', strong: ok.sure, gem, model: ok } : { ...gem, by: 'gematria', strong: false, gem, model: ok };
}
const spGem = X => ({ top: X.lean || X.ranked[0], share: X.outcomes[X.lean || X.ranked[0]].proj });
// one line that says who decided and what the other side reads
function spWhy(s, name) {
  if (s.by === 'model') return `The model decided: team strength, form, lineup, rest and home advantage. Gematria ${s.gem.top === s.top ? 'agrees' : `says ${name(s.gem.top)}, ${pc(s.gem.share)}`}.`;
  return s.model ? `The model has this game even (${name(s.model.top)} ${pc(s.model.share)}), so the gematria decided.` : 'Gematria pick for now. The model reads this game once both teams have finished their earlier ones.';
}
// the Track record list: the pick of a finished prepared match (seeded rows only; your own saved picks stay as they are)
function spTracked(row) {
  const id = String(row.id).startsWith('seed-') ? row.id.slice(5) : '', O = id && typeof OFFICIAL === 'object' ? OFFICIAL[id] : null, p = O?.proj && Date.parse(O.kick) >= SP_SINCE ? PRESETS.find(q => q.id === id) : null;
  const s = p && sitePick(p, { top: pickTop(O, 10), share: O.proj[pickTop(O, 10)] }); return s ? s.top : row.lean;
}
// who picks best: the site's pick, the model and the gematria on the same finished games
function spRecordHTML(sport) {
  const res = new Map((typeof TRACK_RESULTS !== 'undefined' ? TRACK_RESULTS : []).map(r => [r.id, r])), out = [];
  for (const sp of ['nhl', 'nba']) {
    if (sport && sport !== 'all' && sport !== sp) continue; const c = { site: [0, 0], strong: [0, 0], model: [0, 0], gem: [0, 0], even: [0, 0] };
    for (const p of PRESETS) {
      if (p.game?.sport !== sp || !res.has(p.id) || !spOn(p)) continue; const O = typeof OFFICIAL === 'object' ? OFFICIAL[p.id] : null, r = res.get(p.id); if (!O?.proj || r.h === r.a) continue;
      const g = pickTop(O, 10), s = sitePick(p, { top: g, share: O.proj[g] }), won = r.h > r.a ? 'home' : 'away', add = (k, top) => { c[k][1]++; c[k][0] += top === won; };
      add('site', s.top); add('gem', g); if (s.model) add('model', s.model.top); if (s.strong) add('strong', s.top); if (s.by === 'gematria') add('even', s.top);
    }
    const row = (l, [k, n]) => `<tr><td>${l}</td><td class="num"><b>${n ? `${k} of ${n}` : 'None yet'}</b></td><td class="num">${n ? Math.round(k / n * 100) + '%' : ''}</td></tr>`;
    out.push(`<details class="more" open><summary>Who picks best, ${sp.toUpperCase()}</summary><div class="more-in"><div class="scroll"><table class="my-t"><thead><tr><th>From 27 Dec 2026, saved before the start</th><th>Right</th><th></th></tr></thead><tbody>
      ${row('The pick', c.site)}${row('Strong picks, 65% or more', c.strong)}${row('Model alone', c.model)}${row('Gematria alone', c.gem)}${row('Even games, decided by gematria', c.even)}</tbody></table></div>${spMissHTML(sp)}</div></details>`);
  }
  return out.join('');
}
// groups of this season's games where the model is clearly worse than its own shares promise (worked out every day by the model's script)
function spMissHTML(sp) {
  const G = (sp === 'nba' ? typeof SWN_DATA === 'object' && SWN_DATA : typeof SW_DATA === 'object' && SW_DATA)?.season?.groups; if (!G) return '';
  const bad = Object.entries(G).filter(([, [n, k, e]]) => n >= 20 && (k - e) / Math.sqrt(e * (1 - e / n)) < -1.6);
  return `<p class="muted">${bad.length ? `The model misses more than it should this season: ${bad.map(([l, [n, k, e]]) => `${l.toLowerCase()} (${k} of ${n}, ${Math.round(e)} expected)`).join('; ')}.` : 'The model misses about as often as it should in every group of games this season.'}</p>`;
}
