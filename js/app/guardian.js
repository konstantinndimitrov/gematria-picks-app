/* ---------- The samurai: an armoured warrior in a wide stance, katana gripped in both fists, drawn as a
   constellation of connected stars (kabuto with crescent horns, menpo mask, shoulder plates, laced chest armour,
   tassets, shin guards). His shape is sampled once into points, each joined to its nearest neighbours.
   guardDraw() runs every frame of the analyzing sequence: a rune ring of the match's numbers summons him star by
   star, he stands behind the stages, and at the verdict he winds up and slashes toward the picked team (stepping
   aside first when the team is too close to the blade). A draw: he drives the blade into the ground. */
const GUARD_W = 200, GUARD_H = 440, GUARD_PIVOT = [100, 200], GUARD_KX = 1.14, GUARD_TIP = [106, 432], GUARD_IDLE = .55;
// left-side paths are mirrored onto the right (every x becomes 200 - x)
const guardMir = d => { let k = 0; return d.replace(/-?\d*\.?\d+/g, v => (d.startsWith('circle') ? v : (k++ % 2 ? v : String(200 - +v)))); };
const GUARD_SIDE = [ // [path, spacing, brightness], drawn on both sides
  ['M84 22C80 34 78 46 78 60', 7, .6],                                            // helmet ridge
  ['M94 54C84 40 74 22 77 4C80 18 88 32 98 46', 5, 1],                             // crescent horn (kuwagata)
  ['M66 62C56 70 48 82 42 96', 6, .9], ['M68 70C60 78 54 88 50 100', 7, .65], ['M70 78C64 86 60 94 58 104', 7, .55], ['M42 96C50 102 54 104 58 104', 6, .7], // neck guard (shikoro)
  ['M72 100L50 105L45 146L70 150Z', 6, .95],                                       // shoulder plate (sode), smaller
  ['M48 117L71 114', 8, .5], ['M47 128L70 127', 8, .5], ['M46 139L70 139', 8, .5],
  ['M50 147C50 158 54 168 56 178', 5, .85], ['M68 150C68 160 70 170 72 178', 5, .85], ['M56 178C60 183 68 183 72 178', 4, .8], // upper arm and elbow
  ['M52 160L69 162', 7, .45],
  ['M90 218L84 270', 9, .5],                                                       // tasset panel
  ['M58 270C46 292 40 316 38 334C36 358 34 380 32 398', 7, .9], ['M88 270C76 294 66 316 62 334C58 356 56 378 54 398', 7, .8], // leg
  ['M40 326C46 320 58 322 62 332', 6, .7], ['M36 352L58 356', 8, .5], ['M34 374L56 378', 8, .5], ['M54 284L82 288', 9, .45], ['M48 300L76 304', 9, .45],
  ['M30 398C22 402 16 408 18 412L58 412C60 406 58 400 54 398Z', 5, .9]             // foot
];
const GUARD_MID = [
  ['M66 60C64 36 80 20 100 18C120 20 136 36 134 60', 5, 1], ['M100 18L100 58', 7, .7], // helmet dome
  ['M60 60C80 54 120 54 140 60C122 66 78 66 60 60Z', 5, .9],                       // brim
  ['M92 44C92 34 108 34 108 44C104 38 96 38 92 44Z', 3, 1],                        // crescent moon crest
  ['M80 80C84 96 92 102 100 104C108 102 116 96 120 80', 6, .8], ['M88 90C94 86 106 86 112 90', 6, .55], // menpo mask
  ['M84 104C92 110 108 110 116 104', 6, .7],                                       // throat guard
  ['M74 104C70 140 72 180 78 216L122 216C128 180 130 140 126 104', 6, 1], ['M74 104C90 98 110 98 126 104', 6, .8], // chest armour (do)
  ...[120, 134, 148, 162, 176, 190, 204].map(y => [`M75 ${y}C90 ${y + 3} 110 ${y + 3} 125 ${y}`, 9, .42]),
  ['M76 214C90 220 110 220 124 214', 6, .8], ['M70 210L36 232', 7, .5], ['M72 216L38 238', 7, .5], // belt, scabbard
  ['M78 216L56 270L144 270L122 216Z', 6, .85], ['M70 234L130 234', 9, .45], ['M64 252L136 252', 9, .45], // tassets (kusazuri)
  ['M10 420C10 410 50 404 100 404C150 404 190 410 190 420C190 430 150 436 100 436C50 436 10 430 10 420Z', 7, .9] // ground
];
const GUARD_LINES = [...GUARD_MID, ...GUARD_SIDE, ...GUARD_SIDE.map(([d, st, b]) => [guardMir(d), st, b])];
// the inside of the figure, filled with faint stars (the face stays dark)
const GUARD_FILL = ['M60 60C64 30 80 16 100 16C120 16 136 30 140 60L158 104L42 104Z', 'M74 102L126 102L150 105L155 146L150 178L128 180L124 216L76 216L72 180L50 178L45 146L50 105Z', 'M78 216L122 216L144 270L56 270Z',
  'M58 270C46 292 40 316 38 334C36 358 34 380 32 398L54 398C56 378 58 356 62 334C66 316 76 294 88 270Z'].flatMap((d, i) => i === 3 ? [d, guardMir(d)] : [d]);
