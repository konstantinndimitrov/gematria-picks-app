/* ---------- The guardian: a huge hooded figure with a sword, drawn as a constellation of connected stars ----------
   His shape (cloak, hood, sleeves, folds, hands, sword) is sampled once into points, and each point is joined to its
   nearest neighbours. guardDraw() runs every frame of the analyzing sequence: a rune ring of the match's numbers
   summons him star by star, he stands behind the stages, and at the verdict he raises the sword and its light
   sweeps to the picked team. */
const GUARD_W = 200, GUARD_H = 440, GUARD_PIVOT = [100, 178];
const GUARD_SIL = 'M100 6C86 10 72 20 66 36C60 52 60 68 62 84C60 96 46 104 30 114C14 124 8 140 6 170C4 230 2 300 1 360C0 388 2 402 14 410C40 418 70 418 100 418C130 418 160 418 186 410C198 402 200 388 199 360C198 300 196 230 194 170C192 140 186 124 170 114C154 104 140 96 138 84C140 68 140 52 134 36C128 20 114 10 100 6Z';
const GUARD_FACE = 'M100 40C85 40 76 55 76 72C76 90 87 102 100 104C113 102 124 90 124 72C124 55 115 40 100 40Z';
const GUARD_LINES = [ // [path, spacing, brightness]
  [GUARD_SIL, 6, 1], [GUARD_FACE, 6, .9], ['M100 30C80 30 68 50 68 72C68 94 84 110 100 112C116 110 132 94 132 72C132 50 120 30 100 30', 9, .6],
  ['M62 94C70 120 84 134 100 136C116 134 130 120 138 94', 8, .7],
  ['M58 118C45 150 42 205 50 252C58 266 75 262 82 242C87 214 90 192 96 180', 7, .85], ['M142 118C155 150 158 205 150 252C142 266 125 262 118 242C113 214 110 192 104 180', 7, .85],
  ['M78 190C80 260 78 340 72 406', 9, .7], ['M122 190C120 260 122 340 128 406', 9, .7], ['M60 170C54 240 48 320 40 404', 11, .5], ['M140 170C146 240 152 320 160 404', 11, .5],
  ['M44 112C30 180 24 280 18 408', 10, .55], ['M156 112C170 180 176 280 182 408', 10, .55], ['M22 140C18 220 14 300 10 390', 13, .4], ['M178 140C182 220 186 300 190 390', 13, .4], ['M62 92C50 104 40 116 34 134', 8, .6], ['M138 92C150 104 160 116 166 134', 8, .6], ['M90 262C88 312 86 362 84 404', 13, .4], ['M110 262C112 312 114 362 116 404', 13, .4],
  ['M10 420C10 410 50 404 100 404C150 404 190 410 190 420C190 430 150 436 100 436C50 436 10 430 10 420Z', 7, .9],
  ['M80 176C78 164 88 158 98 160L102 186C92 192 82 188 80 176Z', 5, .9], ['M120 176C122 164 112 158 102 160L98 186C108 192 118 188 120 176Z', 5, .9]
];
const GUARD_SWORD = [['circle 100 146 7', 4, 1], ['M100 152L100 188', 5, 1], ['M62 193L138 193', 5, 1], ['M94 198L100 404L106 198', 5, 1.1]];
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
  // stars scattered inside the cloak (none in the dark of the hood)
  try {
    const cx = document.createElement('canvas').getContext('2d'), sil = new Path2D(GUARD_SIL), face = new Path2D(GUARD_FACE);
    const cell = new Map(), key = (x, y) => ((x / 12) | 0) + ',' + ((y / 12) | 0), near = (x, y) => { for (let gx = -1; gx <= 1; gx++) for (let gy = -1; gy <= 1; gy++) for (const p of cell.get(((x / 12 | 0) + gx) + ',' + ((y / 12 | 0) + gy)) || []) if ((p.x - x) ** 2 + (p.y - y) ** 2 < 150) return true; return false; };
    const add = p => { const k = key(p.x, p.y); (cell.get(k) || cell.set(k, []).get(k)).push(p); }; P.forEach(add);
    for (let i = 0, n = 0; i < 6000 && n < 230; i++) { const x = r() * GUARD_W, y = r() * GUARD_H; if (!cx.isPointInPath(sil, x, y) || cx.isPointInPath(face, x, y) || near(x, y)) continue; const p = { x, y, b: .35 + r() * .3, tw: r() * 6.28, d: r(), sw: false }; P.push(p); add(p); n++; }
  } catch (e) {}
  const link = (pts, kN, maxD) => { const E = [], m2 = maxD * maxD; for (let i = 0; i < pts.length; i++) { const a = pts[i], near = []; for (let j = i + 1; j < pts.length; j++) { const dx = a.x - pts[j].x; if (dx * dx > m2) continue; const dd = dx * dx + (a.y - pts[j].y) ** 2; if (dd < m2) near.push([j, dd]); } near.sort((u, v) => u[1] - v[1]); for (let k = 0; k < Math.min(kN, near.length); k++) E.push([i, near[k][0]]); } return E; };
  GUARD = { P, S, E: link(P, 3, 24), ES: link(S, 2, 9) };
  return GUARD;
}

