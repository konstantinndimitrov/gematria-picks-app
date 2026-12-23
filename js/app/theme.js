/* ---------- sport themes: background decorations per sport ----------
   Each sport gets a draw function in THEMES (football now; NHL and MLB can be added the same way).
   Christmas touches (Santa hat, lights, snow, holly) show from 1 December to 6 January.
   Decorations sit behind the cards and never take clicks. Settings > Data > Decorations: On, Still or Off. */
const DECOR_KEY = 'gp-decor';
const decorMode = () => { if (document.documentElement.dataset.look === 'poster') return 'off'; try { return localStorage.getItem(DECOR_KEY) || 'on'; } catch (e) { return 'on'; } };
const isXmas = (d = new Date()) => d.getMonth() === 11 || (d.getMonth() === 0 && d.getDate() <= 6);
const f1 = n => +n.toFixed(1);

// a classic black-and-white ball: centre pentagon, five outer pentagons cut by the rim, seams between
function ballSVG(xmas) {
  const C = 100, R = 92, pt = (r, deg, cx = C, cy = C) => [f1(cx + r * Math.cos(deg * Math.PI / 180)), f1(cy + r * Math.sin(deg * Math.PI / 180))];
  const poly = (cx, cy, r, rot) => 'M' + [0, 1, 2, 3, 4].map(k => pt(r, rot + 72 * k, cx, cy).join(',')).join('L') + 'Z';
  let pent = poly(C, C, 27, -90), seams = '';
  for (let k = 0; k < 5; k++) {
    const a = -90 + 72 * k, [ox, oy] = pt(76, a);
    pent += poly(ox, oy, 27, a + 180);
    const [x1, y1] = pt(27, a), [x2, y2] = pt(49, a); seams += `M${x1},${y1}L${x2},${y2}`;
    const side = pt(27, a + 180 + 72, ox, oy), [ex, ey] = pt(R, a + 36); seams += `M${side.join(',')}L${ex},${ey}`;
  }
  const hat = xmas ? `<g class="hat" transform="rotate(-24 70 20)">
      <path d="M22 28 C40 -6 70 -36 112 -40 C134 -42 150 -30 156 -12 C140 -24 122 -22 110 -10 C100 2 98 16 100 28 Z" fill="url(#hatRed)"/>
      <path d="M58 -14 C78 -30 98 -36 116 -36" fill="none" stroke="#fff" stroke-opacity=".18" stroke-width="5" stroke-linecap="round"/>
      <rect x="10" y="18" width="104" height="24" rx="12" fill="url(#fur)"/>
      <circle cx="157" cy="-8" r="14" fill="url(#fur)"/></g>` : '';
  return `<svg viewBox="-20 -60 240 260" class="d-ball-svg"><defs>
      <radialGradient id="ballShade" cx="36%" cy="30%" r="75%"><stop offset="0" stop-color="#fff" stop-opacity=".0"/><stop offset=".62" stop-color="#0b1020" stop-opacity=".12"/><stop offset="1" stop-color="#0b1020" stop-opacity=".55"/></radialGradient>
      <radialGradient id="ballHi" cx="34%" cy="26%" r="30%"><stop offset="0" stop-color="#fff" stop-opacity=".9"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></radialGradient>
      <linearGradient id="hatRed" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#f0464a"/><stop offset="1" stop-color="#9c1622"/></linearGradient>
      <radialGradient id="fur" cx="40%" cy="35%" r="70%"><stop offset="0" stop-color="#ffffff"/><stop offset="1" stop-color="#d9e1ec"/></radialGradient>
      <clipPath id="ballClip"><circle cx="${C}" cy="${C}" r="${R}"/></clipPath></defs>
    <ellipse cx="${C + 8}" cy="${C + R + 10}" rx="${R * 0.8}" ry="10" fill="#000" opacity=".28"/>
    <circle cx="${C}" cy="${C}" r="${R}" fill="#f3f5f8"/>
    <g clip-path="url(#ballClip)"><path d="${pent}" fill="#1a1d26"/><path d="${seams}" stroke="#8d95a5" stroke-width="2.2" fill="none" stroke-linecap="round"/>
      <circle cx="${C}" cy="${C}" r="${R}" fill="url(#ballShade)"/><circle cx="${C}" cy="${C}" r="${R}" fill="url(#ballHi)"/></g>
    <circle cx="${C}" cy="${C}" r="${R}" fill="none" stroke="#0b1020" stroke-opacity=".35" stroke-width="2"/>${hat}</svg>`;
}

