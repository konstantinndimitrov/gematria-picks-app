/* ---------- hockey and baseball decorations (same slots as football: floor, corner piece, side piece, ball, holly) ---------- */
const XC = ['#ff4d5e', '#ffd24d', '#3ddc84', '#5aa9ff'];
// a Santa hat sized for a 200-wide object, placed by the caller's transform
const santaHat = tf => `<g transform="${tf}">
    <path d="M22 28 C40 -6 70 -36 112 -40 C134 -42 150 -30 156 -12 C140 -24 122 -22 110 -10 C100 2 98 16 100 28 Z" fill="url(#hatRed2)"/>
    <path d="M58 -14 C78 -30 98 -36 116 -36" fill="none" stroke="#fff" stroke-opacity=".18" stroke-width="5" stroke-linecap="round"/>
    <rect x="10" y="18" width="104" height="24" rx="12" fill="url(#fur2)"/><circle cx="157" cy="-8" r="14" fill="url(#fur2)"/></g>`;
const hatDefs = `<linearGradient id="hatRed2" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#f0464a"/><stop offset="1" stop-color="#9c1622"/></linearGradient>
    <radialGradient id="fur2" cx="40%" cy="35%" r="70%"><stop offset="0" stop-color="#fff"/><stop offset="1" stop-color="#d9e1ec"/></radialGradient>
    <filter id="soft2" x="-1" y="-1" width="3" height="3"><feGaussianBlur stdDeviation="3"/></filter>`;
// a string of lights hanging between two points
function garland(P0, P1, P2, n) {
  const at = t => [0, 1].map(i => (1 - t) ** 2 * P0[i] + 2 * (1 - t) * t * P1[i] + t * t * P2[i]);
  return `<path d="M${P0} Q${P1} ${P2}" fill="none" stroke="#2a3b2c" stroke-width="1.6"/>` + Array.from({ length: n }, (_, i) => { const [x, y] = at((i + 0.5) / n), c = XC[i % 4];
    return `<g class="bulb" style="--i:${i}"><circle cx="${f1(x)}" cy="${f1(y + 7)}" r="9" fill="${c}" class="glow" filter="url(#soft2)"/><rect x="${f1(x - 2)}" y="${f1(y)}" width="4" height="3.5" rx="1" fill="#33403a"/><ellipse cx="${f1(x)}" cy="${f1(y + 7.5)}" rx="3.4" ry="5" fill="${c}"/><ellipse cx="${f1(x - 1)}" cy="${f1(y + 6)}" rx="1" ry="1.6" fill="#fff" opacity=".7"/></g>`; }).join('');
}
// a soft snow ridge along a top edge from x0 to x1 at height y
function snowRidge(x0, x1, y) {
  let d = `M${x0},${y + 4}`, x = x0, k = 0;
  while (x < x1) { const w = 22 + (k * 37 % 16), nx = Math.min(x1, x + w); d += ` Q${f1((x + nx) / 2)},${f1(y - 16 - (k * 53 % 8))} ${f1(nx)},${y - 2}`; x = nx; k++; }
  return `<path d="${d} L${x1},${y + 8} L${x0},${y + 8}Z" fill="#f6f9ff" stroke="#b9c9e2" stroke-width="1.2"/>`;
}

