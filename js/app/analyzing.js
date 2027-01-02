/* ---------- "Analyzing" sequence: the desk's own match panel fills in from the real decode, in 3 seconds flat.
   The team names go through the ciphers while the decode still runs, then its numbers, then the links that build the bar; the samurai (guardian.js) cuts to the
   pick and only then does it turn gold. It ends on the same panel the desk shows. ---------- */
// plays once per browser session when a match first shows, and again whenever a match is loaded
let fxWant = (() => { try { return !sessionStorage.getItem('gpFxSeen') && !motionOff(); } catch (e) { return false; } })();
let FX = null, FX_PRE = null;
// ms. The names play from the moment the panel opens (FX_NAMES at least, longer if the decode is late); FXT is the rest, squeezed so
// the whole thing lasts FX_ALL, though never into less than FX_MIN. The sound is timed from the same numbers
const FX_ALL = 3000, FX_NAMES = 700, FX_MIN = 1400, FXT = { num: [0, 780], link: [700, 1420], wind: 1020, cut: 1380, hit: 1540, out: 2100, end: 2300 };
const fxClamp = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x));
const fxEase = x => 1 - Math.pow(1 - fxClamp(x), 3);
const fxInOut = x => { x = fxClamp(x); return x < .5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2; };
const fxU = (t, [a, b]) => fxClamp((t - a) / (b - a));
function fxRng(seed) { let s = seed >>> 0; return () => { s = (s + 0x6D2B79F5) >>> 0; let x = Math.imul(s ^ (s >>> 15), 1 | s); x ^= x + Math.imul(x ^ (x >>> 7), 61 | x); return ((x ^ (x >>> 14)) >>> 0) / 4294967296; }; }

// everything the animation shows comes from the decode that is on screen
function fxData() {
  const rnd = fxRng([...(nm('home') + nm('away') + S.game.date)].reduce((h, c) => Math.imul(h ^ c.charCodeAt(0), 16777619), 2166136261));
  const key = [...new Set((R.findings || []).map(f => f.n).filter(n => Number.isInteger(n) && n > 0))].slice(0, 6);
  const pool = [...new Set(R.base.map(b => b.n).filter(n => Number.isInteger(n) && n >= 10 && n < 1000 && !key.includes(n)))];
  for (let i = pool.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [pool[i], pool[j]] = [pool[j], pool[i]]; }
  const nums = pool.slice(0, 40 - key.length).map(n => ({ n })); key.forEach((n, i) => nums.splice(Math.round((i + .5) * nums.length / key.length), 0, { n, key: 1 }));
  const order = ['home', 'draw', 'away'].filter(o => R.outs.includes(o)), top = R.lean || R.ranked[0];
  return { nums, order, top, lean: R.lean, p: o => R.outcomes[o].proj,
    links: Object.fromEntries(order.map(o => [o, [...new Set(mByPts(R.outcomes[o].matches || []).filter(m => mPts(m) > 0).map(m => m.e.n))].slice(0, 6)])) };
}

// the panel: the two teams and the samurai. Shown the moment a match is picked, while the decode still runs off the main thread
function fxShell() {
  const el = document.createElement('div'), sp = S.game.sport || 'epl', tm = o => `<div class="dk-tm">${todayLogo(sp, nm(o), 'dk-logo')}<div><span>${esc(nm(o))}</span><b class="num" data-p="${o}">&nbsp;</b></div></div>`;
  el.className = 'fx'; el.tabIndex = -1; el.setAttribute('role', 'dialog'); el.setAttribute('aria-modal', 'true'); el.setAttribute('aria-label', 'Analyzing the decode');
  el.innerHTML = `<div class="fx-in"><div class="dk-vs">${tm('home')}<div class="fx-gd"><canvas aria-hidden="true"></canvas></div>${tm('away')}</div><div class="dk-bar"></div><div class="fx-st"><div class="fx-name">${['home', 'away'].map(o => `<dl class="${o}">${['ord', 'red', 'rev', 'rred'].map(k => `<div><dd class="num" data-n="${gem(nm(o), k)}"></dd><dt>${CIPHERS[k].short}</dt></div>`).join('')}</dl>`).join('')}</div></div>
    <div class="fx-steps">${['Names', 'Numbers', 'Links'].map((s, i) => `<span class="${i ? '' : 'on'}">${s}</span>`).join('')}</div></div>`;
  document.body.appendChild(el);
  const cs = getComputedStyle(document.documentElement), v = k => cs.getPropertyValue(k).trim(), cv = el.querySelector('canvas'), x = cv.getContext('2d'), w = cv.clientWidth, d = Math.min(2, devicePixelRatio || 1);
  cv.width = Math.round(w * d); cv.height = Math.round(w * d * GUARD_H / GUARD_W);
  const C = { body: v('--accent-line'), cut: v('--bg-0'), ink: v('--ink') };
  el.fxGuard = (q, side) => guardDraw(x, cv.width / GUARD_W, q, side, C); el.fxGuard(0, 0);
  const t0 = el.fxT = performance.now(), vals = [...el.querySelectorAll('.fx-name dl div')];
  el.fxNames = now => vals.forEach((e, i) => { const q = fxEase((now - t0 - 60 - (i % 4) * 70) / 320); e.style.opacity = q; e.style.transform = q < 1 ? `translateY(${(6 * (1 - q)).toFixed(1)}px)` : 'none'; e.firstChild.textContent = Math.round(e.firstChild.dataset.n * q); });
  const tick = now => { el.fxNames(now); if (now - t0 < FX_NAMES) requestAnimationFrame(tick); }; tick(t0);
  try { if (SND.on) SFX.open(); } catch (e) {}
  // skip: double-click anywhere, or Esc / Enter / Space
  el.addEventListener('dblclick', () => { el.dataset.skip = '1'; FX?.close(); });
  el.addEventListener('keydown', e => { if (['Escape', 'Enter', ' '].includes(e.key)) { e.preventDefault(); el.dataset.skip = '1'; FX?.close(); } });
  el.focus({ preventScroll: true }); void el.offsetWidth; el.classList.add('on');
  setTimeout(() => { if (el.isConnected && !el.classList.contains('out')) document.body.classList.add('fx-open'); }, 200);
  return el;
}
function fxPrelude() { return FX || FX_PRE || motionOff() ? null : (FX_PRE = fxShell()); }