// a goal in three-quarter view: thick front frame, net receding to a smaller back frame; at Christmas, lights and snow on the bar
function goalSVG(xmas) {
  const F = { l: 40, r: 380, t: 70, b: 250 }, B = { l: 92, r: 328, t: 40, b: 206 };
  const quad = (...p) => 'M' + p.map(q => q.join(',')).join('L') + 'Z';
  const nets = [quad([B.l, B.t], [B.r, B.t], [B.r, B.b], [B.l, B.b]), quad([F.l, F.t], [B.l, B.t], [B.l, B.b], [F.l, F.b]), quad([F.r, F.t], [B.r, B.t], [B.r, B.b], [F.r, F.b]), quad([F.l, F.t], [F.r, F.t], [B.r, B.t], [B.l, B.t])];
  let lights = '', snow = '';
  if (xmas) {
    const P0 = [F.l + 4, F.t + 6], P1 = [(F.l + F.r) / 2, F.t + 46], P2 = [F.r - 4, F.t + 6], at = t => [0, 1].map(i => (1 - t) ** 2 * P0[i] + 2 * (1 - t) * t * P1[i] + t * t * P2[i]);
    const cols = ['#ff4d5e', '#ffd24d', '#3ddc84', '#5aa9ff'];
    lights = `<path d="M${P0} Q${P1} ${P2}" fill="none" stroke="#2a3b2c" stroke-width="1.6"/>` + Array.from({ length: 15 }, (_, i) => { const [x, y] = at((i + 0.5) / 15), c = cols[i % 4];
      return `<g class="bulb" style="--i:${i}"><circle cx="${f1(x)}" cy="${f1(y + 7)}" r="9" fill="${c}" class="glow" filter="url(#soft)"/><rect x="${f1(x - 2)}" y="${f1(y)}" width="4" height="3.5" rx="1" fill="#33403a"/><ellipse cx="${f1(x)}" cy="${f1(y + 7.5)}" rx="3.4" ry="5" fill="${c}"/><ellipse cx="${f1(x - 1)}" cy="${f1(y + 6)}" rx="1" ry="1.6" fill="#fff" opacity=".7"/></g>`; }).join('');
    let d = `M${F.l - 9},${F.t - 2}`, x = F.l - 9, k = 0;
    while (x < F.r + 9) { const w = 26 + (k * 37 % 18), nx = Math.min(F.r + 9, x + w); d += ` Q${f1((x + nx) / 2)},${f1(F.t - 20 - (k * 53 % 9))} ${f1(nx)},${F.t - 6}`; x = nx; k++; }
    snow = `<path d="${d} L${F.r + 9},${F.t - 2} Q${F.r + 9},${F.t + 4} ${F.r + 2},${F.t + 4} L${F.l - 2},${F.t + 4} Q${F.l - 9},${F.t + 4} ${F.l - 9},${F.t - 2}Z" fill="url(#snowG)" stroke="#b9c9e2" stroke-width="1.2"/>`
      + `<path d="M${F.l - 7},${F.b - 2} q10,-12 26,-4 q12,-6 22,6 Z M${F.r + 7},${F.b - 2} q-10,-12 -26,-4 q-12,-6 -22,6 Z" fill="#f4f8ff" opacity=".9"/>`;
  }
  return `<svg viewBox="0 0 420 280" class="d-goal-svg"><defs>
      <pattern id="net" width="11" height="11" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><path d="M0 0H11M0 0V11" stroke="var(--decor-line)" stroke-width=".9"/></pattern>
      <linearGradient id="post" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#cfd6e2"/><stop offset=".45" stop-color="#ffffff"/><stop offset="1" stop-color="#aeb7c6"/></linearGradient>
      <linearGradient id="bar" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ffffff"/><stop offset="1" stop-color="#b8c1cf"/></linearGradient>
      <linearGradient id="snowG" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ffffff"/><stop offset="1" stop-color="#dfe8f6"/></linearGradient>
      <filter id="soft" x="-1" y="-1" width="3" height="3"><feGaussianBlur stdDeviation="3"/></filter></defs>
    <ellipse cx="210" cy="${F.b + 8}" rx="200" ry="12" fill="#000" opacity=".22"/>
    ${nets.map(p => `<path d="${p}" fill="url(#net)" opacity=".55"/>`).join('')}
    <path d="M${B.l},${B.b}V${B.t}H${B.r}V${B.b} M${F.l},${F.b}L${B.l},${B.b}H${B.r}L${F.r},${F.b}" fill="none" stroke="var(--decor-line)" stroke-width="2" opacity=".7"/>
    <rect x="${F.l - 7}" y="${F.t - 1}" width="14" height="${F.b - F.t + 1}" rx="5" fill="url(#post)"/><rect x="${F.r - 7}" y="${F.t - 1}" width="14" height="${F.b - F.t + 1}" rx="5" fill="url(#post)"/>
    <rect x="${F.l - 7}" y="${F.t - 7}" width="${F.r - F.l + 14}" height="14" rx="6" fill="url(#bar)"/>${snow}${lights}</svg>`;
}

