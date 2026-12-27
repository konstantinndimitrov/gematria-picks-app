/* ---------- "Analyzing" sequence: gather → ciphers → linking → verdict, drawn on one canvas from the real decode,
   in the site's style: aurora, number rain, the 3D Metatron cube, the constellation guardian (guardian.js), a constellation and the team logos ---------- */
// plays once per browser session when a match first shows, again whenever a match is loaded, and on "Replay"
let fxWant = (() => { try { return !sessionStorage.getItem('gpFxSeen') && !motionOff(); } catch (e) { return false; } })();
let FX = null;

const FX_SPEED = 5.11, FX_HIT = 1700; // the samurai's blade lands this long after the verdict starts (wind-up, then a 380-unit cut)
const FXT = { sum: [0, 3200], scan: [450, 4275], ciph: [4125, 8200], link: [8050, 12025], verd: [11875, 16475], end: 16925 }; // at FX_SPEED 5.11 the whole run lasts about 3.2 s (sword hit at 2.66 s); the music is timed from the same numbers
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
  // the animation keeps its own colours, so it never gives the pick away before the draw
  const [home, away, draw, acc, acc2] = light ? ['#0E6F8C', '#C44A28', '#9399A6', '#2F4393', '#263778'] : ['#2FC6CF', '#FF8A65', '#D6DAE2', '#97A7DE', '#B3BFE8'];
  return { home, away, draw, acc, acc2, ink: v('--ink'), ink2: v('--ink-2'), ink3: v('--ink-3'),
    line: v('--line'), line2: v('--line-2'), bg0: v('--bg-0'), bg1: v('--bg-1'), bg2: v('--bg-2'), gold: light ? v('--warn') : '#F5C76B', glow: light ? 0 : 1 };
}

// soft glow sprites, made once per colour and reused (canvas shadowBlur was the main cause of lag)
const FX_SPR = new Map();
function fxSprite(col) {
  let im = FX_SPR.get(col); if (im) return im;
  im = document.createElement('canvas'); im.width = im.height = 64; const x = im.getContext('2d', { willReadFrequently: true });
  x.fillStyle = col; x.fillRect(0, 0, 64, 64); const d = x.getImageData(0, 0, 64, 64);
  for (let i = 0; i < 64; i++) for (let j = 0; j < 64; j++) { const r = Math.hypot(i - 31.5, j - 31.5) / 32, a = r >= 1 ? 0 : Math.pow(1 - r, 2.2); d.data[(j * 64 + i) * 4 + 3] = Math.round(d.data[(j * 64 + i) * 4 + 3] * a); }
  x.putImageData(d, 0, 0); FX_SPR.set(col, im); return im;
}

/* the moment a match is picked, the overlay opens with a turning seal while the decode runs off the main thread;
   playAnalyzing then takes the same overlay over, so the click answers at once and nothing pops in twice */
let FX_PRE = null;
function fxPrelude(title) {
  if (FX || FX_PRE || motionOff()) return null;
  const size = Math.max(260, Math.min(innerWidth - 24, innerHeight - 150, 700)), el = document.createElement('div');
  const ring = [0, 60, 120, 180, 240, 300].map(a => `<circle cx="${(50 + 14 * Math.cos(a * Math.PI / 180)).toFixed(2)}" cy="${(50 + 14 * Math.sin(a * Math.PI / 180)).toFixed(2)}" r="14"/>`).join('');
  el.className = 'fx fx-pre'; el.setAttribute('role', 'dialog'); el.setAttribute('aria-modal', 'true'); el.setAttribute('aria-label', 'Analyzing the decode');
  el.innerHTML = `<div class="fx-in"><div class="fx-top">${esc(title)}</div><div class="fx-wait" style="width:${size}px;height:${size}px"><svg viewBox="0 0 100 100" aria-hidden="true"><circle cx="50" cy="50" r="14"/>${ring}<circle cx="50" cy="50" r="28"/><circle cx="50" cy="50" r="31"/></svg></div>
    <div class="fx-steps">${['Scan', 'Ciphers', 'Linking'].map((s, i) => `<span data-i="${i}"${i ? '' : ' class="on"'}>${s}</span>`).join('')}</div></div>`;
  el.addEventListener('click', () => { el.dataset.skip = '1'; });
  document.body.appendChild(el); requestAnimationFrame(() => el.classList.add('on'));
  return (FX_PRE = el);
}
// the turning star of the Linking stage: points and edges
const MO_NODES = (() => {
  const P = [[0, 0, 0]];
  for (const [a, b] of [[0, 1], [0, 2], [1, 2]]) for (const s of [1, -1]) for (const t of [1, -1]) { const v = [0, 0, 0]; v[a] = s; v[b] = t; P.push(v); }
  for (const x of [1, -1]) for (const y of [1, -1]) for (const z of [1, -1]) P.push([x * 1.15, y * 1.15, z * 1.15]);
  for (let a = 0; a < 3; a++) for (const s of [2, -2]) { const v = [0, 0, 0]; v[a] = s; P.push(v); }
  return P;
})();
const MO_EDGES = (() => { const E = []; for (let i = 0; i < 13; i++) for (let j = i + 1; j < 13; j++) E.push([i, j]);
  for (let i = 13; i < 21; i++) for (let j = i + 1; j < 21; j++) { const a = MO_NODES[i], b = MO_NODES[j]; if ([0, 1, 2].filter(k => a[k] !== b[k]).length === 1) E.push([i, j]); }
  for (let i = 21; i < 27; i++) for (let j = 1; j < 13; j++) { const a = MO_NODES[i], b = MO_NODES[j]; if (Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]) < 1.8) E.push([i, j]); }
  return E; })();

