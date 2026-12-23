/* ---------- The Organic look's 3D: a small WebGL2 renderer for the models in models/*.glb (made by tools/build_models.py).
   One hidden WebGL canvas draws every scene and copies it into plain <canvas data-b3='{...}'> elements, so any number of
   them can sit on a page. Stills are drawn once, when they come near the screen; only data-live scenes and a hovered card
   keep moving, at 30 frames a second, and nothing runs while the tab is hidden. No WebGL2: the canvases stay empty and the
   page still reads, since every name, share and pick is ordinary text. ---------- */
const B3 = { gl: null, cv: null, m: {}, wait: {}, live: new Set(), raf: 0, u: {}, dead: false };
const b3Mul = (a, b) => { const o = new Float32Array(16); for (let c = 0; c < 4; c++) for (let r = 0; r < 4; r++) o[c * 4 + r] = a[r] * b[c * 4] + a[4 + r] * b[c * 4 + 1] + a[8 + r] * b[c * 4 + 2] + a[12 + r] * b[c * 4 + 3]; return o; };
const b3Persp = (f, asp, n, z) => new Float32Array([f / asp, 0, 0, 0, 0, f, 0, 0, 0, 0, (z + n) / (n - z), -1, 0, 0, 2 * z * n / (n - z), 0]);
const b3Norm = v => { const l = Math.hypot(...v) || 1; return v.map(x => x / l); }, b3Cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], b3Dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const b3Look = (e, t) => { const z = b3Norm(e.map((v, i) => v - t[i])), x = b3Norm(b3Cross([0, 1, 0], z)), y = b3Cross(z, x); return new Float32Array([x[0], y[0], z[0], 0, x[1], y[1], z[1], 0, x[2], y[2], z[2], 0, -b3Dot(x, e), -b3Dot(y, e), -b3Dot(z, e), 1]); };
const b3Place = (x, y, z, ry, s, rx = 0) => { const c = Math.cos(ry), n = Math.sin(ry), a = Math.cos(rx), b = Math.sin(rx), k = typeof s === 'number' ? [s, s, s] : s;
  return new Float32Array([c * k[0], 0, -n * k[0], 0, n * b * k[1], a * k[1], c * b * k[1], 0, n * a * k[2], -b * k[2], c * a * k[2], 0, x, y, z, 1]); };
// a club colour as light: brought up to full brightness, near-black and white clubs get warm light
const b3Hex = h => { const c = [1, 3, 5].map(i => (parseInt(h.slice(i, i + 2), 16) / 255) ** 2.2), m = Math.max(...c), n = Math.min(...c); return m < .03 || n / m > .75 ? [1, .55, .2] : c.map(v => v / m); };

