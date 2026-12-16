/* ---------- "Analyzing" sequence: scan → ciphers → linking → verdict, drawn on one canvas from the real decode ---------- */
// plays once per browser session when a match first shows, again whenever a match is loaded, and on "Replay"
let fxWant = (() => { try { return !sessionStorage.getItem('gpFxSeen') && !motionOff(); } catch (e) { return false; } })();
let FX = null;

const FX_SPEED = 3.15;
const FXT = { scan: [450, 4275], ciph: [4125, 8200], link: [8050, 12025], verd: [11875, 14675], end: 15125 }; // at FX_SPEED 3.15 the whole run lasts about 5.5 s from open to close
const fxClamp = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x));
const fxEase = x => 1 - Math.pow(1 - fxClamp(x), 3);
const fxInOut = x => { x = fxClamp(x); return x < .5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2; };
const fxU = (t, [a, b]) => fxClamp((t - a) / (b - a));
const fxAlpha = (t, [a, b], fade = 320) => fxClamp((t - a) / fade) * fxClamp((b - t) / fade);
function fxRng(seed) { let s = seed >>> 0; return () => { s = (s + 0x6D2B79F5) >>> 0; let x = Math.imul(s ^ (s >>> 15), 1 | s); x ^= x + Math.imul(x ^ (x >>> 7), 61 | x); return ((x ^ (x >>> 14)) >>> 0) / 4294967296; }; }

// everything the animation shows comes from the decode that is on screen
function fxData() {
  const g = S.game, rnd = fxRng([...(nm('home') + nm('away') + g.date)].reduce((h, c) => Math.imul(h ^ c.charCodeAt(0), 16777619), 2166136261));
  const nick = n => { const w = String(n).trim().split(/\s+/); return w.length > 1 && /^(city|united|fc|town|albion|rovers|wanderers|county|athletic|hotspur|forest|palace)$/i.test(w[w.length - 1]) ? w[0] : w[w.length - 1]; };
  const outs = R.outs.slice(), lbl = { home: nick(nm('home')), away: nick(nm('away')), draw: 'Draw' };
  const finds = (R.findings || []).filter(f => Number.isInteger(f.n) && f.n > 0);
  const keyNums = [...new Set(finds.map(f => f.n))].slice(0, 6);
  const tagOf = n => { const b = R.base.find(b => b.n === n && /^(datec|doy|num|sky)$/.test(b.cat)); const q = b && /"([^"]{2,16})"/.exec(b.t); return q ? q[1] : b && b.cat === 'doy' ? `day ${R.doy}` : ''; };
  const pool = [...new Set(R.base.map(b => b.n).filter(n => Number.isInteger(n) && n >= 10 && n < 1000))];
  for (let i = pool.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [pool[i], pool[j]] = [pool[j], pool[i]]; }
  // scan field: numbers spread over the disc; the key ones are placed apart so each lock reads clearly
  const blips = pool.filter(n => !keyNums.includes(n)).slice(0, 46).map(n => ({ n, a: rnd() * 360, r: .16 + rnd() * .74 }));
  const locks = keyNums.slice(0, 3).map((n, i) => ({ n, a: 50 + i * 118 + rnd() * 30, r: .46 + rnd() * .2, tag: tagOf(n) }));
  // ciphers: the scorer pick's name (or the home team) through the four standard ciphers
  let who = (R.scorerPick?.name || nm('home')).toUpperCase(); if (who.length > 15) who = who.split(/\s+/).pop();
  const ciphers = ['ord', 'red', 'rev', 'rred'].filter(k => CIPHERS[k]).map(k => ({ k, short: CIPHERS[k].short, v: gem(who, k) }));
  const redOf = ch => { const i = ch.charCodeAt(0) - 65; return i >= 0 && i < 26 ? CIPHERS.red.v(i) : ''; };
  const dateNums = [...new Set(R.base.filter(b => (b.cat === 'num' && /date numerology/.test(b.t) && !/in words/.test(b.t)) || b.cat === 'doy').map(b => b.n))].filter(n => n > 0 && n < 1000);
  const cv = new Set(ciphers.map(c => c.v));
  let chips = [...new Set([...dateNums.slice(0, 10), ...keyNums.slice(0, 3)])].slice(0, 13);
  const goldSet = new Set(chips.filter(n => keyNums.includes(n) || cv.has(n)));
  chips = chips.map((n, i) => ({ n, gold: goldSet.has(n), a: i * 360 / chips.length }));
  // constellation: each result's matched numbers become nodes around its hub
  const hubPos = { home: [-.44, .02], away: [.44, .02], draw: [0, -.42] };
  const nodes = [], hubs = outs.map(o => ({ o, x: hubPos[o][0], y: hubPos[o][1], label: lbl[o], p: R.outcomes[o].proj }));
  for (const h of hubs) {
    const ms = R.outcomes[h.o].matches || [], k = Math.max(9, Math.min(16, ms.length || 9)), peaks = new Set(finds.filter(f => f.o === h.o).map(f => f.n).slice(0, 2)), used = new Set();
    for (let i = 0; i < k; i++) {
      const n = ms[i] ? ms[i].e.n : pool[(i * 7 + nodes.length) % Math.max(1, pool.length)] || i + 10;
      let tx, ty, tries = 0;
      do { const a = rnd() * Math.PI * 2, d = .15 + rnd() * .22; tx = h.x + Math.cos(a) * d; ty = h.y + Math.sin(a) * d; } while ((Math.hypot(tx, ty) > .7 || (h.o !== 'draw' && Math.abs(tx) < .05)) && ++tries < 20);
      const sa = rnd() * Math.PI * 2;
      const peak = peaks.has(n) && !used.has(n); if (peak) used.add(n);
      nodes.push({ o: h.o, n, tx, ty, sx: Math.cos(sa) * .96, sy: Math.sin(sa) * .96, at: .04 + (i / k) * .5 + rnd() * .06, peak });
    }
  }
  const edges = [];
  for (const h of hubs) {
    const mine = nodes.filter(nd => nd.o === h.o);
    mine.forEach((nd, i) => { mine.map((q, j) => [j, Math.hypot(q.tx - nd.tx, q.ty - nd.ty)]).filter(([j]) => j !== i).sort((a, b) => a[1] - b[1]).slice(0, 2).forEach(([j]) => { if (j > i) edges.push([nd, mine[j]]); }); });
    mine.filter((_, i) => i % 3 === 0).forEach(nd => edges.push([nd, { tx: h.x, ty: h.y, at: 0, hub: true }]));
  }
  const pick = R.lean ? R.outcomes[R.lean] : null;
  return { title: `${nm('home')} vs ${nm('away')}`, outs, blips, locks, who, ciphers, redOf, chips, hubs, nodes, edges, lean: R.lean,
    pickLabel: pick ? pick.label : 'No clear lean', pickPct: pick ? pick.proj : null, home: R.outcomes.home?.proj || 0, away: R.outcomes.away?.proj || 0, bars: Array.from({ length: 120 }, () => rnd()) };
}