// where the animation ends: the desk for a game chosen there or on another list, else the Decode page
let fxHome = 'decode';
function fxLand() {
  const h = '#' + fxHome; fxHome = 'decode'; document.body.classList.remove('fx-open');
  if (location.hash === h) showView(); else location.hash = h;
  scrollTo(0, 0);
}
function playAnalyzing() {
  if (FX || !R || !R.outs?.length || !S.game.home.name) return;
  try { sessionStorage.setItem('gpFxSeen', '1'); } catch (e) {}
  const el = FX_PRE || fxShell(); FX_PRE = null;
  if (el.dataset.skip) { el.classList.add('out'); setTimeout(() => el.remove(), 220); fxLand(); return; }
  const D = fxData(), $$ = s => [...el.querySelectorAll(s)], bar = el.querySelector('.dk-bar'), st = el.querySelector('.fx-st'), steps = $$('.fx-steps span');
  bar.innerHTML = D.order.map(o => `<i data-o="${o}"></i>`).join('');
  const label = !D.lean ? 'Pass' : 'Pick: ' + (D.lean === 'draw' ? 'Draw' : nm(D.lean));
  st.insertAdjacentHTML('beforeend', `<div class="fx-nums">${D.nums.map(q => `<span class="num${q.key ? ' key' : ''}">${q.n}</span>`).join('')}</div>
    <div class="fx-links">${D.order.map(o => `<div class="${o}">${D.links[o].map(n => `<span class="num">${n}</span>`).join('')}</div>`).join('')}</div>
    <div class="fx-pick${D.lean ? ' yes' : ''}">${esc(label)}</div>`);
  const [zName, zNum, zLink, zPick] = st.children, nums = [...zNum.children], cols = [...zLink.children].map(c => [...c.children]), segs = [...bar.children], pct = $$('[data-p]');
  const side = D.lean === 'home' ? -1 : D.lean === 'away' ? 1 : 0, show = (e, o, y = 0) => { e.style.opacity = o; e.style.transform = y ? `translateY(${y.toFixed(1)}px)` : 'none'; };
  const zone = (z, t, [a, b]) => { const i = fxClamp((t - a) / 120), o = fxClamp((b - t) / 90); z.style.opacity = Math.min(i, o); return i > 0 && o > 0; };
  let raf = 0, t0 = 0, last = 0, smooth = 0, rate = 1, done = false, step = 0;

  function draw(t) {
    if (zone(zNum, t, FXT.num)) { const u = fxU(t, FXT.num); nums.forEach((e, i) => { const k = e.classList.contains('key'), q = fxEase((u - i / nums.length * .45) / .18); show(e, k ? q : q * (1 - .65 * fxClamp((u - .6) / .2)), 6 * (1 - q)); if (k) e.classList.toggle('lit', u > .6); }); }
    zName.style.opacity = 1 - fxClamp(t / 90);
    if (zone(zLink, t, [FXT.link[0], FXT.hit + 40])) { const u = fxU(t, FXT.link); cols.forEach(c => c.forEach((e, i) => { const q = fxEase((u - i / c.length * .6) / .3); show(e, q, 6 * (1 - q)); })); }
    // the shares grow from level to the real ones while the links come in, and settle as the blade lands
    const g = fxInOut((t - FXT.link[0] - 60) / (FXT.hit - FXT.link[0] - 60)), hit = t >= FXT.hit, sh = o => { const e = 1 / D.order.length; return e + (D.p(o) - e) * g; };
    bar.style.opacity = fxEase((t - FXT.link[0]) / 200);
    segs.forEach(e => { e.style.flexGrow = sh(e.dataset.o); }); pct.forEach(e => { e.textContent = pc(sh(e.dataset.p)); e.style.opacity = fxEase((t - FXT.link[0]) / 200); });
    // colours exactly as the desk will show them, and not before the blade lands
    if (hit !== !!el.dataset.hit) { el.dataset.hit = hit ? '1' : ''; let i = 0; for (const o of ['home', 'away', 'draw']) el.style.setProperty('--' + o, `var(--${!hit ? (o === 'home' ? 'side-1' : o === 'away' ? 'side-2' : 'line-2') : o === D.top ? (D.lean ? 'pick' : 'lead') : i++ ? 'side-2' : 'side-1'})`); }
    const pk = fxEase((t - FXT.hit) / 180); show(zPick, pk, 8 * (1 - pk));
    el.fxGuard(t < FXT.cut ? fxClamp((t - FXT.wind) / (FXT.cut - FXT.wind)) : 1 + (t - FXT.cut) / (FXT.hit - FXT.cut), side);
    const s = t <= 0 ? 0 : t < FXT.link[0] ? 1 : t < FXT.hit ? 2 : 3; if (s !== step) { step = s; steps.forEach((e, i) => { e.className = i === s ? 'on' : i < s ? 'done' : ''; }); }
  }
  const close = () => { if (done) return; done = true; cancelAnimationFrame(raf); if (el.dataset.skip) SFX.scoreStop(); el.classList.add('out'); try { fxLand(); } catch (e) {} setTimeout(() => { el.remove(); FX = null; document.querySelector('main')?.focus?.({ preventScroll: true }); }, 200); };
  // the rest starts once the names have played and the page has settled: three smooth frames in a row, or 0.4 s at most
  const w0 = performance.now(), frame = now => {
    if (done) return;
    if (!t0) {
      smooth = last && now - last < 34 ? smooth + 1 : 0; last = now;
      if (performance.now() - el.fxT < FX_NAMES || (smooth < 3 && now - w0 < 400)) { raf = requestAnimationFrame(frame); return; }
      const run = Math.max(FX_MIN, FX_ALL - (performance.now() - el.fxT)); rate = FXT.end / run; t0 = now;
      try { if (SND.on) SFX.score(1 / rate, side); } catch (e) {}
    }
    const t = (now - t0) * rate; draw(Math.min(t, FXT.out)); if (t >= FXT.out) return close();
    raf = requestAnimationFrame(frame);
  };
  FX = { close, draw, el }; draw(0);
  document.fonts?.ready ? document.fonts.ready.then(() => { raf = requestAnimationFrame(frame); }) : (raf = requestAnimationFrame(frame));
}

