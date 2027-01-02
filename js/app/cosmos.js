/* ---------- Cosmos: one view of the tools menu (tools-menu.js) ----------
   Explains the pick as a small space story, one plain sentence per step. Each result is a planet, each link is a star circling
   the result it supports. Sizes, distances and percentages come from R; only the last step decodes again, as What if does. */
const CS_COL = { home: '#2FC6CF', draw: '#D6DAE2', away: '#FF8A65' }, CS_OK = '#5BD9A4', CS_NO = '#FF7272', CS_INK = '#F2F3F8', CS_INK2 = '#B9BED0';
const CS_KIND = { win: 'wins', loss: 'losses', draw: 'draws', pts: 'points', ot: 'OT losses' };
let CS = null; // the running scene
const csTrials = new WeakMap(); // per decode: [{ l, X }] once every trial is in
const csName = o => o === 'draw' ? 'Draw' : S.game[o].name;
const csHex = (h, a) => { const n = parseInt(h.slice(1), 16); return `rgba(${n >> 16},${n >> 8 & 255},${n & 255},${a})`; };
const csOff = (w, h, f) => { const c = document.createElement('canvas'); c.width = Math.max(1, Math.round(w)); c.height = Math.max(1, Math.round(h)); f(c.getContext('2d'), c.width, c.height); return c; };
const csRnd = seed => () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
const csGlow = col => csOff(128, 128, x => { const g = x.createRadialGradient(64, 64, 0, 64, 64, 64); g.addColorStop(0, '#fff'); g.addColorStop(.13, '#fff'); g.addColorStop(.24, csHex(col, .95)); g.addColorStop(.45, csHex(col, .26)); g.addColorStop(1, csHex(col, 0)); x.fillStyle = g; x.fillRect(0, 0, 128, 128); });
const csPlanet = (col, seed) => csOff(420, 420, x => { // a lit ball with soft bands, light from the upper left
  const r = csRnd(seed), R0 = 150, c = 210, h = x.createRadialGradient(c, c, R0 * .9, c, c, 210); h.addColorStop(0, csHex(col, .5)); h.addColorStop(1, csHex(col, 0)); x.fillStyle = h; x.fillRect(0, 0, 420, 420);
  x.save(); x.beginPath(); x.arc(c, c, R0, 0, 7); x.clip(); x.fillStyle = col; x.fillRect(0, 0, 420, 420);
  x.translate(c, c); x.rotate(-.32); for (let y = -R0; y < R0;) { const w = 8 + r() * 26; x.fillStyle = r() < .5 ? `rgba(8,10,24,${.08 + r() * .24})` : `rgba(255,255,255,${.03 + r() * .1})`; x.beginPath(); x.ellipse(0, y, R0 * 1.2, w / 2 + 3, 0, 0, 7); x.fill(); y += w; } x.setTransform(1, 0, 0, 1, 0, 0);
  const s = x.createRadialGradient(c - 62, c - 70, 12, c - 10, c - 10, R0 * 1.25); s.addColorStop(0, 'rgba(255,255,255,.4)'); s.addColorStop(.35, 'rgba(255,255,255,0)'); s.addColorStop(.62, 'rgba(5,6,18,.4)'); s.addColorStop(1, 'rgba(5,6,18,.94)'); x.fillStyle = s; x.fillRect(0, 0, 420, 420); x.restore();
});
const csDust = () => csOff(480, 480, x => { const r = csRnd(77); for (let i = 0; i < 900; i++) { const a = r() * 6.283, d = 200 + (r() + r() + r() - 1.5) * 13; x.fillStyle = `rgba(226,221,205,${.2 + r() * .6})`; x.beginPath(); x.arc(240 + Math.cos(a) * d, 240 + Math.sin(a) * d, .5 + r() * 1.1, 0, 7); x.fill(); } });