function fxColors() {
  const cs = getComputedStyle(document.documentElement), v = k => cs.getPropertyValue(k).trim();
  const light = cs.colorScheme === 'light' || v('--bg-0').toUpperCase() === '#F4F4F8';
  return { home: v('--home'), away: v('--away'), draw: v('--draw'), acc: v('--accent'), acc2: v('--accent-2'), ink: v('--ink'), ink2: v('--ink-2'), ink3: v('--ink-3'),
    line: v('--line'), line2: v('--line-2'), bg0: v('--bg-0'), bg1: v('--bg-1'), bg2: v('--bg-2'), gold: light ? v('--warn') : '#F5C76B', glow: light ? 0 : 1 };
}

function playAnalyzing() {
  if (FX || !R || !R.outs?.length || !S.game.home.name) return;
  try { sessionStorage.setItem('gpFxSeen', '1'); } catch (e) {}
  const D = fxData(), el = document.createElement('div');
  el.className = 'fx'; el.setAttribute('role', 'dialog'); el.setAttribute('aria-modal', 'true'); el.setAttribute('aria-label', 'Analyzing the decode');
  el.innerHTML = `<div class="fx-in"><div class="fx-top">${esc(D.title)}</div><canvas class="fx-cv" aria-hidden="true"></canvas>
    <div class="fx-steps">${['Scan', 'Ciphers', 'Linking'].map((s, i) => `<span data-i="${i}">${s}</span>`).join('')}</div></div><button class="fx-skip" type="button">Skip</button>`;
  document.body.appendChild(el);
  const cv = el.querySelector('canvas'), ctx = cv.getContext('2d'), steps = [...el.querySelectorAll('.fx-steps span')];
  let C = fxColors(), size = 0, dpr = 1, raf = 0, t0 = 0, done = false;
  const fit = () => { size = Math.max(260, Math.min(innerWidth - 24, innerHeight - 150, 760)); dpr = Math.min(2, devicePixelRatio || 1); cv.width = cv.height = Math.round(size * dpr); cv.style.width = cv.style.height = size + 'px'; };
  const close = () => { if (done) return; done = true; el.classList.add('out'); try { if (view !== 'prediction') { location.hash = '#prediction'; scrollTo(0, 0); } } catch (e) {} removeEventListener('resize', fit); removeEventListener('keydown', onKey, true); setTimeout(() => { cancelAnimationFrame(raf); el.remove(); FX = null; document.querySelector('#saveBtn, main')?.focus?.({ preventScroll: true }); }, 380); };
  const onKey = e => { if (e.key === 'Escape' || e.key === 'Enter' || e.key === ' ') { e.preventDefault(); close(); } };
  el.addEventListener('click', close); addEventListener('resize', fit); addEventListener('keydown', onKey, true);
  fit(); FX = { close };
  requestAnimationFrame(() => el.classList.add('on'));
  el.querySelector('.fx-skip').focus({ preventScroll: true });
  const frame = now => {
    if (!t0) t0 = now;
    const t = (now - t0) * FX_SPEED; // the whole run lasts about 5.5 s from open to close; the verdict holds about 0.9 s
    draw(t);
    const si = t < FXT.ciph[0] + 150 ? 0 : t < FXT.link[0] + 150 ? 1 : 2;
    steps.forEach((s, i) => { s.classList.toggle('on', i === si && t < FXT.verd[0]); s.classList.toggle('done', i < si || t >= FXT.verd[0]); });
    if (t >= FXT.verd[1] && !done) close();
    if (!done || t < FXT.end) raf = requestAnimationFrame(frame);
  };
  document.fonts?.ready ? document.fonts.ready.then(() => { raf = requestAnimationFrame(frame); }) : (raf = requestAnimationFrame(frame));

  // ---- drawing helpers (angles in degrees, 0 at the top, clockwise) ----
  function draw(t) {
    const s = size, c = s / 2, R0 = s * .405;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0); ctx.clearRect(0, 0, s, s);
    const P = (r, a) => [c + r * Math.sin(a * Math.PI / 180), c - r * Math.cos(a * Math.PI / 180)];
    const rad = a => (a - 90) * Math.PI / 180;
    const font = (px, w = 500, mono = true) => { ctx.font = `${w} ${px}px ${mono ? '"Martian Mono",ui-monospace,monospace' : '"Instrument Sans",system-ui,sans-serif'}`; };
    const text = (str, x, y, col, px, w, mono = true, align = 'center', alpha = 1) => { ctx.globalAlpha = alpha; font(px, w, mono); ctx.fillStyle = col; ctx.textAlign = align; ctx.textBaseline = 'middle'; ctx.fillText(str, x, y); ctx.globalAlpha = 1; };
    const glow = (col, b) => { ctx.shadowColor = col; ctx.shadowBlur = C.glow ? b : 0; };
    const noGlow = () => { ctx.shadowBlur = 0; };
    const ring = (r, col, w, a0 = 0, a1 = 360, dash) => { ctx.beginPath(); ctx.arc(c, c, r, rad(a0), rad(a1)); ctx.strokeStyle = col; ctx.lineWidth = w; ctx.setLineDash(dash || []); ctx.stroke(); ctx.setLineDash([]); };
    const dot = (x, y, r, col) => { ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fillStyle = col; ctx.fill(); };
    // ---- sacred geometry, drawn faint behind each stage ----
    const circ = (x, y, r) => { ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.stroke(); };
    const at = (r, a) => P(r, a);
    function flowerOfLife(r, a0, col, alpha) { // 19 circles on a hex grid, inside a bounding circle
      ctx.save(); ctx.globalAlpha = alpha; ctx.strokeStyle = col; ctx.lineWidth = 1;
      const pts = [[c, c]]; for (let k = 0; k < 6; k++) { pts.push(at(r, a0 + k * 60)); pts.push(at(r * 2, a0 + k * 60)); pts.push(at(r * Math.sqrt(3), a0 + 30 + k * 60)); }
      for (const [x, y] of pts) circ(x, y, r); circ(c, c, r * 3); ctx.restore();
    }
    function metatron(d, a0, col, alpha, u) { // 13 circles of the Fruit of Life joined by every line
      ctx.save(); ctx.strokeStyle = col; ctx.lineWidth = 1;
      const pts = [[c, c]]; for (let k = 0; k < 6; k++) pts.push(at(d, a0 + k * 60)); for (let k = 0; k < 6; k++) pts.push(at(d * 2, a0 + k * 60));
      ctx.globalAlpha = alpha; for (const [x, y] of pts) circ(x, y, d / 2);
      const L = []; for (let i = 0; i < pts.length; i++) for (let j = i + 1; j < pts.length; j++) L.push([pts[i], pts[j]]);
      ctx.globalAlpha = alpha * .7; const n = Math.floor(L.length * fxClamp(u));
      for (let i = 0; i < n; i++) { const [[x0, y0], [x1, y1]] = L[i]; ctx.beginPath(); ctx.moveTo(x0, y0); ctx.lineTo(x1, y1); ctx.stroke(); }
      ctx.restore();
    }
    function goldenSpiral(rMax, a0, col, alpha, u) { // logarithmic spiral growing by phi every quarter turn
      const b = Math.log((1 + Math.sqrt(5)) / 2) / 90, turns = 4 * 90, r0 = rMax / Math.exp(b * turns), end = turns * fxClamp(u);
      ctx.save(); ctx.globalAlpha = alpha; ctx.strokeStyle = col; ctx.lineWidth = 1.4; ctx.beginPath();
      for (let th = 0; th <= end; th += 3) { const [x, y] = at(r0 * Math.exp(b * th), a0 + th); th ? ctx.lineTo(x, y) : ctx.moveTo(x, y); }
      ctx.stroke(); ctx.restore();
    }
    function starPolygon(r, n, k, a0, col, alpha) { // {n/k} star, e.g. {12/5}
      ctx.save(); ctx.globalAlpha = alpha; ctx.strokeStyle = col; ctx.lineWidth = 1; ctx.beginPath();
      for (let i = 0; i <= n; i++) { const [x, y] = at(r, a0 + (i * k % n) * 360 / n); i ? ctx.lineTo(x, y) : ctx.moveTo(x, y); }
      ctx.stroke(); ctx.restore();
    }
    function vesica(r, a0, col, alpha) { // two circles through each other's centres
      ctx.save(); ctx.globalAlpha = alpha; ctx.strokeStyle = col; ctx.lineWidth = 1;
      const [x0, y0] = at(r / 2, a0 + 90), [x1, y1] = at(r / 2, a0 - 90); circ(x0, y0, r); circ(x1, y1, r); ctx.restore();
    }

    // ---- frame: bezel with turning ticks, and the split meter that fills over the whole run ----
    const boot = fxEase(t / 650), rot = t * .006;
    ctx.globalAlpha = .9 * boot; ring(R0, C.line2, 1.2, 0, 360 * boot);
    for (let i = 0; i < 120; i++) { const a = i * 3 + rot, big = i % 5 === 0; if (i / 120 > boot) break; const [x0, y0] = P(R0 - (big ? s * .022 : s * .011), a), [x1, y1] = P(R0 - 2, a); ctx.beginPath(); ctx.moveTo(x0, y0); ctx.lineTo(x1, y1); ctx.strokeStyle = big ? C.ink3 : C.line2; ctx.lineWidth = big ? 1.1 : .7; ctx.stroke(); }
    ctx.globalAlpha = 1;
    const Rm = R0 + s * .045, N = 36, stepA = 172 / N, fill = fxInOut((t - FXT.scan[0]) / (FXT.verd[0] + 300 - FXT.scan[0]));
    for (let i = 0; i < N; i++) {
      const hOn = i < N * D.home * fill, aOn = i < N * D.away * fill, a0 = 184 + i * stepA, b1 = 176 - i * stepA;
      ctx.globalAlpha = boot;
      if (hOn) glow(C.home, 8); ring(Rm, hOn ? C.home : C.line, s * .016, a0, a0 + stepA - 1.3); noGlow();
      if (aOn) glow(C.away, 8); ring(Rm, aOn ? C.away : C.line, s * .016, b1 - stepA + 1.3, b1); noGlow();
    }
    ctx.globalAlpha = 1;

    // ---- stage 1: deep scan ----
    const kA = fxAlpha(t, FXT.scan), uA = fxU(t, FXT.scan);
    if (kA > 0) {
      ctx.save(); ctx.beginPath(); ctx.arc(c, c, R0 * .97, 0, Math.PI * 2); ctx.clip(); ctx.globalAlpha = kA;
      const grow = fxEase(uA * 3);
      flowerOfLife(R0 * .3 * grow, t * .004, C.acc, kA * .16); vesica(s * .09 * grow, -t * .01, C.home, kA * .3);
      for (let r = .2; r < .95; r += .18) ring(R0 * r * grow, C.line, 1);
      for (let a = 0; a < 360; a += 30) { const [x, y] = P(R0 * .97 * grow, a); ctx.beginPath(); ctx.moveTo(c, c); ctx.lineTo(x, y); ctx.strokeStyle = C.line; ctx.lineWidth = a % 90 ? .6 : 1; ctx.stroke(); }
      const swept = uA * 1.75 * 360, lead = swept % 360;
      if (ctx.createConicGradient) {
        const g = ctx.createConicGradient(rad(lead - 75), c, c);
        g.addColorStop(0, 'rgba(47,198,207,0)'); g.addColorStop(75 / 360, 'rgba(47,198,207,.34)'); g.addColorStop(75 / 360 + .001, 'rgba(47,198,207,0)'); g.addColorStop(1, 'rgba(47,198,207,0)');
        ctx.fillStyle = g; ctx.beginPath(); ctx.arc(c, c, R0 * .97, 0, Math.PI * 2); ctx.fill();
      }
      const [lx, ly] = P(R0 * .97, lead); glow(C.home, 14); ctx.beginPath(); ctx.moveTo(c, c); ctx.lineTo(lx, ly); ctx.strokeStyle = C.home; ctx.lineWidth = 2; ctx.stroke(); noGlow();
      for (const b of D.blips) {
        const [x, y] = P(R0 * b.r, b.a), seen = swept >= b.a, d = (lead - b.a + 360) % 360, gl = seen && d < 75 ? 1 - d / 75 : 0;
        if (gl > .05) glow(C.home, 10);
        dot(x, y, 1.4 + 2.4 * gl, gl > .05 ? C.home : C.ink3); noGlow();
        if (seen) text(String(b.n), x + s * .012, y - s * .012, gl > .05 ? C.home : C.ink3, s * .016, 400, true, 'left', (.25 + .75 * gl) * kA);
        ctx.globalAlpha = kA;
      }
      ctx.restore(); ctx.globalAlpha = kA;
      // locks: a reticle snaps on when the beam first reaches a key number
      for (const L of D.locks) {
        const ul = L.a / (1.75 * 360); if (uA < ul) continue;
        const lu = fxClamp((uA - ul) * (FXT.scan[1] - FXT.scan[0]) / 260), [x, y] = P(R0 * L.r, L.a), sc = 1 + 1.2 * (1 - fxEase(lu)), q = s * .03 * sc;
        glow(C.gold, 16); dot(x, y, s * .008, C.gold); noGlow();
        ctx.save(); ctx.translate(x, y); ctx.rotate(t * .002); ctx.beginPath(); ctx.arc(0, 0, s * .028, 0, Math.PI * 2); ctx.strokeStyle = C.gold; ctx.lineWidth = 1.2; ctx.setLineDash([4, 3]); ctx.stroke(); ctx.setLineDash([]); ctx.restore();
        ctx.strokeStyle = C.gold; ctx.lineWidth = 2;
        for (const [sx, sy] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { ctx.beginPath(); ctx.moveTo(x + sx * q, y + sy * q - sy * q * .35); ctx.lineTo(x + sx * q, y + sy * q); ctx.lineTo(x + sx * q - sx * q * .35, y + sy * q); ctx.stroke(); }
        const la = fxEase(lu) * kA;
        text(String(L.n), x, y - s * .058, C.gold, s * .03, 700, false, 'center', la);
        if (L.tag) text(L.tag, x, y + s * .056, C.ink2, s * .017, 400, true, 'center', la * .9);
      }
      // centre hex with the scan count
      ctx.beginPath(); for (let i = 0; i < 6; i++) { const [x, y] = P(s * .055, i * 60); i ? ctx.lineTo(x, y) : ctx.moveTo(x, y); } ctx.closePath();
      ctx.fillStyle = C.bg1; ctx.fill(); glow(C.home, 10); ctx.strokeStyle = C.home; ctx.lineWidth = 1.5; ctx.stroke(); noGlow();
      text(`${Math.round(uA * 100)}%`, c, c + 1, C.ink, s * .026, 600, false, 'center', kA);
      ctx.globalAlpha = 1;
    }

    // ---- stage 2: cipher orrery ----
    const kB = fxAlpha(t, FXT.ciph), uB = fxU(t, FXT.ciph);
    if (kB > 0) {
      ctx.globalAlpha = kB;
      const typed = Math.floor(fxClamp(uB / .32) * D.who.replace(/\s/g, '').length);
      const typedSet = new Set(); { let k = 0; for (const ch of D.who) { if (ch === ' ') continue; if (k++ < typed) typedSet.add(ch); } }
      for (let i = 0; i < 26; i++) {
        const ch = String.fromCharCode(65 + i), on = typedSet.has(ch), [x, y] = P(R0 * .885, i * 360 / 26 + uB * 40);
        if (on) glow(C.acc, 10); text(ch, x, y, on ? C.acc2 : C.ink3, s * (on ? .024 : .019), on ? 700 : 400, true, 'center', kB * (on ? 1 : .7)); noGlow();
      }
      const vmax = Math.max(...D.ciphers.map(x => x.v), 1), cols = [C.acc, C.home, C.away, C.gold];
      D.ciphers.forEach((cp, i) => {
        const r = R0 * (.775 - i * .048), pr = fxEase((uB - .12 - i * .08) / .42), end = 4 + 340 * (cp.v / vmax) * pr;
        ctx.globalAlpha = kB; ring(r, C.line, s * .016);
        if (pr > 0) {
          ring(r, cols[i], s * .016, 0, end, [2.2, 1.6]);
          const [hx, hy] = P(r, end); glow(cols[i], 14); dot(hx, hy, s * .007, '#fff'); noGlow();
          if (pr >= 1) { const [tx, ty] = P(r, end + 6); text(String(cp.v), tx, ty, cols[i], s * .015, 600, true, 'left', kB); }
        }
      });
      metatron(R0 * .29, 30 + uB * 40, C.acc2, kB * .3, uB * 1.6); // Metatron's cube over the cipher rings, under the date ring and core
      // date ring turning the other way; key numbers lock gold, then thread into the core
      const rd = R0 * .55; ctx.globalAlpha = kB; ring(rd, C.acc, 1.4, 0, 360, [1, 6]);
      D.chips.forEach((cp, j) => {
        const a = cp.a - uB * 70, [x, y] = P(rd, a), gi = D.chips.filter(q => q.gold).indexOf(cp), lockU = .5 + gi * .09, on = cp.gold && uB >= lockU;
        const w = s * (.026 + .012 * String(cp.n).length), h = s * .034;
        ctx.globalAlpha = kB; ctx.beginPath(); ctx.roundRect ? ctx.roundRect(x - w / 2, y - h / 2, w, h, h / 2) : ctx.rect(x - w / 2, y - h / 2, w, h);
        ctx.fillStyle = C.bg2; ctx.fill(); if (on) glow(C.gold, 12); ctx.strokeStyle = on ? C.gold : C.line2; ctx.lineWidth = on ? 1.6 : 1; ctx.stroke(); noGlow();
        text(String(cp.n), x, y + .5, on ? C.gold : C.ink2, s * .017, on ? 700 : 400, true, 'center', kB);
        if (on) {
          const tu = fxEase((uB - lockU) / .14), [ex, ey] = P(R0 * .37, a), [mx, my] = P(rd * .62, a + 22), pts = 24;
          ctx.beginPath(); for (let k = 0; k <= pts * tu; k++) { const q = k / pts, px = (1 - q) ** 2 * x + 2 * (1 - q) * q * mx + q * q * ex, py = (1 - q) ** 2 * y + 2 * (1 - q) * q * my + q * q * ey; k ? ctx.lineTo(px, py) : ctx.moveTo(px, py); }
          glow(C.gold, 10); ctx.strokeStyle = C.gold; ctx.lineWidth = 1.5; ctx.globalAlpha = kB * .9; ctx.stroke(); noGlow();
          const q = (t * .0012 + j * .3) % 1; if (tu >= 1) { const px = (1 - q) ** 2 * x + 2 * (1 - q) * q * mx + q * q * ex, py = (1 - q) ** 2 * y + 2 * (1 - q) * q * my + q * q * ey; glow('#fff', 12); dot(px, py, s * .004, '#fff'); noGlow(); }
        }
      });
      // core: the name types in, every letter shows its value, the total rolls up
      ctx.globalAlpha = kB;
      const rc = R0 * .37, gr = ctx.createRadialGradient(c, c - rc * .2, 0, c, c, rc);
      gr.addColorStop(0, C.glow ? 'rgba(91,63,208,.55)' : 'rgba(91,63,208,.12)'); gr.addColorStop(1, C.bg1);
      ctx.beginPath(); ctx.arc(c, c, rc, 0, Math.PI * 2); ctx.fillStyle = gr; ctx.fill(); ring(rc, C.acc, 1);
      glow(C.acc, 10); ring(rc * .92, C.acc, 2.5, 0, 360 * uB); noGlow();
      const letters = [...D.who], cw = Math.min(s * .03, rc * 1.6 / Math.max(letters.length, 1)); let k = 0;
      letters.forEach((ch, i) => {
        const x = c + (i - (letters.length - 1) / 2) * cw; if (ch === ' ') return; const on = k++ < typed;
        text(ch, x, c - rc * .38, on ? C.ink : C.line2, Math.min(s * .026, cw * 1.05), 700, true, 'center', kB);
        if (on) text(String(D.redOf(ch)), x, c - rc * .2, C.gold, Math.min(s * .016, cw * .7), 500, true, 'center', kB);
      });
      const ci = Math.max(0, Math.min(3, D.ciphers.reduce((m, _, i) => fxEase((uB - .12 - i * .08) / .42) > 0 ? i : m, 0))), cp = D.ciphers[ci];
      if (cp && uB > .12) {
        const val = Math.round(cp.v * fxEase((uB - .12 - ci * .08) / .42));
        glow(C.acc, 18); text(String(val), c, c + rc * .16, C.ink, s * .085, 600, false, 'center', kB); noGlow();
        text(cp.short.toUpperCase(), c, c + rc * .55, C.acc2, s * .015, 500, true, 'center', kB);
      }
      ctx.globalAlpha = 1;
    }

    // ---- stage 3: constellation core, then the verdict ----
    const kC = fxClamp((t - FXT.link[0]) / 320), uC = fxU(t, FXT.link), vV = fxEase(fxU(t, FXT.verd));
    if (kC > 0) {
      starPolygon(R0 * .78, 12, 5, -t * .003, C.acc, kC * .12); goldenSpiral(R0 * .72, t * .005, C.gold, kC * .34, uC * 1.3);
      ctx.globalAlpha = kC;
      // ring of bars that beats with the links
      const beat = D.nodes.reduce((e, nd) => { const d = uC - (nd.at + .22); return e + (d > 0 && d < .05 ? 1 - d / .05 : 0); }, 0);
      for (let i = 0; i < 120; i++) {
        const a = i * 3, nz = .35 + .65 * Math.abs(Math.sin(i * .37 + t * .004) * Math.cos(i * .11 - t * .0023)), h = s * (.012 + .05 * nz * (.45 + .55 * fxClamp(beat / 2)) + .012 * D.bars[i]);
        const col = a > 190 && a < 350 ? C.home : a > 10 && a < 170 ? C.away : C.acc, [x0, y0] = P(R0 * .82, a), [x1, y1] = P(R0 * .82 + h * fxEase(uC * 4), a);
        ctx.beginPath(); ctx.moveTo(x0, y0); ctx.lineTo(x1, y1); ctx.strokeStyle = col; ctx.lineCap = 'round'; ctx.lineWidth = s * .006; ctx.globalAlpha = kC * (.45 + .5 * nz); ctx.stroke(); ctx.lineCap = 'butt';
      }
      ctx.globalAlpha = kC * .16;
      for (let k2 = 0; k2 < 2; k2++) { ctx.beginPath(); for (let i = 0; i < 3; i++) { const [x, y] = P(R0 * .74, i * 120 + k2 * 60 + t * .004); i ? ctx.lineTo(x, y) : ctx.moveTo(x, y); } ctx.closePath(); ctx.strokeStyle = C.acc; ctx.lineWidth = 1; ctx.stroke(); }
      for (let i = -1; i < 6; i++) { const [x, y] = i < 0 ? [c, c] : P(R0 * .17, i * 60 - t * .003); ctx.beginPath(); ctx.arc(x, y, R0 * .17, 0, Math.PI * 2); ctx.strokeStyle = C.acc; ctx.stroke(); }
      const X = v => c + v * R0, Y = v => c + v * R0, posOf = nd => { if (nd.hub) return [X(nd.tx), Y(nd.ty)]; const q = fxEase((uC - nd.at) / .24); return [X(nd.sx + (nd.tx - nd.sx) * q), Y(nd.sy + (nd.ty - nd.sy) * q), q]; };
      const colOf = o => o === 'home' ? C.home : o === 'away' ? C.away : C.draw;
      const dim = o => D.lean ? (o === D.lean ? 1 : 1 - .6 * vV) : 1;
      for (const [a, b] of D.edges) {
        const e = fxEase((uC - Math.max(a.at, b.at || 0) - .24) / .1); if (e <= 0) continue;
        const [x0, y0] = posOf(a), [x1, y1] = posOf(b);
        ctx.beginPath(); ctx.moveTo(x0, y0); ctx.lineTo(x0 + (x1 - x0) * e, y0 + (y1 - y0) * e); ctx.strokeStyle = colOf(a.o); ctx.lineWidth = 1; ctx.globalAlpha = kC * .4 * dim(a.o); ctx.stroke();
      }
      for (const nd of D.nodes) {
        if (uC < nd.at) continue;
        const [x, y, q] = posOf(nd), col = nd.peak ? C.gold : colOf(nd.o); ctx.globalAlpha = kC * dim(nd.o);
        if (q < 1) { const [px, py] = [X(nd.sx + (nd.tx - nd.sx) * Math.max(0, q - .12)), Y(nd.sy + (nd.ty - nd.sy) * Math.max(0, q - .12))]; ctx.beginPath(); ctx.moveTo(px, py); ctx.lineTo(x, y); ctx.strokeStyle = col; ctx.globalAlpha = kC * .35; ctx.lineWidth = 1.2; ctx.stroke(); ctx.globalAlpha = kC * dim(nd.o); }
        if (nd.peak && q >= 1) { const pu = .5 + .5 * Math.sin(t * .006 + nd.tx * 9); const hg = ctx.createRadialGradient(x, y, 0, x, y, s * .045); hg.addColorStop(0, C.glow ? 'rgba(245,199,107,.5)' : 'rgba(138,90,0,.25)'); hg.addColorStop(1, 'rgba(245,199,107,0)'); ctx.fillStyle = hg; ctx.globalAlpha = kC * (.5 + .5 * pu) * dim(nd.o); ctx.beginPath(); ctx.arc(x, y, s * .045, 0, Math.PI * 2); ctx.fill(); ctx.globalAlpha = kC * dim(nd.o); }
        glow(col, nd.peak ? 14 : 6); dot(x, y, s * (nd.peak ? .008 : .0045), col); noGlow();
        if (q >= 1) text(String(nd.n), x + s * .013, y - s * .012, nd.peak ? C.gold : C.ink2, s * (nd.peak ? .019 : .014), nd.peak ? 700 : 400, true, 'left', kC * dim(nd.o) * (nd.peak ? 1 : .75));
      }
      for (const h of D.hubs) {
        const win = D.lean === h.o, sc = 1 + (win ? .22 * vV : 0), r = s * .052 * sc, x = X(h.x), y = Y(h.y), col = colOf(h.o), shown = h.p * fxEase(uC * 1.4);
        ctx.globalAlpha = kC * dim(h.o);
        ctx.beginPath(); ctx.arc(x, y, r * 1.5, 0, Math.PI * 2); ctx.fillStyle = col; ctx.globalAlpha = kC * dim(h.o) * (.07 + (win ? .1 * vV : 0)); ctx.fill(); ctx.globalAlpha = kC * dim(h.o);
        ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fillStyle = C.bg1; ctx.fill(); glow(col, win ? 10 + 16 * vV : 8); ctx.strokeStyle = col; ctx.lineWidth = 2; ctx.stroke(); noGlow();
        const hl = h.label.length > 8 ? h.label.slice(0, 7) + '.' : h.label; text(hl, x, y - r * .25, col, Math.min(s * .017, r * 1.5 / Math.max(4, hl.length)), 700, true, 'center', kC * dim(h.o));
        text(`${Math.round(shown * 100)}%`, x, y + r * .33, C.ink, Math.min(s * .022, r * .45), 600, false, 'center', kC * dim(h.o));
      }
      // verdict in the centre
      if (vV > 0) {
        ctx.globalAlpha = vV; const col = D.lean ? colOf(D.lean) : C.ink;
        const bw = s * .44, bh = s * .1, bx = c - bw / 2, by = c + R0 * .48 - bh / 2;
        ctx.beginPath(); ctx.roundRect ? ctx.roundRect(bx, by, bw, bh, 12) : ctx.rect(bx, by, bw, bh); ctx.fillStyle = C.bg1; ctx.globalAlpha = vV * .92; ctx.fill(); ctx.strokeStyle = col; ctx.lineWidth = 1.2; ctx.globalAlpha = vV; ctx.stroke();
        text('PICK', c, by + bh * .3, C.ink3, s * .014, 500, true, 'center', vV);
        glow(col, 12); text(D.pickLabel, c, by + bh * .66, col, Math.min(s * .03, bw / Math.max(8, D.pickLabel.length) * 1.7), 600, false, 'center', vV); noGlow();
      }
      ctx.globalAlpha = 1;
    }
  }
}