/* ---------- the decode engine in a background thread (same engine file, same result), so a big decode never
   freezes the page or the animation. Falls back to the main thread if workers are not available. ---------- */
let ENG_W = null, ENG_N = 0; const ENG_Q = new Map();
function engWorker() {
  if (ENG_W !== null) return ENG_W;
  try {
    const src = document.querySelector('script[src*="build/code1.js"]')?.src; if (!src || typeof Worker === 'undefined') return (ENG_W = false);
    const code = `importScripts(${JSON.stringify(src)}); onmessage = e => { let r = null, err = null; try { r = GE.analyze(e.data.g, e.data.st); if (e.data.slim && r && r.outs) r = { outs: r.outs, lean: r.lean, pass: r.pass, doubts: r.doubts, tired: r.tired, long: r.long, moved: r.moved, error: r.error, scorerPick: r.scorerPick ? { name: r.scorerPick.name } : null, scorePick: r.scorePick ? { label: r.scorePick.label } : null, outcomes: Object.fromEntries(r.outs.map(o => [o, { label: r.outcomes[o].label, proj: r.outcomes[o].proj, z: r.outcomes[o].z, raw: r.outcomes[o].raw, best: (m => m ? { n: m.e.n, t: m.e.t, hit: m.sc.hits[0]?.t || '', v: m.str?.v || 0 } : null)((r.outcomes[o].matches || []).filter(m => !m.sc.hits.every(h => h.late)).sort((a, b) => (b.str?.v || 0) - (a.str?.v || 0))[0]) }])) }; } catch (x) { err = String(x && x.message || x); } postMessage({ id: e.data.id, r, err }); };`;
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
setTimeout(() => (window.requestIdleCallback || (f => setTimeout(f, 300)))(() => { engWorker(); try { guardInit(); } catch (e) {} }), 1500); // the worker and the samurai's shapes are made before the first match is picked
