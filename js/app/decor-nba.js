/* ---------- basketball decorations: court floor, hoop with net, jersey, ball (same slots as the other sports) ---------- */
function courtSVG() {
  const s = 'fill="none" stroke="currentColor" stroke-width="4"';
  // one half, 10 units to the foot, basket on the left; the other half is its mirror
  const half = `<path d="M5,30 H145 A237.5,237.5 0 0 1 145,470 H5" ${s}/><rect x="5" y="170" width="185" height="160" ${s}/><rect x="5" y="190" width="185" height="120" ${s} opacity=".6"/>
    <path d="M190,190 A60,60 0 0 1 190,310" ${s}/><path d="M190,190 A60,60 0 0 0 190,310" ${s} stroke-dasharray="14 12"/><path d="M52,210 A40,40 0 0 1 52,290" ${s}/>
    <path d="M40,220 V280" stroke="#ff8a3d" stroke-width="6"/><circle cx="52" cy="250" r="8" fill="none" stroke="#ff8a3d" stroke-width="5"/>
    <path d="M280,5 V35 M280,465 V495" ${s}/>`;
  return `<svg viewBox="0 0 940 500" preserveAspectRatio="xMidYMid meet"><rect x="5" y="5" width="930" height="490" ${s}/><path d="M470,5 V495" ${s}/>
    <circle cx="470" cy="250" r="60" ${s}/><circle cx="470" cy="250" r="20" ${s}/>${half}<g transform="translate(940 0) scale(-1 1)">${half}</g></svg>`;
}
function hoopSVG(xmas) {
  // net: cords run down from the rim to a narrower mouth, crossing into diamonds
  const top = [...Array(9)].map((_, i) => 158 + i * 18), at = (i, t) => { const x = top[Math.max(0, Math.min(8, i))]; return `${hd1(230 + (x - 230) * (1 - .38 * t))},${hd1(212 + 92 * t)}`; };
  let net = ''; for (let i = 0; i < 9; i++) for (const d of [1, -1]) { let p = `M${at(i, 0)}`, k = i, dd = d; for (let r = 1; r <= 4; r++) { if (k + dd < 0 || k + dd > 8) dd = -dd; k += dd; p += ` L${at(k, r / 4)}`; } net += p; }
  return `<svg viewBox="0 0 460 350">${hdDefs()}
    <defs><linearGradient id="nbGlass" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#dfeeff" stop-opacity=".34"/><stop offset=".5" stop-color="#9fc3ee" stop-opacity=".14"/><stop offset="1" stop-color="#dfeeff" stop-opacity=".26"/></linearGradient>
      <linearGradient id="nbRim" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ffb27a"/><stop offset=".45" stop-color="#f2641f"/><stop offset="1" stop-color="#8a2c05"/></linearGradient></defs>
    <rect x="60" y="28" width="340" height="196" rx="10" fill="url(#nbGlass)" stroke="#eef4ff" stroke-width="7"/>
    <path d="M86 52 L176 52 L108 200 L86 200Z M196 52 L214 52 L146 200 L128 200Z" fill="#fff" opacity=".1"/>
    <rect x="166" y="92" width="128" height="92" fill="none" stroke="#fff" stroke-width="6"/><rect x="60" y="212" width="340" height="14" rx="6" fill="#d9e2f0"/>
    <rect x="204" y="184" width="52" height="24" rx="4" fill="url(#nbRim)"/>
    <ellipse cx="230" cy="208" rx="76" ry="14" fill="none" stroke="#8a2c05" stroke-width="7"/>
    <path d="${net}" fill="none" stroke="#000" stroke-opacity=".28" stroke-width="4"/><path d="${net}" fill="none" stroke="#f8fbff" stroke-width="2.4" stroke-linejoin="round"/>
    <path d="M154 208 A76 14 0 0 0 306 208" fill="none" stroke="url(#nbRim)" stroke-width="8" stroke-linecap="round"/><path d="M162 213 A72 12 0 0 0 298 213" fill="none" stroke="#fff" stroke-opacity=".4" stroke-width="1.6"/>
    ${xmas ? `<path d="M54 32 Q68 8 90 20 Q108 2 130 16 Q152 0 176 14 Q200 -2 226 12 Q252 -2 276 14 Q300 0 324 16 Q346 4 368 18 Q392 8 406 32 L406 38 L54 38Z" fill="url(#hdSnow)" stroke="#a9bcd8" stroke-width="1"/>
      <path d="M74 38 q2 12 -1 20 M188 38 q2 14 -2 22 M340 38 q2 12 -1 18" stroke="#e8f3ff" stroke-width="3" stroke-linecap="round" opacity=".85"/>${hdStrand([[64, 42], [230, 42], [396, 42]], 36, 30, 1)}` : ''}</svg>`;
}
function jerseySVG(xmas) {
  const body = 'M62 18 C64 50 84 66 110 66 C136 66 156 50 158 18 L184 24 C184 72 194 100 210 116 L204 286 Q110 304 16 286 L10 116 C26 100 36 72 36 24Z';
  const trim = xmas ? 'url(#nbCane)' : '#ffd9a8';
  return `<svg viewBox="0 0 220 310"><defs><linearGradient id="nbCloth" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#7d1f0c"/><stop offset=".3" stop-color="#d9501c"/><stop offset=".62" stop-color="#f0702c"/><stop offset="1" stop-color="#8c270e"/></linearGradient>
      <pattern id="nbCane" width="12" height="12" patternUnits="userSpaceOnUse" patternTransform="rotate(40)"><rect width="12" height="12" fill="#fbfbfd"/><rect width="5" height="12" fill="#e0182f"/></pattern>
      <pattern id="nbMesh" width="6" height="6" patternUnits="userSpaceOnUse"><circle cx="2" cy="2" r="1" fill="#000" opacity=".22"/></pattern></defs>
    <path d="${body}" fill="url(#nbCloth)"/><path d="${body}" fill="url(#nbMesh)"/>
    <path d="M60 90 Q52 180 58 286 M160 90 Q168 180 162 286" stroke="#000" stroke-opacity=".16" stroke-width="7" fill="none"/>
    <path d="M62 18 C64 50 84 66 110 66 C136 66 156 50 158 18 M36 24 C36 72 26 100 10 116 M184 24 C184 72 194 100 210 116" fill="none" stroke="${trim}" stroke-width="9"/><path d="M16 280 Q110 298 204 280" fill="none" stroke="${trim}" stroke-width="9"/>
    <text x="110" y="206" text-anchor="middle" font-family="Arial Black,Arial,sans-serif" font-weight="900" font-size="96" fill="#fff" stroke="#5a1605" stroke-width="5" paint-order="stroke">33</text></svg>`;
}
function basketballSVG(xmas) {
  const seam = 'M100 10 V190 M10 100 H190 M36 36 C74 66 74 134 36 164 M164 36 C126 66 126 134 164 164';
  return `<svg viewBox="-20 -60 240 270">${hdDefs()}<defs>
      <radialGradient id="nbBall" cx="36%" cy="30%" r="78%"><stop offset="0" stop-color="#ffb066"/><stop offset=".42" stop-color="#ee7a26"/><stop offset=".8" stop-color="#b54a0e"/><stop offset="1" stop-color="#5e2204"/></radialGradient>
      <pattern id="nbDots" width="5" height="5" patternUnits="userSpaceOnUse" patternTransform="rotate(30)"><circle cx="2" cy="2" r=".9" fill="#5e2204" opacity=".5"/></pattern><clipPath id="nbClip"><circle cx="100" cy="100" r="90"/></clipPath></defs>
    <ellipse cx="106" cy="198" rx="84" ry="12" fill="url(#hdShadow)"/>
    <g transform="rotate(-18 100 100)"><circle cx="100" cy="100" r="90" fill="url(#nbBall)"/><circle cx="100" cy="100" r="90" fill="url(#nbDots)"/>
      <g clip-path="url(#nbClip)" fill="none"><path d="${seam}" stroke="#fff" stroke-opacity=".16" stroke-width="8"/><path d="${seam}" stroke="#23100a" stroke-width="5"/></g></g>
    <ellipse cx="70" cy="58" rx="34" ry="20" fill="#fff" opacity=".18" transform="rotate(-32 70 58)"/><circle cx="100" cy="100" r="90" fill="none" stroke="#2b1006" stroke-opacity=".45" stroke-width="2"/>
    ${xmas ? `<g transform="translate(28 14) rotate(-14 70 20) scale(.86)"><path d="M18 30 C34 -10 66 -48 112 -52 C138 -54 156 -40 160 -18 C146 -30 126 -28 114 -14 C104 -2 102 14 104 30 Z" fill="url(#hdVelvet)"/>
      <path d="M44 -6 C64 -34 92 -46 118 -46" fill="none" stroke="#fff" stroke-opacity=".22" stroke-width="7" stroke-linecap="round"/><rect x="4" y="20" width="128" height="30" rx="15" fill="url(#hdFur)" filter="url(#hdFluff)"/><circle cx="161" cy="-14" r="17" fill="url(#hdFur)" filter="url(#hdFluff)"/></g>` : ''}</svg>`;
}
THEMES.nba = xmas => `<div class="d-glow"></div><div class="d-pitch">${courtSVG()}</div><div class="d-item d-goal">${hoopSVG(xmas)}</div><div class="d-item d-flag d-jersey">${jerseySVG(xmas)}</div>
    <div class="d-item d-ball">${basketballSVG(xmas)}</div>${xmas ? `<div class="d-item d-holly">${hollySVG()}</div>` : ''}`;