/* hockey */
function rinkSVG() {
  const s = 'fill="none" stroke="currentColor" stroke-width="4"', fo = (x, y) => `<circle cx="${x}" cy="${y}" r="75" ${s}/><circle cx="${x}" cy="${y}" r="7" fill="currentColor"/>`;
  return `<svg viewBox="0 0 2000 850" preserveAspectRatio="xMidYMid meet"><rect x="5" y="5" width="1990" height="840" rx="280" ${s}/>
    <line x1="1000" y1="5" x2="1000" y2="845" stroke="#ff5a6a" stroke-width="10" stroke-dasharray="26 14"/>
    <line x1="750" y1="5" x2="750" y2="845" stroke="#5aa9ff" stroke-width="12"/><line x1="1250" y1="5" x2="1250" y2="845" stroke="#5aa9ff" stroke-width="12"/>
    <line x1="110" y1="40" x2="110" y2="810" stroke="#ff5a6a" stroke-width="4"/><line x1="1890" y1="40" x2="1890" y2="810" stroke="#ff5a6a" stroke-width="4"/>
    <circle cx="1000" cy="425" r="75" stroke="#5aa9ff" stroke-width="4" fill="none"/>${fo(310, 205)}${fo(310, 645)}${fo(1690, 205)}${fo(1690, 645)}
    <path d="M110,365 A60,60 0 0 1 110,485 Z M1890,365 A60,60 0 0 0 1890,485 Z" fill="#5aa9ff" fill-opacity=".35"/></svg>`;
}
function hockeyNetSVG(xmas) {
  const F = { l: 40, r: 380, t: 60, b: 250 }, B = { l: 96, r: 324, t: 96, b: 214 };
  const quad = (...p) => 'M' + p.map(q => q.join(',')).join('L') + 'Z';
  const nets = [quad([B.l, B.t], [B.r, B.t], [B.r, B.b], [B.l, B.b]), quad([F.l, F.t], [B.l, B.t], [B.l, B.b], [F.l, F.b]), quad([F.r, F.t], [B.r, B.t], [B.r, B.b], [F.r, F.b]), quad([F.l, F.t], [F.r, F.t], [B.r, B.t], [B.l, B.t])];
  return `<svg viewBox="0 0 420 290"><defs>${hatDefs}
      <pattern id="hnet" width="10" height="10" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><path d="M0 0H10M0 0V10" stroke="var(--decor-line)" stroke-width=".9"/></pattern>
      <linearGradient id="redPost" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#b3162a"/><stop offset=".45" stop-color="#ff4a5c"/><stop offset="1" stop-color="#8c0f1f"/></linearGradient>
      <linearGradient id="redBar" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ff5a6a"/><stop offset="1" stop-color="#9c1424"/></linearGradient></defs>
    <ellipse cx="210" cy="${F.b + 10}" rx="205" ry="14" fill="#9fd4ff" opacity=".18"/>
    ${nets.map(p => `<path d="${p}" fill="url(#hnet)" opacity=".6"/>`).join('')}
    <path d="M${F.l},${F.b}L${B.l},${B.b}H${B.r}L${F.r},${F.b}Z" fill="#ffffff" opacity=".12" stroke="#fff" stroke-opacity=".5" stroke-width="3"/>
    <rect x="${F.l - 7}" y="${F.t}" width="14" height="${F.b - F.t}" rx="6" fill="url(#redPost)"/><rect x="${F.r - 7}" y="${F.t}" width="14" height="${F.b - F.t}" rx="6" fill="url(#redPost)"/>
    <rect x="${F.l - 7}" y="${F.t - 7}" width="${F.r - F.l + 14}" height="14" rx="6" fill="url(#redBar)"/>
    ${xmas ? snowRidge(F.l - 10, F.r + 10, F.t - 4) + garland([F.l + 4, F.t + 6], [(F.l + F.r) / 2, F.t + 50], [F.r - 4, F.t + 6], 15) : ''}</svg>`;
}
function sticksSVG(xmas) {
  const tape = xmas ? 'url(#cane)' : '#f2f4f8';
  const stick = (flip) => `<g transform="${flip ? 'translate(220 0) scale(-1 1)' : ''}">
      <path d="M40,10 L170,330 Q176,346 196,346 L250,346 Q262,346 262,334 L262,326 Q262,316 250,316 L196,316 Q190,316 186,306 L58,4 Z" fill="url(#shaft)" stroke="#0b1020" stroke-opacity=".35" stroke-width="2"/>
      <path d="M40,10 L58,4 L72,38 L54,44 Z" fill="${tape}"/><path d="M200,316 L252,316 Q262,316 262,326 L262,334 Q262,346 250,346 L200,346 Z" fill="${tape}" opacity=".95"/></g>`;
  return `<svg viewBox="-20 -10 300 380"><defs><linearGradient id="shaft" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#2b3445"/><stop offset=".5" stop-color="#5b6a85"/><stop offset="1" stop-color="#1f2633"/></linearGradient>
      <pattern id="cane" width="14" height="14" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><rect width="14" height="14" fill="#fff"/><rect width="7" height="14" fill="#e0233a"/></pattern></defs>
    ${stick(false)}${stick(true)}${xmas ? `<circle cx="110" cy="158" r="16" fill="#e0233a"/><path d="M110,158 l-34,-18 q-8,18 6,26 Z M110,158 l34,-18 q8,18 -6,26 Z" fill="#c4182c"/>` : ''}</svg>`;
}
function puckSVG(xmas) {
  return `<svg viewBox="-20 -60 240 240"><defs>${hatDefs}<linearGradient id="puckSide" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#0d0f14"/><stop offset=".45" stop-color="#3a4150"/><stop offset="1" stop-color="#0d0f14"/></linearGradient>
      <radialGradient id="puckTop" cx="40%" cy="35%" r="70%"><stop offset="0" stop-color="#4a5263"/><stop offset="1" stop-color="#14171e"/></radialGradient></defs>
    <ellipse cx="104" cy="150" rx="92" ry="18" fill="#9fd4ff" opacity=".22"/>
    <path d="M10,90 L10,122 A90,30 0 0 0 190,122 L190,90 Z" fill="url(#puckSide)"/>
    <path d="M10,104 A90,30 0 0 0 190,104" fill="none" stroke="#767f92" stroke-width="1.5" stroke-dasharray="3 4" opacity=".7"/>
    <ellipse cx="100" cy="90" rx="90" ry="30" fill="url(#puckTop)"/><ellipse cx="80" cy="82" rx="38" ry="9" fill="#fff" opacity=".1"/>
    ${xmas ? santaHat('translate(30 18) scale(.72) rotate(-14 70 20)') : ''}</svg>`;
}
function hockeyDecor(xmas) {
  return `<div class="d-glow"></div><div class="d-pitch">${rinkSVG()}</div>
    <div class="d-item d-goal">${hockeyNetSVG(xmas)}</div><div class="d-item d-flag d-sticks">${sticksSVG(xmas)}</div>
    <div class="d-item d-ball">${puckSVG(xmas)}</div>${xmas ? `<div class="d-item d-holly">${hollySVG()}</div>` : ''}`;
}

