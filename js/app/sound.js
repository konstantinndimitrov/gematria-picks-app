/* ---------- sound: all synthesized live with Web Audio (no audio files). Off by default; the speaker button turns it
   on and the choice is remembered. Tab switches, the analyzing stages, the decode reveal, plus a background music
   style and a click sound chosen in Settings → Sound (both "None" until picked). ---------- */
const SND = { ctx: null, out: null, fx: null, music: null, on: false, rev: null, force: false, musicK: 'none', clickK: 'none', vol: 35, stopMusic: null, playingK: '', prevT: 0 };
try { const L = localStorage; SND.on = L.getItem('gp-sound') === 'on'; SND.musicK = L.getItem('gp-sound-music') || 'none'; SND.clickK = L.getItem('gp-sound-click') || 'none'; SND.vol = +(L.getItem('gp-sound-vol') ?? 35); } catch (e) {}
const sndSave = () => { try { const L = localStorage; L.setItem('gp-sound-music', SND.musicK); L.setItem('gp-sound-click', SND.clickK); L.setItem('gp-sound-vol', SND.vol); } catch (e) {} };

function sndInit() {
  if (SND.ctx) return SND.ctx;
  const C = window.AudioContext || window.webkitAudioContext; if (!C) return null;
  const ctx = SND.ctx = new C(), out = SND.out = ctx.createGain(); out.gain.value = 0.9;
  const comp = ctx.createDynamicsCompressor(); comp.threshold.value = -18; comp.ratio.value = 4; out.connect(comp).connect(ctx.destination);
  const len = ctx.sampleRate * 2.4, ir = ctx.createBuffer(2, len, ctx.sampleRate);
  for (let ch = 0; ch < 2; ch++) { const d = ir.getChannelData(ch); for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 2.6); }
  const rev = SND.rev = ctx.createConvolver(); rev.buffer = ir; const rg = ctx.createGain(); rg.gain.value = 0.28; rev.connect(rg).connect(out);
  SND.fx = ctx.createGain(); SND.fx.gain.value = 0.55; SND.fx.connect(out); SND.fx.connect(rev);
  SND.music = ctx.createGain(); SND.music.gain.value = 0; SND.music.connect(out); SND.music.connect(rev);
  return ctx;
}
const sndOk = () => (SND.on || SND.force) && sndInit();
// one enveloped voice: start/end frequency, length, volume, wave, delay, optional filter, destination
function sndTone(f0, f1, dur, vol = .2, type = 'sine', delay = 0, q, dest) {
  if (!sndOk()) return; const ctx = SND.ctx, t = ctx.currentTime + delay;
  const o = ctx.createOscillator(), g = ctx.createGain(); o.type = type; o.frequency.setValueAtTime(f0, t); if (f1 !== f0) o.frequency.exponentialRampToValueAtTime(f1, t + dur);
  g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + Math.min(.012, dur / 4)); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  let node = o; if (q) { const bf = ctx.createBiquadFilter(); bf.type = q.type || 'lowpass'; bf.frequency.value = q.f; bf.Q.value = q.q || 1; node.connect(bf); node = bf; }
  if (q?.pan !== undefined && ctx.createStereoPanner) { const p = ctx.createStereoPanner(); p.pan.value = q.pan; node.connect(p); node = p; }
  node.connect(g).connect(dest || SND.fx); o.start(t); o.stop(t + dur + .05);
}
function sndNoise(dur, f0, f1, vol = .08, delay = 0, type = 'bandpass', dest) {
  if (!sndOk()) return; const ctx = SND.ctx, t = ctx.currentTime + delay, n = Math.ceil(ctx.sampleRate * dur), b = ctx.createBuffer(1, n, ctx.sampleRate), d = b.getChannelData(0);
  for (let i = 0; i < n; i++) d[i] = Math.random() * 2 - 1;
  const s = ctx.createBufferSource(), bf = ctx.createBiquadFilter(), g = ctx.createGain(); s.buffer = b; bf.type = type; bf.Q.value = 3;
  bf.frequency.setValueAtTime(f0, t); bf.frequency.exponentialRampToValueAtTime(f1, t + dur);
  g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + dur * .3); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  s.connect(bf).connect(g).connect(dest || SND.fx); s.start(t); s.stop(t + dur);
}
// a taiko drum: a pitch-dropping body and a short skin thump
function sndTaiko(delay = 0, vol = .3) { sndTone(120, 46, .55, vol, 'sine', delay); sndTone(240, 90, .12, vol * .3, 'triangle', delay, { f: 900 }); sndNoise(.08, 700, 200, vol * .3, delay, 'lowpass'); }
// a koto string: bright pluck that darkens as it fades
function sndKoto(f, delay = 0, pan = 0, dur = 1.1, vol = .07, dest) { sndTone(f, f * .997, dur, vol, 'sawtooth', delay, { f: Math.min(4000, f * 5), q: 2, pan }, dest); sndTone(f * 2, f * 2, dur * .5, vol * .25, 'triangle', delay, { f: 5000, pan }, dest); }
// a shakuhachi note: slow breathy swell with a little vibrato and pitch bend into the note
function sndFlute(f, dur, vol = .05, delay = 0, dest) {
  if (!sndOk()) return; const ctx = SND.ctx, t = ctx.currentTime + delay, o = ctx.createOscillator(), g = ctx.createGain(), lf = ctx.createOscillator(), lg = ctx.createGain(), bf = ctx.createBiquadFilter();
  o.type = 'triangle'; o.frequency.setValueAtTime(f * .97, t); o.frequency.exponentialRampToValueAtTime(f, t + .12); lf.frequency.value = 5; lg.gain.value = f * .008; lf.connect(lg).connect(o.frequency);
  bf.type = 'lowpass'; bf.frequency.value = 1800; g.gain.setValueAtTime(.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + dur * .35); g.gain.exponentialRampToValueAtTime(.0001, t + dur);
  o.connect(bf).connect(g).connect(dest || SND.fx); o.start(t); lf.start(t); o.stop(t + dur + .05); lf.stop(t + dur + .05);
  sndNoise(dur * .8, f * 2, f * 3, vol * .5, delay, 'bandpass', dest);
}
const SFX = {
  tab: () => { sndTone(660, 990, .09, .09, 'triangle'); sndTone(1320, 1980, .07, .04, 'sine', .04); },
  // the analyzing stages, in a Japanese voice to go with the samurai (the "in" scale: D Eb G A Bb)
  // Scan: a taiko hit, then a breathy shakuhachi phrase rising while the numbers fly in
  scan: () => { sndTaiko(0, .3); sndTaiko(.42, .16);
    [[293.7, .1, .55], [392, .5, .5], [440, .86, .9]].forEach(([f, d, dur]) => sndFlute(f, dur, .055, d)); },
  // Ciphers: four koto plucks, one per cipher orb as it lights, over a soft wood clack
  ciph: () => { [587.3, 466.2, 440, 392].forEach((f, i) => sndKoto(f, .12 + i * .14, [-.45, .45, -.2, .2][i]));
    sndNoise(.05, 2400, 1800, .07, .02, 'bandpass'); sndKoto(146.8, .05, 0, 1.6, .05); },
  // Linking: the katana drawn from its scabbard, then a building taiko roll
  link: () => { sndNoise(.55, 1800, 7000, .045, 0, 'highpass'); sndTone(2349, 2330, .9, .022, 'sine', .3); sndTone(3322, 3300, .7, .012, 'sine', .32);
    for (let i = 0; i < 6; i++) sndTaiko(.45 + i * .11, .06 + i * .025); },
  // verdict: a deep temple bell (bonsho) as he winds up
  verd: () => { [[1, .12, 3.2], [2.32, .05, 2.4], [3.86, .03, 1.6], [5.1, .015, 1.1]].forEach(([m, v, d]) => sndTone(73.4 * m, 73.4 * m * .998, d, v, 'sine', 0, { f: 2500 })); },
  // the whole analysing run as one through-composed piece (D Eb G A Bb, the "in" scale): no figure repeats.
  // Held shakuhachi tones overlap underneath so there is never a gap; the koto melody starts sparse and low,
  // climbs and quickens, and the final chord lands on the sword's hit at `hit` seconds. Its own bus, so Skip can fade it.
  score: hit => {
    if (!sndOk()) return; const ctx = SND.ctx; SFX.scoreStop(); const bus = ctx.createGain(); bus.gain.value = 1; bus.connect(SND.fx); SND.score = bus;
    const D4 = 293.7, Eb4 = 311.1, G4 = 392, A4 = 440, Bb4 = 466.2, D5 = 587.3, Eb5 = 622.3, G5 = 784, A5 = 880;
    // [when (share of the run), note, length s, pan]
    const mel = [[0, D4, 1.6, 0], [.07, A4, .9, -.3], [.12, Bb4, .8, .3], [.2, A4, .9, -.2], [.25, G4, .9, .2], [.31, Eb4, .6, -.35], [.34, D4, 1.2, 0],
      [.42, G4, .8, .3], [.47, A4, .8, -.3], [.51, D5, 1, .15], [.57, Bb4, .7, -.2], [.61, A4, .7, .3], [.66, Bb4, .7, -.3], [.7, D5, .9, .2],
      [.74, Eb5, .7, -.25], [.77, D5, .6, .3], [.8, Bb4, .6, -.3], [.84, D5, .6, .2], [.88, Eb5, .6, -.2], [.91, G5, .6, .3], [.945, A5, .6, -.2], [.975, G5, .5, .1]];
    mel.forEach(([w, f, d, pan], i) => sndKoto(f, w * hit, pan, d, .05 + .03 * w, bus));
    // the breath underneath: overlapping held tones, rising with the piece
    for (const [w0, w1, f, v] of [[0, .58, D4, .035], [.42, .9, A4 / 2, .03], [.55, 1.02, D4, .03], [.8, 1.05, A4, .025]]) sndFlute(f, (w1 - w0) * hit + .3, v, w0 * hit, bus);
    // low strings marking the turns of the phrase (uneven on purpose)
    for (const w of [0, .34, .51, .74]) sndKoto(146.8, w * hit, 0, 1.8, .045, bus);
    sndNoise(.06, 2400, 1800, .05, .34 * hit, 'bandpass', bus); sndNoise(.06, 2600, 1900, .05, .74 * hit, 'bandpass', bus);
    for (const [f, pan] of [[146.8, 0], [D4, -.3], [A4, .25], [D5, .3], [A5, 0]]) sndKoto(f, hit, pan, 2.6, .055, bus); // the chord on the hit
    setTimeout(() => { if (SND.score === bus) SND.score = null; }, (hit + 3) * 1000);
  },
  scoreStop: () => { const b = SND.score; if (!b || !SND.ctx) return; SND.score = null; const t = SND.ctx.currentTime; b.gain.cancelScheduledValues(t); b.gain.setValueAtTime(b.gain.value, t); b.gain.linearRampToValueAtTime(0, t + .25); setTimeout(() => { try { b.disconnect(); } catch (e) {} }, 400); },
  // the cut: a sharp whoosh through the air
  swing: () => { sndNoise(.26, 700, 6500, .16, 0, 'bandpass'); sndNoise(.18, 3000, 9000, .05, .06, 'highpass'); },
  // the blade lands: a heavy taiko hit with a ringing steel edge (on a team) or a low thud into the ground (a draw)
  strike: team => { sndTaiko(0, .45); sndTone(196, 98, .5, .08, 'triangle', 0, { f: 700 });
    if (team) { sndTone(2637, 2610, 1.2, .04, 'sine', .01); sndTone(3729, 3700, .9, .02, 'sine', .01); sndTone(5274, 5230, .5, .01, 'sine', .01); sndNoise(.25, 5000, 10000, .04, 0, 'highpass'); }
    else { sndTone(3136, 3100, 1.4, .045, 'sine', .01); sndTone(4699, 4650, 1, .022, 'sine', .01); sndNoise(.35, 6000, 12000, .06, 0, 'highpass'); sndNoise(.6, 900, 300, .07, .02, 'lowpass'); } }, // a draw: the blade pierces through, a high ring and a shatter
  shimmer: () => { for (let i = 0; i < 8; i++) sndTone(1800 + i * 260, 2200 + i * 260, .25, .025, 'sine', i * .06); sndNoise(.6, 4000, 9000, .025, 0, 'highpass'); },
  lock: () => { sndTone(90, 55, .35, .2, 'sine'); sndTone(440, 880, .12, .05, 'triangle', .02); },
};

