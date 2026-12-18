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
    sky: 'moon', num: 'hash', count: 'hash', jersey: 'hash', custom: 'hash', age: 'cake', bday: 'cake', lib: 'book', phrase: 'book', venue: 'book', echo: 'link', pmile: 'trophy', ahead: 'bolt' })[cat] || 'link';
};
const mmCut = (s, n) => { s = String(s); return s.length > n ? s.slice(0, n - 1).trimEnd() + '…' : s; };
const mmNick = s => { s = String(s); if (s.length <= 13) return s; const w = s.split(' '); return mmCut(w.length > 1 ? w[w.length - 1] : s, 13); };
// "Carolina Hurricanes (season) can move to 51 points" -> "Hurricanes 51 points"; venue splits keep a short tag
const mmRec = t => { const m = /^(.+?) \(([^)]+)\) can (?:\w+ )*?(?:to|on) (\d+) (.+)$/.exec(t); if (!m) return mmCut(t, 24);
  const v = { 'at home': ' (home)', 'on the road': ' (road)' }[m[2]] || (m[2] === 'season' ? '' : ` (${m[2]})`); return mmCut(`${mmNick(m[1])} ${m[3]} ${m[4]}${v}`, 30); };
const mmVar = (name, fb) => (getComputedStyle(document.documentElement).getPropertyValue(name) || '').trim() || fb;

function mindData(recN = 4, hitN = 3) {
  const peak = typeof isPeak === 'function' ? isPeak : () => false;
  return R.outs.map(o => {
    const x = R.outcomes[o];
    const recs = x.matches.map(m => {
      const hits = m.sc.hits.slice().sort((a, b) => (peak(o, b) - peak(o, a)) || (a.hop - b.hop) || ((b.wt || 0) - (a.wt || 0)));
      const pick = [], cats = new Set();
      for (const h of hits) { if (pick.length >= hitN) break; if (cats.has(h.cat) && hits.length > hitN && !peak(o, h)) continue; pick.push(h); cats.add(h.cat); }
      for (const h of hits) { if (pick.length >= hitN) break; if (!pick.includes(h)) pick.push(h); }
      return { m, hits: pick, all: hits, more: m.sc.hits.length - pick.length, peak: pick.some(h => peak(o, h)) };
    }).sort((a, b) => (b.peak - a.peak));
    return { o, x, recs: recs.slice(0, recN), total: recs.length };
  });
}

