/* ---------- Mind map: the whole decode as one picture ----------
   Centre = the match. Then each result (sized by its share), its strongest record numbers,
   and the sources that land on each number, with an icon for the kind
   of source. Peak links are gold. "Save image" downloads it as a PNG. Display only. */

// 24x24 line icons (stroke paths)
const MM_ICONS = {
  team: 'M12 3l7 3v5c0 5-3.5 8-7 10-3.5-2-7-5-7-10V6z',
  name: 'M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM4 21c0-4 3.6-7 8-7s8 3 8 7',
  date: 'M4 6h16v14H4zM4 10h16M8 3v4M16 3v4',
  clock: 'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zM12 7v5l3 2',
  star: 'M12 3l2.7 5.6 6.1.9-4.4 4.3 1 6.1L12 17l-5.4 2.9 1-6.1L3.2 9.5l6.1-.9z',
  moon: 'M20 14.5A8 8 0 1 1 9.5 4a6.5 6.5 0 0 0 10.5 10.5z',
  hash: 'M5 9h14M5 15h14M10 4L8 20M16 4l-2 16',
  book: 'M4 5a2 2 0 0 1 2-2h13v16H6a2 2 0 0 0-2 2zM4 19V5',
  cake: 'M4 20h16v-7H4zM4 16c2.7 0 2.7-1.5 5.3-1.5S12 16 14.7 16s2.6-1.5 5.3-1.5M12 13V9M12 6v.5',
  trophy: 'M8 4h8v5a4 4 0 0 1-8 0zM8 6H5a3 3 0 0 0 3 4M16 6h3a3 3 0 0 1-3 4M12 13v4M8 20h8',
  link: 'M10 14a4 4 0 0 0 5.7 0l3-3a4 4 0 0 0-5.7-5.7l-1 1M14 10a4 4 0 0 0-5.7 0l-3 3a4 4 0 0 0 5.7 5.7l1-1',
  bolt: 'M13 2L4 14h7l-1 8 9-12h-7z'
};
const mmIcon = cat => {
  if (!cat) return 'link';
  if (cat.startsWith('ev_')) return 'star';
  return ({ team: 'team', club: 'team', name: 'name', datec: 'date', doy: 'date', season: 'date', ann: 'date', teamdate: 'clock', drought: 'clock', chain: 'clock',
    sky: 'moon', num: 'hash', count: 'hash', jersey: 'hash', custom: 'hash', age: 'cake', bday: 'cake', lib: 'book', phrase: 'book', echo: 'link', pmile: 'trophy', ahead: 'bolt' })[cat] || 'link';
};
const mmCut = (s, n) => { s = String(s); return s.length > n ? s.slice(0, n - 1).trimEnd() + '…' : s; };
const mmNick = s => { s = String(s); if (s.length <= 13) return s; const w = s.split(' '); return mmCut(w.length > 1 ? w[w.length - 1] : s, 13); };
// "Carolina Hurricanes (season) can move to 51 points" -> "Hurricanes 51 points"; venue splits keep a short tag
const mmRec = t => { const m = /^(.+?) \(([^)]+)\) can (?:\w+ )*?(?:to|on) (\d+) (.+)$/.exec(t); if (!m) return mmCut(t, 24);
  const v = { 'at home': ' (home)', 'on the road': ' (road)' }[m[2]] || (m[2] === 'season' ? '' : ` (${m[2]})`); return mmCut(`${mmNick(m[1])} ${m[3]} ${m[4]}${v}`, 30); };
const mmVar = (name, fb) => (getComputedStyle(document.documentElement).getPropertyValue(name) || '').trim() || fb;

function mindData() {
  const peak = typeof isPeak === 'function' ? isPeak : () => false;
  return R.outs.map(o => {
    const x = R.outcomes[o];
    const recs = x.matches.map(m => {
      const hits = m.sc.hits.slice().sort((a, b) => (peak(o, b) - peak(o, a)) || (a.hop - b.hop) || ((b.wt || 0) - (a.wt || 0)));
      const pick = [], cats = new Set();
      for (const h of hits) { if (pick.length >= 3) break; if (cats.has(h.cat) && hits.length > 3 && !peak(o, h)) continue; pick.push(h); cats.add(h.cat); }
      for (const h of hits) { if (pick.length >= 3) break; if (!pick.includes(h)) pick.push(h); }
      return { m, hits: pick, more: m.sc.hits.length - pick.length, peak: pick.some(h => peak(o, h)) };
    }).sort((a, b) => (b.peak - a.peak)).slice(0, 4);
    return { o, x, recs };
  });
}