/* one frame. g: { s, c, t, T (timeline), k (layer alpha), C (colours), dpr, cache (cleared on resize), halo, dot, rgba, layer, nums, hubs, target: [x,y]|null, col }
   fast path: once his body has formed it is painted into a cached layer and only the sword, eyes and a few twinkles are drawn live */
function guardDraw(ctx, g) {
  const G = guardInit(), { s, c, t, T, C } = g, K = g.cache, TAU = Math.PI * 2;
  const k = s * .8 / GUARD_H, kx = k * 1.32, ox = c - GUARD_W * kx / 2, oy = c - s * .46, toX = x => ox + x * kx, toY = y => oy + y * k; // drawn a third wider than tall for a broader, grander cloak
  const baseY = toY(414), ringRx = s * .36, ringRy = s * .07;
  const sum = fxClamp((t - T.sum[0]) / (T.sum[1] - T.sum[0])), solid = fxEase((t - T.sum[1] + 1000) / 1000);
  const raise = fxInOut((t - T.verd[0]) / 1000), beam = fxClamp((t - T.verd[0] - 700) / 1100);
  const pres = g.k, star = C.glow ? '#eaf6ff' : C.acc;
  const [pvx, pvy] = [toX(GUARD_PIVOT[0]), toY(GUARD_PIVOT[1])], rot = Math.PI * raise + (g.tilt || 0) * raise, sc = 1 - .26 * raise, cr = Math.cos(rot) * sc, sr = Math.sin(rot) * sc; // the raised blade tilts away from us, so it reads shorter and stays inside the frame
  const swX = p => pvx + (toX(p.x) - pvx) * cr - (toY(p.y) - pvy) * sr, swY = p => pvy + (toX(p.x) - pvx) * sr + (toY(p.y) - pvy) * cr;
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
  const nums = g.nums || [];
  ctx.font = `600 ${(s * .016).toFixed(1)}px "Martian Mono",ui-monospace,monospace`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillStyle = C.gold;
  nums.forEach((n, i) => {
    const f = i / nums.length, on = fxEase((ringIn - f) * 5); if (on <= 0) return;
    const a = f * TAU - Math.PI / 2 + t * .00025, hx = c + Math.cos(a) * ringRx * 1.1, hy = baseY + Math.sin(a) * ringRy * 1.3;
    let x = hx, y = hy, al = on * (1 - burst);
    if (burst > 0 && g.hubs && g.hubs.length) { const [tx, ty] = g.hubs[i % g.hubs.length], q = fxEase(burst * 1.2 - (i % 5) * .04); x = hx + (tx - hx) * q; y = hy + (ty - hy) * q; al = on * (1 - burst * burst); }
    if (al <= .01) return; ctx.globalAlpha = al; ctx.fillText(String(n), x, y);
  });
  if (pres <= 0 || sum <= 0) { ctx.globalAlpha = 1; return; }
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
  // the sword, live (it turns at the verdict): web + stars in one stroke and one fill
  { const sp = G.S.map((p, i) => { const tx = swX(p), ty = swY(p), q = fxEase((sum - p.d * .5) / .5); if (q >= 1) return [tx, ty, 1]; const a = ((i + 500) * 2.399) % TAU, sx = c + Math.cos(a) * ringRx, sy = baseY + Math.sin(a) * ringRy; return [sx + (tx - sx) * q, sy + (ty - sy) * q - Math.sin(q * Math.PI) * s * .06 * p.d, q]; });
    const web = new Path2D(), dots = new Path2D(), big = 1 + raise * .6;
    if (solid > 0) for (const [i, j] of G.ES) { const A = sp[i], B = sp[j]; if (A[2] < 1 || B[2] < 1) continue; web.moveTo(A[0], A[1]); web.lineTo(B[0], B[1]); }
    G.S.forEach((p, i) => { const [x, y, q] = sp[i], r = (q < 1 ? s * .0022 : rOf(p)) * big; dots.moveTo(x + r, y); dots.arc(x, y, r, 0, TAU); });
    ctx.lineWidth = lw; ctx.strokeStyle = raise > 0 ? '#ffffff' : C.acc2; ctx.globalAlpha = solid * pres * (.5 + .4 * raise); ctx.stroke(web);
    ctx.globalAlpha = pres * .9; ctx.fillStyle = sum < 1 ? C.gold : star; ctx.fill(dots); }
  // eyes under the hood
  if (solid > 0) {
    const ey = toY(74), pulse = .55 + .45 * Math.sin(t * .0022), eyeA = solid * pres * (.4 + .6 * Math.max(raise, .5 * pulse));
    for (const dx of [-9, 9]) { const x = toX(100 + dx); g.halo(x, ey, s * .016, C.gold, eyeA, true); ctx.globalAlpha = eyeA; g.dot(x, ey, s * .0026, '#fff4d6'); }
  }
  // where the tip is, for the beams (guardBeams)
  if (raise > 0) { const L2 = (404 - GUARD_PIVOT[1]) * k; K.tip = [pvx - L2 * sr, pvy + L2 * cr]; } else K.tip = null;
  ctx.globalAlpha = 1;
}