const GUARD_FACE = 'M78 62C78 60 122 60 122 62C124 80 116 98 100 102C84 98 76 80 78 62Z';
// the katana in its own frame: pointing straight down from the hands (the pivot); hilt, guard, slightly curved blade
const GUARD_SWORD = [['circle 100 181 2.5', 3, 1], ['M100 184L100 214', 4, 1], ['circle 100 217 5', 3, 1], ['M98 221C98 300 100 370 106 432', 5, 1.1], ['M102 221C103 300 106 366 106 432', 5, 1.1], ['M100 232C101 300 103 360 105 418', 9, .6]];
// both fists wrapped round the hilt, one above the other, in the sword's frame so they turn with it (gauntlets with
// finger bands and a thumb over the grip); the pivot sits between them
const GUARD_HANDS = [['M88 184C88 180 112 180 112 184L112 195C112 198 88 198 88 195Z', 2.8, 1], ['M88 203C88 200 112 200 112 203L112 214C112 217 88 217 88 214Z', 2.8, 1],
  ['M90 187.5L110 187.5', 3, .8], ['M90 191.5L110 191.5', 3, .8], ['M90 206.5L110 206.5', 3, .8], ['M90 210.5L110 210.5', 3, .8],
  ['M88 185C83 187 83 194 89 196', 2.8, .95], ['M112 204C117 206 117 213 111 215', 2.8, .95]];
// the forearms run live from each elbow to its fist (left arm to the upper fist, right arm to the lower), so the
// arms stay on the grip at every angle of the sword: [elbow x, elbow y, fist x, fist y] in figure units
const GUARD_ARMS = [[64, 180, 89, 190], [136, 180, 111, 209]];
let GUARD = null;

