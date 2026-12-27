/* ---------- The samurai of the analyzing sequence: a flat silhouette in the desk's greys, katana in both fists.
   guardDraw() paints one frame: he stands at rest, winds up and cuts toward the picked team, or straight down
   when there is no side to cut to (a draw or a pass). Units: a 200 x 440 figure inside a 500 x 490 canvas. ---------- */
const GUARD_W = 500, GUARD_H = 490, GUARD_O = [150, 40], GUARD_PIVOT = [100, 200], GUARD_REST = .55;
// left-side paths are mirrored onto the right (every x becomes 200 - x)
const guardMir = d => { let k = 0; return d.replace(/-?\d*\.?\d+/g, v => (k++ % 2 ? v : String(200 - +v))); };
const GUARD_FILL = ['M60 60C64 30 80 16 100 16C120 16 136 30 140 60L158 104L42 104Z', 'M74 102L126 102L170 108L168 182L130 180L124 216L76 216L70 180L32 182L30 108Z', 'M78 216L122 216L144 270L56 270Z',
  'M58 270C46 292 40 316 38 334C36 358 34 380 32 398L54 398C56 378 58 356 62 334C66 316 76 294 88 270Z'].flatMap((d, i) => i === 3 ? [d, guardMir(d)] : [d]);
const GUARD_FACE = 'M78 62C78 60 122 60 122 62C124 80 116 98 100 102C84 98 76 80 78 62Z';
const GUARD_BOTH = ds => ds.flatMap(d => [d, guardMir(d)]);
const GUARD_PLATE = GUARD_BOTH(['M70 100L40 108L30 176L66 182Z', 'M30 398C22 402 16 408 18 412L58 412C60 406 58 400 54 398Z']); // shoulder plates, feet
const GUARD_HORN = GUARD_BOTH(['M95 52C82 40 72 22 77 2C82 18 90 32 101 44Z']);
// the lacing of the armour, cut out of the silhouette as thin lines
const GUARD_CUT = [...[120, 138, 156, 174, 192].map(y => `M76 ${y}C90 ${y + 3} 110 ${y + 3} 124 ${y}`), 'M70 234L130 234', 'M64 252L136 252', 'M60 61C80 55 120 55 140 61', 'M76 216L124 216', 'M100 218L100 268',
  ...GUARD_BOTH(['M38 124L67 120', 'M35 142L67 140', 'M33 160L66 161', 'M72 104L68 180', 'M40 326C46 320 58 322 62 332', 'M54 284L82 288', 'M36 356L58 360'])];
let GUARD = null;
function guardInit() {
  const P = ds => { const p = new Path2D(); ds.forEach(d => p.addPath(new Path2D(d))); return p; };
  return GUARD || (GUARD = { body: [...GUARD_FILL, ...GUARD_PLATE, ...GUARD_HORN].map(d => new Path2D(d)), face: P([GUARD_FACE]), cut: P(GUARD_CUT), blade: new Path2D('M97 221C97 300 99 372 106 432C108 372 106 300 103 221Z'), hilt: P(['M97 180L103 180L103 218L97 218Z', 'M91 216L109 216L109 221L91 221Z']) });
}
/* v: 0 at rest, 0..1 winding up, 1..2 the cut (2 = it lands); side: -1 home, 1 away, 0 straight down; C: { body, cut, ink } */
function guardPose(v, side) {
  const wind = fxInOut(v), cut = fxClamp(v - 1), q = cut * cut;
  if (!side) return [GUARD_REST + (Math.PI - GUARD_REST) * wind, 1 - 2 * q]; // lifted overhead, then down toward us
  const top = side * 2.75, end = side * (2 * Math.PI - 1.3);
  return [v < 1 ? GUARD_REST + (top - GUARD_REST) * wind : top + (end - top) * q, 1];
}
function guardDraw(x, px, v, side, C) {
  const G = guardInit(), [th, sc] = guardPose(v, side), [a, b] = GUARD_PIVOT;
  x.setTransform(1, 0, 0, 1, 0, 0); x.clearRect(0, 0, x.canvas.width, x.canvas.height); x.setTransform(px, 0, 0, px, GUARD_O[0] * px, GUARD_O[1] * px);
  x.lineCap = 'round'; x.lineJoin = 'round';
  x.fillStyle = C.body; for (const p of G.body) x.fill(p); // one by one: overlapping pieces in one path would cut holes in each other
  x.fillStyle = C.cut; x.fill(G.face); x.strokeStyle = C.cut; x.lineWidth = 3; x.stroke(G.cut);
  x.fillStyle = C.ink; for (const d of [-9, 9]) { x.beginPath(); x.ellipse(100 + d, 75, 4.5, 1.8, d > 0 ? -.2 : .2, 0, Math.PI * 2); x.fill(); }
  // the trail of the cut: a flat crescent behind the tip
  if (side && v > 1 && v < 2.6) {
    const k = 1 - fxClamp((v - 2) / .6), t0 = guardPose(Math.max(1, Math.min(v, 2) - .45), side)[0] + Math.PI / 2, t1 = th + Math.PI / 2, m = Math.min(v, 2) - 1;
    if (k > 0) { x.globalAlpha = k * .28; x.beginPath(); x.arc(a, b, 230, t0, t1, side < 0); x.arc(a, b, 230 - 70 * m, t1, t0, side > 0); x.closePath(); x.fill(); x.globalAlpha = 1; }
  }
  const at = (px0, py0) => [a + (px0 - a) * Math.cos(th) - (py0 - b) * sc * Math.sin(th), b + (px0 - a) * Math.sin(th) + (py0 - b) * sc * Math.cos(th)];
  const arm = (ex, ey, hy) => { const [hx, hy2] = at(100, hy); x.beginPath(); x.moveTo(ex, ey); x.lineTo(hx, hy2); x.strokeStyle = C.cut; x.lineWidth = 25; x.stroke(); x.strokeStyle = C.body; x.lineWidth = 19; x.stroke(); };
  arm(54, 172, 190); arm(146, 172, 209);
  x.save(); x.translate(a, b); x.rotate(th); x.scale(1, sc); x.translate(-a, -b); x.fillStyle = C.ink; x.fill(G.blade); x.fill(G.hilt); x.restore();
  for (const hy of [190, 209]) { const [hx, hy2] = at(100, hy); x.beginPath(); x.arc(hx, hy2, 11, 0, Math.PI * 2); x.fillStyle = C.body; x.fill(); x.strokeStyle = C.cut; x.lineWidth = 2.5; x.stroke(); }
}