/* the checks that tell a clear pick from a close call, in plain words */
function csGates() {
  const s = engineSettings(), t = decNow().outcomes[decNow().ranked[0]], f = v => (Math.round(v * 10) / 10).toFixed(1), L = [
    ['Clear lead', decNow().gap >= (s.leanGap ?? 10), `${f(decNow().gap)} points ahead|needs ${s.leanGap ?? 10}`],
    ['Beats luck', t.z >= (s.minZ ?? 1), `${f(t.z)} steps above luck|needs ${s.minZ ?? 1}`],
    ['More light', decNow().margin >= (s.passMargin ?? 10), `${f(decNow().margin)}% more than the next|needs ${s.passMargin ?? 10}%`]];
  if (s.twoCiphers !== false) L.push(['Two ciphers agree', !!t.confluence, t.confluence ? `both give ${t.confluence.n}` : 'no number found']);
  if (s.tiredPass !== false && S.game.sport === 'nhl') L.push(['Rested team', !decNow().tired, decNow().tired ? 'the leader played yesterday' : 'no extra tiredness']);
  return L.map(([l, ok, t]) => ({ l, ok, t }));
}
const csTrialRows = () => { // the changes that hurt the leading result most
  const T = csTrials.get(R), top = decNow().ranked[0]; if (!T) return null;
  return T.filter(x => x.X?.outcomes).map(x => ({ l: x.l, p: x.X.outcomes[top].proj, lean: x.X.lean, lead: x.X.outs.slice().sort((a, b) => x.X.outcomes[b].proj - x.X.outcomes[a].proj)[0] })).filter(x => x.p < decNow().outcomes[top].proj).sort((a, b) => a.p - b.p).slice(0, 5);
};
const CS_STEPS = [
  ['Every link is a star', () => `Each star is a number in this match. It circles the result it points to. ${decNow().ranked.map(o => `${csName(o)} has ${CS.stars.filter(s => s.o === o).length}`).join(', ')}.`],
  ['Big stars pull harder', () => 'The more codes hit a number, the bigger its star. These are the strongest ones for each result.'],
  ['Luck is taken away', () => 'The dust ring is what random numbers would give. Only the light that reaches past the ring counts.'],
  ['The brighter side pulls the comet', () => 'More light past the ring means more pull. The closer the comet, the higher the percentage.'],
  ['The leader is the pick', () => { const g = CS.gates.find(x => !x.ok), n = csName(decNow().ranked[0]); return decNow().long ? `${decNow().doubts[0].charAt(0).toUpperCase()}${decNow().doubts[0].slice(1)}.` : decNow().tired ? `${csName(decNow().tired)} is ahead but played yesterday. ${n} is rested, so the pick goes to ${n}.` : decNow().moved ? `${csName(decNow().moved)} is ahead, but the patterns point to ${n}, so the pick goes to ${n}.` : g ? `${n} is ahead, so that is the pick. But the comet stops at “${g.l}”, which makes it a close call.` : `The comet gets through every gate, so the pick is a clear one: ${decNow().lean === 'draw' ? 'a draw' : `${n} to win`}.`; }],
  ['What holds it up', () => { const T = csTrialRows(), n = csName(decNow().ranked[0]); if (!T) return 'Decoding the match again, leaving out one thing at a time.'; if (!T.length) return `Nothing here weakens ${n} when it is left out.`; const b = T.find(x => decNow().lean && x.lean !== decNow().lean); return b ? `Leave out ${b.l.toLowerCase().replace('ot/so', 'OT/SO')} and the pick changes. These are the things ${n} leans on most.` : `These are the things ${n} leans on most.${decNow().lean ? ' Without any one of them it is still the pick.' : ''}`; }]];