/* ---- click sounds ---- */
const SND_CLICKS = {
  none: ['None', () => {}],
  glass: ['Glass tap', () => { sndTone(2093, 2093, .12, .045, 'sine'); sndTone(4186, 4186, .07, .018, 'sine', .005); }],
  pop: ['Soft pop', () => sndTone(420, 140, .07, .12, 'sine')],
  chirp: ['Holo chirp', () => sndTone(1200, 2600, .05, .04, 'triangle', 0, { f: 4000 })],
  key: ['Muted key', () => sndNoise(.035, 2600, 1700, .08, 0, 'bandpass')],
  sonar: ['Sonar ping', () => { sndTone(1318.5, 1318.5, .3, .04, 'sine'); sndTone(1318.5, 1318.5, .25, .015, 'sine', .18); }],
};

/* ---- background music styles: each starts its voices on SND.music and returns a stop function ---- */
function sndLoop(fn, min, max) { let id = 0, alive = true; const go = () => { if (!alive) return; fn(); id = setTimeout(go, min + Math.random() * (max - min)); }; go(); return () => { alive = false; clearTimeout(id); }; }
function sndOsc(type, f, gain, dest) { const ctx = SND.ctx, o = ctx.createOscillator(), g = ctx.createGain(); o.type = type; o.frequency.value = f; g.gain.value = gain; o.connect(g).connect(dest); o.start(); return { o, g }; }
function sndLfo(rate, depth, param) { const ctx = SND.ctx, o = ctx.createOscillator(), g = ctx.createGain(); o.frequency.value = rate; g.gain.value = depth; o.connect(g).connect(param); o.start(); return o; }
const SND_MUSIC = {
  none: ['None', null],
  space: ['Deep space', () => { // low sub swell and a slow filtered wind
    const ctx = SND.ctx, lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 180; lp.connect(SND.music);
    const a = sndOsc('sine', 41.2, .22, lp), b = sndOsc('sine', 61.7, .12, lp), l1 = sndLfo(.05, .1, a.g.gain), l2 = sndLfo(.037, .07, b.g.gain);
    const n = ctx.sampleRate * 4, buf = ctx.createBuffer(1, n, ctx.sampleRate), d = buf.getChannelData(0); let last = 0;
    for (let i = 0; i < n; i++) { last = (last + .02 * (Math.random() * 2 - 1)) / 1.02; d[i] = last * 3.5; }
    const src = ctx.createBufferSource(), wf = ctx.createBiquadFilter(), wg = ctx.createGain(); src.buffer = buf; src.loop = true; wf.type = 'bandpass'; wf.frequency.value = 400; wf.Q.value = .8; wg.gain.value = .35;
    src.connect(wf).connect(wg).connect(SND.music); src.start(); const l3 = sndLfo(.03, 260, wf.frequency);
    return () => [a.o, b.o, l1, l2, l3, src].forEach(x => x.stop()); }],
  bells: ['Crystal bells', () => { // sparse pentatonic bells with a long tail
    const notes = [523.3, 587.3, 659.3, 784, 880, 1046.5, 1174.7];
    return sndLoop(() => { const f = notes[(Math.random() * notes.length) | 0], pan = Math.random() * 1.4 - .7;
      [[1, .05, 3], [2.76, .018, 1.6], [5.4, .008, .9]].forEach(([m, v, dur]) => sndTone(f * m, f * m, dur, v, 'sine', 0, { f: 9000, pan }, SND.music)); }, 1800, 4800); }],
  pulse: ['Pulse grid', () => { // soft muted arpeggio over a low note, like an interface idling
    const seq = [220, 261.6, 329.6, 392, 329.6, 261.6, 196, 246.9]; let i = 0;
    const stop1 = sndLoop(() => { const f = seq[i++ % seq.length]; sndTone(f, f, .22, .045, 'triangle', 0, { f: 900 }, SND.music); if (i % 8 === 1) sndTone(55, 55, 2.2, .1, 'sine', 0, null, SND.music); }, 300, 300);
    return stop1; }],
  choir: ['Airy choir', () => { // breathy vowel pad that slowly changes from "ah" to "oo"
    const ctx = SND.ctx, f1 = ctx.createBiquadFilter(), f2 = ctx.createBiquadFilter(), g = ctx.createGain(); f1.type = f2.type = 'bandpass'; f1.Q.value = f2.Q.value = 6; f1.frequency.value = 650; f2.frequency.value = 1100; g.gain.value = .9;
    f1.connect(g); f2.connect(g); g.connect(SND.music);
    const vs = [110, 164.8, 220, 277.2].flatMap(f => [-7, 7].map(det => { const o = ctx.createOscillator(), og = ctx.createGain(); o.type = 'sawtooth'; o.frequency.value = f; o.detune.value = det; og.gain.value = .03; o.connect(og); og.connect(f1); og.connect(f2); o.start(); return o; }));
    const l1 = sndLfo(.04, 260, f1.frequency), l2 = sndLfo(.04, 300, f2.frequency), vib = vs.map(o => sndLfo(4.5, 3, o.detune));
    return () => [...vs, l1, l2, ...vib].forEach(x => x.stop()); }],
  stream: ['Data stream', () => // quiet high blips spread left and right, like a computer thinking
    sndLoop(() => { const f = 1200 + Math.random() * 1800; sndTone(f, f * (Math.random() < .5 ? 1 : 1.5), .06, .02, 'sine', 0, { f: 6000, pan: Math.random() * 1.6 - .8 }, SND.music); }, 120, 420)],
};
function sndMusicStart(k, preview) {
  sndMusicStop(true); if (!SND_MUSIC[k]?.[1] || !sndInit()) return; const ctx = SND.ctx; ctx.resume();
  SND.force = true; SND.stopMusic = SND_MUSIC[k][1](); SND.force = false; SND.playingK = k;
  // timed voices check SND.on/force when they fire, so a preview keeps force on until it stops
  if (preview) SND.force = true;
  const t = ctx.currentTime; SND.music.gain.cancelScheduledValues(t); SND.music.gain.setValueAtTime(SND.music.gain.value, t); SND.music.gain.linearRampToValueAtTime(SND.vol / 100, t + 2.5);
}
function sndMusicStop(now) {
  if (!SND.stopMusic) return; const stop = SND.stopMusic; SND.stopMusic = null; SND.playingK = '';
  if (!SND.ctx) return stop(); const t = SND.ctx.currentTime; SND.music.gain.cancelScheduledValues(t); SND.music.gain.setValueAtTime(SND.music.gain.value, t);
  if (now) { SND.music.gain.setValueAtTime(0, t); stop(); } else { SND.music.gain.linearRampToValueAtTime(0, t + 1.2); setTimeout(stop, 1300); }
}
const sndMusicSync = () => { if (SND.on && SND.musicK !== 'none') { if (SND.playingK !== SND.musicK) sndMusicStart(SND.musicK); } else sndMusicStop(); };

