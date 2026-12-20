/* ---------- high-detail decorations: holly, hockey net, sticks, puck (they replace the simpler drawings in
   theme.js / decor-us.js), plus the sidebar and top-bar pieces. Drawing only, never takes clicks. ---------- */
const HD_COL = [['r', '#ff3347', '#ff8a96', '#b3001b'], ['g', '#ffc22e', '#ffe7a0', '#c98a00'], ['e', '#25cf73', '#9af2c2', '#0b8a46'], ['b', '#3f9cff', '#a9d3ff', '#0f5fc4']];
const hd1 = n => +n.toFixed(1);

// shared defs: glass bulbs, glows, socket, berries, leaves, snow, fur and velvet textures
function hdDefs() {
  return `<defs>
    ${HD_COL.map(([k, c, hi, lo]) => `<linearGradient id="hdB${k}" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="${hi}"/><stop offset=".45" stop-color="${c}"/><stop offset="1" stop-color="${lo}"/></linearGradient>
      <radialGradient id="hdG${k}"><stop offset="0" stop-color="${c}" stop-opacity=".75"/><stop offset=".35" stop-color="${c}" stop-opacity=".28"/><stop offset="1" stop-color="${c}" stop-opacity="0"/></radialGradient>`).join('')}
    <linearGradient id="hdSock" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#3a3f36"/><stop offset=".5" stop-color="#9aa38e"/><stop offset="1" stop-color="#2b2f27"/></linearGradient>
    <radialGradient id="hdBerry" cx="34%" cy="30%" r="72%"><stop offset="0" stop-color="#ffb3b3"/><stop offset=".18" stop-color="#ff4a55"/><stop offset=".62" stop-color="#c3001b"/><stop offset="1" stop-color="#5c000c"/></radialGradient>
    <linearGradient id="hdLeafA" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#3fae5f"/><stop offset=".55" stop-color="#1d7a3d"/><stop offset="1" stop-color="#0c4a24"/></linearGradient>
    <linearGradient id="hdLeafB" x1="0" y1="1" x2="1" y2="0"><stop offset="0" stop-color="#2a8a4a"/><stop offset="1" stop-color="#0f5a2c"/></linearGradient>
    <linearGradient id="hdSnow" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ffffff"/><stop offset=".6" stop-color="#eef4ff"/><stop offset="1" stop-color="#b9cbe6"/></linearGradient>
    <radialGradient id="hdShadow"><stop offset="0" stop-color="#000" stop-opacity=".45"/><stop offset="1" stop-color="#000" stop-opacity="0"/></radialGradient>
    <linearGradient id="hdVelvet" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#ff4b52"/><stop offset=".5" stop-color="#d0101f"/><stop offset="1" stop-color="#6e0610"/></linearGradient>
    <radialGradient id="hdFur" cx="40%" cy="30%" r="75%"><stop offset="0" stop-color="#ffffff"/><stop offset=".7" stop-color="#eef2f8"/><stop offset="1" stop-color="#c4cedd"/></radialGradient>
    <filter id="hdFluff" x="-20%" y="-20%" width="140%" height="140%"><feTurbulence type="fractalNoise" baseFrequency=".9" numOctaves="2" seed="4"/><feDisplacementMap in="SourceGraphic" scale="5"/></filter>
    <filter id="hdGrain" x="0" y="0" width="100%" height="100%"><feTurbulence type="fractalNoise" baseFrequency="1.6" numOctaves="2" seed="7" result="n"/><feColorMatrix in="n" type="saturate" values="0"/><feComponentTransfer><feFuncA type="table" tableValues="0 .22"/></feComponentTransfer><feComposite in2="SourceGraphic" operator="in"/></filter>
    <radialGradient id="hdGlass" cx="32%" cy="28%" r="80%"><stop offset="0" stop-color="#fff" stop-opacity=".95"/><stop offset=".12" stop-color="#fff" stop-opacity=".25"/><stop offset=".5" stop-color="#fff" stop-opacity="0"/></radialGradient>
  </defs>`;
}