// where the animation ends: the desk for a game chosen there or on another list, else the Decode page
let fxHome = 'decode';
function fxLand() {
  const h = '#' + fxHome; fxHome = 'decode';
  if (location.hash === h) showView(); else location.hash = h;
  scrollTo(0, 0); if (typeof SFX !== 'undefined') { SFX.shimmer(); setTimeout(SFX.lock, 650); }
}
function playAnalyzing() {
  if (FX || !R || !R.outs?.length || !S.game.home.name) return;
  try { sessionStorage.setItem('gpFxSeen', '1'); } catch (e) {}
  const pre = FX_PRE; FX_PRE = null;
  if (pre?.dataset.skip) { pre.classList.add('out'); setTimeout(() => pre.remove(), 360); fxLand(); return; }
  const D = fxData(), el = pre || document.createElement('div');
  // the team the samurai cuts toward: the clear lean, else the top pick; none for a draw (he drives the blade into the ground)
  const fxTop = D.lean || D.hubs.slice().sort((a, b) => b.p - a.p)[0]?.o, fxHub = fxTop && fxTop !== 'draw' ? D.hubs.find(h => h.o === fxTop) : null;
  const fxTarget = () => fxHub && size ? [size / 2 + fxHub.x * size * .4, size / 2 + fxHub.y * size * .4] : null;
  el.className = 'fx' + (pre ? ' on' : ''); el.setAttribute('role', 'dialog'); el.setAttribute('aria-modal', 'true'); el.setAttribute('aria-label', 'Analyzing the decode');
  el.innerHTML = `<div class="fx-in"><div class="fx-top">${esc(D.title)}</div><canvas class="fx-cv" aria-hidden="true"></canvas>
    <div class="fx-steps">${['Scan', 'Ciphers', 'Linking'].map((s, i) => `<span data-i="${i}">${s}</span>`).join('')}</div></div>`;
  if (!pre) document.body.appendChild(el); setTimeout(() => { if (!el.classList.contains('out')) document.body.classList.add('fx-open'); }, 350);
  const cv = el.querySelector('canvas'), ctx = cv.getContext('2d', { alpha: true, desynchronized: true }), steps = [...el.querySelectorAll('.fx-steps span')];
  let C = fxColors(), size = 0, dpr = 1, raf = 0, t0 = 0, done = false, lastSi = -1, L = {};
  // canvas pixels are capped: about 700 px wide at 1.5x density at most
  const fit = () => { size = Math.max(260, Math.min(innerWidth - 24, innerHeight - 150, 700)); dpr = Math.min(1.5, devicePixelRatio || 1); cv.width = cv.height = Math.round(size * dpr); cv.style.width = cv.style.height = size + 'px'; L = {}; };
  const close = () => { if (done) return; done = true; try { if (typeof SFX !== 'undefined' && !FX.hit) SFX.scoreStop(); } catch (e) {} el.classList.add('out'); document.body.classList.remove('fx-open'); try { fxLand(); } catch (e) {} removeEventListener('resize', fit); removeEventListener('keydown', onKey, true); setTimeout(() => { cancelAnimationFrame(raf); el.remove(); FX = null; document.querySelector('#saveBtn, main')?.focus?.({ preventScroll: true }); }, 380); };
  const onKey = e => { if (e.key === 'Escape' || e.key === 'Enter' || e.key === ' ') { e.preventDefault(); close(); } };
  el.tabIndex = -1; el.addEventListener('dblclick', close); // skip: double-click anywhere (or Esc / Enter / Space) addEventListener('resize', fit); addEventListener('keydown', onKey, true);
  fit(); FX = { close };
  requestAnimationFrame(() => el.classList.add('on'));
  el.focus({ preventScroll: true });
  // the clock (and the music) start only once the page has settled: three smooth frames in a row, or 0.9 s at most.
  // Until then the opening frame holds, so a busy moment right after the click never skips the Scan stage
  let w0 = 0, wl = 0, smooth = 0;
  const frame = now => {
    if (!t0) {
      if (!w0) w0 = now; smooth = wl && now - wl < 34 ? smooth + 1 : 0; wl = now;
      if (smooth < 3 && now - w0 < 900) { if (!done) { draw(0); raf = requestAnimationFrame(frame); } return; }
    }
    if (!t0) { t0 = now; try { if (typeof SND !== 'undefined' && SND.on) SFX.score((FXT.verd[0] + FX_HIT) / FX_SPEED / 1000); } catch (e) {} }
    const t = (now - t0) * FX_SPEED;
    if (!FX.sw && t >= FXT.verd[0] + FX_HIT - 380) { FX.sw = 1; try { if (typeof SND !== 'undefined' && SND.on) SFX.swing(); } catch (e) {} }
    if (!FX.hit && t >= FXT.verd[0] + FX_HIT) { FX.hit = 1; try { if (typeof SND !== 'undefined' && SND.on) SFX.strike(!!fxTarget()); } catch (e) {} }
    if (!done) draw(t);
    const si = t >= FXT.verd[0] ? 3 : t < FXT.ciph[0] + 150 ? 0 : t < FXT.link[0] + 150 ? 1 : 2;
    if (si !== lastSi) { lastSi = si; steps.forEach((s, i) => { s.classList.toggle('on', i === si); s.classList.toggle('done', i < si); }); }
    if (t >= FXT.verd[1] && !done) close();
    if (!done) raf = requestAnimationFrame(frame);
  };
  document.fonts?.ready ? document.fonts.ready.then(() => { raf = requestAnimationFrame(frame); }) : (raf = requestAnimationFrame(frame));

  // ---- scene data: logos (with their glow baked in once), number rain, where each scanned number flies to ----
  const X3 = { logo: {}, rain: [], fly: [] };
  for (const o of ['home', 'away']) { const u = teamLogo(S.game.sport, nm(o)); if (u) { const im = new Image(); im.decoding = 'async'; im.src = u; X3.logo[o] = im; } }
  { const pool = D.blips.map(b => String(b.n)).concat(D.chips.map(q => String(q.n))); const r = fxRng(D.title.length * 7919 + 17);
    for (let i = 0; i < 16; i++) X3.rain.push({ x: (i + .5) / 16 + (r() - .5) * .03, v: .00004 + r() * .00006, o: r(), nums: Array.from({ length: 9 }, () => pool[(r() * pool.length) | 0] || String((r() * 900 + 10) | 0)) });
    D.blips.forEach((b, i) => X3.fly.push({ n: b.n, a: b.a, r0: 1.15 + r() * .25, node: 1 + (i % 26), at: .05 + r() * .62 }));
    X3.dust = Array.from({ length: 60 }, () => ({ a: r() * 360, d: .2 + r() * 1.05, v: (r() - .5) * .004, tw: r() * 6.28, sz: .4 + r() * 1.2 }));
    X3.burst = Array.from({ length: 30 }, () => ({ a: r() * 360, v: .5 + r() * .8, sz: .6 + r() * 1.4 }));
    X3.sparks = Array.from({ length: 42 }, () => ({ a: .15 + r() * 2.84, v: .4 + r() * .9, sz: .6 + r() * 1.6, w: r() }));
    X3.bolt = [0, 1].map(() => Array.from({ length: 9 }, (_, k) => k === 0 || k === 8 ? 0 : (r() - .5) * 2)); }
  const layer = (w, h, paint) => { const k = document.createElement('canvas'); k.width = Math.ceil(w * dpr); k.height = Math.ceil(h * dpr); const x = k.getContext('2d'); x.setTransform(dpr, 0, 0, dpr, 0, 0); paint(x); return k; };
  const rgba = (col, a) => { const h = String(col).trim(); let m = /^#([0-9a-f]{6})$/i.exec(h); if (m) { const n = parseInt(m[1], 16); return `rgba(${n >> 16},${n >> 8 & 255},${n & 255},${a})`; }
    m = /^#([0-9a-f])([0-9a-f])([0-9a-f])$/i.exec(h); if (m) return `rgba(${parseInt(m[1] + m[1], 16)},${parseInt(m[2] + m[2], 16)},${parseInt(m[3] + m[3], 16)},${a})`; return h; };
  const FONT = (px, w, mono) => `${w} ${px.toFixed(1)}px ${mono ? '"Martian Mono",ui-monospace,monospace' : '"Instrument Sans",system-ui,sans-serif'}`;

  // everything that never moves is painted once per size into layers
  function build() {
    const s = size, c = s / 2, R0 = s * .4;
    L.s = s;
    // aurora + flower of life + the progress track
    L.bg = layer(s, s, x => {
      const blob = (bx, by, r, col, a) => { const g = x.createRadialGradient(bx, by, 0, bx, by, r); g.addColorStop(0, rgba(col, a)); g.addColorStop(1, rgba(col, 0)); x.fillStyle = g; x.fillRect(0, 0, s, s); };
      blob(c - s * .26, c - s * .1, s * .5, C.home, C.glow ? .16 : .1); blob(c + s * .26, c + s * .1, s * .5, C.away, C.glow ? .14 : .09); blob(c, c, s * .34, C.acc, C.glow ? .1 : .06);
      x.globalAlpha = .07; x.strokeStyle = C.acc; x.lineWidth = 1; const r = R0 * .34, P = (rr, a) => [c + rr * Math.cos((a - 90) * Math.PI / 180), c + rr * Math.sin((a - 90) * Math.PI / 180)], pts = [[c, c]];
      for (let k = 0; k < 6; k++) { pts.push(P(r, k * 60)); pts.push(P(r * 2, k * 60)); pts.push(P(r * Math.sqrt(3), 30 + k * 60)); }
      x.beginPath(); for (const [px, py] of pts) { x.moveTo(px + r, py); x.arc(px, py, r, 0, Math.PI * 2); } x.stroke();
      x.globalAlpha = .5; x.strokeStyle = C.line2; x.beginPath(); x.arc(c, c, R0 * 1.08, 0, Math.PI * 2); x.stroke();
      // fade the square out to a soft circle, so no edge ever shows
      x.globalAlpha = 1; x.globalCompositeOperation = 'destination-in'; const m = x.createRadialGradient(c, c, s * .3, c, c, s * .5); m.addColorStop(0, '#000'); m.addColorStop(1, 'rgba(0,0,0,0)'); x.fillStyle = m; x.fillRect(0, 0, s, s); x.globalCompositeOperation = 'source-over';
    });
    // one column of falling numbers, faded from tail to head
    const fs = s * .016, step = s * .045;
    L.rain = X3.rain.map(col => layer(s * .08, step * 9 + fs, x => { x.font = FONT(fs, 400, true); x.textAlign = 'center'; x.textBaseline = 'middle';
      col.nums.forEach((n, k) => { const head = k === col.nums.length - 1; x.globalAlpha = head ? .5 : .07 + .02 * k; x.fillStyle = head ? C.acc2 : C.ink3; x.fillText(n, s * .04, fs / 2 + k * step); }); }));
    // team logos with their glow
    L.logo = {};
    for (const o of ['home', 'away']) { const im = X3.logo[o]; if (!(im && im.complete && im.naturalWidth)) continue; const w = s * .06 * 1.3, pad = s * .03, col = o === 'home' ? C.home : C.away;
      L.logo[o] = layer(w + pad * 2, w + pad * 2, x => { x.shadowColor = C.glow ? 'rgba(235,240,255,.9)' : rgba(col, .8); x.shadowBlur = s * .012 * dpr; x.drawImage(im, pad, pad, w, w); x.shadowBlur = s * .005 * dpr; x.drawImage(im, pad, pad, w, w); }); L.logo[o].pad = pad; }
    L.logoN = Object.keys(L.logo).length;
  }

  function draw(t) {
    if (L.s !== size || L.logoN !== Object.values(X3.logo).filter(im => im.complete && im.naturalWidth).length) build();
    const s = size, c = s / 2, R0 = s * .4;
    // the verdict: sword raised, swung down into the ring (impact), the light runs to the pick
    const tg = fxTarget(), vt = t - FXT.verd[0], plunge = 0, imp = vt - FX_HIT, hit = imp >= 0;
    const ignite = 0, dH = D.hubs.find(h => h.o === 'draw'), drawAt = [c, c + (dH ? dH.y : -.42) * R0], bolt = fxEase((imp - 60) / 520), vV = fxEase((imp - 520) / 900), drain = fxEase((imp - 140) / 1300);
    const shake = hit && imp < 300 ? (1 - imp / 300) * s * .007 : 0, shx = shake * Math.sin(imp * .9), shy = shake * Math.cos(imp * 1.3);
    ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.clearRect(0, 0, cv.width, cv.height); ctx.setTransform(dpr, 0, 0, dpr, shx * dpr, shy * dpr);
    const rad = a => (a - 90) * Math.PI / 180, P = (r, a) => [c + r * Math.cos(rad(a)), c + r * Math.sin(rad(a))], TAU = Math.PI * 2;
    let curFont = '';
    const font = (px, w = 500, mono = true) => { const f = FONT(px, w, mono); if (f !== curFont) { ctx.font = f; curFont = f; } };
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    const text = (str, x, y, col, px, w, mono = true, align = 'center', alpha = 1) => { if (alpha <= .01) return; ctx.globalAlpha = alpha; font(px, w, mono); ctx.fillStyle = col; if (align !== 'center') ctx.textAlign = align; ctx.fillText(str, x, y); if (align !== 'center') ctx.textAlign = 'center'; };
    // halo = a glow sprite; skipped in the light theme unless asked for
    const halo = (x, y, r, col, a, force) => { if ((!C.glow && !force) || a <= .01) return; ctx.globalAlpha = Math.min(1, a); ctx.drawImage(fxSprite(col), x - r, y - r, r * 2, r * 2); };
    const dot = (x, y, r, col) => { ctx.beginPath(); ctx.arc(x, y, r, 0, TAU); ctx.fillStyle = col; ctx.fill(); };
    const circ = (x, y, r) => { ctx.beginPath(); ctx.arc(x, y, r, 0, TAU); ctx.stroke(); };
    const colOf = o => o === 'home' ? C.home : o === 'away' ? C.away : C.draw;
    const boot = fxEase(t / 700);

    // 1) still layer: aurora, flower of life, progress track
    ctx.globalAlpha = boot; ctx.drawImage(L.bg, 0, 0, s, s);
    // 2) number rain, kept inside the circle
    ctx.save(); ctx.beginPath(); ctx.arc(c, c, s * .47, 0, TAU); ctx.clip();
    X3.rain.forEach((col, i) => { const im = L.rain[i], h = im.height / dpr, y0 = ((t * col.v + col.o) % 1) * s * 1.4 - s * .4; if (y0 > s || y0 + h < 0) return; ctx.globalAlpha = boot * .8; ctx.drawImage(im, col.x * s - s * .04, y0, s * .08, h); });
    ctx.restore();
    // 3) progress arc with a bright head
    const prog = fxClamp(t / FXT.verd[0]);
    ctx.globalAlpha = boot; ctx.beginPath(); ctx.arc(c, c, R0 * 1.08, rad(0), rad(360 * prog)); ctx.strokeStyle = C.acc2; ctx.lineWidth = 2; ctx.lineCap = 'round'; ctx.stroke(); ctx.lineCap = 'butt';
    { const [hx, hy] = P(R0 * 1.08, 360 * prog); halo(hx, hy, s * .05, C.acc2, boot * .6); ctx.globalAlpha = boot; dot(hx, hy, s * .005, '#fff'); }
    // stardust: three brightness groups, each one path
    { const B = [[], [], []]; for (const d of X3.dust) { const tw = .5 + .5 * Math.sin(t * .003 + d.tw); B[tw > .66 ? 2 : tw > .33 ? 1 : 0].push([...P(R0 * d.d, d.a + t * d.v), d.sz * (s / 900) * (1 + tw * .6)]); }
      B.forEach((pts, k) => { if (!pts.length) return; ctx.globalAlpha = boot * (.14 + .2 * k); ctx.beginPath(); for (const [x, y, r] of pts) { ctx.moveTo(x + r, y); ctx.arc(x, y, r, 0, TAU); } ctx.fillStyle = C.glow ? '#fff' : C.acc2; ctx.fill(); }); }
    // two tilted orbits, each with a small moon
    for (const [k, tilt, sp, col] of [[1.0, -18, .00035, C.acc2], [.82, 24, -.0005, C.gold]]) {
      const tr = tilt * Math.PI / 180; ctx.globalAlpha = boot * .16; ctx.strokeStyle = col; ctx.lineWidth = 1.2; ctx.beginPath(); ctx.ellipse(c, c, R0 * k, R0 * k * .32, tr, 0, TAU); ctx.stroke();
      const th = t * sp, mx = Math.cos(th) * R0 * k, my = Math.sin(th) * R0 * k * .32, ca = Math.cos(tr), sa = Math.sin(tr), front = Math.sin(th) > 0, x = c + mx * ca - my * sa, y = c + mx * sa + my * ca;
      halo(x, y, s * .025, col, boot * (front ? .7 : .25)); ctx.globalAlpha = boot * (front ? .9 : .35); dot(x, y, s * (front ? .006 : .004), col);
    }
    // a soft shockwave each time a new stage starts
    for (const t1 of [FXT.ciph[0], FXT.link[0], FXT.verd[0]]) { const q = (t - t1) / 1400; if (q <= 0 || q >= 1) continue; ctx.globalAlpha = (1 - q) * .5; ctx.strokeStyle = C.acc2; ctx.lineWidth = 2 * (1 - q) + .5; circ(c, c, R0 * (.15 + q * 1.05)); }
    ctx.globalAlpha = 1;

    // ---- the constellation guardian: summoned from the rune ring, raises his sword at the verdict ----
    { const hp = h => [c + h.x * R0, c + h.y * R0];
      const pres = t < FXT.ciph[0] ? .9 : t < FXT.link[0] ? .9 - .55 * fxClamp((t - FXT.ciph[0]) / 600) : t < FXT.verd[0] ? .35 + .15 * fxClamp((t - FXT.link[0]) / 900) : (.5 + .5 * fxEase((t - FXT.verd[0]) / 700)) * (1 - .45 * fxEase((t - FXT.verd[0] - FX_HIT - 300) / 600)); // fades back after the cut, so the pick reads
      guardDraw(ctx, { s, c, t, T: FXT, C, k: pres * boot, dpr, cache: L, halo, dot, rgba, layer, nums: D.blips.slice(0, 22).map(b => b.n), hubs: D.hubs.map(hp), plunge, ignite, target: tg, drawAt, hit: FX_HIT, out: (L.gOut = L.gOut || {}) }); }

    // ---- 3D Metatron's cube, built edge by edge (near and far edges in two strokes) ----
    const cube = (r, spin, built, alpha, flat) => {
      const ay = spin, ax = .45 + Math.sin(spin * .7) * .25, cy = Math.cos(ay), sy = Math.sin(ay), cx = Math.cos(ax), sx = Math.sin(ax);
      const pr = MO_NODES.map(([x, y, z]) => { let X = x * cy + z * sy, Z = -x * sy + z * cy, Y = y * cx - Z * sx; Z = y * sx + Z * cx; Z *= 1 - flat; const k = 3.2 / (3.2 + Z * .5); return [c + X * r * k / 2, c + Y * r * k / 2, Z]; });
      const n = Math.floor(MO_EDGES.length * fxClamp(built)), near = new Path2D(), far = new Path2D();
      for (let i = 0; i < n; i++) { const [a, b] = MO_EDGES[i], A = pr[a], B = pr[b], p = A[2] + B[2] < 0 ? near : far; p.moveTo(A[0], A[1]); p.lineTo(B[0], B[1]); }
      ctx.strokeStyle = C.acc2; ctx.lineWidth = 1; ctx.globalAlpha = alpha * .34; ctx.stroke(near); ctx.globalAlpha = alpha * .2; ctx.stroke(far);
      const dots = new Path2D();
      pr.forEach(([x, y, z], i) => { if (i && fxClamp(built * 1.3) < i / 27) return; const k = (1 - z / 2.4) / 2, r2 = s * (.0035 + .003 * k) * (i ? 1 : 1.6);
        if (i) { dots.moveTo(x + r2, y); dots.arc(x, y, r2, 0, TAU); if (k > .55) halo(x, y, s * .018, C.acc2, alpha * .5); } else { halo(x, y, s * .03, C.home, alpha * .7); ctx.globalAlpha = alpha; dot(x, y, r2, C.home); } });
      ctx.globalAlpha = alpha * .85; ctx.fillStyle = '#fff'; ctx.fill(dots); ctx.globalAlpha = 1; return pr;
    };

    // ---- stage 1: gathering the numbers into the geometry ----
    const kA = fxAlpha(t, FXT.scan), uA = fxU(t, FXT.scan);
    if (kA > 0) {
      const pr = cube(R0 * .78, t * .0006, fxEase(uA * 1.5), kA, 0);
      let landed = 0; const trails = new Path2D(), rings = new Path2D();
      font(s * .015, 400); ctx.fillStyle = C.ink2;
      for (const f of X3.fly) {
        const raw = (uA - f.at) / .28, q = fxEase(raw); if (q <= 0) continue;
        if (q >= 1) { landed++; const lq = (raw - 1) * 4; if (lq < 1) { const [nx, ny] = pr[f.node], rr = s * (.004 + lq * .022); rings.moveTo(nx + rr, ny); rings.arc(nx, ny, rr, 0, TAU); } continue; }
        const [sx0, sy0] = P(R0 * f.r0, f.a), [tx, ty] = pr[f.node], x = sx0 + (tx - sx0) * q, y = sy0 + (ty - sy0) * q;
        ctx.globalAlpha = kA * (1 - q) * .9; ctx.fillText(String(f.n), x, y);
        trails.moveTo(sx0 + (tx - sx0) * Math.max(0, q - .15), sy0 + (ty - sy0) * Math.max(0, q - .15)); trails.lineTo(x, y);
      }
      ctx.strokeStyle = C.acc2; ctx.lineWidth = 1; ctx.globalAlpha = kA * .4; ctx.stroke(trails); ctx.globalAlpha = kA * .5; ctx.stroke(rings);
      // key numbers settle gold around the figure, each with where it came from
      D.locks.forEach((Lk, i) => {
        const lu = fxEase((uA - .3 - i * .18) / .16); if (lu <= 0) return;
        const [x, y] = P(R0 * (.86 + (1 - lu) * .3), Lk.a), pu = .5 + .5 * Math.sin(t * .004 + i);
        halo(x, y, s * .06, C.gold, kA * lu * (.35 * pu + .15), true);
        text(String(Lk.n), x, y, C.gold, s * .036, 650, false, 'center', kA * lu);
        if (Lk.tag) text(Lk.tag, x, y + s * .034, C.ink2, s * .014, 400, true, 'center', kA * lu * .85);
      });
      text(`${landed} numbers`, c, c + R0 * .66, C.ink3, s * .016, 500, true, 'center', kA * .9);
    }

    // ---- stage 2: the name through the ciphers ----
    const kB = fxAlpha(t, FXT.ciph), uB = fxU(t, FXT.ciph);
    if (kB > 0) {
      cube(R0 * .78, t * .0006, 1, kB * .35, fxEase(uB * 2) * .9); // the figure settles flat behind
      const letters = D.who.replace(/\s/g, ''), typed = Math.floor(fxClamp(uB / .3) * letters.length), typedSet = new Set(letters.slice(0, typed));
      // the alphabet ring: dim letters in one pass, the name's letters bright
      font(s * .016, 400); ctx.fillStyle = C.ink3; ctx.globalAlpha = kB * .45;
      for (let i = 0; i < 26; i++) { const ch = String.fromCharCode(65 + i); if (typedSet.has(ch)) continue; const [x, y] = P(R0 * .95, i * 360 / 26 + uB * 30); ctx.fillText(ch, x, y); }
      for (let i = 0; i < 26; i++) { const ch = String.fromCharCode(65 + i); if (!typedSet.has(ch)) continue; const [x, y] = P(R0 * .95, i * 360 / 26 + uB * 30); halo(x, y, s * .03, C.acc2, kB * .6); text(ch, x, y, '#fff', s * .022, 700, true, 'center', kB); }
      ctx.globalAlpha = kB * .14; ctx.strokeStyle = C.gold; ctx.lineWidth = 1; ctx.beginPath();
      for (const off of [0, 60]) { for (let i = 0; i < 3; i++) { const [x, y] = P(R0 * .7, off + i * 120 - uB * 40); i ? ctx.lineTo(x, y) : ctx.moveTo(x, y); } ctx.closePath(); }
      ctx.stroke();
      if (typed > 0 && typed < letters.length + 1) { const ch = letters[Math.min(typed, letters.length) - 1], i = ch.charCodeAt(0) - 65, [lx, ly] = P(R0 * .95, i * 360 / 26 + uB * 30);
        const g = ctx.createLinearGradient(lx, ly, c, c); g.addColorStop(0, rgba(C.acc2, .7)); g.addColorStop(1, rgba(C.acc2, 0)); ctx.globalAlpha = kB; ctx.strokeStyle = g; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.moveTo(lx, ly); ctx.lineTo(c, c); ctx.stroke(); }
      // four ciphers as glowing orbs on a turning square, joined into a star
      const cols = [C.acc2, C.home, C.away, C.gold], orb = D.ciphers.map((cp, i) => { const [x, y] = P(R0 * .52, 45 + i * 90 + uB * 25); return { cp, x, y, col: cols[i], pr: fxEase((uB - .12 - i * .1) / .3) }; });
      ctx.strokeStyle = C.acc2; ctx.lineWidth = 1;
      orb.forEach((a, i) => orb.forEach((b, j) => { if (j <= i || Math.min(a.pr, b.pr) <= 0) return; ctx.globalAlpha = kB * .25 * Math.min(a.pr, b.pr); ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke(); }));
      for (const o of orb) {
        if (o.pr <= 0) continue; const r = s * .052 * (.6 + .4 * o.pr);
        halo(o.x, o.y, r * 2, o.col, kB * o.pr * .45, true);
        ctx.globalAlpha = kB * o.pr; ctx.beginPath(); ctx.arc(o.x, o.y, r, 0, TAU); ctx.fillStyle = rgba(C.bg1, .85); ctx.fill(); ctx.strokeStyle = o.col; ctx.lineWidth = 1.5; ctx.stroke();
        text(String(Math.round(o.cp.v * o.pr)), o.x, o.y - r * .12, '#fff', s * .026, 650, false, 'center', kB * o.pr);
        text(o.cp.short.toUpperCase(), o.x, o.y + r * .45, o.col, s * .011, 500, true, 'center', kB * o.pr);
      }
      // the name, with each letter's value under it
      const cw = Math.min(s * .032, R0 * 1.1 / Math.max(D.who.length, 1)); let k = 0;
      [...D.who].forEach((ch, i) => { const x = c + (i - (D.who.length - 1) / 2) * cw; if (ch === ' ') return; const on = k++ < typed;
        text(ch, x, c - s * .02, on ? '#fff' : C.line2, Math.min(s * .03, cw * 1.05), 700, false, 'center', kB);
        if (on) text(String(D.redOf(ch)), x, c + s * .022, C.gold, Math.min(s * .015, cw * .6), 500, true, 'center', kB); });
      // date numbers drift round the outside; the key ones glow gold
      D.chips.forEach((q, j) => { const [x, y] = P(R0 * .8, q.a - uB * 50), on = q.gold && uB > .45 + j * .02; if (on) halo(x, y, s * .035, C.gold, kB * .5);
        text(String(q.n), x, y, on ? C.gold : C.ink3, s * (on ? .02 : .015), on ? 650 : 400, true, 'center', kB * (on ? 1 : .55)); });
    }

    // ---- stage 3: the constellation forms around each team, then the verdict ----
    const kC = fxClamp((t - FXT.link[0]) / 320), uC = fxU(t, FXT.link);
    if (kC > 0) {
      const X = v => c + v * R0, Y = v => c + v * R0, dim = o => D.lean ? (o === D.lean ? 1 : 1 - .65 * vV) : 1;
      const winH = D.lean && D.hubs.find(h => h.o === D.lean);
      const posOf = nd => { if (nd.hub) return [X(nd.tx), Y(nd.ty), 1]; const q = fxEase((uC - nd.at) / .24); let x = nd.sx + (nd.tx - nd.sx) * q, y = nd.sy + (nd.ty - nd.sy) * q;
        if (winH && nd.o !== D.lean && drain > 0) { const k = drain * .82, sw = Math.sin(drain * Math.PI) * .12; x += (winH.x - x) * k + sw * (nd.ty - winH.y); y += (winH.y - y) * k - sw * (nd.tx - winH.x); } // the other side's stars are pulled in, spiralling
        return [X(x), Y(y), q]; };
      // sri yantra blooms behind the winner
      const win = D.lean && D.hubs.find(h => h.o === D.lean);
      if (win && vV > 0) {
        const x = X(win.x), y = Y(win.y), r = s * .16 * fxEase(vV * 1.2), col = colOf(win.o);
        halo(x, y, r * 1.4, col, vV * .35);
        ctx.save(); ctx.translate(x, y); ctx.rotate(t * .0003); ctx.globalAlpha = vV * .6; ctx.strokeStyle = col; ctx.lineWidth = 1.1; ctx.beginPath();
        for (const [k2, up] of [[1, 1], [.8, -1], [.62, 1], [.66, -1], [.42, 1], [.46, -1], [.24, -1], [.3, 1], [.12, -1]]) { for (let i = 0; i < 3; i++) { const a = (up > 0 ? -90 : 90) + i * 120, px = Math.cos(a * Math.PI / 180) * r * k2, py = Math.sin(a * Math.PI / 180) * r * k2 + (up > 0 ? -1 : 1) * r * k2 * .08; i ? ctx.lineTo(px, py) : ctx.moveTo(px, py); } ctx.closePath(); }
        ctx.moveTo(r * 1.08, 0); ctx.arc(0, 0, r * 1.08, 0, TAU); ctx.moveTo(r * 1.18, 0); ctx.arc(0, 0, r * 1.18, 0, TAU); ctx.stroke(); ctx.restore();
        const bq = fxClamp(fxU(t, FXT.verd) * 1.6);
        if (bq < 1) { const bp = new Path2D(); for (const b of X3.burst) { const d = s * .07 + s * .22 * b.v * fxEase(bq), a = b.a * Math.PI / 180, bx = x + Math.cos(a) * d, by = y + Math.sin(a) * d, br = b.sz * (s / 800) * (1 - bq * .5); bp.moveTo(bx + br, by); bp.arc(bx, by, br, 0, TAU); } ctx.globalAlpha = (1 - bq) * .9; ctx.fillStyle = col; ctx.fill(bp); }
        { const rq = fxClamp(fxU(t, FXT.verd) * 1.3); ctx.globalAlpha = (1 - rq) * .7; ctx.strokeStyle = col; ctx.lineWidth = 2; circ(x, y, s * .06 + s * .2 * fxEase(rq)); }
      }
      // links: finished ones in one stroke per team, growing ones one by one
      const full = {}, pulses = {};
      for (const [a, b] of D.edges) {
        const e = fxEase((uC - Math.max(a.at, b.at || 0) - .24) / .1); if (e <= 0) continue;
        const [x0, y0] = posOf(a), [x1, y1] = posOf(b);
        if (e < 1) { ctx.beginPath(); ctx.moveTo(x0, y0); ctx.lineTo(x0 + (x1 - x0) * e, y0 + (y1 - y0) * e); ctx.strokeStyle = colOf(a.o); ctx.lineWidth = 1; ctx.globalAlpha = kC * .35 * dim(a.o); ctx.stroke(); continue; }
        (full[a.o] || (full[a.o] = new Path2D())).moveTo(x0, y0); full[a.o].lineTo(x1, y1);
        const ph = (t * .0009 + (a.tx + (b.tx || 0)) * 3.7) % 1; if (ph < .55) { const q = ph / .55, px = x0 + (x1 - x0) * q, py = y0 + (y1 - y0) * q, pr2 = s * .0028 * (.5 + Math.sin(q * Math.PI)); (pulses[a.o] || (pulses[a.o] = new Path2D())).moveTo(px + pr2, py); pulses[a.o].arc(px, py, pr2, 0, TAU); }
      }
      ctx.lineWidth = 1;
      for (const o in full) { ctx.strokeStyle = colOf(o); ctx.globalAlpha = kC * .35 * dim(o); ctx.stroke(full[o]); }
      for (const o in pulses) { ctx.fillStyle = '#fff'; ctx.globalAlpha = kC * .8 * dim(o); ctx.fill(pulses[o]); }
      // stars: plain ones in one fill per team, the gold peaks on their own
      const plain = {};
      font(s * .013, 400);
      for (const nd of D.nodes) {
        if (uC < nd.at) continue; const [x, y, q] = posOf(nd);
        if (nd.peak) {
          const pu = .5 + .5 * Math.sin(t * .006 + nd.tx * 9); if (q >= 1) halo(x, y, s * .05, C.gold, kC * (.3 + .3 * pu) * dim(nd.o), true);
          ctx.globalAlpha = kC * dim(nd.o); dot(x, y, s * .007, C.gold);
          if (q >= 1) text(String(nd.n), x + s * .012, y - s * .012, C.gold, s * .019, 700, true, 'left', kC * dim(nd.o));
          continue;
        }
        const r2 = s * .0038; (plain[nd.o] || (plain[nd.o] = new Path2D())).moveTo(x + r2, y); plain[nd.o].arc(x, y, r2, 0, TAU);
        if (q >= 1) { ctx.globalAlpha = kC * dim(nd.o) * .7; font(s * .013, 400); ctx.fillStyle = C.ink2; ctx.textAlign = 'left'; ctx.fillText(String(nd.n), x + s * .012, y - s * .012); ctx.textAlign = 'center'; }
      }
      for (const o in plain) { ctx.globalAlpha = kC * dim(o); ctx.fillStyle = '#fff'; ctx.fill(plain[o]); }
      // the strike: ripples across the ground, a flower of life bursting from the blade, sparks thrown up
      if (hit) {
        // the cut lands on the picked team (a draw: the blade in the ground at his feet); the light runs from the blade tip
        const ix = tg ? tg[0] : drawAt[0], iy = tg ? tg[1] : drawAt[1], sq2 = 1, [ox0, oy0] = tg && L.gOut?.tip ? L.gOut.tip : [ix, iy];
        for (let i = 0; i < 3; i++) { const q = fxEase((imp - i * 130) / 1100); if (q <= 0 || q >= 1) continue; ctx.globalAlpha = (1 - q) * .85; ctx.strokeStyle = i % 2 ? C.acc2 : C.gold; ctx.lineWidth = 2.4 * (1 - q) + .5; ctx.beginPath(); ctx.ellipse(ix, iy, s * (.06 + .3 * q), s * (.06 + .3 * q) * sq2, 0, 0, TAU); ctx.stroke(); }
        const gq = fxEase(imp / 1000);
        if (gq < 1) { const fr = s * (.02 + .12 * gq), fy = iy; halo(ix, fy, fr * 3, C.gold, (1 - gq) * .8, true);
          ctx.save(); ctx.translate(ix, fy); ctx.rotate(gq * 1.2); ctx.globalAlpha = (1 - gq) * .8; ctx.strokeStyle = C.gold; ctx.lineWidth = 1.2; ctx.beginPath();
          for (let k = 0; k < 7; k++) { const px = k ? Math.cos(k * Math.PI / 3) * fr : 0, py = k ? Math.sin(k * Math.PI / 3) * fr : 0; ctx.moveTo(px + fr, py); ctx.arc(px, py, fr, 0, TAU); }
          ctx.moveTo(fr * 2, 0); ctx.arc(0, 0, fr * 2, 0, TAU);
          for (const off of [0, Math.PI]) for (let k = 0; k <= 3; k++) { const a = off - Math.PI / 2 + k * TAU / 3; k ? ctx.lineTo(Math.cos(a) * fr * 2, Math.sin(a) * fr * 2) : ctx.moveTo(Math.cos(a) * fr * 2, Math.sin(a) * fr * 2); }
          ctx.stroke(); ctx.restore(); }
        if (tg && L.gOut) { const cq = fxClamp(imp / 160), cf = 1 - fxClamp((imp - 300) / 700), ang = L.gOut.th + Math.PI, len = s * .2 * fxEase(cq), ux = Math.cos(ang), uy = Math.sin(ang);
          if (cf > 0) { ctx.lineCap = 'round'; ctx.globalCompositeOperation = C.glow ? 'lighter' : 'source-over';
            for (const [w, al, cl] of [[s * .03, .18, colOf(fxTop)], [s * .012, .5, C.gold], [s * .004, 1, '#ffffff']]) { ctx.globalAlpha = cf * al; ctx.strokeStyle = cl; ctx.lineWidth = w; ctx.beginPath(); ctx.moveTo(ix - ux * len, iy - uy * len); ctx.lineTo(ix + ux * len, iy + uy * len); ctx.stroke(); }
            ctx.globalCompositeOperation = 'source-over'; ctx.lineCap = 'butt'; } }
        const sq = imp / 1100;
        if (sq < 1) { const sp = new Path2D(); for (const p of X3.sparks) { const d = s * .34 * p.v * fxEase(sq), x = ix + Math.cos(p.a) * d, y = iy - Math.sin(p.a) * d * .9 + s * .25 * sq * sq, r = p.sz * (s / 800) * (1 - sq * .6); sp.moveTo(x + r, y); sp.arc(x, y, r, 0, TAU); }
          ctx.globalAlpha = (1 - sq) * .95; ctx.fillStyle = C.glow ? '#fff4d6' : C.gold; ctx.fill(sp); }
        // the light runs from the blade through the constellation to the pick (to both teams when there is no clear lean)
        const tos = fxHub ? [fxHub] : D.hubs.filter(h => h.o !== 'draw');
        tos.forEach((h, bi) => {
          const tx = X(h.x), ty = Y(h.y), col = colOf(h.o), off = X3.bolt[bi % 2], dx = tx - ox0, dy = ty - oy0, len = Math.hypot(dx, dy) || 1, nx = -dy / len, ny = dx / len, fade = 1 - fxClamp((imp - 900) / 600);
          if (bolt <= 0 || fade <= 0) return;
          const pts = off.map((o, k) => { const u = k / 8; return [ox0 + dx * u + nx * o * s * (tg ? .02 : .045), oy0 + dy * u + ny * o * s * (tg ? .02 : .045) + Math.sin(u * Math.PI) * s * (tg ? -.03 : .08)]; });
          const n = bolt * 8, path = new Path2D(); path.moveTo(pts[0][0], pts[0][1]); let hx = pts[0][0], hy = pts[0][1];
          for (let k = 1; k <= Math.ceil(n); k++) { const f = Math.min(1, n - (k - 1)), [ax, ay] = pts[k - 1], [bx, by] = pts[k]; hx = ax + (bx - ax) * f; hy = ay + (by - ay) * f; path.lineTo(hx, hy); }
          ctx.lineCap = 'round'; ctx.lineJoin = 'round'; ctx.globalCompositeOperation = C.glow ? 'lighter' : 'source-over';
          for (const [w, a, cl] of [[s * .026, .16, col], [s * .01, .45, col], [s * .0035, 1, '#ffffff']]) { ctx.globalAlpha = fade * a; ctx.strokeStyle = cl; ctx.lineWidth = w; ctx.stroke(path); }
          ctx.globalCompositeOperation = 'source-over'; ctx.lineCap = 'butt'; ctx.lineJoin = 'miter';
          if (bolt < 1) halo(hx, hy, s * .05, '#ffffff', fade, true);
        });
        // a pillar of light rises through the pick
        if (winH && vV > 0) { const px = X(winH.x), col = colOf(winH.o), w = s * .05 * (1 + .6 * (1 - vV)), a = .55 * Math.sin(Math.min(1, vV * 1.3) * Math.PI) + .22 * vV;
          const pg = ctx.createLinearGradient(0, 0, 0, s); pg.addColorStop(0, rgba(col, 0)); pg.addColorStop(.35, rgba(col, .5)); pg.addColorStop(.5, 'rgba(255,255,255,.85)'); pg.addColorStop(.65, rgba(col, .5)); pg.addColorStop(1, rgba(col, 0));
          ctx.globalCompositeOperation = C.glow ? 'lighter' : 'source-over'; ctx.globalAlpha = a; ctx.fillStyle = pg; ctx.fillRect(px - w * .5, 0, w, s); ctx.globalAlpha = a * .35; ctx.fillRect(px - w * 1.6, 0, w * 3.2, s); ctx.globalCompositeOperation = 'source-over'; }
      }
      // the teams: their logos in glowing rings, share counting up under them
      for (const h of D.hubs) {
        const isWin = D.lean === h.o, r = s * .06 * (1 + (isWin ? .18 * vV : D.lean ? -.22 * vV : 0)), x = X(h.x), y = Y(h.y), col = colOf(h.o), shown = h.p * fxEase(uC * 1.4), lg = L.logo[h.o];
        halo(x, y, r * 2.2, col, kC * dim(h.o) * (.5 + (isWin ? .4 * vV : 0)), true);
        ctx.globalAlpha = kC * dim(h.o); ctx.beginPath(); ctx.arc(x, y, r, 0, TAU); ctx.fillStyle = rgba(C.bg1, .92); ctx.fill(); ctx.strokeStyle = col; ctx.lineWidth = 2 + (isWin ? vV : 0); ctx.stroke();
        if (lg) { const w = lg.width / dpr, sc = r / (s * .06); ctx.drawImage(lg, x - w * sc / 2, y - w * sc / 2, w * sc, w * sc); }
        else { const hl = h.label.length > 8 ? h.label.slice(0, 7) + '.' : h.label; text(hl, x, y, col, Math.min(s * .018, r * 1.6 / Math.max(4, hl.length)), 700, true, 'center', kC * dim(h.o)); }
        text(`${Math.round(shown * 100)}%`, x, y + r + s * .034, isWin && vV > .5 ? col : '#fff', s * .03, 650, false, 'center', kC * dim(h.o));
      }
      // the verdict: the pick in large type, then a split bar like the decode page's
      if (vV > 0) {
        const top = D.hubs.slice().sort((a, b) => b.p - a.p)[0], lab = D.lean ? D.pickLabel : R.outcomes[top.o].label, col = colOf(D.lean || top.o), y = c + R0 * .62;
        text(D.lean ? 'PICK' : 'PICK · NO CLEAR LEAN', c, y - s * .05, C.ink3, s * .013, 500, true, 'center', vV);
        halo(c, y, s * .12, col, vV * .3);
        text(lab, c, y, col, Math.min(s * .05, s * .95 / Math.max(8, lab.length) * 1.7), 650, false, 'center', vV);
        const bw = s * .5, bh = s * .016, bx = c - bw / 2, by = y + s * .05, hw = bw * (D.home / Math.max(.001, D.home + D.away)) * fxEase(vV * 1.3);
        const rr = (x0, w) => { ctx.beginPath(); ctx.roundRect ? ctx.roundRect(x0, by, w, bh, bh / 2) : ctx.rect(x0, by, w, bh); ctx.fill(); };
        ctx.globalAlpha = vV; ctx.fillStyle = rgba(C.line2, .6); rr(bx, bw);
        ctx.fillStyle = C.home; rr(bx, Math.max(bh, hw));
        ctx.fillStyle = C.away; const aw = (bw - hw) * fxEase(vV * 1.3); rr(bx + bw - aw, Math.max(bh, aw - 3));
      }
    }
    if (hit && imp < 420) { const tg2 = fxTarget(); halo(tg2 ? tg2[0] : drawAt[0], tg2 ? tg2[1] : drawAt[1], s * .4, '#ffffff', .4 * (1 - imp / 420), true); } // a round flash, so no square edge
    ctx.globalAlpha = 1;
  }
}

/* ---------- the decode engine in a background thread (same engine file, same result), so a big decode never
   freezes the page or the animation. Falls back to the main thread if workers are not available. ---------- */
let ENG_W = null, ENG_N = 0; const ENG_Q = new Map();
function engWorker() {
  if (ENG_W !== null) return ENG_W;
  try {
    const src = document.querySelector('script[src*="build/code1.js"]')?.src; if (!src || typeof Worker === 'undefined') return (ENG_W = false);
    const code = `importScripts(${JSON.stringify(src)}); onmessage = e => { let r = null, err = null; try { r = GE.analyze(e.data.g, e.data.st); if (e.data.slim && r && r.outs) r = { outs: r.outs, lean: r.lean, pass: r.pass, passWhy: r.passWhy, error: r.error, scorerPick: r.scorerPick ? { name: r.scorerPick.name } : null, scorePick: r.scorePick ? { label: r.scorePick.label } : null, outcomes: Object.fromEntries(r.outs.map(o => [o, { label: r.outcomes[o].label, proj: r.outcomes[o].proj, z: r.outcomes[o].z, raw: r.outcomes[o].raw, best: (m => m ? { n: m.e.n, t: m.e.t, hit: m.sc.hits[0]?.t || '', v: m.str?.v || 0 } : null)((r.outcomes[o].matches || []).filter(m => !m.sc.hits.every(h => h.late)).sort((a, b) => (b.str?.v || 0) - (a.str?.v || 0))[0]) }])) }; } catch (x) { err = String(x && x.message || x); } postMessage({ id: e.data.id, r, err }); };`;
    ENG_W = new Worker(URL.createObjectURL(new Blob([code], { type: 'text/javascript' })));
    ENG_W.onmessage = e => { const q = ENG_Q.get(e.data.id); if (!q) return; ENG_Q.delete(e.data.id); e.data.err ? q.bad(new Error(e.data.err)) : q.ok(e.data.r); };
    ENG_W.onerror = () => { for (const q of ENG_Q.values()) q.bad(new Error('worker')); ENG_Q.clear(); ENG_W = false; };
  } catch (e) { ENG_W = false; }
  return ENG_W;
}
function analyzeAsync(g, st, slim) { // slim: only the pick comes back (a full decode is ~1.6 MB to copy back)
  const w = engWorker();
  const local = () => GE.analyze(g, st);
  if (!w) return Promise.resolve().then(local);
  return new Promise((ok, bad) => { const id = ++ENG_N; ENG_Q.set(id, { ok, bad }); try { w.postMessage({ id, g, st, slim: !!slim }); } catch (e) { ENG_Q.delete(id); bad(e); } }).catch(local);
}
// start the worker (and load the engine file in it) once the page is idle, so the first pick is quick too
setTimeout(() => (window.requestIdleCallback || (f => setTimeout(f, 300)))(() => { engWorker(); try { guardInit(); } catch (e) {} }), 1500); // the worker and the samurai's star map are made before the first match is picked
