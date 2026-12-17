/* ---------- sacred geometry: SVG figures used by the background, the decode header, the lean mark,
   loaders and empty states. Pure drawing, no effect on any decode. ---------- */
const GEO = (() => {
  const f = n => +n.toFixed(2);
  const pt = (cx, cy, d, deg) => [f(cx + d * Math.cos(deg * Math.PI / 180)), f(cy + d * Math.sin(deg * Math.PI / 180))];
  const circ = ([x, y], r, a = '') => `<circle cx="${x}" cy="${y}" r="${r}"${a}/>`;
  // centres of the Flower of Life (19 circles): centre, 6 at r, 6 at r*sqrt3, 6 at 2r
  const flowerPts = (c, r) => [[c, c], ...[0, 1, 2, 3, 4, 5].flatMap(k => [pt(c, c, r, 60 * k), pt(c, c, r * Math.sqrt(3), 30 + 60 * k), pt(c, c, 2 * r, 60 * k)])];
  const seedPts = (c, r) => [[c, c], ...[0, 1, 2, 3, 4, 5].map(k => pt(c, c, r, 60 * k - 90))];
  // Metatron's Cube: 13 centres (centre, inner hexagon, outer hexagon) joined by every line
  const metaPts = (c, r) => [[c, c], ...[0, 1, 2, 3, 4, 5].map(k => pt(c, c, 2 * r, 60 * k - 90)), ...[0, 1, 2, 3, 4, 5].map(k => pt(c, c, 4 * r, 60 * k - 90))];
  function metatron(c, r) {
    const P = metaPts(c, r); let lines = '';
    for (let i = 0; i < P.length; i++) for (let j = i + 1; j < P.length; j++) lines += `M${P[i][0]} ${P[i][1]}L${P[j][0]} ${P[j][1]}`;
    return `<path d="${lines}"/>${P.map(p => circ(p, r)).join('')}`;
  }
  const flower = (c, r) => flowerPts(c, r).map(p => circ(p, r)).join('') + circ([c, c], 3 * r);
  const tri = (c, s, up) => { const a = up ? -90 : 90; return `<path d="M${[0, 1, 2].map(k => pt(c, c, s, a + 120 * k).join(' ')).join('L')}Z"/>`; };

  return {
    // the page background: Flower of Life inside Metatron's Cube, very faint
    bg: () => `<div class="geo-bg"><svg viewBox="0 0 400 400" fill="none" stroke="currentColor" stroke-width=".6">${flower(200, 40)}<g class="geo-meta">${metatron(200, 40)}</g></svg></div>`,
    // decode header: vesica piscis, each circle through the other's centre, the lens behind "vs"
    vesica: () => `<svg class="geo-vesica" viewBox="0 0 400 200" preserveAspectRatio="xMidYMid meet" fill="none" stroke="currentColor" aria-hidden="true">
      ${circ([130, 100], 140)}${circ([270, 100], 140)}<path d="M200 -21V221M130 100H270" stroke-dasharray="2 5"/></svg>`,
    // clear lean: a small Sri Yantra-style mark (nested triangles in a circle, point in the middle)
    yantra: col => `<svg class="geo-yantra" viewBox="0 0 24 24" fill="none" stroke="${col || 'currentColor'}" stroke-width="1.1" aria-hidden="true">${circ([12, 12], 11)}${tri(12, 9.5, true)}${tri(12, 9.5, false)}${tri(12, 5.5, true)}${tri(12, 5.5, false)}<circle cx="12" cy="12" r="1.2" fill="${col || 'currentColor'}"/></svg>`,
    // splash: the Seed of Life (drawn first), then the rest of the Flower
    splash: () => { const r = 15, c = 50, seed = seedPts(c, r), rest = flowerPts(c, r).filter(p => !seed.some(q => Math.hypot(p[0] - q[0], p[1] - q[1]) < .5));
      return `<g class="sp-seed">${seed.map(p => circ(p, r, ' pathLength="60"')).join('')}</g><g class="sp-flower">${rest.map(p => circ(p, r, ' pathLength="60"')).join('')}${circ([c, c], 3 * r, ' pathLength="60"')}</g>`; },
  };
})();