// one glass bulb hanging from (0,0); k = colour key, i = twinkle phase
function hdBulb(x, y, k, rot, i, s = 1) {
  return `<g class="hd-bulb" style="--i:${i}" transform="translate(${hd1(x)} ${hd1(y)}) rotate(${hd1(rot)}) scale(${s})">
    <circle class="hd-glow" cy="13" r="19" fill="url(#hdG${k})"/>
    <rect x="-3.4" y="-1" width="6.8" height="6.4" rx="1.4" fill="url(#hdSock)"/><path d="M-3.4 1.6H3.4M-3.4 3.6H3.4" stroke="#1d201a" stroke-opacity=".5" stroke-width=".6"/>
    <path d="M0 5C5.2 5 7.6 10.5 7.6 14.6C7.6 19.6 4 23 0 23C-4 23 -7.6 19.6 -7.6 14.6C-7.6 10.5 -5.2 5 0 5Z" fill="url(#hdB${k})"/>
    <path d="M0 5C5.2 5 7.6 10.5 7.6 14.6C7.6 19.6 4 23 0 23C-4 23 -7.6 19.6 -7.6 14.6C-7.6 10.5 -5.2 5 0 5Z" fill="url(#hdGlass)"/>
    <path d="M-3.8 9.5C-4.9 12.4 -4.8 15.6 -3.2 18.4" stroke="#fff" stroke-opacity=".75" stroke-width="1.3" fill="none" stroke-linecap="round"/></g>`;
}
// a wire hanging in swags through the given nail points, with bulbs every `gap` along it
function hdStrand(pts, sag, gap, s = 1, phase = 0) {
  let d = `M${pts[0]}`, bulbs = '', n = phase;
  for (let j = 1; j < pts.length; j++) {
    const [x0, y0] = pts[j - 1], [x1, y1] = pts[j], cx = (x0 + x1) / 2, cy = Math.max(y0, y1) + sag;
    d += ` Q${hd1(cx)},${hd1(cy)} ${x1},${y1}`;
    const L = Math.hypot(x1 - x0, y1 - y0), m = Math.max(1, Math.round(L / gap));
    for (let q = 0; q < m; q++) {
      const t = (q + 0.5) / m, x = (1 - t) ** 2 * x0 + 2 * (1 - t) * t * cx + t * t * x1, y = (1 - t) ** 2 * y0 + 2 * (1 - t) * t * cy + t * t * y1;
      const dx = 2 * (1 - t) * (cx - x0) + 2 * t * (x1 - cx), dy = 2 * (1 - t) * (cy - y0) + 2 * t * (y1 - cy), rot = Math.atan2(dy, dx) * 57.3 * 0.35 + (n % 2 ? 8 : -8);
      bulbs += hdBulb(x, y, HD_COL[n % 4][0], rot, n, s); n++;
    }
  }
  return `<path d="${d}" fill="none" stroke="#1f2a1f" stroke-width="${1.6 * s}" stroke-linecap="round"/><path d="${d}" fill="none" stroke="#6b7a5e" stroke-opacity=".5" stroke-width="${0.6 * s}" transform="translate(0 -.6)"/>${bulbs}`;
}
// a holly leaf along +x from (0,0), length L, half-width W, n spikes per side
function hdLeaf(L, W, n) {
  const w = t => W * Math.pow(Math.sin(Math.PI * Math.min(1, t)), 0.75);
  let d = 'M0,0';
  for (const s of [1, -1]) {
    const seq = s > 0 ? [...Array(n)].map((_, i) => (i + 1) / n) : [...Array(n)].map((_, i) => (n - 1 - i) / n);
    let prev = s > 0 ? 0 : 1;
    for (const t of seq) {
      const tm = (prev + t) / 2, tip = t === 1 || t === 0;
      d += ` Q${hd1(L * tm)},${hd1(-s * w(tm) * 0.62)} ${hd1(L * t)},${hd1(tip ? 0 : -s * w(t) * 1.18)}`;
      prev = t;
    }
  }
  return d + 'Z';
}
let hdLeafN = 0;
function hdHollyLeaf(tf, L = 130, W = 34, n = 5, fill = 'url(#hdLeafA)') {
  const lf = hdLeaf(L, W, n), cid = 'hdLc' + (++hdLeafN);
  const veins = [...Array(n - 1)].map((_, i) => { const t = (i + 1) / n, x = L * t; return `M${hd1(x - 8)},0 Q${hd1(x - 2)},${hd1(-W * .35)} ${hd1(x + 2)},${hd1(-W * .78)} M${hd1(x - 8)},0 Q${hd1(x - 2)},${hd1(W * .35)} ${hd1(x + 2)},${hd1(W * .78)}`; }).join(' ');
  return `<g transform="${tf}"><path d="${lf}" fill="${fill}" stroke="#08361a" stroke-width="1.1" stroke-linejoin="round"/>
    <clipPath id="${cid}"><rect x="-5" y="${-W * 2}" width="${L + 10}" height="${W * 2}"/></clipPath><path d="${lf}" clip-path="url(#${cid})" fill="#7fe0a0" fill-opacity=".14"/>
    <path d="${veins}" fill="none" stroke="#a9eec0" stroke-opacity=".28" stroke-width="1"/>
    <path d="M2,0 Q${L * .5},${-W * .06} ${L - 6},0" fill="none" stroke="#c9f5d6" stroke-opacity=".55" stroke-width="1.6" stroke-linecap="round"/>
    <path d="M${L * .18},${-W * .55} Q${L * .45},${-W * .8} ${L * .7},${-W * .5}" fill="none" stroke="#fff" stroke-opacity=".16" stroke-width="3" stroke-linecap="round"/></g>`;
}
function hdBerry(x, y, r) {
  return `<g transform="translate(${x} ${y})"><ellipse cx="2" cy="${r * .9}" rx="${r * .9}" ry="${r * .32}" fill="url(#hdShadow)"/><circle r="${r}" fill="url(#hdBerry)"/>
    <circle cx="${-r * .35}" cy="${-r * .38}" r="${r * .22}" fill="#fff" opacity=".85"/><circle cx="${r * .42}" cy="${r * .4}" r="${r * .12}" fill="#3a0006" opacity=".8"/></g>`;
}
// a pine sprig: stem with layered needles
function hdSprig(tf, L = 120) {
  let n = '';
  for (let x = 6; x < L; x += 5) { const k = 1 - x / L * .5, a = 16 * k, b = 10 * k;
    n += `M${x},0 l${hd1(a * .9)},${hd1(-b)} M${x},0 l${hd1(a * .9)},${hd1(b)} `; }
  return `<g transform="${tf}"><path d="${n}" stroke="#0f4f2b" stroke-width="2.2" stroke-linecap="round"/><path d="${n}" stroke="#2f9a5a" stroke-width="1.1" stroke-linecap="round" transform="translate(1 -1)"/><path d="M0,0 L${L},0" stroke="#4a3220" stroke-width="2.4" stroke-linecap="round"/></g>`;
}