const B3_VS = `#version 300 es
layout(location=0) in vec3 aP; layout(location=1) in float aC; layout(location=2) in vec3 aN; layout(location=3) in float aT;
uniform mat4 uVP,uM; uniform float uS; out vec3 vO,vW,vN; out float vC; flat out float vT; out float vTs;
void main(){ vO=aP*uS; vec4 w=uM*vec4(vO,1.); vW=w.xyz; vN=mat3(uM)*aN; vC=aC; vT=aT; vTs=aT; gl_Position=uVP*w; }`;
const B3_FS = `#version 300 es
precision highp float; in vec3 vO,vW,vN; in float vC; flat in float vT; in float vTs; out vec4 o;
uniform vec3 uEye,uSun,uSunC,uSky,uGnd,uStone,uClub; uniform float uFloor,uLit,uKind,uNight; uniform vec3 uFoot[3];
float h3(vec3 p){ p=fract(p*.3183099+.1); p*=17.; return fract(p.x*p.y*p.z*(p.x+p.y+p.z)); }
float ns(vec3 x){ vec3 i=floor(x),f=fract(x); f=f*f*(3.-2.*f); return mix(mix(mix(h3(i),h3(i+vec3(1,0,0)),f.x),mix(h3(i+vec3(0,1,0)),h3(i+vec3(1,1,0)),f.x),f.y),mix(mix(h3(i+vec3(0,0,1)),h3(i+vec3(1,0,1)),f.x),mix(h3(i+vec3(0,1,1)),h3(i+vec3(1,1,1)),f.x),f.y),f.z); }
vec3 sky(vec3 d){ float t=d.y*.5+.5; vec3 hz=mix(vec3(.93,.56,.36),vec3(.30,.20,.24),uNight), up=mix(vec3(.36,.47,.64),vec3(.035,.055,.11),uNight); return mix(uGnd,mix(hz,up,smoothstep(.5,.92,t)),smoothstep(.44,.52,t))+uSunC*.55*pow(max(dot(d,uSun),0.),24.); }
void main(){
  if(vW.y<uFloor-.001) discard;
  vec3 N=normalize(vN), V=normalize(uEye-vW); if(dot(N,V)<0.) N=-N;
  float ao=1.-.86*vC; vec3 c;
  if(uKind<.5&&vT>.75){                                   // bronze glass: floors, mullions, rooms with the lights on
    float a=atan(vO.z,vO.x)*24./6.28318, y=vO.y/.135; vec2 g=abs(fract(vec2(a,y))-.5), w=fwidth(vec2(a,y))*.8+vec2(.035,.05);
    float fr=max(smoothstep(.5-w.x-.02,.5-w.x+.02,g.x),smoothstep(.5-w.y-.02,.5-w.y+.02,g.y)); if(fwidth(a)>.9) fr*=.3;
    float r=h3(vec3(floor(a*.5),floor(y),3.)); vec3 R=reflect(-V,N); float F=.09+.75*pow(1.-max(dot(N,V),0.),4.);
    vec3 warm=vec3(1.,.50,.16), room=mix(warm,uClub,.68)*(.10+1.25*r*r)*(.45+.9*(1.-fract(y)));
    vec3 body=vec3(.055,.035,.025)+uLit*room+(1.-uLit)*warm*.10*step(.86,r);
    c=mix(body,sky(R)*.85,F*(1.-.25*uLit)); c=mix(c,vec3(.035,.022,.016)+sky(N)*.05,fr*.9);
    if(vC>.02) c=vec3(.07,.075,.045)*(.6+ns(vO*40.));
  } else {
    float leaf=(uKind<.5&&vT>.25&&vT<=.75)?1.:0., mt=uKind>.5?max(vTs*.9,smoothstep(.35,.85,vC)):0.;
    vec3 q=vO*(uKind>.5?11.:17.); float n1=ns(q),n2=ns(q*3.1),n3=ns(q*7.7);
    vec3 b=vec3(ns(q*3.1+vec3(.35,0,0))-n2,ns(q*3.1+vec3(0,.35,0))-n2,ns(q*3.1+vec3(0,0,.35))-n2); N=normalize(N-b*mix(.34,1.5,leaf)*(1.-mt));
    float pit=smoothstep(.70,.84,n3)*smoothstep(.45,.75,n1);
    vec3 al=uStone*(.80+.16*n1+.10*n2-.42*pit); if(leaf>.5) al=mix(vec3(.045,.085,.03),vec3(.20,.27,.09),n2*n2*1.5);
    float d=max(dot(N,uSun),0.), wr=max(dot(N,uSun)*.6+.4,0.);
    vec3 am=mix(uGnd*.55,uSky,N.y*.5+.5);
    if(uKind>1.5){ ao=1.; for(int i=0;i<3;i++) if(uFoot[i].z>0.){ vec2 p=vW.xz-uFoot[i].xy, s=-normalize(uSun.xz); float t=clamp(dot(p,s),0.,uFoot[i].z*1.2); ao*=mix(.40,1.,smoothstep(.36,.80+t*.25,length(p-s*t))); } }
    c=al*(uSunC*(d*.85+wr*.18)*mix(1.,ao,.75)+am*ao*1.05);
    if(leaf<.5&&uKind<.5) c+=al*mix(vec3(1.,.5,.16),uClub,.5)*uLit*vC*vC*1.1;     // light from the rooms on the stone around it
    if(mt>0.){ vec3 R=reflect(-V,N); vec3 br=mix(vec3(.62,.36,.17),uClub,uLit*.7); vec3 mc=br*(sky(R)*1.5+pow(max(dot(R,uSun),0.),40.)*uSunC*2.5+.10); c=mix(c,mc*(.55+.45*ao),mt); }
    c+=uSky*.18*pow(1.-max(dot(N,V),0.),4.)*ao;
  }
  c*=1.12; c=c*(2.51*c+.03)/(c*(2.43*c+.59)+.14); o=vec4(pow(clamp(c,0.,1.),vec3(1./2.2)),1.);
}`;
function b3Init() {
  if (B3.gl || B3.dead) return !!B3.gl;
  B3.cv = document.createElement('canvas'); const gl = B3.cv.getContext('webgl2', { alpha: true, antialias: true, premultipliedAlpha: true, powerPreference: 'low-power' }); if (!gl) { B3.dead = true; return false; }
  const sh = (t, s) => { const x = gl.createShader(t); gl.shaderSource(x, s); gl.compileShader(x); if (!gl.getShaderParameter(x, gl.COMPILE_STATUS)) throw Error(gl.getShaderInfoLog(x)); return x; };
  try { const p = gl.createProgram(); gl.attachShader(p, sh(gl.VERTEX_SHADER, B3_VS)); gl.attachShader(p, sh(gl.FRAGMENT_SHADER, B3_FS)); gl.linkProgram(p); if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw Error(gl.getProgramInfoLog(p)); gl.useProgram(p);
    for (const n of ['uVP', 'uM', 'uS', 'uEye', 'uSun', 'uSunC', 'uSky', 'uGnd', 'uStone', 'uClub', 'uFloor', 'uLit', 'uKind', 'uNight', 'uFoot']) B3.u[n] = gl.getUniformLocation(p, n);
  } catch (e) { console.warn('3D is off:', e.message); B3.dead = true; return false; }
  gl.enable(gl.DEPTH_TEST); B3.gl = gl;
  B3.cv.addEventListener('webglcontextlost', e => { e.preventDefault(); B3.gl = null; B3.m = {}; B3.wait = {}; cancelAnimationFrame(B3.raf); B3.raf = 0; }); // rebuilt at the next drawing
  return true;
}
function b3Load(name) {
  return B3.wait[name] || (B3.wait[name] = fetch(`models/${name}.glb`).then(r => { if (!r.ok) throw Error(r.status); return r.arrayBuffer(); }).then(buf => {
    const dv = new DataView(buf), jl = dv.getUint32(12, true), J = JSON.parse(new TextDecoder().decode(new Uint8Array(buf, 20, jl))), at = 28 + jl, [v, x] = J.bufferViews; if (!b3Init()) throw Error('no 3D');
    const gl = B3.gl, a = gl.createVertexArray(); gl.bindVertexArray(a);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, new Uint8Array(buf, at + v.byteOffset, v.byteLength), gl.STATIC_DRAW);
    [[0, 3, gl.SHORT, 0], [1, 1, gl.SHORT, 6], [2, 3, gl.BYTE, 8], [3, 1, gl.BYTE, 11]].forEach(([i, n, t, o]) => { gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, n, t, true, 12, o); });
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint8Array(buf, at + x.byteOffset, x.byteLength), gl.STATIC_DRAW); gl.bindVertexArray(null);
    return (B3.m[name] = { a, n: J.accessors[4].count, s: J.nodes[0].scale[0] });
  }).catch(e => { delete B3.wait[name]; throw e; }));
}
const b3Night = () => document.documentElement.dataset.theme === 'dark';
/* a scene: {t:'match', p:[home, (draw), away] shares, c:[club colours], lit:index of the pick or -1}  or  {t:'model', m:name, ...} */
const b3Needs = d => d.t === 'match' ? ['plinth', 'tower_a', 'tower_b', ...(d.p.length > 2 ? ['pavilion'] : [])] : d.t === 'pavilion' ? ['plinth', 'pavilion'] : [d.m];
function b3Draw(cv, d, time, grow = 1) {
  if (!b3Init() || !b3Needs(d).every(n => B3.m[n])) return false;
  const gl = B3.gl, u = B3.u, q = Math.min(1.75, devicePixelRatio || 1), W = Math.round(cv.clientWidth * q), H = Math.round(cv.clientHeight * q); if (W < 8 || H < 8) return false;
  if (B3.cv.width !== W || B3.cv.height !== H) { B3.cv.width = W; B3.cv.height = H; } if (cv.width !== W || cv.height !== H) { cv.width = W; cv.height = H; }
  const night = b3Night(), asp = W / H, sway = Math.sin(time * .22) * .24, tan = Math.tan(.24), f = 1 / tan;
  gl.viewport(0, 0, W, H); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
  const S = (n, v) => gl.uniform3fv(u[n], v); S('uSun', b3Norm(night ? [.5, .62, .6] : [-.62, .5, .6])); S('uSunC', night ? [.56, .50, .54] : [1.75, 1.22, .78]); S('uSky', night ? [.17, .16, .20] : [.36, .40, .52]); S('uGnd', night ? [.07, .055, .06] : [.34, .24, .18]); S('uStone', night ? [.56, .49, .43] : [.74, .63, .50]); gl.uniform1f(u.uNight, night ? 1 : 0);
  let hw, y0, y1, ang = sway; const items = [];
  if (d.t === 'match') {
    const n = d.p.length, mx = Math.max(...d.p), gap = (n > 2 ? 1.36 : 1.24) * (asp > 1.45 ? 1.3 : 1.08), foot = []; let fat; fat = asp > 1.45 ? 1.3 : 1.08; hw = (n > 2 ? 2.05 : 1.42) * fat; y0 = -.1; y1 = 3.08;
    d.p.forEach((p, i) => { const x = (i - (n - 1) / 2) * gap, draw = n > 2 && i === 1, full = draw ? 1.4 : 2.5, h = 2.5 * Math.max(.3, p / mx) * grow, z = draw ? -.35 : 0; foot.push(x, z, Math.max(.1, h)); // a lower tower stands deeper in the ground, so its windows keep their shape
      items.push({ m: draw ? 'pavilion' : i ? 'tower_b' : 'tower_a', M: b3Place(x, .16 + (draw ? 0 : h - full), z, .4 + i * .9, draw ? [.48, Math.max(.3, h / 1.35), .48] : [fat, 1, fat]), club: d.c[i], lit: d.lit === i ? 1 : 0, top: [x, .16 + 2.5 * Math.max(.3, p / mx), z] }); });
    while (foot.length < 9) foot.push(0, 0, 0); gl.uniform3fv(u.uFoot, new Float32Array(foot)); items.unshift({ m: 'plinth', M: b3Place(0, 0, 0, 0, [(n > 2 ? 1.5 : 1.08) * fat, 1, .82 * fat]), kind: 2 }); ang *= .8;
  } else if (d.t === 'pavilion') {
    hw = 1.75; y0 = -.1; y1 = 1.75; ang = sway + .5; gl.uniform3fv(u.uFoot, new Float32Array([0, 0, .9, .5, 0, .8, -.5, 0, .8])); items.push({ m: 'plinth', M: b3Place(0, 0, 0, 0, [1.12, 1, .95]), kind: 2 }, { m: 'pavilion', M: b3Place(0, .16, 0, 0, 1), club: d.c || '#F2A65A', lit: 1 });
  } else { hw = y1 = 1.12; y0 = -1.12; ang = 0; items.push({ m: d.m, M: b3Place(0, 0, 0, (d.ry ?? .5) + (d.spin ? time * .5 : 0), 1, d.rx ?? .32), kind: 1, club: d.c || '#A8703A', lit: d.c ? 1 : 0 }); }
  const cy = (y0 + y1) / 2, dist = Math.max((y1 - y0) / 2 / tan, hw / tan / asp) + (d.t === 'model' ? .2 : .75), eye = [Math.sin(ang) * dist, d.t === 'model' ? 0 : cy * .42 + .1, Math.cos(ang) * dist], VP = b3Mul(b3Persp(f, asp, .3, 60), b3Look(eye, [0, cy, 0]));
  gl.uniformMatrix4fv(u.uVP, false, VP); S('uEye', eye); let top = [];
  for (const it of items) { const m = B3.m[it.m]; gl.uniformMatrix4fv(u.uM, false, it.M); gl.uniform1f(u.uS, m.s); gl.uniform1f(u.uFloor, d.t === 'model' ? -9 : it.kind === 2 ? -1 : .155); gl.uniform1f(u.uKind, it.kind || 0); gl.uniform1f(u.uLit, it.lit || 0); S('uClub', b3Hex(it.club || '#A8703A')); gl.bindVertexArray(m.a); gl.drawElements(gl.TRIANGLES, m.n, gl.UNSIGNED_SHORT, 0);
    if (it.top) { const [x, y, z] = it.top, w = VP[3] * x + VP[7] * y + VP[11] * z + VP[15]; top.push([(VP[0] * x + VP[4] * y + VP[8] * z + VP[12]) / w, (VP[1] * x + VP[5] * y + VP[9] * z + VP[13]) / w]); } }
  const c2 = cv.getContext('2d'); c2.clearRect(0, 0, W, H); c2.drawImage(B3.cv, 0, 0);
  if (top.length && cv.parentElement && !cv._tops) { cv._tops = 1; const st = cv.parentElement.style; top.forEach(([x, y], i) => { st.setProperty('--x' + i, (x * 50 + 50).toFixed(1) + '%'); st.setProperty('--y' + i, (50 - y * 50).toFixed(1) + '%'); }); }
  return true;
}
/* ---- which canvases are drawn, and when ---- */
let b3Last = 0; const b3T0 = performance.now();
function b3Loop(now) {
  B3.raf = 0; for (const c of B3.live) if (!c.isConnected) B3.live.delete(c); if (!B3.live.size || document.hidden) return;
  if (now - b3Last > 31) { b3Last = now; for (const c of B3.live) { c._g ??= now; b3Draw(c, c._d, c.dataset.live != null ? (now - b3T0) / 1000 : (now - c._g) / 1000, c.dataset.grow != null ? 1 - (1 - Math.min(1, (now - c._g) / 1100)) ** 3 : 1); } }
  B3.raf = requestAnimationFrame(b3Loop);
}
const b3Run = () => { if (!B3.raf && B3.live.size && !document.hidden) B3.raf = requestAnimationFrame(b3Loop); };
const b3IO = typeof IntersectionObserver === 'function' ? new IntersectionObserver(es => { for (const e of es) { const c = e.target; if (!e.isIntersecting) { B3.live.delete(c); continue; }
  Promise.all(b3Needs(c._d).map(b3Load)).then(() => { if (!c.isConnected) return; if (c.dataset.live != null && !motionOff()) { B3.live.add(c); b3Run(); } else if (!c._done) c._done = b3Draw(c, c._d, 0); c.classList.add('on'); }).catch(() => {}); } }, { rootMargin: '200px' }) : null;
function b3Scan() { if (!b3IO) return; document.querySelectorAll('canvas[data-b3]').forEach(c => { if (c._d) return; c._d = JSON.parse(c.dataset.b3); b3IO.observe(c); }); }
const b3Redraw = () => document.querySelectorAll('canvas[data-b3]').forEach(c => { if (c._d && !B3.live.has(c)) { c._tops = 0; if (c._done) b3Draw(c, c._d, 0); } });
const b3Tag = (d, cls = '', attr = '') => `<canvas class="b3 ${cls}" ${attr} aria-hidden="true" data-b3="${esc(JSON.stringify(d))}"></canvas>`;
document.addEventListener('visibilitychange', b3Run);
{ let t = 0; addEventListener('resize', () => { clearTimeout(t); t = setTimeout(b3Redraw, 200); }); }