function guardInit() {
  if (GUARD) return GUARD;
  const P = [], S = [];
  let seed = 11; const r = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  // points every `step` units along a path of absolute M / L / C / Z commands (or "circle cx cy r"); our own sampler,
  // because the browser's getPointAtLength took about 70 ms here and froze the page while it loaded
  const along = (d, step, b, out, sword) => {
    const put = (x, y) => out.push({ x, y, b, tw: r() * 6.28, d: r(), sw: sword });
    if (d.startsWith('circle')) { const [cx, cy, rr] = d.split(' ').slice(1).map(Number), n = Math.max(6, Math.round(2 * Math.PI * rr / step)); for (let i = 0; i < n; i++) put(cx + Math.cos(i / n * 6.283) * rr, cy + Math.sin(i / n * 6.283) * rr); return; }
    const tk = d.match(/[MLCZ]|-?\d*\.?\d+/g); let i = 0, x = 0, y = 0, sx = 0, sy = 0, acc = step; const num = () => +tk[i++];
    const seg = f => { let px = x, py = y; for (let k = 1; k <= 24; k++) { const [qx, qy] = f(k / 24), dl = Math.hypot(qx - px, qy - py); acc += dl; while (acc >= step) { acc -= step; const u = 1 - acc / (dl || 1); put(px + (qx - px) * u, py + (qy - py) * u); } px = qx; py = qy; } };
    while (i < tk.length) { const c = tk[i++];
      if (c === 'M') { x = sx = num(); y = sy = num(); acc = step; }
      else if (c === 'L') { const x1 = num(), y1 = num(), x0 = x, y0 = y; seg(t => [x0 + (x1 - x0) * t, y0 + (y1 - y0) * t]); x = x1; y = y1; }
      else if (c === 'C') { const a1 = num(), b1 = num(), a2 = num(), b2 = num(), x1 = num(), y1 = num(), x0 = x, y0 = y; seg(t => { const m = 1 - t; return [m * m * m * x0 + 3 * m * m * t * a1 + 3 * m * t * t * a2 + t * t * t * x1, m * m * m * y0 + 3 * m * m * t * b1 + 3 * m * t * t * b2 + t * t * t * y1]; }); x = x1; y = y1; }
      else if (c === 'Z') { const x0 = x, y0 = y; seg(t => [x0 + (sx - x0) * t, y0 + (sy - y0) * t]); x = sx; y = sy; }
    } // any other token is skipped
  };
  for (const [d, st, b] of GUARD_LINES) along(d, st, b, P, false);
  for (const [d, st, b] of GUARD_SWORD) along(d, st, b, S, true);
  const H = []; for (const [d, st, b] of GUARD_HANDS) along(d, st, b, H, true);
  // stars scattered inside the armour (none on the face)
  try {
    const cx = document.createElement('canvas').getContext('2d'), sil = GUARD_FILL.map(d => new Path2D(d)), face = new Path2D(GUARD_FACE);
    const cell = new Map(), key = (x, y) => ((x / 12) | 0) + ',' + ((y / 12) | 0), near = (x, y) => { for (let gx = -1; gx <= 1; gx++) for (let gy = -1; gy <= 1; gy++) for (const p of cell.get(((x / 12 | 0) + gx) + ',' + ((y / 12 | 0) + gy)) || []) if ((p.x - x) ** 2 + (p.y - y) ** 2 < 150) return true; return false; };
    const add = p => { const k = key(p.x, p.y); (cell.get(k) || cell.set(k, []).get(k)).push(p); }; P.forEach(add);
    for (let i = 0, n = 0; i < 6000 && n < 200; i++) { const x = r() * GUARD_W, y = r() * GUARD_H; if (!sil.some(q => cx.isPointInPath(q, x, y)) || cx.isPointInPath(face, x, y) || near(x, y)) continue; const p = { x, y, b: .35 + r() * .3, tw: r() * 6.28, d: r(), sw: false }; P.push(p); add(p); n++; }
  } catch (e) {}
  const link = (pts, kN, maxD) => { const E = [], m2 = maxD * maxD; for (let i = 0; i < pts.length; i++) { const a = pts[i], near = []; for (let j = i + 1; j < pts.length; j++) { const dx = a.x - pts[j].x; if (dx * dx > m2) continue; const dd = dx * dx + (a.y - pts[j].y) ** 2; if (dd < m2) near.push([j, dd]); } near.sort((u, v) => u[1] - v[1]); for (let k = 0; k < Math.min(kN, near.length); k++) E.push([i, near[k][0]]); } return E; };
  GUARD = { P, S, H, E: link(P, 3, 24), ES: link(S, 2, 9), EH: link(H, 2, 4.5) };
  return GUARD;
}

/* one frame. g: { s, c, t, T (timeline), k (layer alpha), C (colours), dpr, cache (cleared on resize), halo, dot, rgba, layer, nums, hubs, target: [x,y]|null, col }
   fast path: once his body has formed it is painted into a cached layer and only the sword, eyes and a few twinkles are drawn live */