/* ---- holly (all sports, December) ---- */
function hollySVG() {
  return `<svg viewBox="-10 -90 300 210" class="d-holly-svg">${hdDefs()}
    ${hdSprig('translate(150 18) rotate(-150)', 120)}${hdSprig('translate(150 22) rotate(-20)', 110)}
    ${hdHollyLeaf('translate(150 8) rotate(-158)')}${hdHollyLeaf('translate(150 4) rotate(-28)', 135, 34, 5, 'url(#hdLeafB)')}${hdHollyLeaf('translate(152 14) rotate(-95)', 100, 28, 4)}
    ${hdBerry(144, 10, 14)}${hdBerry(166, 20, 13)}${hdBerry(150, 34, 12.5)}</svg>`;
}

/* ---- hockey: puck with a Santa hat ---- */
function puckSVG(xmas) {
  const knurl = [...Array(60)].map((_, i) => { const x = 14 + i * 3; return `M${x},96V124`; }).join('');
  return `<svg viewBox="-30 -90 270 270">${hdDefs()}
    <defs><linearGradient id="hdPuckSide" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#050608"/><stop offset=".3" stop-color="#2b303a"/><stop offset=".42" stop-color="#5c6474"/><stop offset=".55" stop-color="#262a33"/><stop offset="1" stop-color="#050608"/></linearGradient>
      <radialGradient id="hdPuckTop" cx="38%" cy="32%" r="78%"><stop offset="0" stop-color="#4c5466"/><stop offset=".6" stop-color="#1e222b"/><stop offset="1" stop-color="#0b0d11"/></radialGradient>
      <clipPath id="hdPuckClip"><path d="M10,92 L10,122 A90,30 0 0 0 190,122 L190,92 Z"/></clipPath></defs>
    <ellipse cx="104" cy="150" rx="118" ry="26" fill="url(#hdShadow)"/>
    <ellipse cx="100" cy="148" rx="104" ry="14" fill="#bfe3ff" opacity=".12"/>
    <path d="M10,92 L10,122 A90,30 0 0 0 190,122 L190,92 Z" fill="url(#hdPuckSide)"/>
    <g clip-path="url(#hdPuckClip)"><path d="${knurl}" stroke="#000" stroke-opacity=".55" stroke-width="1.2"/><path d="${knurl}" stroke="#8a93a6" stroke-opacity=".16" stroke-width=".6" transform="translate(1.2 0)"/></g>
    <ellipse cx="100" cy="92" rx="90" ry="30" fill="url(#hdPuckTop)"/>
    <ellipse cx="100" cy="92" rx="58" ry="19" fill="none" stroke="#000" stroke-opacity=".5" stroke-width="2.4"/><ellipse cx="100" cy="91" rx="58" ry="19" fill="none" stroke="#8f99ad" stroke-opacity=".25" stroke-width="1.2"/>
    <path d="M14,96 A90,30 0 0 0 186,96" fill="none" stroke="#a7b1c4" stroke-opacity=".45" stroke-width="1.4"/>
    <ellipse cx="74" cy="80" rx="36" ry="8" fill="#fff" opacity=".09" transform="rotate(-6 74 80)"/>
    ${xmas ? `<g transform="translate(40 46) rotate(-10 70 20) scale(.78)">
      <path d="M18 30 C34 -10 66 -48 112 -52 C138 -54 156 -40 160 -18 C146 -30 126 -28 114 -14 C104 -2 102 14 104 30 Z" fill="url(#hdVelvet)"/>
      <path d="M104 30 C102 14 104 -2 114 -14 C126 -28 146 -30 160 -18 C150 -22 136 -18 128 -6 C120 6 118 18 120 30 Z" fill="#5a020b" opacity=".55"/>
      <path d="M44 -6 C64 -34 92 -46 118 -46" fill="none" stroke="#fff" stroke-opacity=".22" stroke-width="7" stroke-linecap="round"/>
      <path d="M18 30 C34 -10 66 -48 112 -52 C138 -54 156 -40 160 -18 C146 -30 126 -28 114 -14 C104 -2 102 14 104 30 Z" fill="#fff" filter="url(#hdGrain)" opacity=".5"/>
      <rect x="4" y="20" width="128" height="30" rx="15" fill="url(#hdFur)" filter="url(#hdFluff)"/>
      <path d="M14 26 Q68 18 124 26" stroke="#fff" stroke-width="3" stroke-opacity=".8" fill="none" stroke-linecap="round" filter="url(#hdFluff)"/>
      <circle cx="161" cy="-14" r="17" fill="url(#hdFur)" filter="url(#hdFluff)"/><circle cx="156" cy="-20" r="6" fill="#fff" opacity=".8"/></g>` : ''}</svg>`;
}