let mmIdx = {};
function mindSVG(opt = {}) {
  const fold = opt.fold || new Set(); mmIdx = {};
  const C = { ink: mmVar('--ink', '#e8ecf3'), ink2: mmVar('--ink-2', '#aab3c2'), ink3: mmVar('--ink-3', '#7d8798'), line: mmVar('--line', '#2a3140'), bg: mmVar('--bg-1', '#12161f'), bg2: mmVar('--bg-2', '#1a1f2b'),
    gold: '#f5c76b', oc: { home: mmVar('--home', '#38c6d9'), away: mmVar('--away', '#ff8a65'), draw: mmVar('--draw', '#c9ced8') } };
  const D = mindData(opt.more ? 8 : 4, opt.more ? 6 : 3).map(d => { mmIdx[d.o] = { d }; return fold.has(d.o) ? { ...d, recs: [], folded: true } : d; }), g = S.game;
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
      if (!d.recs.length) { recY.push(y); nodes += T(x2, y + 5, d.folded ? `${d.total} numbers folded` : 'Nothing connects yet', 'middle', `font-size="15" fill="${C.ink3}" data-k="${d.o}"`); links += `<path data-k="${d.o}" d="${curve(ox + dir * 40, y, x2 - dir * 80, y)}" stroke="${C.line}" stroke-width="1.5" fill="none" stroke-dasharray="4 5"/>`; y += RH; }
      d.recs.forEach((r, ri) => { const rk = `${d.o}.${ri}`; mmIdx[rk] = { d, r };
        const k = Math.max(1, r.hits.length), ry = y + (k - 1) * RH / 2, rc = r.peak ? C.gold : col; recY.push(ry);
        r.hits.forEach((h, i) => {
          const hk = `${rk}.${i}`; mmIdx[hk] = { d, r, h };
          const ly = y + i * RH, pk = typeof isPeak === 'function' && isPeak(d.o, h);
          const hc = pk ? C.gold : h.owner === 'home' ? C.oc.home : h.owner === 'away' ? C.oc.away : C.ink3;
          links += `<path data-k="${hk}" d="${curve(x2 + dir * 25, ry, x3 - dir * 18, ly)}" stroke="${hc}" stroke-width="${pk ? 2.6 : 1.5}" fill="none" ${h.hop ? `stroke-dasharray="${h.hop > 1 ? '1.5 4' : '5 4'}"` : ''} opacity="${pk ? 1 : .8}"/>`;
          const ck = h.key && CIPHERS[h.key] ? ` · ${CIPHERS[h.key].short}` : '';
          nodes += `<g class="mm-leaf" data-k="${hk}"><circle cx="${x3.toFixed(1)}" cy="${ly.toFixed(1)}" r="17" fill="${C.bg2}" stroke="${hc}" stroke-width="${pk ? 2.6 : 1.6}"/>${icon(mmIcon(h.cat), x3, ly, hc, 19)}
            ${T(x3 + dir * 26, ly - 1, mmCut(short(h.t), 34), out, `font-size="15" fill="${pk ? C.gold : C.ink}"${pk ? ' font-weight="700"' : ''}`)}
            ${T(x3 + dir * 26, ly + 16, `${GE.CATS[h.cat] || h.cat}${ck}${h.hop ? ` · via ${h.hop === 1 ? 'one link' : 'two links'}` : ''}${i === k - 1 && r.more > 0 ? ` · +${r.more} more` : ''}`, out, `font-size="12" fill="${C.ink3}"`)}
            <title>${esc(h.t)}${h.chain?.length ? ' → ' + esc(h.chain.join(' → ')) : ''}</title></g>`;
        });
        recL.push(oy => `<path data-k="${rk}" d="${curve(ox + dir * 40, oy, x2 - dir * 26, ry)}" stroke="${rc}" stroke-width="${r.peak ? 3.2 : 2.2}" fill="none" opacity="${r.peak ? 1 : .7}"/>`);
        nodes += `<g class="mm-rec" data-k="${rk}"><circle cx="${x2.toFixed(1)}" cy="${ry.toFixed(1)}" r="25" fill="${C.bg}" stroke="${rc}" stroke-width="${r.peak ? 3.2 : 2.2}"/>
          <text x="${x2.toFixed(1)}" y="${(ry + 6).toFixed(1)}" text-anchor="middle" font-size="${String(r.m.e.n).length > 3 ? 13 : 17}" font-weight="800" fill="${C.ink}">${r.m.e.n}</text>
          ${T(x2, ry + 42, mmRec(r.m.e.t), 'middle', `font-size="13" font-weight="600" fill="${rc}" ${halo(5)}`)}
          ${r.peak ? T(x2, ry - 33, '★ PEAK', 'middle', `font-size="13" font-weight="800" fill="${C.gold}" letter-spacing=".08em" ${halo(5)}`) : ''}
          <title>${esc(r.m.e.t)} (${r.m.sc.hits.length} links)</title></g>`;
        y += k * RH + GAP_R;
      });
      y += GAP_O - (d.recs.length ? GAP_R : 0);
      const oy = recY.reduce((a, b) => a + b, 0) / recY.length;
      links += recL.map(f => f(oy)).join('');
      links += `<path data-k="${d.o}" d="${curve(cx + dir * 62, cy, ox - dir * 40, oy)}" stroke="${col}" stroke-width="${(3 + d.x.proj * 10).toFixed(1)}" fill="none" opacity=".9"/>`;
      nodes += `<g class="mm-oc" data-k="${d.o}"><circle cx="${ox.toFixed(1)}" cy="${oy.toFixed(1)}" r="40" fill="${C.bg2}" stroke="${col}" stroke-width="3.5"${R.lean === d.o ? ' filter="url(#mmGlow)"' : ''}/>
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
  box.innerHTML = `<div class="mm-bar"><span class="muted small">The whole decode on one page: each result, its strongest record numbers, and what lands on them. Hover a node for the full text, or open Full screen to move, zoom and explore.</span>
    <span class="mm-acts"><button type="button" data-mm="full">Full screen</button><button type="button" data-mm="png">Save image</button></span></div><div class="mm-fig">${mindSVG()}</div>`;
  const svg = box.querySelector('.mm-fig svg'); if (svg && animOnce(svg, 'mm')) mmGrow(svg);
}
// the branches grow out from the match: trunks, then record numbers, then what lands on them
function mmGrow(svg) {
  const lay = k => (k.match(/\./g) || []).length, seen = [0, 0, 0], T0 = [100, 360, 660], GAP = [70, 24, 8], DUR = [300, 280, 260];
  const at = {};
  svg.querySelectorAll('.mm-links path[data-k]').forEach(p => {
    const k = p.dataset.k, l = Math.min(2, lay(k)), d = Math.min(T0[l] + seen[l]++ * GAP[l], T0[l] + 440);
    at[k] = d + DUR[l];
    if (!p.getAttribute('stroke-dasharray')) { p.setAttribute('pathLength', '1'); p.style.strokeDasharray = '1'; }
    p.classList.add(p.getAttribute('stroke-dasharray') ? 'mmg-f' : 'mmg-d'); p.style.setProperty('--d', d + 'ms'); p.style.setProperty('--t', DUR[l] + 'ms');
  });
  svg.querySelector('.mm-centre')?.classList.add('mmg-n');
  svg.querySelectorAll('.mm-nodes [data-k]').forEach(n => { n.classList.add('mmg-n'); n.style.setProperty('--d', ((at[n.dataset.k] ?? 600) - 120) + 'ms'); });
  svg.classList.add('mmg');
  setTimeout(() => { svg.classList.remove('mmg'); svg.querySelectorAll('.mmg-d').forEach(p => { p.removeAttribute('pathLength'); p.style.strokeDasharray = ''; }); }, 2000);
}

function saveMind(opt) {
  const svg = mindSVG(opt), img = new Image(), url = URL.createObjectURL(new Blob([svg], { type: 'image/svg+xml;charset=utf-8' }));
  img.onload = () => {
    const c = document.createElement('canvas'), k = 2; c.width = img.width * k; c.height = img.height * k;
    const x = c.getContext('2d'); x.scale(k, k); x.drawImage(img, 0, 0); URL.revokeObjectURL(url);
    c.toBlob(b => { const a = document.createElement('a'); a.href = URL.createObjectURL(b); a.download = `mind-map-${(S.game.home?.name || 'home')}-${(S.game.away?.name || 'away')}-${S.game.date || ''}`.toLowerCase().replace(/[^a-z0-9-]+/g, '-') + '.png'; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 2000); }, 'image/png');
  };
  img.onerror = () => { URL.revokeObjectURL(url); toast('Could not make the image'); };
  img.src = url;
}


/* ---------- full screen: drag to move, wheel or pinch to zoom, tap to focus, fold results ---------- */
const MMF = { el: null, vb: null, base: null, focus: null, fold: new Set(), more: false, ptr: new Map(), moved: 0, pinch: null };
const mmKeyRel = (k, f) => k === f || f.startsWith(k + '.') || k.startsWith(f + '.');
const mmHitLine = h => { const ck = h.key && CIPHERS[h.key] ? CIPHERS[h.key].short : ''; return `<li${typeof isPeak === 'function' && MMF.focusO && isPeak(MMF.focusO, h) ? ' class="pk"' : ''}><b>${esc(h.t)}</b>${h.chain?.length ? `<span class="ch">→ ${esc(h.chain.join(' → '))}</span>` : ''}<small>${esc(GE.CATS[h.cat] || h.cat)}${ck ? ' · ' + esc(ck) : ''}${h.hop ? ` · via ${h.hop === 1 ? 'one link' : 'two links'}` : ' · exact'}</small></li>`; };

function openMindFull() {
  if (MMF.el) return;
  const el = document.createElement('div'); el.className = 'mm-full'; el.setAttribute('role', 'dialog'); el.setAttribute('aria-label', 'Mind map, full screen');
  el.innerHTML = `<div class="mm-fbar"><b class="mm-ft">${esc(nm('home'))} vs ${esc(nm('away'))}</b>
    <span class="seg"><button type="button" data-mf="out" aria-label="Zoom out">−</button><button type="button" data-mf="fit">Fit</button><button type="button" data-mf="in" aria-label="Zoom in">+</button></span>
    <button type="button" data-mf="more" aria-pressed="false">More detail</button><button type="button" data-mf="unfold" hidden>Unfold all</button>
    <span class="mm-sp"></span><button type="button" data-mf="png">Save image</button><button type="button" class="pri" data-mf="close">Close</button></div>
    <div class="mm-stage"></div><aside class="mm-detail" hidden></aside>
    <div class="mm-hint">Drag to move · scroll or pinch to zoom · tap a node to focus · tap a result to fold or open its branch</div>`;
  document.body.appendChild(el); document.body.style.overflow = 'hidden'; MMF.el = el; MMF.focus = null;
  renderMindFull(true);
  const st = el.querySelector('.mm-stage');
  st.addEventListener('wheel', e => { e.preventDefault(); mmZoom(Math.exp(e.deltaY * 0.0015), e.clientX, e.clientY); }, { passive: false });
  st.addEventListener('pointerdown', e => { try { st.setPointerCapture(e.pointerId); } catch (_) {} MMF.ptr.set(e.pointerId, { x: e.clientX, y: e.clientY }); MMF.moved = 0; if (MMF.ptr.size === 2) { const [a, b] = [...MMF.ptr.values()]; MMF.pinch = Math.hypot(a.x - b.x, a.y - b.y); } });
  st.addEventListener('pointermove', e => {
    const p = MMF.ptr.get(e.pointerId); if (!p) return;
    if (MMF.ptr.size === 2) { const o = [...MMF.ptr.entries()].find(([id]) => id !== e.pointerId)[1], d = Math.hypot(e.clientX - o.x, e.clientY - o.y);
      if (MMF.pinch) mmZoom(MMF.pinch / d, (e.clientX + o.x) / 2, (e.clientY + o.y) / 2); MMF.pinch = d; MMF.moved += 10; }
    else { const k = MMF.vb.w / st.clientWidth; MMF.vb.x -= (e.clientX - p.x) * k; MMF.vb.y -= (e.clientY - p.y) * k; MMF.moved += Math.abs(e.clientX - p.x) + Math.abs(e.clientY - p.y); mmApply(); st.classList.toggle('drag', MMF.moved > 4); }
    p.x = e.clientX; p.y = e.clientY;
  });
  const up = e => { MMF.ptr.delete(e.pointerId); if (MMF.ptr.size < 2) MMF.pinch = null; st.classList.remove('drag'); };
  st.addEventListener('pointerup', up); st.addEventListener('pointercancel', up);
  st.addEventListener('click', e => {
    if (MMF.moved > 4) return; const n = e.target.closest('.mm-oc,.mm-rec,.mm-leaf,[data-k]');
    if (!n) { mmFocus(null, false); return; }
    const k = n.dataset.k; if (n.classList.contains('mm-oc') || !k.includes('.')) { if (MMF.focus === k) { mmToggleFold(k); return; } }
    mmFocus(k);
  });
  st.addEventListener('dblclick', e => { const n = e.target.closest('.mm-oc'); if (n) mmToggleFold(n.dataset.k); });
  el.addEventListener('click', e => {
    const b = e.target.closest('[data-mf]'); if (!b) return; const a = b.dataset.mf, r = st.getBoundingClientRect();
    if (a === 'close') closeMindFull(); else if (a === 'in') mmZoom(1 / 1.3, r.left + r.width / 2, r.top + r.height / 2); else if (a === 'out') mmZoom(1.3, r.left + r.width / 2, r.top + r.height / 2);
    else if (a === 'fit') { MMF.vb = { ...MMF.base }; mmApply(); } else if (a === 'png') saveMind({ fold: MMF.fold, more: MMF.more });
    else if (a === 'more') { MMF.more = !MMF.more; b.setAttribute('aria-pressed', MMF.more); MMF.focus = null; renderMindFull(true); }
    else if (a === 'unfold') { MMF.fold.clear(); renderMindFull(false); }
    else if (a === 'fold') mmToggleFold(b.dataset.o); else if (a === 'go') { if (b.dataset.k) mmFocus(b.dataset.k); else { mmFocus(null, false); MMF.vb = { ...MMF.base }; mmApply(); } }
  });
}
function renderMindFull(refit) {
  const st = MMF.el.querySelector('.mm-stage'); st.innerHTML = mindSVG({ fold: MMF.fold, more: MMF.more });
  const svg = st.querySelector('svg'), [, , W, H] = svg.getAttribute('viewBox').split(' ').map(Number);
  svg.removeAttribute('width'); svg.removeAttribute('height'); svg.setAttribute('preserveAspectRatio', 'xMidYMid meet');
  MMF.base = { x: 0, y: 0, w: W, h: H }; if (refit || !MMF.vb) MMF.vb = { ...MMF.base };
  MMF.el.querySelector('[data-mf="unfold"]').hidden = !MMF.fold.size;
  mmApply(); mmFocus(MMF.focus && mmIdx[MMF.focus] ? MMF.focus : null, false);
}
function mmApply() {
  const svg = MMF.el?.querySelector('.mm-stage svg'); if (!svg) return; const v = MMF.vb;
  svg.setAttribute('viewBox', `${v.x.toFixed(1)} ${v.y.toFixed(1)} ${v.w.toFixed(1)} ${v.h.toFixed(1)}`);
}
function mmZoom(f, px, py) {
  const st = MMF.el.querySelector('.mm-stage'), svg = st.querySelector('svg'), v = MMF.vb, w = Math.min(MMF.base.w * 2, Math.max(MMF.base.w / 8, v.w * f)); f = w / v.w;
  // keep the point under the cursor fixed (account for meet letterboxing)
  const r = svg.getBoundingClientRect(), s = Math.min(r.width / v.w, r.height / v.h), ox = (r.width - v.w * s) / 2, oy = (r.height - v.h * s) / 2;
  const gx = v.x + (px - r.left - ox) / s, gy = v.y + (py - r.top - oy) / s;
  MMF.vb = { x: gx - (gx - v.x) * f, y: gy - (gy - v.y) * f, w: v.w * f, h: v.h * f }; mmApply();
}
function mmToggleFold(o) { if (!mmIdx[o]) return; MMF.fold.has(o) ? MMF.fold.delete(o) : MMF.fold.add(o); MMF.focus = o; renderMindFull(false); }
function mmFocus(k, centre) {
  MMF.focus = k; const st = MMF.el.querySelector('.mm-stage'), det = MMF.el.querySelector('.mm-detail');
  st.querySelectorAll('[data-k]').forEach(n => n.classList.toggle('dim', !!k && !mmKeyRel(n.dataset.k, k)));
  st.querySelectorAll('.mm-sel').forEach(n => n.classList.remove('mm-sel'));
  if (!k || !mmIdx[k]) { det.hidden = true; return; }
  st.querySelector(`g[data-k="${k}"]`)?.classList.add('mm-sel');
  const { d, r, h } = mmIdx[k]; MMF.focusO = d.o; const col = OC[d.o];
  let html = `<button type="button" class="mm-x" data-mf="go" data-k="" aria-label="Clear focus">×</button>`;
  if (h) html += `<div class="mm-kind">Source</div><h3>${esc(h.t)}</h3>${h.chain?.length ? `<p class="ch">→ ${esc(h.chain.join(' → '))}</p>` : ''}
      <p class="muted small">${esc(GE.CATS[h.cat] || h.cat)}${h.key && CIPHERS[h.key] ? ' · ' + esc(CIPHERS[h.key].name || CIPHERS[h.key].short) : ''} · ${h.hop ? `via ${h.hop === 1 ? 'one link' : 'two links'}` : 'exact'}${h.owner && h.owner !== 'neutral' ? ` · ${esc(nm(h.owner))}` : ''}</p>
      ${typeof isPeak === 'function' && isPeak(d.o, h) ? '<p class="pkline">★ Peak link</p>' : ''}
      <p class="small">Lands on <b>${r.m.e.n}</b>: ${esc(r.m.e.t)}</p><button type="button" data-mf="go" data-k="${k.split('.').slice(0, 2).join('.')}">See all for ${r.m.e.n}</button>`;
  else if (r) html += `<div class="mm-kind">Record number</div><h3><span class="mm-n" style="border-color:${r.peak ? '#f5c76b' : col}">${r.m.e.n}</span>${esc(r.m.e.t)}</h3>
      <p class="muted small">${r.all.length} link${r.all.length > 1 ? 's' : ''} land here · points to <b style="color:${col}">${esc(d.x.label)}</b></p><ul class="mm-hits">${r.all.map(mmHitLine).join('')}</ul>`;
  else html += `<div class="mm-kind">Result</div><h3 style="color:${col}">${esc(d.x.label)}</h3>
      <p class="small"><b>${pc(d.x.proj)}</b> of the decode · beats <b>${pc(d.x.pct)}</b> of random${R.lean === d.o ? ' · <b>the pick</b>' : ''}</p>
      <button type="button" data-mf="fold" data-o="${d.o}">${MMF.fold.has(d.o) ? 'Open this branch' : 'Fold this branch'}</button>
      <div class="mm-kind" style="margin-top:14px">All its record numbers (${d.total})</div>
      <ul class="mm-recs">${R.outcomes[d.o].matches.map(m => `<li><span class="mm-n" style="border-color:${col}">${m.e.n}</span>${esc(m.e.t)} <small>${m.sc.hits.length} links</small></li>`).join('') || '<li class="muted">Nothing connects yet</li>'}</ul>`;
  det.innerHTML = html; det.hidden = false; det.scrollTop = 0;
  if (centre !== false) mmZoomTo(k);
}
// glide the camera onto a node and everything tied to it
function mmZoomTo(k) {
  const st = MMF.el.querySelector('.mm-stage'); let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
  st.querySelectorAll('g[data-k]').forEach(n => { if (!mmKeyRel(n.dataset.k, k)) return; const b = n.getBBox(); x0 = Math.min(x0, b.x); y0 = Math.min(y0, b.y); x1 = Math.max(x1, b.x + b.width); y1 = Math.max(y1, b.y + b.height); });
  if (!isFinite(x0)) return;
  const pad = 60, r = st.getBoundingClientRect(), asp = r.width / Math.max(1, r.height);
  let w = Math.max(x1 - x0 + pad * 2, MMF.base.w / 6), h = Math.max(y1 - y0 + pad * 2, w / asp); w = Math.max(w, h * asp);
  const to = { x: (x0 + x1) / 2 - w / 2, y: (y0 + y1) / 2 - h / 2, w, h }, from = { ...MMF.vb }, t0 = performance.now(), dur = matchMedia('(prefers-reduced-motion: reduce)').matches ? 0 : 420;
  const step = t => { const p = dur ? Math.min(1, (t - t0) / dur) : 1, e = 1 - Math.pow(1 - p, 3); MMF.vb = Object.fromEntries(Object.keys(to).map(q => [q, from[q] + (to[q] - from[q]) * e])); mmApply(); if (p < 1) requestAnimationFrame(step); };
  requestAnimationFrame(step);
}
function closeMindFull() { if (!MMF.el) return; MMF.el.remove(); MMF.el = null; MMF.ptr.clear(); document.body.style.overflow = ''; }

document.addEventListener('click', e => {
  if (e.target.closest('[data-mm="png"]')) saveMind();
  else if (e.target.closest('[data-mm="full"]') || e.target.closest('#mindBox .mm-fig')) { MMF.fold = new Set(); MMF.more = false; openMindFull(); }
});
document.addEventListener('keydown', e => {
  if (!MMF.el) return;
  if (e.key === 'Escape') { e.stopPropagation(); if (MMF.focus) { mmFocus(null, false); MMF.vb = { ...MMF.base }; mmApply(); } else closeMindFull(); }
  else if (e.key === '+' || e.key === '=') mmZoom(1 / 1.3, innerWidth / 2, innerHeight / 2);
  else if (e.key === '-') mmZoom(1.3, innerWidth / 2, innerHeight / 2);
  else if (e.key === '0') { MMF.vb = { ...MMF.base }; mmApply(); }
}, true);
