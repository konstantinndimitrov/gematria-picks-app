/* ---------- "Analyzing" sequence: gather → ciphers → linking → verdict, drawn on one canvas from the real decode,
   in the site's style: aurora, number rain, the 3D Metatron cube, the constellation guardian (guardian.js), a constellation and the team logos ---------- */
// plays once per browser session when a match first shows, again whenever a match is loaded, and on "Replay"
let fxWant = (() => { try { return !sessionStorage.getItem('gpFxSeen') && !motionOff(); } catch (e) { return false; } })();
let FX = null;

const FX_SPEED = 3.15;
const FXT = { sum: [0, 3200], scan: [450, 4275], ciph: [4125, 8200], link: [8050, 12025], verd: [11875, 14675], end: 15125 }; // at FX_SPEED 3.15 the whole run lasts about 5.5 s from open to close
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

  // ---- extra scene data: logos, number rain, where each scanned number flies to ----
  const X3 = { logo: {}, rain: [], fly: [] };
  for (const o of ['home', 'away']) { const u = teamLogo(S.game.sport, nm(o)); if (u) { const im = new Image(); im.decoding = 'async'; im.src = u; X3.logo[o] = im; } }
  { const pool = D.blips.map(b => String(b.n)).concat(D.chips.map(q => String(q.n))); const r = fxRng(D.title.length * 7919 + 17);
    for (let i = 0; i < 18; i++) X3.rain.push({ x: (i + .5) / 18 + (r() - .5) * .03, v: .00004 + r() * .00006, o: r(), nums: Array.from({ length: 9 }, () => pool[(r() * pool.length) | 0] || String((r() * 900 + 10) | 0)) });
    D.blips.forEach((b, i) => X3.fly.push({ n: b.n, a: b.a, r0: 1.15 + r() * .25, node: 1 + (i % 26), at: .05 + r() * .62 }));
    X3.dust = Array.from({ length: 70 }, () => ({ a: r() * 360, d: .2 + r() * 1.05, v: (r() - .5) * .004, tw: r() * 6.28, sz: .4 + r() * 1.2 }));
    X3.burst = Array.from({ length: 34 }, () => ({ a: r() * 360, v: .5 + r() * .8, sz: .6 + r() * 1.4 })); }

  // ---- drawing: aurora, number rain, glowing 3D geometry, constellation (the site's own style) ----
  function draw(t) {
    const s = size, c = s / 2, R0 = s * .4;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0); ctx.clearRect(0, 0, s, s);
    const rad = a => (a - 90) * Math.PI / 180, P = (r, a) => [c + r * Math.cos(rad(a)), c + r * Math.sin(rad(a))];
    const rgba = (col, a) => { const h = String(col).trim(); let m = /^#([0-9a-f]{6})$/i.exec(h); if (m) { const n = parseInt(m[1], 16); return `rgba(${n >> 16},${n >> 8 & 255},${n & 255},${a})`; }
      m = /^#([0-9a-f])([0-9a-f])([0-9a-f])$/i.exec(h); if (m) return `rgba(${parseInt(m[1] + m[1], 16)},${parseInt(m[2] + m[2], 16)},${parseInt(m[3] + m[3], 16)},${a})`; return h; };
    const font = (px, w = 500, mono = true) => { ctx.font = `${w} ${px}px ${mono ? '"Martian Mono",ui-monospace,monospace' : '"Instrument Sans",system-ui,sans-serif'}`; };
    const text = (str, x, y, col, px, w, mono = true, align = 'center', alpha = 1) => { ctx.globalAlpha = alpha; font(px, w, mono); ctx.fillStyle = col; ctx.textAlign = align; ctx.textBaseline = 'middle'; ctx.fillText(str, x, y); ctx.globalAlpha = 1; };
    const glow = (col, b) => { ctx.shadowColor = col; ctx.shadowBlur = C.glow ? b : 0; }, noGlow = () => { ctx.shadowBlur = 0; };
    const dot = (x, y, r, col) => { ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fillStyle = col; ctx.fill(); };
    const circ = (x, y, r) => { ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.stroke(); };
    const colOf = o => o === 'home' ? C.home : o === 'away' ? C.away : C.draw;
    const boot = fxEase(t / 700);

    // 1) aurora: team colours drifting behind everything
    const blob = (x, y, r, col, a) => { const g = ctx.createRadialGradient(x, y, 0, x, y, r); g.addColorStop(0, rgba(col, a)); g.addColorStop(1, rgba(col, 0)); ctx.fillStyle = g; ctx.fillRect(0, 0, s, s); };
    ctx.globalAlpha = boot;
    blob(c - s * .26 + Math.sin(t * .0004) * s * .05, c - s * .1, s * .5, C.home, C.glow ? .16 : .1);
    blob(c + s * .26 + Math.cos(t * .00035) * s * .05, c + s * .1, s * .5, C.away, C.glow ? .14 : .09);
    blob(c, c, s * .34, C.acc, C.glow ? .1 : .06);
    // 2) number rain from this match's own numbers, faded to a circle
    font(s * .016, 400);
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    for (const col of X3.rain) {
      const y0 = ((t * col.v + col.o) % 1) * s * 1.4 - s * .4;
      col.nums.forEach((n, k) => { const y = y0 + k * s * .045; if (y < -20 || y > s + 20) return; ctx.globalAlpha = boot * (k === col.nums.length - 1 ? .5 : .07 + .02 * k); ctx.fillStyle = k === col.nums.length - 1 ? C.acc2 : C.ink3; ctx.fillText(n, col.x * s, y); });
    }
    ctx.globalAlpha = 1; ctx.save(); ctx.globalCompositeOperation = 'destination-in';
    { const g = ctx.createRadialGradient(c, c, R0 * .5, c, c, s * .5); g.addColorStop(0, 'rgba(0,0,0,1)'); g.addColorStop(1, 'rgba(0,0,0,0)'); ctx.fillStyle = g; ctx.fillRect(0, 0, s, s); }
    ctx.restore();
    // 3) halo: a faint flower of life turning slowly, and one thin progress arc for the whole run
    ctx.save(); ctx.globalAlpha = boot * .07; ctx.strokeStyle = C.acc; ctx.lineWidth = 1;
    { const r = R0 * .34, a0 = t * .0015, pts = [[c, c]]; for (let k = 0; k < 6; k++) { pts.push(P(r, a0 + k * 60)); pts.push(P(r * 2, a0 + k * 60)); pts.push(P(r * Math.sqrt(3), a0 + 30 + k * 60)); } for (const [x, y] of pts) circ(x, y, r); }
    ctx.restore();
    const prog = fxClamp(t / FXT.verd[0]);
    ctx.globalAlpha = boot * .5; ctx.strokeStyle = C.line2; ctx.lineWidth = 1; circ(c, c, R0 * 1.08);
    ctx.globalAlpha = boot; glow(C.acc, 10); ctx.beginPath(); ctx.arc(c, c, R0 * 1.08, rad(0), rad(360 * prog)); ctx.strokeStyle = C.acc2; ctx.lineWidth = 2; ctx.lineCap = 'round'; ctx.stroke(); ctx.lineCap = 'butt'; noGlow();
    { const [hx, hy] = P(R0 * 1.08, 360 * prog); glow('#fff', 12); dot(hx, hy, s * .005, '#fff'); noGlow();
      const fl = ctx.createRadialGradient(hx, hy, 0, hx, hy, s * .05); fl.addColorStop(0, rgba(C.acc2, .35)); fl.addColorStop(1, rgba(C.acc2, 0)); ctx.fillStyle = fl; ctx.fillRect(hx - s * .05, hy - s * .05, s * .1, s * .1); }
    // stardust: tiny twinkling points slowly circling
    for (const d of X3.dust) { const [x, y] = P(R0 * d.d, d.a + t * d.v), tw = .5 + .5 * Math.sin(t * .003 + d.tw); ctx.globalAlpha = boot * (.12 + .4 * tw) * (d.d > 1 ? .6 : 1); dot(x, y, d.sz * (s / 900) * (1 + tw * .6), d.d > .9 ? C.acc2 : '#fff'); }
    // two tilted orbits, each with a small moon (an orrery round the figure)
    for (const [k, tilt, sp, col] of [[1.0, -18, .00035, C.acc2], [.82, 24, -.0005, C.gold]]) {
      ctx.save(); ctx.translate(c, c); ctx.rotate(tilt * Math.PI / 180); ctx.scale(1, .32); ctx.globalAlpha = boot * .16; ctx.strokeStyle = col; ctx.lineWidth = 1.6; ctx.beginPath(); ctx.arc(0, 0, R0 * k, 0, Math.PI * 2); ctx.stroke(); ctx.restore();
      const th = t * sp, mx = Math.cos(th) * R0 * k, my = Math.sin(th) * R0 * k * .32, ca = Math.cos(tilt * Math.PI / 180), sa = Math.sin(tilt * Math.PI / 180), front = Math.sin(th) > 0;
      ctx.globalAlpha = boot * (front ? .9 : .35); glow(col, 12); dot(c + mx * ca - my * sa, c + mx * sa + my * ca, s * (front ? .006 : .004), col); noGlow();
    }
    // a soft shockwave each time a new stage starts
    for (const t1 of [FXT.ciph[0], FXT.link[0], FXT.verd[0]]) { const q = (t - t1) / 1400; if (q <= 0 || q >= 1) continue; ctx.globalAlpha = (1 - q) * .5; ctx.strokeStyle = C.acc2; ctx.lineWidth = 2 * (1 - q) + .5; glow(C.acc2, 14); circ(c, c, R0 * (.15 + q * 1.05)); noGlow(); }
    ctx.globalAlpha = 1;

    // ---- the stone guardian: summoned from the rune ring, raises his sword at the verdict ----
    { const lean = D.lean && D.hubs.find(h => h.o === D.lean), hp = h => [c + h.x * R0, c + h.y * R0];
      const pres = t < FXT.ciph[0] ? .9 : t < FXT.link[0] ? .9 - .55 * fxClamp((t - FXT.ciph[0]) / 600) : t < FXT.verd[0] ? .35 + .15 * fxClamp((t - FXT.link[0]) / 900) : .5 + .5 * fxEase((t - FXT.verd[0]) / 700);
      guardDraw(ctx, { s, c, t, T: FXT, C, k: pres * boot, glow, dot, rgba, nums: D.blips.slice(0, 22).map(b => b.n), hubs: D.hubs.map(hp), target: lean ? hp(lean) : null, col: lean ? colOf(lean.o) : C.acc2 }); }

    // ---- 3D Metatron's cube (the same figure as the page background), built edge by edge ----
    const cube = (r, spin, built, alpha, flat) => {
      const ay = spin, ax = .45 + Math.sin(spin * .7) * .25, cy = Math.cos(ay), sy = Math.sin(ay), cx = Math.cos(ax), sx = Math.sin(ax);
      const pr = MO_NODES.map(([x, y, z]) => { let X = x * cy + z * sy, Z = -x * sy + z * cy, Y = y * cx - Z * sx; Z = y * sx + Z * cx; Z *= 1 - flat; const k = 3.2 / (3.2 + Z * .5); return [c + X * r * k / 2, c + Y * r * k / 2, Z]; });
      const n = Math.floor(MO_EDGES.length * fxClamp(built));
      for (let i = 0; i < n; i++) { const [a, b] = MO_EDGES[i], A = pr[a], B = pr[b], d = (A[2] + B[2]) / 4; ctx.globalAlpha = alpha * (.16 + .2 * (1 - d) / 2); ctx.beginPath(); ctx.moveTo(A[0], A[1]); ctx.lineTo(B[0], B[1]); ctx.strokeStyle = C.acc2; ctx.lineWidth = 1; ctx.stroke(); }
      pr.forEach(([x, y, z], i) => { if (i && fxClamp(built * 1.3) < i / 27) return; const k = (1 - z / 2.4) / 2; ctx.globalAlpha = alpha * (.45 + .55 * k); glow(i ? C.acc2 : C.home, 10); dot(x, y, s * (.0035 + .003 * k) * (i ? 1 : 1.6), i ? '#fff' : C.home); noGlow(); });
      ctx.globalAlpha = 1; return pr;
    };

    // ---- stage 1: gathering the numbers into the geometry ----
    const kA = fxAlpha(t, FXT.scan), uA = fxU(t, FXT.scan);
    if (kA > 0) {
      const pr = cube(R0 * .78, t * .0006, fxEase(uA * 1.5), kA, 0);
      let landed = 0;
      for (const f of X3.fly) {
        const raw = (uA - f.at) / .28, q = fxEase(raw); if (q <= 0) continue;
        if (q >= 1) { landed++; const lq = (raw - 1) * 4; if (lq < 1) { const [nx, ny] = pr[f.node]; ctx.globalAlpha = kA * (1 - lq) * .8; ctx.strokeStyle = C.acc2; ctx.lineWidth = 1; circ(nx, ny, s * (.004 + lq * .022)); } continue; }
        const [sx0, sy0] = P(R0 * f.r0, f.a), [tx, ty] = pr[f.node], x = sx0 + (tx - sx0) * q, y = sy0 + (ty - sy0) * q;
        ctx.globalAlpha = kA * (1 - q * .6); text(String(f.n), x, y, C.ink2, s * .015, 400, true, 'center', kA * (1 - q) * .9);
        ctx.globalAlpha = kA * q * .5; ctx.beginPath(); ctx.moveTo(sx0 + (tx - sx0) * Math.max(0, q - .15), sy0 + (ty - sy0) * Math.max(0, q - .15)); ctx.lineTo(x, y); ctx.strokeStyle = C.acc2; ctx.lineWidth = 1; ctx.stroke();
      }
      // key numbers settle gold around the figure, each with where it came from
      D.locks.forEach((L, i) => {
        const lu = fxEase((uA - .3 - i * .18) / .16); if (lu <= 0) return;
        const [x, y] = P(R0 * (.86 + (1 - lu) * .3), L.a), pu = .5 + .5 * Math.sin(t * .004 + i);
        ctx.globalAlpha = kA * lu; const g = ctx.createRadialGradient(x, y, 0, x, y, s * .06); g.addColorStop(0, rgba(C.gold, .35 * pu + .1)); g.addColorStop(1, rgba(C.gold, 0)); ctx.fillStyle = g; ctx.fillRect(x - s * .06, y - s * .06, s * .12, s * .12);
        glow(C.gold, 16); text(String(L.n), x, y, C.gold, s * .036, 650, false, 'center', kA * lu); noGlow();
        if (L.tag) text(L.tag, x, y + s * .034, C.ink2, s * .014, 400, true, 'center', kA * lu * .85);
      });
      text(`${landed} numbers`, c, c + R0 * .66, C.ink3, s * .016, 500, true, 'center', kA * .9);
    }

    // ---- stage 2: the name through the ciphers ----
    const kB = fxAlpha(t, FXT.ciph), uB = fxU(t, FXT.ciph);
    if (kB > 0) {
      cube(R0 * .78, t * .0006, 1, kB * .35, fxEase(uB * 2) * .9); // the figure settles flat behind
      const letters = D.who.replace(/\s/g, ''), typed = Math.floor(fxClamp(uB / .3) * letters.length), typedSet = new Set(letters.slice(0, typed));
      for (let i = 0; i < 26; i++) {
        const ch = String.fromCharCode(65 + i), on = typedSet.has(ch), [x, y] = P(R0 * .95, i * 360 / 26 + uB * 30);
        if (on) glow(C.acc2, 12); text(ch, x, y, on ? '#fff' : C.ink3, s * (on ? .022 : .016), on ? 700 : 400, true, 'center', kB * (on ? 1 : .45)); noGlow();
      }
      ctx.save(); ctx.globalAlpha = kB * .14; ctx.strokeStyle = C.gold; ctx.lineWidth = 1;
      for (const off of [0, 60]) { ctx.beginPath(); for (let i = 0; i < 3; i++) { const [x, y] = P(R0 * .7, off + i * 120 - uB * 40); i ? ctx.lineTo(x, y) : ctx.moveTo(x, y); } ctx.closePath(); ctx.stroke(); }
      ctx.restore();
      if (typed > 0 && typed < letters.length + 1) { const ch = letters[Math.min(typed, letters.length) - 1], i = ch.charCodeAt(0) - 65, [lx, ly] = P(R0 * .95, i * 360 / 26 + uB * 30), fl = (uB * 400) % 1;
        const g = ctx.createLinearGradient(lx, ly, c, c); g.addColorStop(0, rgba(C.acc2, .7 * (1 - fl * .5))); g.addColorStop(1, rgba(C.acc2, 0)); ctx.globalAlpha = kB; ctx.strokeStyle = g; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.moveTo(lx, ly); ctx.lineTo(c, c); ctx.stroke(); }
      // four ciphers as glowing orbs on a turning square, joined into a star
      const cols = [C.acc2, C.home, C.away, C.gold], orb = D.ciphers.map((cp, i) => { const [x, y] = P(R0 * .52, 45 + i * 90 + uB * 25); return { cp, x, y, col: cols[i], pr: fxEase((uB - .12 - i * .1) / .3) }; });
      ctx.globalAlpha = kB * .3; ctx.strokeStyle = C.acc2; ctx.lineWidth = 1;
      orb.forEach((a, i) => orb.forEach((b, j) => { if (j <= i || Math.min(a.pr, b.pr) <= 0) return; ctx.globalAlpha = kB * .25 * Math.min(a.pr, b.pr); ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke(); }));
      for (const o of orb) {
        if (o.pr <= 0) continue; const r = s * .052 * (.6 + .4 * o.pr);
        ctx.globalAlpha = kB * o.pr; const g = ctx.createRadialGradient(o.x, o.y, 0, o.x, o.y, r * 1.8); g.addColorStop(0, rgba(o.col, .3)); g.addColorStop(1, rgba(o.col, 0)); ctx.fillStyle = g; ctx.fillRect(o.x - r * 2, o.y - r * 2, r * 4, r * 4);
        ctx.beginPath(); ctx.arc(o.x, o.y, r, 0, Math.PI * 2); ctx.fillStyle = rgba(C.bg1, .85); ctx.fill(); glow(o.col, 14); ctx.strokeStyle = o.col; ctx.lineWidth = 1.5; ctx.stroke(); noGlow();
        text(String(Math.round(o.cp.v * o.pr)), o.x, o.y - r * .12, '#fff', s * .026, 650, false, 'center', kB * o.pr);
        text(o.cp.short.toUpperCase(), o.x, o.y + r * .45, o.col, s * .011, 500, true, 'center', kB * o.pr);
      }
      // the name, with each letter's value under it
      const cw = Math.min(s * .032, R0 * 1.1 / Math.max(D.who.length, 1)); let k = 0;
      [...D.who].forEach((ch, i) => { const x = c + (i - (D.who.length - 1) / 2) * cw; if (ch === ' ') return; const on = k++ < typed;
        if (on) glow(C.acc2, 10); text(ch, x, c - s * .02, on ? '#fff' : C.line2, Math.min(s * .03, cw * 1.05), 700, false, 'center', kB); noGlow();
        if (on) text(String(D.redOf(ch)), x, c + s * .022, C.gold, Math.min(s * .015, cw * .6), 500, true, 'center', kB); });
      // date numbers drift round the outside; the key ones glow gold
      D.chips.forEach((q, j) => { const [x, y] = P(R0 * .8, q.a - uB * 50), on = q.gold && uB > .45 + j * .02; if (on) glow(C.gold, 12);
        text(String(q.n), x, y, on ? C.gold : C.ink3, s * (on ? .02 : .015), on ? 650 : 400, true, 'center', kB * (on ? 1 : .55)); noGlow(); });
    }

    // ---- stage 3: the constellation forms around each team, then the verdict ----
    const kC = fxClamp((t - FXT.link[0]) / 320), uC = fxU(t, FXT.link), vV = fxEase(fxU(t, FXT.verd));
    if (kC > 0) {
      const X = v => c + v * R0, Y = v => c + v * R0, dim = o => D.lean ? (o === D.lean ? 1 : 1 - .65 * vV) : 1;
      const posOf = nd => { if (nd.hub) return [X(nd.tx), Y(nd.ty), 1]; const q = fxEase((uC - nd.at) / .24); return [X(nd.sx + (nd.tx - nd.sx) * q), Y(nd.sy + (nd.ty - nd.sy) * q), q]; };
      // sri yantra blooms behind the winner
      const win = D.lean && D.hubs.find(h => h.o === D.lean);
      if (win && vV > 0) {
        const x = X(win.x), y = Y(win.y), r = s * .16 * fxEase(vV * 1.2), col = colOf(win.o);
        ctx.save(); ctx.translate(x, y); ctx.rotate(t * .0003); ctx.globalAlpha = vV * .55; ctx.strokeStyle = col; ctx.lineWidth = 1.1; glow(col, 10);
        for (const [k2, up] of [[1, 1], [.8, -1], [.62, 1], [.66, -1], [.42, 1], [.46, -1], [.24, -1], [.3, 1], [.12, -1]]) { ctx.beginPath(); for (let i = 0; i < 3; i++) { const a = (up > 0 ? -90 : 90) + i * 120; ctx.lineTo(Math.cos(a * Math.PI / 180) * r * k2, Math.sin(a * Math.PI / 180) * r * k2 + (up > 0 ? -1 : 1) * r * k2 * .08); } ctx.closePath(); ctx.stroke(); }
        circ(0, 0, r * 1.08); circ(0, 0, r * 1.18); noGlow(); ctx.restore();
        const bq = fxClamp(fxU(t, FXT.verd) * 1.6); if (bq < 1) for (const b of X3.burst) { const d = s * .07 + s * .22 * b.v * fxEase(bq), a = b.a * Math.PI / 180; ctx.globalAlpha = (1 - bq) * .9; glow(col, 8); dot(x + Math.cos(a) * d, y + Math.sin(a) * d, b.sz * (s / 800) * (1 - bq * .5), b.v > .9 ? '#fff' : col); noGlow(); }
        { const rq = fxClamp(fxU(t, FXT.verd) * 1.3); ctx.globalAlpha = (1 - rq) * .7; ctx.strokeStyle = col; ctx.lineWidth = 2; glow(col, 12); circ(x, y, s * .06 + s * .2 * fxEase(rq)); noGlow(); }
      }
      for (const [a, b] of D.edges) {
        const e = fxEase((uC - Math.max(a.at, b.at || 0) - .24) / .1); if (e <= 0) continue;
        const [x0, y0] = posOf(a), [x1, y1] = posOf(b); ctx.beginPath(); ctx.moveTo(x0, y0); ctx.lineTo(x0 + (x1 - x0) * e, y0 + (y1 - y0) * e);
        ctx.strokeStyle = colOf(a.o); ctx.lineWidth = 1; ctx.globalAlpha = kC * .35 * dim(a.o); ctx.stroke();
        if (e >= 1) { const ph = (t * .0009 + (a.tx + (b.tx || 0)) * 3.7) % 1; if (ph < .55) { const q = ph / .55; ctx.globalAlpha = kC * dim(a.o) * Math.sin(q * Math.PI); glow(colOf(a.o), 8); dot(x0 + (x1 - x0) * q, y0 + (y1 - y0) * q, s * .0028, '#fff'); noGlow(); } }
      }
      for (const nd of D.nodes) {
        if (uC < nd.at) continue; const [x, y, q] = posOf(nd), col = nd.peak ? C.gold : colOf(nd.o);
        if (nd.peak && q >= 1) { const pu = .5 + .5 * Math.sin(t * .006 + nd.tx * 9), g = ctx.createRadialGradient(x, y, 0, x, y, s * .05); g.addColorStop(0, rgba(C.gold, .45)); g.addColorStop(1, rgba(C.gold, 0)); ctx.fillStyle = g; ctx.globalAlpha = kC * (.5 + .5 * pu) * dim(nd.o); ctx.fillRect(x - s * .05, y - s * .05, s * .1, s * .1); }
        ctx.globalAlpha = kC * dim(nd.o); glow(col, nd.peak ? 14 : 8); dot(x, y, s * (nd.peak ? .007 : .0038), nd.peak ? C.gold : '#fff'); noGlow();
        if (q >= 1) text(String(nd.n), x + s * .012, y - s * .012, nd.peak ? C.gold : C.ink2, s * (nd.peak ? .019 : .013), nd.peak ? 700 : 400, true, 'left', kC * dim(nd.o) * (nd.peak ? 1 : .7));
      }
      // the teams: their logos in glowing rings, share counting up under them
      for (const h of D.hubs) {
        const isWin = D.lean === h.o, r = s * .06 * (1 + (isWin ? .18 * vV : 0)), x = X(h.x), y = Y(h.y), col = colOf(h.o), shown = h.p * fxEase(uC * 1.4), im = X3.logo[h.o];
        ctx.globalAlpha = kC * dim(h.o); const g = ctx.createRadialGradient(x, y, r * .6, x, y, r * 2.2); g.addColorStop(0, rgba(col, .25 + (isWin ? .2 * vV : 0))); g.addColorStop(1, rgba(col, 0)); ctx.fillStyle = g; ctx.fillRect(x - r * 2.2, y - r * 2.2, r * 4.4, r * 4.4);
        ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fillStyle = rgba(C.bg1, .92); ctx.fill(); glow(col, isWin ? 12 + 18 * vV : 8); ctx.strokeStyle = col; ctx.lineWidth = 2; ctx.stroke(); noGlow();
        if (im && im.complete && im.naturalWidth) { const w = r * 1.3; ctx.save(); ctx.shadowColor = C.glow ? 'rgba(235,240,255,.9)' : rgba(col, .8); ctx.shadowBlur = s * .012; ctx.drawImage(im, x - w / 2, y - w / 2, w, w); ctx.shadowBlur = s * .005; ctx.drawImage(im, x - w / 2, y - w / 2, w, w); ctx.restore(); }
        else { const hl = h.label.length > 8 ? h.label.slice(0, 7) + '.' : h.label; text(hl, x, y, col, Math.min(s * .018, r * 1.6 / Math.max(4, hl.length)), 700, true, 'center', kC * dim(h.o)); }
        text(`${Math.round(shown * 100)}%`, x, y + r + s * .034, isWin && vV > .5 ? col : '#fff', s * .03, 650, false, 'center', kC * dim(h.o));
      }
      // the verdict: the pick in large type, then a split bar like the decode page's
      if (vV > 0) {
        const top = D.hubs.slice().sort((a, b) => b.p - a.p)[0], lab = D.lean ? D.pickLabel : R.outcomes[top.o].label, col = colOf(D.lean || top.o), y = c + R0 * .62;
        text(D.lean ? 'PICK' : 'PICK · NO CLEAR LEAN', c, y - s * .05, C.ink3, s * .013, 500, true, 'center', vV);
        glow(col, 16); text(lab, c, y, col, Math.min(s * .05, s * .95 / Math.max(8, lab.length) * 1.7), 650, false, 'center', vV); noGlow();
        const bw = s * .5, bh = s * .016, bx = c - bw / 2, by = y + s * .05, hw = bw * (D.home / Math.max(.001, D.home + D.away)) * fxEase(vV * 1.3);
        ctx.globalAlpha = vV; ctx.fillStyle = rgba(C.line2, .6); ctx.beginPath(); ctx.roundRect ? ctx.roundRect(bx, by, bw, bh, bh / 2) : ctx.rect(bx, by, bw, bh); ctx.fill();
        ctx.fillStyle = C.home; ctx.beginPath(); ctx.roundRect ? ctx.roundRect(bx, by, Math.max(bh, hw), bh, bh / 2) : ctx.rect(bx, by, hw, bh); ctx.fill();
        ctx.fillStyle = C.away; const aw = (bw - hw) * fxEase(vV * 1.3) + 0; ctx.beginPath(); ctx.roundRect ? ctx.roundRect(bx + bw - aw, by, Math.max(bh, aw - 3), bh, bh / 2) : ctx.rect(bx + bw - aw, by, aw, bh); ctx.fill();
        ctx.globalAlpha = 1;
      }
      ctx.globalAlpha = 1;
    }
  }
}