/* ---- hockey: two crossed sticks with taped blades and a ribbon ---- */
function sticksSVG(xmas) {
  const tapeLines = [...Array(9)].map((_, i) => `M${8 + i * 9},-14 l-4,30`).join('');
  const knob = [...Array(7)].map((_, i) => `M-8,${6 + i * 7} l16,-5`).join('');
  const stick = (tf, id) => `<g transform="${tf}">
      <rect x="-8" y="0" width="16" height="340" rx="5" fill="url(#hdShaft)"/>
      <rect x="-8" y="0" width="16" height="340" rx="5" fill="url(#hdWeave)" opacity=".35"/>
      <rect x="-3" y="4" width="3" height="330" rx="1.5" fill="#fff" opacity=".18"/>
      <rect x="-9" y="-2" width="18" height="52" rx="6" fill="${xmas ? 'url(#hdCane)' : '#f4f6fa'}"/><path d="${knob}" stroke="#000" stroke-opacity=".18" stroke-width="1"/>
      <path d="M-8,332 C-8,352 2,360 22,360 L96,356 C108,355 114,348 113,338 C112,330 104,327 96,328 L24,334 C14,335 8,330 8,320 Z" fill="#121418"/>
      <g transform="translate(14 346)"><path d="M0,-12 L84,-17 C94,-18 98,-12 98,-7 C98,0 92,6 84,6 L2,10 Z" fill="${xmas ? 'url(#hdCane)' : '#22262e'}"/><path d="${tapeLines}" stroke="#000" stroke-opacity=".28" stroke-width="1.2"/>
        <path d="M2,-10 L84,-15" stroke="#fff" stroke-opacity=".25" stroke-width="1.6"/></g></g>`;
  return `<svg viewBox="-40 -20 340 420">${hdDefs()}
    <defs><linearGradient id="hdShaft" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#262c38"/><stop offset=".35" stop-color="#6b7790"/><stop offset=".55" stop-color="#a9b6cc"/><stop offset=".7" stop-color="#58637a"/><stop offset="1" stop-color="#1c212b"/></linearGradient>
      <pattern id="hdWeave" width="6" height="6" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><rect width="3" height="3" fill="#fff" opacity=".25"/><rect x="3" y="3" width="3" height="3" fill="#fff" opacity=".25"/></pattern>
      <pattern id="hdCane" width="12" height="12" patternUnits="userSpaceOnUse" patternTransform="rotate(40)"><rect width="12" height="12" fill="#fbfbfd"/><rect width="5" height="12" fill="#e0182f"/><rect x="5" width="1.2" height="12" fill="#9e0d1f" opacity=".5"/></pattern></defs>
    <ellipse cx="130" cy="392" rx="150" ry="16" fill="url(#hdShadow)"/>
    ${stick('translate(70 0) rotate(-20)', 'a')}${stick('translate(190 0) scale(-1 1) rotate(-20)', 'b')}
    ${xmas ? `<g transform="translate(130 150)">
      <path d="M0 0 C-30 -34 -66 -30 -62 -6 C-58 14 -26 10 0 0Z" fill="url(#hdVelvet)"/><path d="M0 0 C30 -34 66 -30 62 -6 C58 14 26 10 0 0Z" fill="url(#hdVelvet)"/>
      <path d="M-6 -2 C-30 -22 -52 -20 -52 -8" stroke="#ff9aa2" stroke-opacity=".5" stroke-width="2.5" fill="none" stroke-linecap="round"/><path d="M6 -2 C30 -22 52 -20 52 -8" stroke="#ff9aa2" stroke-opacity=".5" stroke-width="2.5" fill="none" stroke-linecap="round"/>
      <path d="M-4 4 L-26 58 L-14 52 L-8 64 L4 8Z" fill="#b00e20"/><path d="M4 4 L22 56 L10 52 L6 64 L-4 8Z" fill="#c8142a"/>
      <ellipse rx="11" ry="12" fill="#d1132a"/><ellipse cx="-3" cy="-4" rx="4" ry="3" fill="#fff" opacity=".35"/></g>` : ''}</svg>`;
}

