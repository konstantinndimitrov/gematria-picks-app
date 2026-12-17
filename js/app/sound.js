/* ---------- sound: all synthesized live with Web Audio (no audio files). Off by default; the speaker button in
   the top bar turns it on and the choice is remembered. Clicks, tab switches, the analyzing stages, the decode
   reveal, and a quiet ambient drone. ---------- */
const SND = { ctx: null, out: null, fx: null, music: null, on: false, drone: null, rev: null };
try { SND.on = localStorage.getItem('gp-sound') === 'on'; } catch (e) {}

function sndInit() {
  if (SND.ctx) return SND.ctx;
  const C = window.AudioContext || window.webkitAudioContext; if (!C) return null;
  const ctx = SND.ctx = new C(), out = SND.out = ctx.createGain(); out.gain.value = 0.9;
  const comp = ctx.createDynamicsCompressor(); comp.threshold.value = -18; comp.ratio.value = 4; out.connect(comp).connect(ctx.destination);
  // a short synthetic reverb shared by everything
  const len = ctx.sampleRate * 2.4, ir = ctx.createBuffer(2, len, ctx.sampleRate);
  for (let ch = 0; ch < 2; ch++) { const d = ir.getChannelData(ch); for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 2.6); }
  const rev = SND.rev = ctx.createConvolver(); rev.buffer = ir; const rg = ctx.createGain(); rg.gain.value = 0.28; rev.connect(rg).connect(out);
  SND.fx = ctx.createGain(); SND.fx.gain.value = 0.55; SND.fx.connect(out); SND.fx.connect(rev);
  SND.music = ctx.createGain(); SND.music.gain.value = 0; SND.music.connect(out); SND.music.connect(rev);
  return ctx;
}
// one enveloped voice: type, start/end frequency, length, volume, optional filter
function sndTone(f0, f1, dur, vol = .2, type = 'sine', delay = 0, q) {
  if (!SND.on || !sndInit()) return; const ctx = SND.ctx, t = ctx.currentTime + delay;
  const o = ctx.createOscillator(), g = ctx.createGain(); o.type = type; o.frequency.setValueAtTime(f0, t); if (f1 !== f0) o.frequency.exponentialRampToValueAtTime(f1, t + dur);
  g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + Math.min(.012, dur / 4)); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  let node = o; if (q) { const bf = ctx.createBiquadFilter(); bf.type = q.type || 'lowpass'; bf.frequency.value = q.f; bf.Q.value = q.q || 1; node.connect(bf); node = bf; }
  node.connect(g).connect(SND.fx); o.start(t); o.stop(t + dur + .05);
}
function sndNoise(dur, f0, f1, vol = .08, delay = 0, type = 'bandpass') {
  if (!SND.on || !sndInit()) return; const ctx = SND.ctx, t = ctx.currentTime + delay, n = Math.ceil(ctx.sampleRate * dur), b = ctx.createBuffer(1, n, ctx.sampleRate), d = b.getChannelData(0);
  for (let i = 0; i < n; i++) d[i] = Math.random() * 2 - 1;
  const s = ctx.createBufferSource(), bf = ctx.createBiquadFilter(), g = ctx.createGain(); s.buffer = b; bf.type = type; bf.Q.value = 3;
  bf.frequency.setValueAtTime(f0, t); bf.frequency.exponentialRampToValueAtTime(f1, t + dur);
  g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + dur * .3); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  s.connect(bf).connect(g).connect(SND.fx); s.start(t); s.stop(t + dur);
}
const SFX = {
  tick: () => { sndTone(2400, 1800, .045, .06, 'square', 0, { f: 3200 }); sndTone(1200, 1200, .03, .04, 'sine'); },
  tab: () => { sndTone(660, 990, .09, .09, 'triangle'); sndTone(1320, 1980, .07, .04, 'sine', .04); },
  scan: () => { sndNoise(1.1, 300, 2400, .05); sndTone(110, 140, 1.1, .07, 'sawtooth', 0, { f: 600, q: 6 }); },
  ciph: () => { for (let i = 0; i < 10; i++) sndTone(900 + Math.random() * 1600, 900 + Math.random() * 1600, .05, .05, 'square', i * .11, { f: 2600 }); },
  link: () => { sndTone(220, 660, 1.1, .08, 'sawtooth', 0, { f: 1400, q: 4 }); sndTone(330, 990, 1.1, .05, 'triangle', .05); },
  verd: () => { [261.6, 329.6, 392, 523.3].forEach((f, i) => sndTone(f, f, 1.8, .07, 'triangle', i * .05)); sndTone(65.4, 65.4, 1.2, .14, 'sine'); },
  shimmer: () => { for (let i = 0; i < 8; i++) sndTone(1800 + i * 260, 2200 + i * 260, .25, .025, 'sine', i * .06); sndNoise(.6, 4000, 9000, .025, 0, 'highpass'); },
  lock: () => { sndTone(90, 55, .35, .2, 'sine'); sndTone(440, 880, .12, .05, 'triangle', .02); },
};