/* baseball */
function diamondSVG() {
  const s = 'fill="none" stroke="currentColor" stroke-width="4"';
  return `<svg viewBox="0 0 1400 1000" preserveAspectRatio="xMidYMid meet">
    <path d="M700,960 L120,380 A820,820 0 0 1 1280,380 Z" ${s}/><path d="M700,960 L420,680 L700,400 L980,680 Z" ${s}/>
    <path d="M520,780 A260,260 0 0 1 520,580 M880,780 A260,260 0 0 0 880,580" ${s} opacity=".6"/><path d="M370,630 Q700,250 1030,630" ${s} opacity=".55"/>
    <circle cx="700" cy="690" r="34" ${s}/><g fill="currentColor"><rect x="686" y="388" width="28" height="28" transform="rotate(45 700 402)"/><rect x="406" y="666" width="28" height="28" transform="rotate(45 420 680)"/>
    <rect x="966" y="666" width="28" height="28" transform="rotate(45 980 680)"/><path d="M684,944 H716 V958 L700,972 L684,958 Z"/></g></svg>`;
}
function plateSVG(xmas) {
  return `<svg viewBox="0 0 420 260"><defs>${hatDefs}<radialGradient id="dirt" cx="50%" cy="50%" r="60%"><stop offset="0" stop-color="#c2875a"/><stop offset="1" stop-color="#7a4b2c" stop-opacity="0"/></radialGradient></defs>
    <ellipse cx="210" cy="150" rx="200" ry="90" fill="url(#dirt)" opacity=".75"/>
    <g fill="none" stroke="#fff" stroke-width="4" opacity=".8"><path d="M60,104 L150,104 L138,196 L36,196 Z"/><path d="M270,104 L360,104 L384,196 L282,196 Z"/></g>
    <path d="M178,122 H242 V146 L210,170 L178,146 Z" fill="#f4f6fa" stroke="#b6bfcc" stroke-width="2"/>
    ${xmas ? snowRidge(178, 242, 124) + garland([40, 86], [210, 120], [380, 86], 13) : ''}</svg>`;
}
function batSVG(xmas) {
  return `<svg viewBox="0 0 120 420"><defs><linearGradient id="wood" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#8a5a2b"/><stop offset=".4" stop-color="#e2b071"/><stop offset=".7" stop-color="#c48a4c"/><stop offset="1" stop-color="#7a4b22"/></linearGradient>
      <pattern id="cane2" width="12" height="12" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><rect width="12" height="12" fill="#fff"/><rect width="6" height="12" fill="#e0233a"/></pattern></defs>
    <path d="M46,12 Q60,2 74,12 Q80,120 72,250 L66,372 L54,372 L48,250 Q40,120 46,12 Z" fill="url(#wood)" stroke="#3a2412" stroke-opacity=".4" stroke-width="2"/>
    <rect x="53" y="300" width="14" height="72" fill="${xmas ? 'url(#cane2)' : '#20242c'}" opacity=".95"/><ellipse cx="60" cy="380" rx="16" ry="8" fill="#5a3a1c"/>
    <path d="M56,30 Q58,120 56,220" stroke="#fff" stroke-opacity=".25" stroke-width="4" fill="none" stroke-linecap="round"/>
    ${xmas ? `<circle cx="60" cy="292" r="10" fill="#e0233a"/><path d="M60,292 l-26,-12 q-6,14 4,20 Z M60,292 l26,-12 q6,14 -4,20 Z" fill="#c4182c"/>` : ''}</svg>`;
}
function baseballSVG(xmas) {
  const C = 100, R = 90;
  // stitches: small chevrons along each seam curve
  const st = sgn => { const P = [[C - 62 * sgn, C - 74], [C - 18 * sgn, C], [C - 62 * sgn, C + 74]]; let d = '';
    for (let i = 1; i < 14; i++) { const t = i / 14, q = k => (1 - t) ** 2 * P[0][k] + 2 * (1 - t) * t * P[1][k] + t * t * P[2][k], dq = k => 2 * (1 - t) * (P[1][k] - P[0][k]) + 2 * t * (P[2][k] - P[1][k]);
      const x = q(0), y = q(1), L = Math.hypot(dq(0), dq(1)), tx = dq(0) / L, ty = dq(1) / L, nx = -ty, ny = tx;
      for (const s2 of [1, -1]) d += `M${f1(x + nx * 9 * s2 - tx * 4)},${f1(y + ny * 9 * s2 - ty * 4)}L${f1(x + nx * 2 * s2 + tx * 2)},${f1(y + ny * 2 * s2 + ty * 2)}`; }
    return d; };
  return `<svg viewBox="-20 -60 240 270"><defs>${hatDefs}
      <radialGradient id="bbShade" cx="36%" cy="30%" r="75%"><stop offset="0" stop-color="#fff" stop-opacity="0"/><stop offset=".62" stop-color="#2a1f14" stop-opacity=".1"/><stop offset="1" stop-color="#2a1f14" stop-opacity=".5"/></radialGradient>
      <clipPath id="bbClip"><circle cx="${C}" cy="${C}" r="${R}"/></clipPath></defs>
    <ellipse cx="${C + 8}" cy="${C + R + 10}" rx="${R * 0.8}" ry="10" fill="#000" opacity=".28"/>
    <circle cx="${C}" cy="${C}" r="${R}" fill="#fbf7ef"/>
    <g clip-path="url(#bbClip)"><path d="M${C - 62},${C - 74} Q${C - 18},${C} ${C - 62},${C + 74} M${C + 62},${C - 74} Q${C + 18},${C} ${C + 62},${C + 74}" fill="none" stroke="#d8cdbb" stroke-width="3"/>
      <path d="${st(-1)}${st(1)}" stroke="#d3283a" stroke-width="3" stroke-linecap="round" fill="none"/><circle cx="${C}" cy="${C}" r="${R}" fill="url(#bbShade)"/></g>
    <circle cx="${C}" cy="${C}" r="${R}" fill="none" stroke="#2a1f14" stroke-opacity=".3" stroke-width="2"/>${xmas ? santaHat('rotate(-24 70 20)') : ''}</svg>`;
}
function baseballDecor(xmas) {
  return `<div class="d-glow"></div><div class="d-pitch d-diamond">${diamondSVG()}</div>
    <div class="d-item d-goal d-plate">${plateSVG(xmas)}</div><div class="d-item d-flag d-bat">${batSVG(xmas)}</div>
    <div class="d-item d-ball">${baseballSVG(xmas)}</div>${xmas ? `<div class="d-item d-holly">${hollySVG()}</div>` : ''}`;
}
THEMES.nhl = hockeyDecor; THEMES.mlb = baseballDecor;