/* ---- hockey: goal with netting, glossy posts, snow and lights ---- */
function hockeyNetSVG(xmas) {
  const mesh = (x0, y0, x1, y1, step) => { let d = ''; for (let k = -40; k < 60; k++) { const o = k * step; d += `M${x0 + o},${y0} l${(y1 - y0)},${y1 - y0} M${x0 + o},${y0} l${-(y1 - y0)},${y1 - y0} `; } return d; };
  return `<svg viewBox="0 0 460 330">${hdDefs()}
    <defs><linearGradient id="hdPost" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#7d0a17"/><stop offset=".3" stop-color="#e3162e"/><stop offset=".45" stop-color="#ff8a95"/><stop offset=".6" stop-color="#e3162e"/><stop offset="1" stop-color="#6a0612"/></linearGradient>
      <linearGradient id="hdBar" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ff9aa4"/><stop offset=".35" stop-color="#e3162e"/><stop offset="1" stop-color="#6a0612"/></linearGradient>
      <clipPath id="hdNetClip"><path d="M44 70 L104 108 L356 108 L416 70 L416 262 L356 232 L104 232 L44 262Z"/></clipPath>
      <linearGradient id="hdNetShade" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#000" stop-opacity=".35"/><stop offset="1" stop-color="#000" stop-opacity=".05"/></linearGradient></defs>
    <ellipse cx="230" cy="276" rx="240" ry="30" fill="url(#hdShadow)"/>
    <ellipse cx="230" cy="270" rx="226" ry="18" fill="#cfe9ff" opacity=".14"/>
    <path d="M44 70 L104 108 L356 108 L416 70 L416 262 L356 232 L104 232 L44 262Z" fill="url(#hdNetShade)"/>
    <g clip-path="url(#hdNetClip)"><path d="${mesh(0, 40, 460, 300, 13)}" stroke="#fff" stroke-opacity=".5" stroke-width="1"/><path d="${mesh(0, 40, 460, 300, 13)}" stroke="#000" stroke-opacity=".25" stroke-width="1" transform="translate(1 1)"/></g>
    <path d="M104 108 L104 232 M356 108 L356 232 M104 232 L356 232" stroke="#f4f6fa" stroke-opacity=".7" stroke-width="5" stroke-linecap="round"/>
    <path d="M44 262 Q230 300 416 262" fill="none" stroke="#f4f6fa" stroke-width="7" stroke-linecap="round"/><path d="M44 262 Q230 300 416 262" fill="none" stroke="#8ea0b8" stroke-width="2" transform="translate(0 3)" opacity=".6"/>
    <rect x="36" y="62" width="16" height="204" rx="7" fill="url(#hdPost)"/><rect x="408" y="62" width="16" height="204" rx="7" fill="url(#hdPost)"/>
    <rect x="36" y="56" width="388" height="16" rx="8" fill="url(#hdBar)"/><rect x="44" y="59" width="372" height="3" rx="1.5" fill="#fff" opacity=".45"/>
    ${xmas ? `<path d="M30 60 Q44 34 66 46 Q82 26 104 40 Q124 22 146 38 Q170 20 192 36 Q214 18 238 34 Q262 20 284 36 Q308 22 330 38 Q352 24 372 40 Q394 28 412 44 Q428 40 432 58 L432 64 L28 64Z" fill="url(#hdSnow)"/>
      <path d="M44 52 Q90 40 140 46 Q200 36 260 44 Q330 36 410 50" stroke="#fff" stroke-width="3" fill="none" stroke-linecap="round" opacity=".9"/>
      <g fill="#fff">${[[70, 44], [128, 36], [210, 30], [300, 34], [380, 42]].map(([x, y]) => `<circle cx="${x}" cy="${y}" r="1.6"/>`).join('')}</g>
      <path d="M52 66 q2 16 -2 26 M140 66 q2 12 -1 20 M262 66 q2 18 -2 28 M362 66 q2 12 -1 18" stroke="#e8f3ff" stroke-width="3" stroke-linecap="round" opacity=".85"/>
      ${hdStrand([[50, 74], [230, 74], [410, 74]], 40, 30, 1)}` : ''}</svg>`;
}