/* ambient drone: slow pad of detuned voices through a breathing filter; chord shifts every ~14 s */
const DRONE_CHORDS = [[55, 82.4, 110, 164.8], [49, 73.4, 98, 146.8], [58.3, 87.3, 116.5, 174.6], [43.7, 65.4, 87.3, 130.8]];
function droneStart() {
  if (SND.drone || !sndInit()) return; const ctx = SND.ctx, t = ctx.currentTime;
  const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 520; lp.Q.value = .7; lp.connect(SND.music);
  const lfo = ctx.createOscillator(), lg = ctx.createGain(); lfo.frequency.value = .045; lg.gain.value = 260; lfo.connect(lg).connect(lp.frequency); lfo.start();
  const voices = DRONE_CHORDS[0].flatMap((f, i) => [-6, 6].map(det => { const o = ctx.createOscillator(), g = ctx.createGain(); o.type = i === 0 ? 'sine' : 'triangle'; o.frequency.value = f; o.detune.value = det; g.gain.value = i === 0 ? .16 : .07; o.connect(g).connect(lp); o.start(); return { o, i }; }));
  const shimmer = ctx.createOscillator(), sg = ctx.createGain(), sl = ctx.createOscillator(), slg = ctx.createGain(); shimmer.type = 'sine'; shimmer.frequency.value = 659.3; sg.gain.value = 0;
  sl.frequency.value = .07; slg.gain.value = .012; sl.connect(slg).connect(sg.gain); shimmer.connect(sg).connect(SND.music); shimmer.start(); sl.start();
  let k = 0; const step = () => { k = (k + 1) % DRONE_CHORDS.length; const now = ctx.currentTime; voices.forEach(v => v.o.frequency.setTargetAtTime(DRONE_CHORDS[k][v.i], now, 3)); shimmer.frequency.setTargetAtTime(DRONE_CHORDS[k][3] * 4, now, 3); };
  SND.drone = { stop: () => { const now = ctx.currentTime; SND.music.gain.cancelScheduledValues(now); SND.music.gain.setTargetAtTime(0, now, .6); clearInterval(iv); setTimeout(() => { [...voices.map(v => v.o), lfo, shimmer, sl].forEach(o => { try { o.stop(); } catch (e) {} }); }, 3000); } };
  const iv = setInterval(step, 14000);
  SND.music.gain.cancelScheduledValues(t); SND.music.gain.setValueAtTime(SND.music.gain.value, t); SND.music.gain.linearRampToValueAtTime(.32, t + 4);
}
function droneStop() { if (SND.drone) { SND.drone.stop(); SND.drone = null; } }

/* ---- the speaker button ---- */
function sndButton() {
  let b = $('soundBtn'); const theme = $('themeBtn'); if (!theme) return;
  if (!b) { b = document.createElement('button'); b.className = 'iconbtn'; b.id = 'soundBtn'; b.type = 'button'; theme.before(b); b.addEventListener('click', () => sndSet(!SND.on)); }
  b.setAttribute('aria-pressed', SND.on); b.setAttribute('aria-label', SND.on ? 'Turn sound off' : 'Turn sound on');
  b.innerHTML = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 9.5h3.5L12 5.5v13l-4.5-4H4z"/>${SND.on ? '<path d="M15.5 9a4 4 0 0 1 0 6M18 6.5a7.5 7.5 0 0 1 0 11"/>' : '<path d="M16 9.5l5 5M21 9.5l-5 5"/>'}</svg>`;
}
function sndSet(on) {
  SND.on = on; try { localStorage.setItem('gp-sound', on ? 'on' : 'off'); } catch (e) {}
  if (on) { sndInit(); SND.ctx.resume(); droneStart(); SFX.tab(); } else droneStop();
  sndButton();
}
// browsers only allow sound after a click: if sound was left on, start the drone at the first click
document.addEventListener('pointerdown', () => { if (SND.on && !SND.drone) { sndInit(); SND.ctx.resume(); droneStart(); } }, { capture: true });
document.addEventListener('visibilitychange', () => { if (!SND.ctx) return; if (document.hidden) SND.ctx.suspend(); else if (SND.on) SND.ctx.resume(); });

/* ---- hooks ---- */
document.addEventListener('click', e => {
  if (!SND.on) return; const el = e.target.closest('button, a, [role=tab], select, summary, input[type=checkbox], input[type=radio]'); if (!el || el.id === 'soundBtn') return;
  if (el.matches('[role=tab], .seg > a, .seg > button, [data-sub], [data-dtab], .nav a, [data-group]')) SFX.tab(); else SFX.tick();
}, { capture: true });
// analyzing stages: watch the step labels light up, then all finish
new MutationObserver(ms => {
  if (!SND.on) return;
  for (const m of ms) { const s = m.target; if (!s.matches?.('.fx-steps span')) continue;
    if (s.classList.contains('on') && !s.dataset.snd) { s.dataset.snd = 1; [SFX.scan, SFX.ciph, SFX.link][+s.dataset.i]?.(); }
    if (s.dataset.i === '2' && s.classList.contains('done') && !s.dataset.sndv) { s.dataset.sndv = 1; SFX.verd(); } }
}).observe(document.body, { subtree: true, attributes: true, attributeFilter: ['class'] });
BOOT.push(sndButton);