/* the blade's light, drawn over everything: from the tip to each target. g: { s, t, C, cache (with .tip), halo, dot, beams: [{x,y,col,q,fade}], hold } */
function guardBeams(ctx, g) {
  const tip = g.cache.tip, { s, t, C } = g; if (!tip) return;
  const [tipX, tipY] = tip;
  if (g.hold > 0) g.halo(tipX, tipY, s * .05, C.acc2, g.hold * (.45 + .25 * Math.sin(t * .004)), true); // the raised blade waits, glowing
  for (const b of g.beams) {
    g.halo(tipX, tipY, s * .08, '#ffffff', b.fade * (.4 + .5 * Math.sin(Math.min(1, b.q) * Math.PI)), true);
    const ex = tipX + (b.x - tipX) * b.q, ey = tipY + (b.y - tipY) * b.q;
    ctx.lineCap = 'round'; ctx.globalCompositeOperation = C.glow ? 'lighter' : 'source-over';
    for (const [w, a, col] of [[s * .03, .18, b.col], [s * .012, .45, b.col], [s * .004, 1, '#ffffff']]) { ctx.globalAlpha = b.fade * a; ctx.strokeStyle = col; ctx.lineWidth = w; ctx.beginPath(); ctx.moveTo(tipX, tipY); ctx.lineTo(ex, ey); ctx.stroke(); }
    ctx.globalCompositeOperation = 'source-over'; ctx.lineCap = 'butt';
    g.halo(ex, ey, s * .05, b.col, b.fade * .9, true); ctx.globalAlpha = b.fade; g.dot(ex, ey, s * .006, '#fff');
  }
  ctx.globalAlpha = 1;
}

/* the same figure on any canvas (the Today page): o = { x: centre, top, h: height, a: alpha, t, rot: sword turn (radians),
   col: rgb string, gold: rgb string, light } -> the sword tip, for the beam */
function guardFigure(ctx, o) {
  const G = guardInit(), k = o.h / GUARD_H, kx = k * 1.32, ox = o.x - GUARD_W * kx / 2, toX = x => ox + x * kx, toY = y => o.top + y * k;
  const pvx = toX(GUARD_PIVOT[0]), pvy = toY(GUARD_PIVOT[1]), cr = Math.cos(o.rot || 0), sr = Math.sin(o.rot || 0);
  const sw = p => { const dx = toX(p.x) - pvx, dy = toY(p.y) - pvy; return [pvx + dx * cr - dy * sr, pvy + dx * sr + dy * cr]; };
  const PP = G.P.map(p => [toX(p.x), toY(p.y)]), SP = G.S.map(sw), C = o.col, L = o.light ? .7 : 1;
  ctx.lineWidth = .7;
  ctx.beginPath(); for (const [i, j] of G.E) { ctx.moveTo(PP[i][0], PP[i][1]); ctx.lineTo(PP[j][0], PP[j][1]); } ctx.strokeStyle = `rgba(${C},${.2 * o.a * L})`; ctx.stroke();
  ctx.beginPath(); for (const [i, j] of G.ES) { ctx.moveTo(SP[i][0], SP[i][1]); ctx.lineTo(SP[j][0], SP[j][1]); } ctx.strokeStyle = `rgba(${C},${.45 * o.a * L})`; ctx.stroke();
  const star = (x, y, b, tw) => { ctx.fillStyle = `rgba(${C},${o.a * L * (.3 + .6 * b) * (.65 + .35 * Math.sin(o.t * 2 + tw))})`; ctx.beginPath(); ctx.arc(x, y, .8 + 1.3 * b, 0, 6.283); ctx.fill(); };
  G.P.forEach((p, i) => star(PP[i][0], PP[i][1], p.b, p.tw)); G.S.forEach((p, i) => star(SP[i][0], SP[i][1], p.b, p.tw));
  const ey = toY(74), pulse = .55 + .45 * Math.sin(o.t * 1.6);
  for (const dx of [-9, 9]) { const x = toX(100 + dx), r = Math.max(6, o.h * .014), g = ctx.createRadialGradient(x, ey, 0, x, ey, r); g.addColorStop(0, `rgba(${o.gold},${o.a * (.5 + .5 * pulse)})`); g.addColorStop(1, `rgba(${o.gold},0)`); ctx.fillStyle = g; ctx.fillRect(x - r, ey - r, r * 2, r * 2); }
  const tip = sw({ x: 100, y: 404 }); return { tip, pivot: [pvx, pvy] };
}