function guardDraw(ctx, g) {
  const G = guardInit(), { s, c, t, T, C } = g, K = g.cache, TAU = Math.PI * 2;
  const k = s * .8 / GUARD_H, kx = k * GUARD_KX, ox = c - GUARD_W * kx / 2, oy = c - s * .46, toX = x => ox + x * kx, toY = y => oy + y * k;
  const baseY = toY(414), ringRx = s * .36, ringRy = s * .07;
  const sum = fxClamp((t - T.sum[0]) / (T.sum[1] - T.sum[0])), solid = fxEase((t - T.sum[1] + 1000) / 1000);
  const pl = g.plunge || 0, ign = g.ignite || 0, vt = t - T.verd[0], HIT = g.hit || 1700, SW = 380; // pl: (a draw) the blade driven into the ground; ign: the ring flaring from it
  const pres = g.k, star = C.glow ? '#eaf6ff' : C.acc;
  const pvx0 = toX(GUARD_PIVOT[0]), pvy = toY(GUARD_PIVOT[1]), bladeL = (GUARD_TIP[1] - GUARD_PIVOT[1]) * k;
  // the pose: blade angle th (0 = straight down, positive = swung toward the screen's left), how far he has stepped aside, foreshortening
  let th, shift = 0, sc = 1, raise = 0, side = 1, thAt = null, flyX = 0, flyY = 0, flyA = 1, flying = 0;
  if (g.target) {
    const [tx, ty] = g.target, dx0 = tx - pvx0, dy = ty - pvy; side = dx0 >= 0 ? 1 : -1;
    // too close to the blade? step away from the team so the slash has room
    const need = bladeL * 1.12, hx = Math.sqrt(Math.max(0, need * need - dy * dy)), far = Math.min(s * .24, Math.max(0, hx - Math.abs(dx0)));
    shift = -side * far * fxInOut(vt / 900);
    // wind up over the far shoulder, then cut over the top and down to the team: the angle keeps turning one way
    const thT = Math.atan2(-(tx - (pvx0 - side * far)), dy), thR = side * 2.75, end = thT + side * 2 * Math.PI;
    thAt = v => { const wind = fxInOut(v / (HIT - SW - 100)), sw = fxClamp((v - (HIT - SW)) / SW), post = fxClamp((v - HIT) / 520);
      if (v <= 0) return [GUARD_IDLE + .03 * Math.sin(t * .002), 1];
      if (v < HIT - SW) return [GUARD_IDLE + (thR - GUARD_IDLE) * wind, 1 - .22 * wind];
      if (v < HIT) return [thR + (end - thR) * sw * sw, 1 - .22 * (1 - sw)];
      return [end + side * .14 * Math.sin(post * Math.PI), 1]; };
    [th, sc] = thAt(vt); raise = fxClamp(vt / (HIT - SW));
  } else {
    // a draw: he lifts the blade straight overhead, then throws it up; it flies through the Draw orb above him and is gone
    raise = fxInOut(vt / (HIT - SW - 80)); th = GUARD_IDLE + (Math.PI - GUARD_IDLE) * raise + (vt <= 0 ? .03 * Math.sin(t * .002) : 0); sc = 1 - .08 * raise;
    if (g.drawAt && vt > HIT - SW) {
      const tipY = pvy - bladeL * sc, dist = Math.max(s * .05, tipY - g.drawAt[1]), q = fxClamp((vt - (HIT - SW)) / SW), v = 2 * dist / SW;
      flyY = vt < HIT ? dist * q * q : dist + v * (vt - HIT); flyX = (g.drawAt[0] - pvx0) * Math.min(1, flyY / dist);
      flyA = 1 - fxClamp((vt - HIT - 40) / 260); flying = 1;
    }
  }
  const pvx = pvx0, cr = Math.cos(th) * sc, sr = Math.sin(th) * sc;
  const swX = p => pvx + (toX(p.x) - pvx) * cr - (toY(p.y) - pvy) * sr, swY = p => pvy + (toX(p.x) - pvx) * sr + (toY(p.y) - pvy) * cr + pl * pl * s * .11;
  if (g.out) { g.out.tip = [swX({ x: GUARD_TIP[0], y: GUARD_TIP[1] }) + shift + flyX, swY({ x: GUARD_TIP[0], y: GUARD_TIP[1] }) - flyY]; g.out.pivot = [pvx + shift, pvy]; g.out.th = th; g.out.side = side; }
  ctx.save(); ctx.translate(shift, 0);
  const lw = Math.max(.6, s * .0012), rOf = p => s * (.0014 + .0018 * p.b);
  // a faint aura behind him
  if (pres * sum > 0) g.halo(c, toY(200), s * .42, C.acc2, .1 * pres * sum + .12 * raise, true);
  // the rune ring: the match's numbers round an ellipse at his feet
  const ringIn = fxEase(sum * 1.6), burst = fxClamp((t - T.link[0]) / 1500), ringA = ringIn * (1 - burst);
  if (ringA > 0) {
    ctx.save(); ctx.translate(c, baseY); ctx.globalAlpha = ringA * .8; ctx.strokeStyle = C.gold; ctx.lineWidth = 1.4;
    ctx.beginPath(); ctx.ellipse(0, 0, ringRx, ringRy, 0, -Math.PI / 2, -Math.PI / 2 + TAU * ringIn); ctx.stroke();
    ctx.globalAlpha = ringA * .4; ctx.lineWidth = 1; ctx.beginPath(); ctx.ellipse(0, 0, ringRx * .84, ringRy * .84, 0, Math.PI / 2, Math.PI / 2 + TAU * ringIn);
    for (let i = 0; i < 48; i++) { if (i / 48 > ringIn) continue; const a = i / 48 * TAU + t * .0002; ctx.moveTo(Math.cos(a) * ringRx * .84, Math.sin(a) * ringRy * .84); ctx.lineTo(Math.cos(a) * ringRx * .92, Math.sin(a) * ringRy * .92); }
    ctx.stroke(); ctx.restore();
  }
  // the strike: the ring at his feet flares gold again, with a second ring of runes turning the other way
  if (ign > 0) {
    ctx.save(); ctx.translate(c, baseY); ctx.strokeStyle = C.gold;
    ctx.globalAlpha = ign; ctx.lineWidth = 2; ctx.beginPath(); ctx.ellipse(0, 0, ringRx, ringRy, 0, 0, TAU); ctx.stroke();
    ctx.globalAlpha = ign * .6; ctx.lineWidth = 1; ctx.beginPath(); ctx.ellipse(0, 0, ringRx * .84, ringRy * .84, 0, 0, TAU);
    for (let i = 0; i < 48; i++) { const a = i / 48 * TAU - t * .0004; ctx.moveTo(Math.cos(a) * ringRx * .84, Math.sin(a) * ringRy * .84); ctx.lineTo(Math.cos(a) * ringRx * (i % 4 ? .92 : 1), Math.sin(a) * ringRy * (i % 4 ? .92 : 1)); }
    ctx.stroke(); ctx.restore(); g.halo(c, baseY, s * .2, C.gold, ign * .5, true);
  }
  const nums = g.nums || [];
  ctx.font = `600 ${(s * .016).toFixed(1)}px "Martian Mono",ui-monospace,monospace`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillStyle = C.gold;
  nums.forEach((n, i) => {
    const f = i / nums.length, on = fxEase((ringIn - f) * 5); if (on <= 0) return;
    const a = f * TAU - Math.PI / 2 + t * .00025, hx = c + Math.cos(a) * ringRx * 1.1, hy = baseY + Math.sin(a) * ringRy * 1.3;
    let x = hx, y = hy, al = on * (1 - burst);
    if (burst > 0 && g.hubs && g.hubs.length) { const [tx, ty] = g.hubs[i % g.hubs.length], q = fxEase(burst * 1.2 - (i % 5) * .04); x = hx + (tx - hx) * q; y = hy + (ty - hy) * q; al = on * (1 - burst * burst); }
    if (al <= .01) return; ctx.globalAlpha = al; ctx.fillText(String(n), x, y);
  });
  if (pres <= 0 || sum <= 0) { ctx.globalAlpha = 1; ctx.restore(); return; }
  // the body, painted once: web, then the stars in three brightness groups
  if (!K.guard) K.guard = g.layer(s, s, x => {
    x.beginPath(); for (const [i, j] of G.E) { const A = G.P[i], B = G.P[j]; x.moveTo(toX(A.x), toY(A.y)); x.lineTo(toX(B.x), toY(B.y)); }
    x.globalAlpha = .32; x.strokeStyle = C.acc2; x.lineWidth = lw; x.stroke();
    for (const [lo, hi, a] of [[0, .5, .55], [.5, .85, .8], [.85, 9, 1]]) { x.beginPath(); for (const p of G.P) { if (p.b < lo || p.b >= hi) continue; const r = rOf(p); x.moveTo(toX(p.x) + r, toY(p.y)); x.arc(toX(p.x), toY(p.y), r, 0, TAU); } x.globalAlpha = a * .8; x.fillStyle = star; x.fill(); }
  });
  if (sum >= 1 && solid >= 1) { ctx.globalAlpha = pres; ctx.drawImage(K.guard, 0, 0, s, s); }
  else {
    // summon: the stars fly up from the ring, all in a few fills
    const pos = (p, i, sw) => {
      const tx = sw ? swX(p) : toX(p.x), ty = sw ? swY(p) : toY(p.y), q = fxEase((sum - p.d * .5) / .5);
      if (q >= 1) return [tx, ty, 1];
      const a = (i * 2.399) % TAU, sx = c + Math.cos(a) * ringRx, sy = baseY + Math.sin(a) * ringRy;
      return [sx + (tx - sx) * q, sy + (ty - sy) * q - Math.sin(q * Math.PI) * s * .06 * p.d, q];
    };
    const PP = G.P.map((p, i) => pos(p, i, false)), fly = new Path2D(), sat = new Path2D(), web = new Path2D();
    G.P.forEach((p, i) => { const [x, y, q] = PP[i]; if (q < 1) { const r = s * .0022; fly.moveTo(x + r, y); fly.arc(x, y, r, 0, TAU); } else { const r = rOf(p); sat.moveTo(x + r, y); sat.arc(x, y, r, 0, TAU); } });
    if (solid > 0) for (const [i, j] of G.E) { const A = PP[i], B = PP[j]; if (A[2] < 1 || B[2] < 1) continue; web.moveTo(A[0], A[1]); web.lineTo(B[0], B[1]); }
    ctx.lineWidth = lw; ctx.strokeStyle = C.acc2; ctx.globalAlpha = solid * pres * .32; ctx.stroke(web);
    ctx.globalAlpha = pres * .9; ctx.fillStyle = C.gold; ctx.fill(fly); ctx.globalAlpha = pres * .7; ctx.fillStyle = star; ctx.fill(sat);
  }
  // a few bright stars twinkle on top
  if (sum >= 1) { if (!K.tw) K.tw = G.P.filter(p => p.b > .85).filter((_, i) => i % 2 === 0).slice(0, 36);
    for (const p of K.tw) { const tw = .5 + .5 * Math.sin(t * .003 + p.tw); g.halo(toX(p.x), toY(p.y), s * .012, C.acc2, pres * tw * .7); } }
  // the forearms (kote): two edges and a row of stars from each elbow to its fist, live
  if (solid > 0) { const aw = new Path2D(), ad = new Path2D();
    for (const [ex, ey, fx, fy] of GUARD_ARMS) {
      const x0 = toX(ex), y0 = toY(ey), x1 = swX({ x: fx, y: fy }), y1 = swY({ x: fx, y: fy }), L = Math.hypot(x1 - x0, y1 - y0) || 1, nx = -(y1 - y0) / L, ny = (x1 - x0) / L, w = 6.8 * k;
      for (const o of [-w, w]) { aw.moveTo(x0 + nx * o, y0 + ny * o); aw.lineTo(x1 + nx * o * .75, y1 + ny * o * .75); }
      const n = Math.max(5, Math.round(L / (3.6 * k))); for (let i = 0; i <= n; i++) { const u = i / n, cx2 = x0 + (x1 - x0) * u, cy2 = y0 + (y1 - y0) * u, r = s * .0032;
        for (const o of [-w, w]) { const x = cx2 + nx * o * (1 - .25 * u), y = cy2 + ny * o * (1 - .25 * u); ad.moveTo(x + r, y); ad.arc(x, y, r, 0, TAU); } }
    }
    ctx.lineWidth = lw * 1.6; ctx.strokeStyle = star; ctx.globalAlpha = solid * pres * .85; ctx.stroke(aw);
    ctx.globalAlpha = solid * pres; ctx.fillStyle = star; ctx.fill(ad); }
  // the sword, live (it turns at the verdict): web + stars in one stroke and one fill
  { const sp = G.S.map((p, i) => { const tx = swX(p) + flyX, ty = swY(p) - flyY, q = fxEase((sum - p.d * .5) / .5); if (q >= 1) return [tx, ty, 1]; const a = ((i + 500) * 2.399) % TAU, sx = c + Math.cos(a) * ringRx, sy = baseY + Math.sin(a) * ringRy; return [sx + (tx - sx) * q, sy + (ty - sy) * q - Math.sin(q * Math.PI) * s * .06 * p.d, q]; });
    const web = new Path2D(), dots = new Path2D(), big = 1 + raise * .6;
    if (solid > 0) for (const [i, j] of G.ES) { const A = sp[i], B = sp[j]; if (A[2] < 1 || B[2] < 1) continue; web.moveTo(A[0], A[1]); web.lineTo(B[0], B[1]); }
    G.S.forEach((p, i) => { const [x, y, q] = sp[i], r = (q < 1 ? s * .0022 : rOf(p)) * big; dots.moveTo(x + r, y); dots.arc(x, y, r, 0, TAU); });
    // in flight: a streak of light trails the blade from his hands
    if (flying && flyA > 0) { const hx = pvx, hy = pvy - 20 * k, bx = swX(G.S[0]) + flyX, by = swY(G.S[0]) - flyY, gr = ctx.createLinearGradient(hx, hy, bx, by);
      gr.addColorStop(0, 'rgba(255,255,255,0)'); gr.addColorStop(1, 'rgba(255,244,214,.9)'); ctx.lineCap = 'round'; ctx.globalCompositeOperation = C.glow ? 'lighter' : 'source-over';
      for (const [w, a] of [[s * .03, .25], [s * .008, .9]]) { ctx.globalAlpha = pres * flyA * a; ctx.strokeStyle = gr; ctx.lineWidth = w; ctx.beginPath(); ctx.moveTo(hx, hy); ctx.lineTo(bx, by); ctx.stroke(); }
      ctx.globalCompositeOperation = 'source-over'; ctx.lineCap = 'butt'; }
    ctx.lineWidth = lw; ctx.strokeStyle = raise > 0 ? '#ffffff' : C.acc2; ctx.globalAlpha = solid * pres * (.5 + .4 * raise) * flyA; ctx.stroke(web);
    ctx.globalAlpha = pres * .9 * flyA; ctx.fillStyle = sum < 1 ? C.gold : star; ctx.fill(dots);
    // the fists over the grip, turning with the sword: drawn after it so they sit on top, in the armour's colour
    const hp = G.H.map((p, i) => { const tx = swX(p), ty = swY(p), q = fxEase((sum - p.d * .5) / .5); if (q >= 1) return [tx, ty, 1]; const a = ((i + 900) * 2.399) % TAU, sx = c + Math.cos(a) * ringRx, sy = baseY + Math.sin(a) * ringRy; return [sx + (tx - sx) * q, sy + (ty - sy) * q, q]; });
    const hw = new Path2D(), hd = new Path2D();
    for (const [i, j] of G.EH) { const A = hp[i], B = hp[j]; if (A[2] < 1 || B[2] < 1) continue; hw.moveTo(A[0], A[1]); hw.lineTo(B[0], B[1]); }
    G.H.forEach((p, i) => { const [x, y] = hp[i], r = rOf(p) * 1.05; hd.moveTo(x + r, y); hd.arc(x, y, r, 0, TAU); });
    ctx.lineWidth = lw * 1.3; ctx.strokeStyle = C.acc2; ctx.globalAlpha = solid * pres * .75; ctx.stroke(hw);
    ctx.globalAlpha = pres; ctx.fillStyle = sum < 1 ? C.gold : star; ctx.fill(hd); }
  // the slash: a bright crescent along the path of the tip
  if (thAt && vt > HIT - SW && vt < HIT + 320) {
    const fade = vt < HIT ? 1 : 1 - (vt - HIT) / 320, th0 = thAt(Math.max(HIT - SW, vt - 120))[0], th1 = Math.min(vt, HIT + 60) === vt ? th : thAt(HIT + 60)[0], r = bladeL * .97 * sc;
    const a0 = th0 + Math.PI / 2, a1 = th1 + Math.PI / 2;
    ctx.lineCap = 'round'; ctx.globalCompositeOperation = C.glow ? 'lighter' : 'source-over';
    for (const [w, al, col] of [[s * .05, .14, C.gold], [s * .022, .35, C.acc2], [s * .006, .95, '#ffffff']]) { ctx.globalAlpha = fade * al * pres; ctx.strokeStyle = col; ctx.lineWidth = w; ctx.beginPath(); ctx.arc(pvx, pvy, r, a0, a1, a1 < a0); ctx.stroke(); }
    ctx.globalCompositeOperation = 'source-over'; ctx.lineCap = 'butt';
  }
  // eyes under the helmet
  if (solid > 0) {
    const ey = toY(74), pulse = .55 + .45 * Math.sin(t * .0022), eyeA = solid * pres * Math.min(1, (.4 + .6 * Math.max(raise, .5 * pulse)) + ign * .6);
    for (const dx of [-9, 9]) { const x = toX(100 + dx); g.halo(x, ey, s * .016, C.gold, eyeA, true); ctx.globalAlpha = eyeA; g.dot(x, ey, s * .0026, '#fff4d6'); }
  }
  ctx.globalAlpha = 1; ctx.restore();
}