function csView(el) {
  csStop();
  el.innerHTML = `<div class="cs"><canvas class="cs-c" role="img" aria-label="The two sides as planets with their links as stars"></canvas><div class="cs-tip" hidden></div>
    <div class="cs-cap"><div class="cs-say" aria-live="polite"><h3></h3><p></p></div><div class="cs-nav"><button type="button" data-cs="-1">Back</button><div class="cs-dots">${CS_STEPS.map(([t], i) => `<button type="button" data-cs-go="${i}" aria-label="Step ${i + 1}: ${esc(t)}"></button>`).join('')}</div><button type="button" class="pri" data-cs="1">Next</button></div></div></div>`;
  const cv = el.querySelector('canvas'), still = matchMedia('(prefers-reduced-motion:reduce)').matches;
  const max = Math.max(1, ...R.outs.flatMap(o => (decNow().outcomes[o].matches || []).map(mPts)));
  const stars = decNow().outs.flatMap(o => mBy(o).map((m, i, a) => { const k = lmKinds1(m)[0]; return { o, i, n: m.e.n, t: m.e.t, codes: mHits(m).length, lab: k === 'run' ? `${m.e.n}-game run` : k === 'rec' ? `${m.e.n} record` : `${m.e.n} ${CS_KIND[k]}`, size: 5 + 15 * Math.sqrt(mPts(m) / max), ph: i * 2.39996 + (o === 'away' ? 1 : 0), f: a.length > 1 ? i / (a.length - 1) : 0, x: null, y: 0, a: 0, s: 0 }; }));
  CS = { el, cv, x: cv.getContext('2d'), still, step: 0, stars, gates: csGates(), planets: Object.fromEntries(decNow().outs.map(o => [o, { x: null, y: 0, r: 0, a: 0 }])), lay: CS_STEPS.map(() => 0), comet: null, tail: [], t0: 0, last: 0, raf: 0, r0: R,
    glow: Object.fromEntries(decNow().outs.map(o => [o, csGlow(CS_COL[o])])), white: csGlow('#CFE0FF'), ball: Object.fromEntries(decNow().outs.map((o, i) => [o, csPlanet(CS_COL[o], 91 + i * 37)])), dust: csDust(), logo: {}, font: getComputedStyle(document.body).fontFamily };
  for (const o of decNow().outs) if (o !== 'draw') { const u = teamLogo(S.game.sport, S.game[o].name); if (u) { const im = new Image(); im.onload = () => { if (CS?.logo && CS.r0 === R) { CS.logo[o] = im; if (still) csFrame(performance.now()); } }; im.src = u; } }
  CS.ro = new ResizeObserver(() => { csSize(); if (still) csFrame(performance.now()); }); CS.ro.observe(cv);
  const at = e => { const b = cv.getBoundingClientRect(), px = e.clientX - b.left, py = e.clientY - b.top; if (!CS || CS.step > 1) return null; let best = null, bd = 18; for (const s of CS.stars) { const d = Math.hypot(s.x - px, s.y - py); if (s.a > .4 && d < Math.max(bd, 0)) { bd = d; best = s; } } return best && { s: best, px, py, b }; };
  const tip = el.querySelector('.cs-tip');
  cv.addEventListener('pointermove', e => { const h = at(e); cv.style.cursor = h ? 'pointer' : ''; tip.hidden = !h; if (h) { tip.textContent = `${h.s.t}. ${tmPlural(h.s.codes, 'code')}.`; tip.style.transform = `translate(${Math.max(8, Math.min(h.px + 16, h.b.width - tip.offsetWidth - 8))}px,${Math.max(8, h.py - tip.offsetHeight - 10)}px)`; } });
  cv.addEventListener('pointerleave', () => { tip.hidden = true; });
  cv.addEventListener('click', e => { const h = at(e); if (h) { e.stopPropagation(); openProps(h.s.n); } });
  csSize(); csGo(0); csRunTrials(); if (!still) CS.raf = requestAnimationFrame(csLoop);
}
const mBy = o => [...(decNow().outcomes[o].matches || [])].filter(m => mPts(m) > 0).sort((a, b) => mPts(b) - mPts(a));
function csStop() { if (!CS) return; cancelAnimationFrame(CS.raf); CS.ro?.disconnect(); CS = null; }
function csGo(i) {
  if (!CS) return; CS.step = Math.max(0, Math.min(CS_STEPS.length - 1, i)); CS.t0 = performance.now(); csSay(); CS.el.querySelector('.cs-tip').hidden = true;
  CS.el.querySelectorAll('[data-cs-go]').forEach((b, k) => b.setAttribute('aria-current', k === CS.step ? 'step' : 'false'));
  CS.el.querySelector('[data-cs="-1"]').disabled = CS.step === 0; CS.el.querySelector('[data-cs="1"]').textContent = CS.step === CS_STEPS.length - 1 ? 'Start again' : 'Next';
  if (CS.still) csFrame(performance.now());
}
const csNext = d => csGo(d > 0 && CS.step === CS_STEPS.length - 1 ? 0 : CS.step + d);
function csSay() { const [h, p] = CS_STEPS[CS.step]; CS.el.querySelector('.cs-say h3').textContent = h; CS.el.querySelector('.cs-say p').textContent = p(); }
function csSize() {
  const c = CS.cv, W = c.clientWidth || 900, H = c.clientHeight || 500, d = Math.min(devicePixelRatio || 1, W * H > 1.2e6 ? 1.25 : 2); CS.W = W; CS.H = H; CS.d = d; c.width = W * d; c.height = H * d; CS.tall = W < 640;
  const r = csRnd(4242); // the sky, drawn once per size
  CS.sky = csOff(W * d, H * d, (x, w, h) => { x.fillStyle = '#05060F'; x.fillRect(0, 0, w, h); const M = Math.max(w, h);
    for (const [u, v, k, col] of [[.16, .3, .5, csHex(CS_COL.home, .13)], [.86, .62, .52, csHex(CS_COL.away, .11)], [.52, .1, .46, 'rgba(112,92,220,.18)'], [.44, .95, .4, 'rgba(60,90,200,.14)']]) { const g = x.createRadialGradient(u * w, v * h, 0, u * w, v * h, k * M); g.addColorStop(0, col); g.addColorStop(1, 'rgba(5,6,15,0)'); x.fillStyle = g; x.fillRect(0, 0, w, h); }
    for (let i = 0, n = W * H / 1900; i < n; i++) { x.fillStyle = `rgba(${r() < .3 ? '190,208,255' : '255,255,255'},${.12 + r() * r() * .7})`; x.beginPath(); x.arc(r() * w, r() * h, (.35 + r() * r() * 1.1) * d, 0, 7); x.fill(); } });
  CS.tw = Array.from({ length: 34 }, () => ({ x: r() * W, y: r() * H, p: r() * 6, v: .6 + r() * 1.6, s: 5 + r() * 8 }));
}
/* where each planet sits and how big it is, per step */
function csSpot(o) {
  const { W, H, tall, step } = CS, n = decNow().outs.length, i = decNow().outs.indexOf(o), top = decNow().ranked[0], C = decNow().outcomes, big = Math.min(W * (n > 2 ? .075 : .095), H * .15) * Math.sqrt(C[o].C / Math.max(...R.outs.map(k => C[k].C), 1));
  const u = n > 2 ? [.18, .5, .82][i] : [.27, .73][i]; let x = W * u, y = H * .47, r = big, a = 1;
  if (tall) { x = W / 2; y = H * (n > 2 ? [.18, .5, .82][i] : [.27, .73][i]); r = Math.min(W * .14, H * .075); }
  if (step === 1) { if (tall) { x = W * .17; r *= .8; } else { y = H * .2; r = Math.min(r, H * .105); } }
  if (step === 2) { y = tall ? y : H * .45; r = tall ? Math.min(W * .1, H * .052) : Math.min(W * (n > 2 ? .046 : .06), H * .09); }
  if (step === 3 && (!tall || n > 2)) { x = W * (tall ? [.22, .46, .78][i] : u); y = H * (n < 3 ? .46 : o === 'draw' ? .2 : .58); if (n > 2) r = Math.min(r, H * .12); }
  if (step === 4) { a = o === top ? 1 : 0; if (o === top) { x = tall ? W * .2 : W * .88; y = tall ? H * .9 : H * .42; r = tall ? H * .06 : Math.min(W * .06, H * .14); } }
  if (step === 5) { a = o === top ? 1 : 0; if (o === top) { x = tall ? W / 2 : W * .24; y = tall ? H * .17 : H * .46; r = tall ? H * .08 : Math.min(W * .1, H * .2); } }
  return { x, y, r, a };
}
const csLoop = t => { if (!CS) return; if (TM.view !== 'cosmos' || !$('lkMenu')?.open || CS.r0 !== R) return csStop(); if (!document.hidden) csFrame(t); CS.raf = requestAnimationFrame(csLoop); };
function csFrame(t) {
  const { x, W, H, d, step, still, tall, lay } = CS, dt = Math.max(0, Math.min(.1, (t - (CS.last || t)) / 1000)); CS.last = t; const sec = still ? 0 : t / 1000, k = still ? 1 : 1 - Math.exp(-dt * 4.6), age = still ? 99 : (t - CS.t0) / 1000, to = (o, p, v) => { o[p] += (v - o[p]) * k; };
  lay.forEach((v, i) => { const on = i === step && age > .35; lay[i] += ((on ? 1 : 0) - v) * (still ? 1 : 1 - Math.exp(-dt * (on ? 4.5 : 16))); /* the old words leave before the new ones come */ });
  x.setTransform(1, 0, 0, 1, 0, 0); x.globalAlpha = 1; x.globalCompositeOperation = 'source-over'; x.drawImage(CS.sky, 0, 0); x.setTransform(d, 0, 0, d, 0, 0);
  const spr = (im, px, py, s, a) => { if (a < .01) return; x.globalAlpha = Math.min(1, a); x.drawImage(im, px - s, py - s, s * 2, s * 2); };
  const text = (s, px, py, size, o = {}) => { x.globalAlpha = o.a ?? 1; if (x.globalAlpha < .02) return; x.font = `${o.w || 600} ${size}px ${CS.font}`; x.textAlign = o.al || 'center'; x.fillStyle = o.c || CS_INK; x.shadowColor = 'rgba(3,4,12,.9)'; x.shadowBlur = 8; x.fillText(s, px, py); x.shadowBlur = 0; };
  const wrap = (s, w, size, wt = 500) => { x.font = `${wt} ${size}px ${CS.font}`; const L = ['']; for (const q of s.split(' ')) { const n = L[L.length - 1]; if (n && x.measureText(n + ' ' + q).width > w) L.push(q); else L[L.length - 1] = n ? n + ' ' + q : q; } return L; };
  x.globalCompositeOperation = 'lighter'; for (const s of CS.tw) spr(CS.white, s.x, s.y, s.s * (.75 + .25 * Math.sin(sec * s.v + s.p)), .22 + .2 * Math.sin(sec * s.v + s.p));
  // planets glide to their places
  const P = CS.planets; for (const o of decNow().outs) { const g = csSpot(o), p = P[o]; if (p.x == null) Object.assign(p, g, still ? {} : { r: g.r * .4, a: 0 }); to(p, 'x', g.x); to(p, 'y', g.y); to(p, 'r', g.r); to(p, 'a', g.a); }
  // step 3: light against the dust ring. The light's radius is the ring's radius times total ÷ chance
  const ring = tall ? Math.min(W * .21, H * .1) : Math.min(W * (decNow().outs.length > 2 ? .095 : .125), H * .235);
  if (lay[2] > .01) for (const o of decNow().outs) { const p = P[o], q = decNow().outcomes[o].mu > 0 ? decNow().outcomes[o].C / decNow().outcomes[o].mu : 1, rl = ring * q * (still ? 1 : .985 + .015 * Math.sin(sec * 1.4)), g = x.createRadialGradient(p.x, p.y, p.r * .6, p.x, p.y, rl); g.addColorStop(0, csHex(CS_COL[o], .5)); g.addColorStop(.8, csHex(CS_COL[o], .34)); g.addColorStop(.985, csHex(CS_COL[o], .5)); g.addColorStop(1, csHex(CS_COL[o], 0)); x.globalAlpha = lay[2] * p.a; x.fillStyle = g; x.beginPath(); x.arc(p.x, p.y, rl, 0, 7); x.fill(); }
  // step 4: pull lines from the comet to each planet, thicker with a larger share
  const ctr = { x: 0, y: 0 }; for (const o of decNow().outs) { const g = P[o], w = decNow().outcomes[o].proj; ctr.x += g.x * w; ctr.y += g.y * w; }
  const gN = CS.gates.length, stop = CS.gates.findIndex(g => !g.ok), gAt = i => tall ? { x: W * .2, y: H * (.06 + .74 * (i + .5) / gN) } : { x: W * (.13 + .66 * (i + .5) / gN), y: H * .42 };
  if (lay[3] > .01) for (const o of decNow().outs) { const p = P[o], c = CS.comet || ctr; x.globalAlpha = lay[3] * .6; x.strokeStyle = CS_COL[o]; x.lineWidth = 1 + 9 * decNow().outcomes[o].proj; const g = x.createLinearGradient(p.x, p.y, c.x, c.y); g.addColorStop(0, csHex(CS_COL[o], .75)); g.addColorStop(1, csHex(CS_COL[o], .05)); x.strokeStyle = g; x.beginPath(); x.moveTo(p.x, p.y); x.lineTo(c.x, c.y); x.stroke(); }
  // stars: far half behind the planet, near half in front
  const n4 = tall ? (decNow().outs.length > 2 ? 3 : 4) : 4, drawStars = front => { x.globalCompositeOperation = 'lighter'; for (const s of CS.stars) if (s.front === front) spr(CS.glow[s.o], s.x, s.y, s.s * 1.7, s.a); x.globalCompositeOperation = 'source-over'; };
  const listAt = (o, i) => { const g = csSpot(o), cw = W / decNow().outs.length; return tall ? { x: W * .4, y: g.y - H * .1 * (decNow().outs.length > 2 ? .8 : 1.2) + i * Math.min(64, H * (decNow().outs.length > 2 ? .085 : .1)) } : { x: decNow().outs.indexOf(o) * cw + cw / 2 - Math.min(150, cw * .36), y: H * .46 + i * Math.min(76, H * .145) }; };
  for (const s of CS.stars) {
    const p = P[s.o], span = tall ? Math.min(W * .4, H * .17) : W / decNow().outs.length * .44, or = p.r * 1.45 + s.f * Math.max(20, span - p.r * 1.45), an = s.ph + sec * .32 / (1 + s.f * 1.6), sn = Math.sin(an);
    let tx = p.x + Math.cos(an) * or, ty = p.y + sn * or * (tall ? .5 : Math.min(.56, H * .36 / span)), a = step === 0 ? 1 : 0, sz = s.size; s.front = sn > 0;
    if (step === 1) { if (s.i < n4) { const q = listAt(s.o, s.i); tx = q.x; ty = q.y; a = 1; sz = s.size * 1.25; s.front = true; } else a = .1; }
    if (s.x == null) { s.x = still ? tx : W / 2; s.y = still ? ty : H / 2; } to(s, 'x', tx); to(s, 'y', ty); to(s, 'a', a); to(s, 's', sz);
  }
  drawStars(false);
  for (const o of decNow().outs) { const p = P[o]; if (p.a < .01) continue; x.globalAlpha = p.a; const b = p.r * 1.4; x.drawImage(CS.ball[o], p.x - b, p.y - b, b * 2, b * 2); const im = CS.logo[o]; if (im) { const m = p.r * 1.25, f = m / Math.max(im.naturalWidth, im.naturalHeight); x.shadowColor = 'rgba(4,5,14,.75)'; x.shadowBlur = 14; x.drawImage(im, p.x - im.naturalWidth * f / 2, p.y - im.naturalHeight * f / 2, im.naturalWidth * f, im.naturalHeight * f); x.shadowBlur = 0; } }
  drawStars(true);
  // names (the draw's stand beside it in step 4, so the comet has room below)
  const side = o => step === 3 && o === 'draw', nm0 = tall ? 14 : 18, below = o => P[o].y + (step === 2 ? Math.max(ring * Math.max(1, decNow().outcomes[o].C / (decNow().outcomes[o].mu || 1)), P[o].r) + 30 : step === 0 && !tall ? Math.max(P[o].r + 34, H * .36 + 26) : P[o].r + (tall ? 20 : 34));
  for (const o of decNow().outs) { const p = P[o]; if (step === 1 && tall) continue; if (side(o)) { text(csName(o), p.x + p.r + 26, p.y - 12, nm0, { al: 'left', w: 700 }); continue; } text(csName(o), p.x, below(o), nm0, { a: p.a * (step === 4 && tall ? 0 : 1), w: 700 }); }
  // step 2: the strongest stars by name
  if (lay[1] > .02) for (const s of CS.stars) if (s.i < n4) { const q = listAt(s.o, s.i), wd = tall ? W * .5 : W / decNow().outs.length / 2 + Math.min(150, W / decNow().outs.length * .36) - 46; text(s.lab, q.x + 30, q.y - 3, tall ? 15 : 19, { al: 'left', w: 700, a: lay[1] }); wrap(tall ? tmPlural(s.codes, 'code') : `${s.t}, hit by ${tmPlural(s.codes, 'code')}`, wd, 13).slice(0, 2).forEach((l, i) => text(l, q.x + 30, q.y + 16 + i * 16, 13, { al: 'left', w: 500, c: CS_INK2, a: lay[1] })); }
  // step 3: the ring and what is left past it
  if (lay[2] > .01) for (const o of decNow().outs) { const p = P[o], q = Math.round((decNow().outcomes[o].C / (decNow().outcomes[o].mu || 1) - 1) * 100), e = ring * 1.2; x.save(); x.translate(p.x, p.y); x.rotate(sec * .05); x.globalAlpha = lay[2] * p.a; x.drawImage(CS.dust, -e, -e, e * 2, e * 2); x.restore(); text(q > 0 ? `${q}% brighter than luck` : q < 0 ? `${-q}% dimmer than luck` : 'Same as luck', p.x, below(o) + (tall ? 20 : 30), tall ? 15 : 21, { w: 700, a: lay[2] }); if (o === decNow().ranked[0]) text('luck', p.x, p.y - ring + (ring > 90 ? 26 : 18), 13, { c: '#E6E0CE', a: lay[2] }); }
  if (lay[3] > .01) for (const o of decNow().outs) side(o) ? text(pc(decNow().outcomes[o].proj), P[o].x + P[o].r + 24, P[o].y + (tall ? 22 : 40), tall ? 32 : 52, { al: 'left', w: 750, a: lay[3] }) : text(pc(decNow().outcomes[o].proj), P[o].x, below(o) + (tall ? 36 : 58), tall ? 32 : 52, { w: 750, a: lay[3] });
  // step 5: gates
  if (lay[4] > .01) {
    const prog = Math.min(1, Math.max(0, (age - .5) / 2.8)) * (stop < 0 ? gN : stop + .5); x.globalCompositeOperation = 'source-over';
    CS.gates.forEach((g, i) => { const q = gAt(i), seen = prog > i + .42, col = !seen ? '#7A819B' : g.ok ? CS_OK : CS_NO, gx = tall ? H * .05 : Math.min(26, W * .02), gy = tall ? 11 : H * .14;
      x.globalAlpha = lay[4]; x.strokeStyle = col; x.shadowColor = col; x.shadowBlur = seen ? 18 : 0; x.lineWidth = seen ? 4 : 2; x.beginPath(); x.ellipse(q.x, q.y, gx, gy, 0, 0, 7); x.stroke(); x.shadowBlur = 0;
      if (tall) { text(`${seen ? (g.ok ? '✓ ' : '✕ ') : ''}${g.l}`, q.x + H * .05 + 18, q.y - 2, 15, { al: 'left', w: 700, a: lay[4] }); wrap(g.t.replace('|', ', '), W * .55, 12).forEach((l, j) => text(l, q.x + H * .05 + 18, q.y + 15 + j * 14, 12, { al: 'left', w: 500, c: CS_INK2, a: lay[4] })); }
      else { const cw = W * .66 / gN - 22; if (seen) text(g.ok ? '✓' : '✕', q.x, q.y - gy - 16, 26, { w: 800, c: col, a: lay[4] }); const L1 = wrap(g.l, cw, 17, 700); L1.forEach((l, j) => text(l, q.x, q.y + gy + 32 + j * 20, 17, { w: 700, a: lay[4] })); g.t.split('|').flatMap(q => wrap(q, cw, 14)).forEach((l, j) => text(l, q.x, q.y + gy + 34 + L1.length * 20 + j * 18, 14, { w: 500, c: CS_INK2, a: lay[4] })); } });
    CS.goal = prog;
  }
  // the comet: between the planets in step 4, through the gates in step 5
  if (step === 3 || step === 4) {
    let g = ctr; if (step === 4) { const p = CS.goal || 0, a = gAt(p - .5), L = P[decNow().ranked[0]]; g = stop < 0 && p >= gN - .01 ? { x: L.x - (tall ? 0 : L.r * 1.25), y: L.y - (tall ? L.r * 1.3 : 0) } : a; }
    if (!CS.comet) CS.comet = still ? { ...g } : { x: W / 2, y: H * .47 }; const kk = still ? 1 : 1 - Math.exp(-dt * (step === 4 ? 9 : 1.9)); CS.comet.x += (g.x - CS.comet.x) * kk; CS.comet.y += (g.y - CS.comet.y) * kk;
    const c = { x: CS.comet.x, y: CS.comet.y + (still || step === 4 ? 0 : Math.sin(sec * 1.7) * 4) }; CS.tail.unshift(c); CS.tail.length = Math.min(CS.tail.length, 34); x.globalCompositeOperation = 'lighter';
    CS.tail.forEach((q, i) => spr(CS.white, q.x, q.y, 25 * (1 - i / 36), .5 * (1 - i / 34))); spr(CS.white, c.x, c.y, 40, 1); x.globalCompositeOperation = 'source-over';
  } else { CS.comet = null; CS.tail = []; CS.goal = 0; }
  // step 6: what it leans on
  if (lay[5] > .01) {
    const T = csTrialRows(), top = decNow().ranked[0], p = P[top], base = decNow().outcomes[top].proj; text(pc(base), p.x, below(top) + (tall ? 34 : 56), tall ? 30 : 50, { w: 750, a: lay[5] });
    if (!T) text('Decoding again…', tall ? W / 2 : W * .66, H * .5, 17, { a: lay[5] * (.6 + .3 * Math.sin(sec * 3)) });
    else T.forEach((r, i) => { const y = tall ? H * (.46 + i * .11) : H * (.5 + (i - (T.length - 1) / 2) * .155), sx = tall ? W * .12 : W * .47, lost = decNow().lean && r.lean !== decNow().lean, on = Math.min(1, Math.max(0, age * 2.4 - i * .5)), a = lay[5] * on;
      const g = x.createLinearGradient(p.x, 0, sx, 0); x.globalAlpha = a * .5; g.addColorStop(0, csHex(CS_COL[top], .7)); g.addColorStop(1, csHex(CS_COL[top], .12)); x.strokeStyle = g; x.lineWidth = 1 + (base - r.p) * 40; if (!tall) { x.beginPath(); x.moveTo(p.x + p.r, p.y); x.quadraticCurveTo((p.x + p.r + sx) / 2, y, sx - 14, y); x.stroke(); }
      x.globalCompositeOperation = 'lighter'; spr(CS.glow[top], sx, y, 16 + (base - r.p) * 130, a); x.globalCompositeOperation = 'source-over';
      text(`Without ${r.l.charAt(0).toLowerCase() + r.l.slice(1)}`.replace('oT/SO', 'OT/SO'), sx + (tall ? 28 : 48), y - 3, tall ? 15 : 20, { al: 'left', w: 700, a }); text(`${pc(base)} drops to ${pc(r.p)}${decNow().lean ? (lost ? ', no longer the pick' : ', still the pick') : ''}`, sx + (tall ? 28 : 48), y + 19, tall ? 13 : 15, { al: 'left', w: 500, c: lost ? '#FFB3A8' : CS_INK2, a }); });
  }
  x.globalAlpha = 1;
}
function csRunTrials() {
  if (csTrials.has(R)) return; const gen = ++tmGen, r0 = R, { src, rec } = tmGroups(), todo = [...src, ...rec], out = [];
  const step = () => {
    if (gen !== tmGen || R !== r0 || TM.view !== 'cosmos' || !$('lkMenu')?.open) return; const j = todo.shift();
    if (!j) { csTrials.set(r0, out); if (CS?.step === 5) { CS.t0 = performance.now(); csSay(); if (CS.still) csFrame(performance.now()); } return; }
    const { g, st } = tmTrial([j[0]]); analyzeAsync(g, st, true).then(X => out.push({ l: j[1], X }), () => {}).then(step);
  };
  step();
}
document.addEventListener('keydown', e => { if (!CS || TM.view !== 'cosmos' || !$('lkMenu')?.open || !$('drawer').hidden) return; if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') { e.preventDefault(); csNext(e.key === 'ArrowRight' ? 1 : -1); } });