// corner flag: candy-cane pole at Christmas
function flagSVG(xmas) {
  return `<svg viewBox="0 0 130 300" class="d-flag-svg"><defs>
      <pattern id="cane" width="14" height="14" patternUnits="userSpaceOnUse" patternTransform="rotate(-35)"><rect width="14" height="14" fill="#f6f7fb"/><rect width="7" height="14" fill="#e23345"/></pattern>
      <linearGradient id="flagC" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="${xmas ? '#2fbf71' : '#ffd24d'}"/><stop offset="1" stop-color="${xmas ? '#14784a' : '#e0a400'}"/></linearGradient></defs>
    <ellipse cx="24" cy="290" rx="26" ry="6" fill="#000" opacity=".25"/>
    <rect x="18" y="36" width="10" height="254" rx="5" fill="${xmas ? 'url(#cane)' : '#f3f5f8'}"/><circle cx="23" cy="34" r="7" fill="${xmas ? '#ffd24d' : '#f3f5f8'}"/>
    <g class="flag"><path d="M28 42 C52 34 78 54 112 46 C100 66 104 84 110 100 C80 106 56 88 28 100 Z" fill="url(#flagC)"/>
      ${xmas ? '<path d="M66 60 l4.4 9 9.9 1.4 -7.2 7 1.7 9.8 -8.8 -4.6 -8.8 4.6 1.7 -9.8 -7.2 -7 9.9 -1.4z" fill="#fff6d0"/>' : ''}</g></svg>`;
}