function mindSVG() {
  const C = { ink: mmVar('--ink', '#e8ecf3'), ink2: mmVar('--ink-2', '#aab3c2'), ink3: mmVar('--ink-3', '#7d8798'), line: mmVar('--line', '#2a3140'), bg: mmVar('--bg-1', '#12161f'), bg2: mmVar('--bg-2', '#1a1f2b'),
    gold: '#f5c76b', oc: { home: mmVar('--home', '#38c6d9'), away: mmVar('--away', '#ff8a65'), draw: mmVar('--draw', '#c9ced8') } };
  const D = mindData(), g = S.game;
  // two-sided tree: home branches left, away right, a draw joins the lighter side
  const rows = d => Math.max(1, d.recs.reduce((t, r) => t + Math.max(1, r.hits.length), 0));
  const side = { L: [], R: [] }, load = { L: 0, R: 0 };
  for (const d of D) { const s = d.o === 'home' ? 'L' : d.o === 'away' ? 'R' : (load.L <= load.R ? 'L' : 'R'); side[s].push(d); load[s] += rows(d) + 1; }
  const RH = 46, GAP_R = 18, GAP_O = 40, TOP = 120, X1 = 190, X2 = 370, X3 = 530, W = 1720;
  const sideH = s => side[s].reduce((t, d) => t + rows(d) * RH + Math.max(0, d.recs.length - 1) * GAP_R, 0) + Math.max(0, side[s].length - 1) * GAP_O;
  const bodyH = Math.max(sideH('L'), sideH('R'), 300), H = TOP + bodyH + 130, cx = W / 2, cy = TOP + bodyH / 2;
  const curve = (x1, y1, x2, y2) => { const mx = (x1 + x2) / 2; return `M${x1.toFixed(1)},${y1.toFixed(1)} C${mx.toFixed(1)},${y1.toFixed(1)} ${mx.toFixed(1)},${y2.toFixed(1)} ${x2.toFixed(1)},${y2.toFixed(1)}`; };
  const icon = (k, x, y, col, s = 16) => `<g transform="translate(${(x - s / 2).toFixed(1)},${(y - s / 2).toFixed(1)}) scale(${s / 24})"><path d="${MM_ICONS[k]}" fill="none" stroke="${col}" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></g>`;
  const T = (x, y, t, anchor, opts = '') => `<text x="${x.toFixed(1)}" y="${y.toFixed(1)}" text-anchor="${anchor}" ${opts}>${esc(t)}</text>`;
  const halo = w => `paint-order="stroke" stroke="${C.bg}" stroke-width="${w}"`;
  let links = '', nodes = '';
  for (const s of ['L', 'R']) {
    const dir = s === 'L' ? -1 : 1, out = dir > 0 ? 'start' : 'end';
    let y = cy - sideH(s) / 2 + RH / 2;
    for (const d of side[s]) {
      const col = C.oc[d.o] || C.ink2, share = (d.x.proj * 100).toFixed(0), recY = [], recL = [];
      const ox = cx + dir * X1, x2 = cx + dir * X2, x3 = cx + dir * X3, y0 = y;
      if (!d.recs.length) { recY.push(y); nodes += T(x2, y + 5, 'Nothing connects yet', 'middle', `font-size="15" fill="${C.ink3}"`); links += `<path d="${curve(ox + dir * 40, y, x2 - dir * 80, y)}" stroke="${C.line}" stroke-width="1.5" fill="none" stroke-dasharray="4 5"/>`; y += RH; }
      for (const r of d.recs) {
        const k = Math.max(1, r.hits.length), ry = y + (k - 1) * RH / 2, rc = r.peak ? C.gold : col; recY.push(ry);
        r.hits.forEach((h, i) => {
          const ly = y + i * RH, pk = typeof isPeak === 'function' && isPeak(d.o, h);
          const hc = pk ? C.gold : h.owner === 'home' ? C.oc.home : h.owner === 'away' ? C.oc.away : C.ink3;
          links += `<path d="${curve(x2 + dir * 25, ry, x3 - dir * 18, ly)}" stroke="${hc}" stroke-width="${pk ? 2.6 : 1.5}" fill="none" ${h.hop ? `stroke-dasharray="${h.hop > 1 ? '1.5 4' : '5 4'}"` : ''} opacity="${pk ? 1 : .8}"/>`;
          const ck = h.key && CIPHERS[h.key] ? ` · ${CIPHERS[h.key].short}` : '';
          nodes += `<g class="mm-leaf"><circle cx="${x3.toFixed(1)}" cy="${ly.toFixed(1)}" r="17" fill="${C.bg2}" stroke="${hc}" stroke-width="${pk ? 2.6 : 1.6}"/>${icon(mmIcon(h.cat), x3, ly, hc, 19)}
            ${T(x3 + dir * 26, ly - 1, mmCut(short(h.t), 34), out, `font-size="15" fill="${pk ? C.gold : C.ink}"${pk ? ' font-weight="700"' : ''}`)}
            ${T(x3 + dir * 26, ly + 16, `${GE.CATS[h.cat] || h.cat}${ck}${h.hop ? ` · via ${h.hop === 1 ? 'one link' : 'two links'}` : ''}${i === k - 1 && r.more > 0 ? ` · +${r.more} more` : ''}`, out, `font-size="12" fill="${C.ink3}"`)}
            <title>${esc(h.t)}${h.chain?.length ? ' → ' + esc(h.chain.join(' → ')) : ''}</title></g>`;
        });
        recL.push(oy => `<path d="${curve(ox + dir * 40, oy, x2 - dir * 26, ry)}" stroke="${rc}" stroke-width="${r.peak ? 3.2 : 2.2}" fill="none" opacity="${r.peak ? 1 : .7}"/>`);
        nodes += `<g class="mm-rec"><circle cx="${x2.toFixed(1)}" cy="${ry.toFixed(1)}" r="25" fill="${C.bg}" stroke="${rc}" stroke-width="${r.peak ? 3.2 : 2.2}"/>
          <text x="${x2.toFixed(1)}" y="${(ry + 6).toFixed(1)}" text-anchor="middle" font-size="${String(r.m.e.n).length > 3 ? 13 : 17}" font-weight="800" fill="${C.ink}">${r.m.e.n}</text>
          ${T(x2, ry + 42, mmRec(r.m.e.t), 'middle', `font-size="13" font-weight="600" fill="${rc}" ${halo(5)}`)}
          ${r.peak ? T(x2, ry - 33, '★ PEAK', 'middle', `font-size="13" font-weight="800" fill="${C.gold}" letter-spacing=".08em" ${halo(5)}`) : ''}
          <title>${esc(r.m.e.t)} (${r.m.sc.hits.length} links)</title></g>`;
        y += k * RH + GAP_R;
      }
      y += GAP_O - (d.recs.length ? GAP_R : 0);
      const oy = recY.reduce((a, b) => a + b, 0) / recY.length;
      links += recL.map(f => f(oy)).join('');
      links += `<path d="${curve(cx + dir * 62, cy, ox - dir * 40, oy)}" stroke="${col}" stroke-width="${(3 + d.x.proj * 10).toFixed(1)}" fill="none" opacity=".9"/>`;
      nodes += `<g class="mm-oc"><circle cx="${ox.toFixed(1)}" cy="${oy.toFixed(1)}" r="40" fill="${C.bg2}" stroke="${col}" stroke-width="3.5"${R.lean === d.o ? ' filter="url(#mmGlow)"' : ''}/>
        <text x="${ox.toFixed(1)}" y="${(oy + 7).toFixed(1)}" text-anchor="middle" font-size="21" font-weight="800" fill="${col}">${share}%</text>
        ${T(ox, oy + 62, d.x.label, 'middle', `font-size="17" font-weight="800" fill="${col}" ${halo(6)}`)}
        ${T(ox, oy + 80, `beats ${pc(d.x.pct)} of random${R.lean === d.o ? ' · PICK' : ''}`, 'middle', `font-size="13" fill="${C.ink3}" ${halo(5)}`)}
        <title>${esc(d.x.label)}: ${share}% of the decode</title></g>`;
    }
  }
  const date = (() => { const t = new Date(String(g.date).slice(0, 10) + 'T12:00:00Z'); return isNaN(t) ? (g.date || '') : t.toUTCString().slice(0, 16); })();
  const centre = `<g class="mm-centre"><circle cx="${cx}" cy="${cy}" r="62" fill="${C.bg2}" stroke="${C.ink3}" stroke-width="2"/>
    <circle cx="${cx}" cy="${cy}" r="70" fill="none" stroke="${C.line}" stroke-dasharray="2 6"/>
    <text x="${cx}" y="${cy - 14}" text-anchor="middle" font-size="16" font-weight="800" fill="${C.oc.home}">${esc(mmNick(nm('home')))}</text>
    <text x="${cx}" y="${cy + 5}" text-anchor="middle" font-size="12" fill="${C.ink3}">vs</text>
    <text x="${cx}" y="${cy + 24}" text-anchor="middle" font-size="16" font-weight="800" fill="${C.oc.away}">${esc(mmNick(nm('away')))}</text></g>`;
  const leg = [['team', 'Teams'], ['name', 'Names'], ['date', 'Dates'], ['clock', 'Spans'], ['star', 'Events'], ['hash', 'Numbers'], ['moon', 'Sky'], ['book', 'Phrases'], ['cake', 'Ages & birthdays'], ['trophy', 'Milestones']];
  const legend = leg.map(([k, t], i) => `<g transform="translate(${40 + i * 128},${H - 30})">${icon(k, 8, 0, C.ink2, 16)}<text x="22" y="5" font-size="13" fill="${C.ink2}">${esc(t)}</text></g>`).join('') +
    `<g transform="translate(40,${H - 62})"><circle cx="8" cy="0" r="6" fill="none" stroke="${C.gold}" stroke-width="2.5"/><text x="22" y="5" font-size="13" fill="${C.gold}" font-weight="700">Peak link</text>
     <line x1="120" y1="0" x2="150" y2="0" stroke="${C.ink3}" stroke-width="1.5"/><text x="158" y="5" font-size="13" fill="${C.ink2}">exact</text>
     <line x1="210" y1="0" x2="240" y2="0" stroke="${C.ink3}" stroke-width="1.5" stroke-dasharray="5 4"/><text x="248" y="5" font-size="13" fill="${C.ink2}">one link</text>
     <line x1="316" y1="0" x2="346" y2="0" stroke="${C.ink3}" stroke-width="1.5" stroke-dasharray="1.5 4"/><text x="354" y="5" font-size="13" fill="${C.ink2}">two links</text>
     <circle cx="452" cy="0" r="5" fill="${C.oc.home}"/><text x="463" y="5" font-size="13" fill="${C.ink2}">${esc(nm('home'))}</text>
     <circle cx="${472 + nm('home').length * 7.5}" cy="0" r="5" fill="${C.oc.away}"/><text x="${483 + nm('home').length * 7.5}" y="5" font-size="13" fill="${C.ink2}">${esc(nm('away'))}</text></g>`;
  const head = `<text x="40" y="54" font-size="28" font-weight="800" fill="${C.ink}">${esc(nm('home'))} vs ${esc(nm('away'))}</text>
    <text x="40" y="82" font-size="15" fill="${C.ink3}">${esc(date)} · decode mind map${R.scorePick ? ` · score ${esc(R.scorePick.label)}` : ''} · Gematria Picks</text>`;
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" font-family="Inter, system-ui, sans-serif" role="img" aria-label="Mind map of the decode">
    <defs><filter id="mmGlow" x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation="5" result="b"/><feMerge><feMergeNode in="b"/><feMergeNode in="SourceGraphic"/></feMerge></filter></defs>
    <rect width="${W}" height="${H}" fill="${C.bg}"/>${head}
    <g class="mm-links">${links}</g>${centre}<g class="mm-nodes">${nodes}</g>${legend}</svg>`;
}

function drawMind() {
  const box = $('mindBox'); if (!box || !R) return;
  box.innerHTML = `<div class="mm-bar"><span class="muted small">The whole decode on one page: each result, its strongest record numbers, and what lands on them. Hover a node for the full text.</span>
    <button type="button" data-mm="png">Save image</button></div><div class="mm-fig">${mindSVG()}</div>`;
}

function saveMind() {
  const svg = mindSVG(), img = new Image(), url = URL.createObjectURL(new Blob([svg], { type: 'image/svg+xml;charset=utf-8' }));
  img.onload = () => {
    const c = document.createElement('canvas'), k = 2; c.width = img.width * k; c.height = img.height * k;
    const x = c.getContext('2d'); x.scale(k, k); x.drawImage(img, 0, 0); URL.revokeObjectURL(url);
    c.toBlob(b => { const a = document.createElement('a'); a.href = URL.createObjectURL(b); a.download = `mind-map-${(S.game.home?.name || 'home')}-${(S.game.away?.name || 'away')}-${S.game.date || ''}`.toLowerCase().replace(/[^a-z0-9-]+/g, '-') + '.png'; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 2000); }, 'image/png');
  };
  img.onerror = () => { URL.revokeObjectURL(url); toast('Could not make the image'); };
  img.src = url;
}

document.addEventListener('click', e => { if (e.target.closest('[data-mm="png"]')) saveMind(); });