/* ---- the speaker button ---- */
function sndButton() {
  let b = $('soundBtn'); const theme = $('themeBtn'); if (!theme) return;
  if (!b) { b = document.createElement('button'); b.className = 'iconbtn'; b.id = 'soundBtn'; b.type = 'button'; theme.before(b); b.addEventListener('click', () => sndSet(!SND.on)); }
  b.setAttribute('aria-pressed', SND.on); b.setAttribute('aria-label', SND.on ? 'Turn sound off' : 'Turn sound on');
  b.innerHTML = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 9.5h3.5L12 5.5v13l-4.5-4H4z"/>${SND.on ? '<path d="M15.5 9a4 4 0 0 1 0 6M18 6.5a7.5 7.5 0 0 1 0 11"/>' : '<path d="M16 9.5l5 5M21 9.5l-5 5"/>'}</svg>`;
}
function sndSet(on) {
  SND.on = on; SND.force = false; try { localStorage.setItem('gp-sound', on ? 'on' : 'off'); } catch (e) {}
  if (on) { sndInit(); SND.ctx.resume(); SFX.tab(); }
  sndMusicSync(); sndButton(); sndPanelSync();
}
document.addEventListener('pointerdown', () => { if (SND.on && (!SND.ctx || SND.ctx.state !== 'running')) { sndInit(); SND.ctx.resume(); sndMusicSync(); } }, { capture: true });
document.addEventListener('visibilitychange', () => { if (!SND.ctx) return; if (document.hidden) SND.ctx.suspend(); else if (SND.on || SND.force) SND.ctx.resume(); });