/* ---- the sidebar and the match bar ---- */
function hdSideSVG(xmas, h, byAt) {
  // vertical string of lights down the sidebar's right edge, a snowy bough with baubles at the bottom, and a faint geometry seal
  const W = 232, pts = []; for (let y = 120; y < h - 220; y += 140) pts.push([W - 6, y]);
  const strand = xmas && pts.length > 1 ? hdStrand(pts.map(([x, y], i) => [x - (i % 2) * 2, y]), 0, 46, .8).replace(/Q([\d.]+),([\d.]+)/g, (m, x, y) => `Q${hd1(+x - 18)},${y}`) : '';
  const bauble = (x, y, k, r, len, i) => `<g class="hd-bauble" style="--i:${i}"><path d="M${x},${y - len} L${x},${y - r}" stroke="#c9a54a" stroke-width="1"/>
      <rect x="${x - 4}" y="${y - r - 6}" width="8" height="7" rx="1.5" fill="url(#hdSock)"/><circle cx="${x}" cy="${y}" r="${r}" fill="url(#hdB${k})"/><circle cx="${x}" cy="${y}" r="${r}" fill="url(#hdGlass)"/>
      <path d="M${x - r * .8},${y + r * .1} Q${x},${y + r * .45} ${x + r * .8},${y + r * .1}" stroke="#fff" stroke-opacity=".35" stroke-width="1.4" fill="none"/></g>`;
  const by = Math.min(h - 150, byAt || Infinity);
  const bough = xmas ? `${hdSprig(`translate(-10 ${by}) rotate(8)`, 170)}${hdSprig(`translate(40 ${by + 14}) rotate(-6)`, 150)}${hdSprig(`translate(${W + 10} ${by + 4}) rotate(172)`, 160)}
      <path d="M-6 ${by - 4} Q40 ${by - 16} 90 ${by - 6} Q150 ${by - 18} ${W + 6} ${by - 4} L${W + 6} ${by + 2} L-6 ${by + 4}Z" fill="url(#hdSnow)" opacity=".95"/>
      ${bauble(52, by + 62, 'r', 15, 52, 0)}${bauble(116, by + 84, 'g', 18, 74, 1)}${bauble(182, by + 58, 'b', 14, 48, 2)}
      ${hdBerry(96, by + 6, 6)}${hdBerry(106, by + 10, 5.5)}` : '';
  const seal = `<g class="hd-seal" transform="translate(${W / 2} ${xmas ? by + 64 : h - 70})" fill="none" stroke="var(--accent)" stroke-width=".8" opacity="${xmas ? .18 : .3}">
      ${[[0, 0], ...[0, 1, 2, 3, 4, 5].map(k => [hd1(22 * Math.cos(k * Math.PI / 3)), hd1(22 * Math.sin(k * Math.PI / 3))])].map(([x, y]) => `<circle cx="${x}" cy="${y}" r="22"/>`).join('')}<circle r="44"/><circle r="48"/></g>`;
  return `<svg viewBox="0 0 ${W} ${h}" width="${W}" height="${h}">${hdDefs()}${seal}${strand}${bough}</svg>`;
}
function hdBarSVG(w) {
  if (!(w >= 60)) return ''; // the bar is hidden (e.g. on the Today page): nothing to hang lights on
  const pts = []; for (let x = 10; x <= w; x += 170) pts.push([x, 1]); if (pts[pts.length - 1][0] < w - 30) pts.push([w - 10, 1]);
  return `<svg viewBox="0 -2 ${w} 40" width="${w}" height="40">${hdDefs()}${hdStrand(pts, 16, 34, .75)}</svg>`;
}
function decorChrome(mode, xmas) {
  const top = document.querySelector('header.top'), bar = $('subbar');
  document.querySelectorAll('.hd-side,.hd-bar').forEach(e => e.remove());
  bar?.classList.remove('has-lights');
  if (mode === 'off') return;
  const still = mode === 'still' ? ' still' : '';
  if (top && innerWidth >= 1100) {
    const el = document.createElement('div'); el.className = 'hd-side' + still; el.setAttribute('aria-hidden', 'true');
    // the bough hangs just above the first button at the bottom (sound, theme), so the baubles never cover them
    const t0 = top.getBoundingClientRect().top, b = top.querySelector('.end .iconbtn'), bt = b ? b.getBoundingClientRect().top - t0 : 0;
    const nl = [...top.querySelectorAll('nav a')].pop(), nb = nl ? nl.getBoundingClientRect().bottom - t0 : 0;
    // no room between the menu and the buttons: leave the bough out rather than cover either
    el.innerHTML = hdSideSVG(xmas && (!bt || bt - 118 > nb + 6), Math.max(560, innerHeight), bt > 300 ? bt - 118 : 0); top.appendChild(el);
  }
  if (bar && xmas && bar.getBoundingClientRect().width >= 60) {
    const el = document.createElement('div'); el.className = 'hd-bar' + still; el.setAttribute('aria-hidden', 'true');
    el.innerHTML = hdBarSVG(Math.round(bar.getBoundingClientRect().width)); bar.appendChild(el); bar.classList.add('has-lights');
  }
}
let hdT = 0;
addEventListener('resize', () => { clearTimeout(hdT); hdT = setTimeout(() => decorChrome(decorMode(), isXmas()), 200); });

// fonts and layout settle after the first draw: measure the sidebar again once they have
addEventListener('load', () => { decorChrome(decorMode(), isXmas()); document.fonts?.ready.then(() => decorChrome(decorMode(), isXmas())); });