/* the same figure on any canvas (the Today page): o = { x: centre, top, h: height, a: alpha, t, rot: sword turn (radians),
   col: rgb string, gold: rgb string, light } -> the sword tip, for the beam */
function guardFigure(ctx, o) {
  const G = guardInit(), k = o.h / GUARD_H, kx = k * GUARD_KX, ox = o.x - GUARD_W * kx / 2, toX = x => ox + x * kx, toY = y => o.top + y * k;
  const pvx = toX(GUARD_PIVOT[0]), pvy = toY(GUARD_PIVOT[1]), cr = Math.cos(o.rot || 0), sr = Math.sin(o.rot || 0);
  const sw = p => { const dx = toX(p.x) - pvx, dy = toY(p.y) - pvy; return [pvx + dx * cr - dy * sr, pvy + dx * sr + dy * cr]; };
  const PP = G.P.map(p => [toX(p.x), toY(p.y)]), SP = G.S.map(sw), C = o.col, L = o.light ? .7 : 1;
  ctx.lineWidth = .7;
  ctx.beginPath(); for (const [i, j] of G.E) { ctx.moveTo(PP[i][0], PP[i][1]); ctx.lineTo(PP[j][0], PP[j][1]); } ctx.strokeStyle = `rgba(${C},${.2 * o.a * L})`; ctx.stroke();
  ctx.beginPath(); for (const [i, j] of G.ES) { ctx.moveTo(SP[i][0], SP[i][1]); ctx.lineTo(SP[j][0], SP[j][1]); } ctx.strokeStyle = `rgba(${C},${.45 * o.a * L})`; ctx.stroke();
  const star = (x, y, b, tw) => { ctx.fillStyle = `rgba(${C},${o.a * L * (.3 + .6 * b) * (.65 + .35 * Math.sin(o.t * 2 + tw))})`; ctx.beginPath(); ctx.arc(x, y, .8 + 1.3 * b, 0, 6.283); ctx.fill(); };
  G.P.forEach((p, i) => star(PP[i][0], PP[i][1], p.b, p.tw)); G.S.forEach((p, i) => star(SP[i][0], SP[i][1], p.b, p.tw));
  ctx.beginPath(); for (const [ex, ey, fx, fy] of GUARD_ARMS) { const [x1, y1] = sw({ x: fx, y: fy }), x0 = toX(ex), y0 = toY(ey), L = Math.hypot(x1 - x0, y1 - y0) || 1, nx = -(y1 - y0) / L * 6.5 * k, ny = (x1 - x0) / L * 6.5 * k;
    for (const q of [-1, 1]) { ctx.moveTo(x0 + nx * q, y0 + ny * q); ctx.lineTo(x1 + nx * q * .8, y1 + ny * q * .8); } } ctx.strokeStyle = `rgba(${C},${.55 * o.a * L})`; ctx.stroke(); // forearms to the fists
  const HP = G.H.map(sw); ctx.beginPath(); for (const [i, j] of G.EH) { ctx.moveTo(HP[i][0], HP[i][1]); ctx.lineTo(HP[j][0], HP[j][1]); } ctx.strokeStyle = `rgba(${C},${.6 * o.a * L})`; ctx.stroke();
  G.H.forEach((p, i) => star(HP[i][0], HP[i][1], p.b, p.tw)); // the fists on the grip
  const ey = toY(74), pulse = .55 + .45 * Math.sin(o.t * 1.6);
  for (const dx of [-9, 9]) { const x = toX(100 + dx), r = Math.max(6, o.h * .014), g = ctx.createRadialGradient(x, ey, 0, x, ey, r); g.addColorStop(0, `rgba(${o.gold},${o.a * (.5 + .5 * pulse)})`); g.addColorStop(1, `rgba(${o.gold},0)`); ctx.fillStyle = g; ctx.fillRect(x - r, ey - r, r * 2, r * 2); }
  const tip = sw({ x: GUARD_TIP[0], y: GUARD_TIP[1] }); return { tip, pivot: [pvx, pvy] };
}