// a holly sprig: two spiky leaves and three berries
function hollySVG() {
  const leaf = (L, W, n) => { let d = 'M0,0'; for (const s of [1, -1]) for (let i = 1; i <= n; i++) { const t0 = (s > 0 ? i - 1 : n - i + 1) / n, t1 = (s > 0 ? i : n - i) / n, tm = (t0 + t1) / 2, y = t => -s * W * Math.sin(Math.PI * t);
      d += ` Q${f1(L * tm)},${f1(y(tm) * 0.55)} ${f1(L * t1)},${f1(y(t1) * (i === n ? 0 : 1.25))}`; } return d + 'Z'; };
  const lf = leaf(120, 30, 5);
  return `<svg viewBox="-20 -80 260 170" class="d-holly-svg"><defs><linearGradient id="leafG" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#3aa860"/><stop offset="1" stop-color="#145c33"/></linearGradient>
      <radialGradient id="berry" cx="35%" cy="30%" r="70%"><stop offset="0" stop-color="#ff7b7b"/><stop offset=".5" stop-color="#e01d34"/><stop offset="1" stop-color="#7a0c18"/></radialGradient></defs>
    <g transform="translate(110 10) rotate(-160)"><path d="${lf}" fill="url(#leafG)"/><path d="M4,0 L112,0" stroke="#9be0ae" stroke-opacity=".5" stroke-width="2"/></g>
    <g transform="translate(108 6) rotate(-25)"><path d="${lf}" fill="url(#leafG)"/><path d="M4,0 L112,0" stroke="#9be0ae" stroke-opacity=".5" stroke-width="2"/></g>
    <circle cx="104" cy="12" r="13" fill="url(#berry)"/><circle cx="124" cy="20" r="12" fill="url(#berry)"/><circle cx="110" cy="34" r="12" fill="url(#berry)"/></svg>`;
}

// pitch markings, laid flat in perspective behind everything
function pitchSVG() {
  const s = 'fill="none" stroke="currentColor" stroke-width="3"';
  return `<svg viewBox="0 0 1050 680" class="d-pitch-svg" preserveAspectRatio="xMidYMid meet"><g ${s}>
    <rect x="5" y="5" width="1040" height="670"/><line x1="525" y1="5" x2="525" y2="675"/><circle cx="525" cy="340" r="91.5"/>
    <rect x="5" y="138.5" width="165" height="403"/><rect x="5" y="248.5" width="55" height="183"/><path d="M170,267 A91.5,91.5 0 0 1 170,413"/>
    <rect x="880" y="138.5" width="165" height="403"/><rect x="990" y="248.5" width="55" height="183"/><path d="M880,267 A91.5,91.5 0 0 0 880,413"/>
    <path d="M5,15 A10,10 0 0 0 15,5 M1035,5 A10,10 0 0 0 1045,15 M5,665 A10,10 0 0 1 15,675 M1045,665 A10,10 0 0 1 1035,675"/></g>
    <g fill="currentColor"><circle cx="525" cy="340" r="5"/><circle cx="115" cy="340" r="4"/><circle cx="935" cy="340" r="4"/></g></svg>`;
}

function footballDecor(xmas) {
  return `<div class="d-glow"></div><div class="d-pitch">${pitchSVG()}</div>
    <div class="d-item d-goal">${goalSVG(xmas)}</div><div class="d-item d-flag">${flagSVG(xmas)}</div>
    <div class="d-item d-ball">${ballSVG(xmas)}</div>${xmas ? `<div class="d-item d-holly">${hollySVG()}</div>` : ''}`;
}
const THEMES = { epl: footballDecor };