/* ---- Settings → Sound: listen to each option and pick one ---- */
function sndSettingsHTML() {
  const row = (kind, k, label, cur) => `<div class="snd-opt${cur === k ? ' on' : ''}"><label><input type="radio" name="snd-${kind}" data-snd-pick="${kind}" value="${k}"${cur === k ? ' checked' : ''}>${label}</label>${k === 'none' ? '' : `<button type="button" class="snd-play" data-snd-play="${kind}" data-k="${k}" aria-label="Play ${label}">Play</button>`}</div>`;
  return `<section class="setgroup" id="sndGroup"><header><h3>Sound</h3><p>Play to listen, then pick. The speaker button turns sound on or off.</p></header><div>
    <div class="snd-cols"><div><b class="snd-h">Background music</b>${Object.entries(SND_MUSIC).map(([k, [l]]) => row('music', k, l, SND.musicK)).join('')}
      <label class="snd-vol">Music volume<input type="range" min="5" max="100" step="5" data-snd-vol value="${SND.vol}"></label></div>
    <div><b class="snd-h">Click sound</b>${Object.entries(SND_CLICKS).map(([k, [l]]) => row('click', k, l, SND.clickK)).join('')}</div></div>
    <p class="small muted snd-state">${SND.on ? 'Sound is on.' : 'Sound is off: your pick plays once you turn the speaker on.'}</p></div></section>`;
}
function sndPanelSync() { const g = $('sndGroup'); if (g) g.outerHTML = sndSettingsHTML(); }
let sndPrevStop = 0;
document.addEventListener('click', e => {
  const p = e.target.closest('[data-snd-play]'); if (!p) return; sndInit(); SND.ctx.resume();
  const k = p.dataset.k;
  if (p.dataset.sndPlay === 'click') { SND.force = true; SND_CLICKS[k][1](); setTimeout(() => SND_CLICKS[k][1](), 350); setTimeout(() => { SND.force = false; }, 900); return; }
  const was = p.classList.contains('playing'); document.querySelectorAll('.snd-play.playing').forEach(x => { x.classList.remove('playing'); x.textContent = 'Play'; }); clearTimeout(sndPrevStop);
  if (was) { sndMusicStop(); SND.force = false; return sndMusicSync(); }
  sndMusicStart(k, true); p.classList.add('playing'); p.textContent = 'Stop';
  sndPrevStop = setTimeout(() => { p.classList.remove('playing'); p.textContent = 'Play'; sndMusicStop(); SND.force = false; setTimeout(sndMusicSync, 1400); }, 12000);
});
document.addEventListener('change', e => {
  const r = e.target.closest('[data-snd-pick]'), v = e.target.closest('[data-snd-vol]');
  if (r) { if (r.dataset.sndPick === 'music') SND.musicK = r.value; else SND.clickK = r.value; sndSave(); sndMusicSync();
    r.closest('div').querySelectorAll('.snd-opt').forEach(o => o.classList.toggle('on', o.querySelector('input').checked)); }
  if (v) { SND.vol = +v.value; sndSave(); if (SND.ctx && SND.playingK) SND.music.gain.setTargetAtTime(SND.vol / 100, SND.ctx.currentTime, .2); }
});
document.addEventListener('input', e => { const v = e.target.closest('[data-snd-vol]'); if (v && SND.ctx && SND.playingK) { SND.vol = +v.value; SND.music.gain.setTargetAtTime(SND.vol / 100, SND.ctx.currentTime, .1); } });

/* ---- hooks ---- */
document.addEventListener('click', e => {
  if (!SND.on) return; const el = e.target.closest('button, a, [role=tab], select, summary, input[type=checkbox], input[type=radio]'); if (!el || el.id === 'soundBtn' || el.matches('[data-snd-play]')) return;
  if (el.matches('[role=tab], .seg > a, .seg > button, [data-sub], [data-dtab], .nav a, [data-group]')) SFX.tab(); else SND_CLICKS[SND.clickK]?.[1]();
}, { capture: true });
new MutationObserver(ms => {
  if (!SND.on) return;
  for (const m of ms) { const s = m.target; if (!s.matches?.('.fx-steps span')) continue;
    if (SND.score) continue; // the analysing run has its own continuous score
    if (s.classList.contains('on') && !s.dataset.snd) { s.dataset.snd = 1; [SFX.scan, SFX.ciph, SFX.link][+s.dataset.i]?.(); }
    if (s.dataset.i === '2' && s.classList.contains('done') && !s.dataset.sndv) { s.dataset.sndv = 1; SFX.verd(); } }
}).observe(document.body, { subtree: true, attributes: true, attributeFilter: ['class'] });
BOOT.push(sndButton);
