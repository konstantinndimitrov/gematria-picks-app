/* ---------- Today's games and their picks (the page itself is js/app/desk.js). Picks come from OFFICIAL (frozen with the
   default settings) or your own settings (mypicks.js). ---------- */
function todayKick(p) {
  const F = typeof OFFICIAL === 'object' && OFFICIAL[p.id]; if (F?.kick) return Date.parse(F.kick);
  const g = p.game || {}, m = /^(\d{1,2}):(\d{2})$/.exec(g.time || ''); if (!g.date) return NaN;
  return Date.UTC(+g.date.slice(0, 4), +g.date.slice(5, 7) - 1, +g.date.slice(8, 10), (m ? +m[1] : 12) - (+g.tz || 0), m ? +m[2] : 0);
}
const todayTime = t => new Date(t).toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' });
const todayDay = t => { const d = new Date(t), n = new Date(), dd = Math.round((new Date(d.toDateString()) - new Date(n.toDateString())) / 864e5);
  return dd === 0 ? 'Today' : dd === 1 ? 'Tomorrow' : dd === -1 ? 'Yesterday' : d.toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short' }); };
function todayGames() {
  const now = Date.now();
  const all = allPresets().filter(p => !p.game?.custom?.league && (SECTIONS[p.game?.sport || 'epl'] || isFootball(p.game?.sport))).map(p => ({ p, t: todayKick(p), F: typeof OFFICIAL === 'object' ? OFFICIAL[p.id] : null })).filter(x => !isNaN(x.t));
  // games from 3 h ago (still being played) up to the end of the next 36 h; if none, the next day that has games
  let list = all.filter(x => x.t > now - 4 * 3600e3 && x.t < now + 36 * 3600e3); // from 4 h ago, so a finished game stays a while with its final score
  if (!list.length) { const next = all.filter(x => x.t > now).sort((a, b) => a.t - b.t)[0]; if (next) list = all.filter(x => new Date(x.t).toDateString() === new Date(next.t).toDateString()); }
  return { list: list.sort((a, b) => a.t - b.t), all };
}
function todayPick(x) { // your settings' pick (mypicks.js) when there is one, else the official one
  const O = x.F?.proj ? x.F : null, M = typeof MY === 'object' && MY[x.p.id]?.proj && !(O && MY[x.p.id].late) ? MY[x.p.id] : null, F = M || O; if (!F) return null;
  const top = pickTop(F, M ? S.set.drawGap ?? 10 : 10), otop = O && pickTop(O, 10);
  const s = sitePick(x.p, { top, share: F.proj[top] }), t = s ? s.top : top; // NHL and NBA: the model leads, the decode decides the even games
  return { top: t, label: F.labels[t].replace(/ win$/, ''), share: s ? s.share : F.proj[top], site: s, gem: { top, share: F.proj[top] }, lean: F.lean, score: F.scorePick, scorer: F.scorer, F, mine: !!M,
    offLabel: M && O && otop !== top ? O.labels[otop].replace(/ win$/, '') : '' };
}
function todayLogo(sp, n, cls) { const u = teamLogo(sp, n); return u ? `<img class="${cls}" src="${u}" alt="" decoding="async" onerror="this.remove()">` : `<span class="${cls} td-mono">${esc((n || '?').slice(0, 1))}</span>`; }