/* ---- falling snow: a light canvas behind the cards; pauses when the tab is hidden ---- */
const SNOW = { cv: null, ctx: null, flakes: [], raf: 0, last: 0, sprite: null, w: 0, h: 0 };
function snowSprite(light) {
  const c = document.createElement('canvas'), s = 32; c.width = c.height = s; const g = c.getContext('2d');
  const gr = g.createRadialGradient(s / 2, s / 2, 0, s / 2, s / 2, s / 2), col = light ? '120,140,165' : '255,255,255';
  gr.addColorStop(0, `rgba(${col},1)`); gr.addColorStop(.45, `rgba(${col},.8)`); gr.addColorStop(1, `rgba(${col},0)`);
  g.fillStyle = gr; g.fillRect(0, 0, s, s); return c;
}
function snowSize() {
  const cv = SNOW.cv, dpr = Math.min(2, devicePixelRatio || 1); SNOW.w = innerWidth; SNOW.h = innerHeight;
  cv.width = SNOW.w * dpr; cv.height = SNOW.h * dpr; SNOW.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  const want = Math.min(90, Math.round(SNOW.w * SNOW.h / 22000));
  while (SNOW.flakes.length < want) SNOW.flakes.push(newFlake(true)); SNOW.flakes.length = want;
}
function newFlake(anywhere) { const r = 0.8 + Math.random() ** 2 * 2.8; return { x: Math.random() * SNOW.w, y: anywhere ? Math.random() * SNOW.h : -10, r, v: 18 + r * 14 + Math.random() * 10, a: 0.35 + Math.random() * 0.5, ph: Math.random() * 6.28, sw: 10 + Math.random() * 22 }; }
function snowFrame(now) {
  const dt = Math.min(0.05, (now - (SNOW.last || now)) / 1000); SNOW.last = now;
  const g = SNOW.ctx; g.clearRect(0, 0, SNOW.w, SNOW.h);
  for (const f of SNOW.flakes) {
    f.y += f.v * dt; f.ph += dt * 0.9; if (f.y > SNOW.h + 10) Object.assign(f, newFlake(false));
    const x = f.x + Math.sin(f.ph) * f.sw * 0.4, d = f.r * 4.2; g.globalAlpha = f.a; g.drawImage(SNOW.sprite, x - d / 2, f.y - d / 2, d, d);
  }
  SNOW.raf = requestAnimationFrame(snowFrame);
}
function snowStart(el, still) {
  snowStop(); const cv = document.createElement('canvas'); cv.className = 'd-snow'; el.appendChild(cv);
  SNOW.cv = cv; SNOW.ctx = cv.getContext('2d'); SNOW.flakes = []; SNOW.sprite = snowSprite(document.documentElement.dataset.theme === 'light'); snowSize();
  if (still || reduceMotion()) { SNOW.flakes.length = Math.round(SNOW.flakes.length / 2); SNOW.last = 0; snowFrame(0); cancelAnimationFrame(SNOW.raf); SNOW.raf = 0; return; }
  SNOW.last = 0; SNOW.raf = requestAnimationFrame(snowFrame);
}
function snowStop() { cancelAnimationFrame(SNOW.raf); SNOW.raf = 0; SNOW.cv?.remove(); SNOW.cv = null; }
addEventListener('resize', () => { if (SNOW.cv) snowSize(); });
document.addEventListener('visibilitychange', () => { if (!SNOW.cv || decorMode() !== 'on' || reduceMotion()) return; if (document.hidden) cancelAnimationFrame(SNOW.raf); else { SNOW.last = 0; SNOW.raf = requestAnimationFrame(snowFrame); } });

let decorKey = '';
function applyTheme(force = false) {
  const sport = S.game?.sport || 'epl', mode = decorMode(), xmas = isXmas(), light = document.documentElement.dataset.theme === 'light';
  document.documentElement.dataset.sport = sectionOf(sport);
  const key = `${sport}|${mode}|${xmas}|${light}`; if (key === decorKey && !force) return; decorKey = key;
  let el = $('decor'); if (!el) { el = document.createElement('div'); el.id = 'decor'; el.setAttribute('aria-hidden', 'true'); document.body.prepend(el); }
  snowStop(); el.className = mode === 'still' ? 'still' : ''; if (typeof decorChrome === 'function') decorChrome(mode, xmas);
  if (mode === 'off') { el.innerHTML = ''; return; }
  el.innerHTML = (THEMES[sectionOf(sport)] || (() => ''))(xmas); if (typeof moBg === 'function') moBg();
  if (xmas) snowStart(el, mode === 'still');
}
// the light/dark switch changes snow and line colours
new MutationObserver(() => applyTheme()).observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });
BOOT.push(() => applyTheme());
