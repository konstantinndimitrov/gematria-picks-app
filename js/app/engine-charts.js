/* ---------- Engine charts: one view of the tools menu (tools-menu.js) ----------
   Follows the decode from its sources to the pick in the order the engine works: flow, build-up, chance, share, checks,
   then what carries it. Every value is read from R; only "What decides it" decodes again, in the background, as What if does. */
const chC = { home: 'var(--home)', draw: 'var(--draw)', away: 'var(--away)' }, chF = v => mN(v), chE = s => esc(String(s));
const chLab = o => R.outcomes[o].label, chTip = t => ` data-tip="${chE(t)}"`;
const chSvg = (w, h, label, body) => `<svg class="ch-svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}" role="img" aria-label="${chE(label)}">${body}</svg>`;
const chT = (x, y, t, a = 'start', c = '') => `<text x="${x.toFixed(1)}" y="${y.toFixed(1)}" text-anchor="${a}" class="${c}">${chE(t)}</text>`;
const chLegend = extra => `<div class="ch-key">${R.outs.map(o => `<span><i style="background:${chC[o]}"></i>${chE(chLab(o))}</span>`).join('')}${extra || ''}</div>`;
const chTable = (head, rows) => `<details class="ch-tb"><summary>Show the numbers</summary><div class="tm-tw"><table class="tm-t"><thead><tr>${head.map((h, i) => `<th class="${i ? 'r' : ''}">${chE(h)}</th>`).join('')}</tr></thead><tbody>${rows.map(r => `<tr>${r.map((c, i) => `<td class="${i ? 'r' : ''}">${chE(c)}</td>`).join('')}</tr>`).join('')}</tbody></table></div></details>`;
const chTicks = (max, n = 5) => { const raw = max / n, p = 10 ** Math.floor(Math.log10(raw || 1)), st = [1, 2, 2.5, 5, 10].map(k => k * p).find(k => k >= raw) || p, a = []; for (let v = 0; v <= max + 1e-9; v += st) a.push(v); return a; };
const chBar = (x, y, w, h, c, tip) => { const r = Math.min(4, Math.abs(w) / 2), s = w < 0 ? -1 : 1; return `<path d="M${x} ${y}h${(w - s * r).toFixed(1)}q${s * r} 0 ${s * r} ${r}v${h - 2 * r}q0 ${r} ${-s * r} ${r}h${(-(w - s * r)).toFixed(1)}z" fill="${c}"${tip ? chTip(tip) : ''}/>`; };
// the source group of one hit, named as in What if
const chSrc = h => h.late ? 'Coach and arena' : /^ev_/.test(h.cat) ? 'Events' : TM_SRC.find(x => x[2].includes(h.cat))?.[1] || GE.CATS[h.cat] || cap(h.cat);
const CH_KIND = { rec: 'Record', win: 'Wins', loss: 'Losses', draw: 'Draws', pts: 'Points', ot: 'OT/SO', run: 'Runs' };
function chData() { // each link's strength split between its sources
  const F = new Map();
  for (const o of R.outs) for (const m of R.outcomes[o].matches || []) for (const [h, p] of tmSplit(m)) {
    const k = [chSrc(h), CH_KIND[lmKinds1(m)[0]], o].join('|'); F.set(k, (F.get(k) || 0) + p);
  }
  return [...F].map(([k, v]) => { const [s, t, o] = k.split('|'); return { s, t, o, v }; });
}

/* 1. flow: source -> kind of link -> result */
function chFlow(W) {
  const D = chData(), sum = (f, k) => { const m = new Map(); for (const d of D) m.set(d[k], (m.get(d[k]) || 0) + d.v); return [...m].sort(f); };
  const kO = Object.values(CH_KIND), cols = [sum((a, b) => b[1] - a[1], 's'), sum((a, b) => kO.indexOf(a[0]) - kO.indexOf(b[0]), 't'), sum((a, b) => R.ranked.indexOf(a[0]) - R.ranked.indexOf(b[0]), 'o')];
  const total = D.reduce((a, d) => a + d.v, 0) || 1, sc = 430 / total, minH = 18, gap = 8, nw = 12, xs = [170, W * .52, W - 226];
  const Hs = cols.map(c => c.reduce((a, [, v]) => a + Math.max(v * sc, minH) + gap, -gap)), H = Math.max(...Hs) + 34;
  const N = cols.map((c, i) => { let y = 28 + (H - 34 - Hs[i]) / 2; const m = new Map(); for (const [k, v] of c) { const h = v * sc, box = Math.max(h, minH); m.set(k, { k, v, y: y + (box - h) / 2, h, in: 0, out: 0 }); y += box + gap; } return m; });
  const band = (a, b, v, x0, x1, o, tip) => { const w = v * sc, y0 = a.y + a.out, y1 = b.y + b.in, mx = (x0 + x1) / 2; a.out += w; b.in += w;
    return `<path class="ch-band" d="M${x0} ${y0.toFixed(1)}C${mx} ${y0.toFixed(1)} ${mx} ${y1.toFixed(1)} ${x1} ${y1.toFixed(1)}v${w.toFixed(2)}C${mx} ${(y1 + w).toFixed(1)} ${mx} ${(y0 + w).toFixed(1)} ${x0} ${(y0 + w).toFixed(1)}z" fill="${chC[o]}"${chTip(tip)}/>`; };
  const oi = o => R.ranked.indexOf(o), si = [...N[0].keys()], ti = [...N[1].keys()]; let b = '';
  for (const d of [...D].sort((p, q) => si.indexOf(p.s) - si.indexOf(q.s) || ti.indexOf(p.t) - ti.indexOf(q.t) || oi(p.o) - oi(q.o))) b += band(N[0].get(d.s), N[1].get(d.t), d.v, xs[0] + nw, xs[1], d.o, `${d.s} through ${d.t}, for ${chLab(d.o)}: ${chF(d.v)}`);
  const K = new Map(); for (const d of D) { const k = d.t + '|' + d.o; K.set(k, (K.get(k) || 0) + d.v); }
  for (const n of N[1].values()) n.out = 0;
  for (const [k, v] of [...K].sort((p, q) => { const [a, x] = p[0].split('|'), [c, y] = q[0].split('|'); return ti.indexOf(a) - ti.indexOf(c) || oi(x) - oi(y); })) { const [t, o] = k.split('|'); b += band(N[1].get(t), N[2].get(o), v, xs[1] + nw, xs[2], o, `${t} for ${chLab(o)}: ${chF(v)}`); }
  N.forEach((m, i) => { for (const n of m.values()) { const cy = n.y + n.h / 2 + 4; b += `<rect x="${xs[i]}" y="${n.y.toFixed(1)}" width="${nw}" height="${Math.max(n.h, 1.5).toFixed(1)}" rx="2" fill="${i === 2 ? chC[n.k] : 'var(--ink-2)'}"/>` + (i === 0 ? chT(xs[0] - 10, cy, `${n.k}  ${chF(n.v)}`, 'end', 'b') : i === 1 ? chT(xs[1] + nw + 8, cy, `${n.k}  ${chF(n.v)}`, 'start', 'b halo') : chT(xs[2] + nw + 10, cy - 8, chLab(n.k), 'start', 'b') + chT(xs[2] + nw + 10, cy + 10, `${chF(n.v)} from links`)); } });
  b += chT(xs[0] + nw, 14, 'Source', 'end', 'm') + chT(xs[1], 14, 'Kind of link', 'start', 'm') + chT(xs[2], 14, 'Result', 'start', 'm');
  return chLegend() + `<div class="ch-x">${chSvg(W, H, 'Strength flowing from sources through kinds of link to results', b)}</div>` + chTable(['Source', ...R.outs.map(chLab)], cols[0].map(([s]) => [s, ...R.outs.map(o => chF(D.filter(d => d.s === s && d.o === o).reduce((a, d) => a + d.v, 0)))]));
}

/* 2. build-up: links added from the strongest down, then the bonuses */
function chBuild(W) {
  const S0 = R.ranked.map(o => { const v = (R.outcomes[o].matches || []).map(mPts).filter(x => x > 0).sort((a, b) => b - a); let c = 0; const y = [0, ...v.map(x => c += x)]; y.push(R.outcomes[o].C); return { o, y }; });
  const n = Math.max(...S0.map(s => s.y.length)) - 1, mx = Math.max(...S0.flatMap(s => s.y), 1), H = 440, L = 56, Rr = 226, T = 14, B = 44, X = i => L + i / n * (W - L - Rr), Y = v => H - B - v / (mx * 1.04) * (H - B - T);
  let b = chTicks(mx).map(v => `<line class="g" x1="${L}" x2="${W - Rr}" y1="${Y(v)}" y2="${Y(v)}"/>` + chT(L - 10, Y(v) + 4, v.toLocaleString('en-US'), 'end', 'm')).join('') + chTicks(n, 8).filter(v => v % 1 === 0).map(v => chT(X(v), H - B + 20, v, 'middle', 'm')).join('') + chT((L + W - Rr) / 2, H - 4, 'Links added, strongest first', 'middle', 'm');
  const ends = S0.map(s => ({ ...s, x: X(s.y.length - 1), ly: Y(s.y[s.y.length - 1]) })).sort((p, q) => p.ly - q.ly); ends.forEach((e, i) => { e.ty = i ? Math.max(e.ly, ends[i - 1].ty + 38) : e.ly; });
  for (const s of S0) b += `<polyline points="${s.y.map((v, i) => `${X(i).toFixed(1)},${Y(v).toFixed(1)}`).join(' ')}" fill="none" stroke="${chC[s.o]}" stroke-width="2.5" stroke-linejoin="round"/>`;
  for (const e of ends) b += `<path d="M${e.x + 6} ${e.ly}L${W - Rr + 12} ${e.ty}" class="lead"/><circle cx="${e.x}" cy="${e.ly}" r="5" fill="${chC[e.o]}" class="ring"/>` + chT(W - Rr + 18, e.ty - 2, chLab(e.o), 'start', 'b') + chT(W - Rr + 18, e.ty + 15, `${chF(e.y[e.y.length - 1])} in total`);
  const w = (W - L - Rr) / n; for (let i = 1; i <= n; i++) b += `<rect class="hit" x="${(X(i) - w / 2).toFixed(1)}" y="${T}" width="${w.toFixed(1)}" height="${H - B - T}"${chTip(S0.map(s => i < s.y.length - 1 ? `${chLab(s.o)}: ${chF(s.y[i])} after ${i} link${i > 1 ? 's' : ''}` : `${chLab(s.o)}: ${chF(s.y[s.y.length - 1])} in total`).join('\n'))}/>`;
  return chLegend() + `<div class="ch-x">${chSvg(W, H, 'Running total of link strength for each result', b)}</div>` + chTable(['After', ...S0.map(s => chLab(s.o))], [1, 3, 5, 7, 10, 17, 25].filter(i => i < n).map(i => [`${i} link${i > 1 ? 's' : ''}`, ...S0.map(s => chF(s.y[Math.min(i, s.y.length - 2)]))]).concat([['Links and bonuses', ...S0.map(s => chF(s.y[s.y.length - 1]))]]));
}

/* 3. chance: the same records with random nearby numbers */
function chChance(W) {
  const O = R.ranked.filter(o => R.outcomes[o].base?.length); if (!O.length) return '<p class="tm-note">No random trials for this match.</p>';
  const all = O.flatMap(o => [...R.outcomes[o].base, R.outcomes[o].C]), lo = Math.min(...all), hi = Math.max(...all), pad = (hi - lo) * .03 || 1, a = lo - pad, z = hi + pad, nb = 40, L = 20, rr = 20, rowH = 168, X = v => L + (v - a) / (z - a) * (W - L - rr);
  let b = '', mxN = 1; const Hs = O.map(o => { const c = Array(nb).fill(0); for (const v of R.outcomes[o].base) c[Math.min(nb - 1, Math.floor((v - a) / (z - a) * nb))]++; mxN = Math.max(mxN, ...c); return c; });
  O.forEach((o, r) => { const x = R.outcomes[o], y0 = (r + 1) * rowH - 22, w = (W - L - rr) / nb, bh = c => c / mxN * (rowH - 82);
    b += chT(L, r * rowH + 16, `${chLab(o)} beats ${Math.round(x.pct * 100)}% of random trials`, 'start', 'b');
    Hs[r].forEach((c, i) => { if (c) b += `<rect x="${(L + i * w + 1).toFixed(1)}" y="${(y0 - bh(c)).toFixed(1)}" width="${(w - 2).toFixed(1)}" height="${bh(c).toFixed(1)}" rx="2" fill="${chC[o]}" opacity=".45"${chTip(`${c} of ${x.base.length} random trials landed between ${Math.round(a + i * (z - a) / nb)} and ${Math.round(a + (i + 1) * (z - a) / nb)}`)}/>`; });
    const tx = X(x.C), mu = X(x.mu), left = tx > W - 150;
    b += `<line class="ax" x1="${L}" x2="${W - rr}" y1="${y0}" y2="${y0}"/><line class="ref" x1="${mu}" x2="${mu}" y1="${y0 - rowH + 82}" y2="${y0}"/>` + chT(mu, y0 + 16, `chance ${Math.round(x.mu)}`, 'middle', 'm')
      + `<line x1="${tx}" x2="${tx}" y1="${r * rowH + 34}" y2="${y0}" stroke="var(--ink)" stroke-width="2.5"/><circle cx="${tx}" cy="${r * rowH + 34}" r="5" fill="${chC[o]}" class="ring"/>` + chT(tx + (left ? -10 : 10), r * rowH + 38, `this match ${Math.round(x.C)}`, left ? 'end' : 'start', 'b halo'); });
  return `<div class="ch-x">${chSvg(W, O.length * rowH + 4, 'Random trials against the actual total for each result', b)}</div>` + chTable(['', ...O.map(chLab)], [['This match', ...O.map(o => chF(R.outcomes[o].C))], ['Chance average', ...O.map(o => chF(R.outcomes[o].mu))], ['Usual spread', ...O.map(o => chF(R.outcomes[o].sd))], ['Beats random trials', ...O.map(o => pc(R.outcomes[o].pct))]]);
}

/* 4. from the lead over chance to the percentages */
function chShare(W) {
  const O = R.ranked, T = R.temp || 2.5, ex = O.map(o => Math.exp((R.outcomes[o].entries.length ? R.outcomes[o].z : 0) / T)), zs = O.map(o => R.outcomes[o].z), L = 214, g = 56, pw = (W - L - 2 * g - 40) / 3, rh = 52, H = 34 + O.length * rh, x0 = i => L + i * (pw + g);
  const zl = Math.min(0, ...zs), zh = Math.max(0, ...zs, .1), zr = zh - zl, zX = v => x0(0) + 26 * (zl < 0) + (v - zl) / zr * (pw - 40 - 26 * (zl < 0)), em = Math.max(...ex);
  let b = ['1. Spreads above chance', '2. Weight', '3. Share'].map((t, i) => chT(x0(i), 14, t, 'start', 'm')).join('') + [zX(0), x0(1), x0(2)].map(x => `<line class="ax" x1="${x}" x2="${x}" y1="24" y2="${H - 4}"/>`).join('');
  O.forEach((o, i) => { const y = 34 + i * rh, zv = zX(zs[i]) - zX(0), c = chC[o], p = R.outcomes[o].proj, w1 = ex[i] / em * (pw - 40), w2 = p * (pw - 40);
    b += `<rect x="0" y="${y + 6}" width="10" height="10" rx="2" fill="${c}"/>` + chT(16, y + 15, chLab(o), 'start', 'b')
      + chBar(zX(0), y, Math.abs(zv) < 2 ? 2 : zv, 22, c, `${chLab(o)}: (${chF(R.outcomes[o].C)} − ${chF(R.outcomes[o].mu)}) ÷ ${chF(R.outcomes[o].sd)} = ${zs[i].toFixed(2)}`) + chT(zX(zs[i]) + (zv < 0 ? -6 : 6), y + 16, zs[i].toFixed(2), zv < 0 ? 'end' : 'start', 'b')
      + chBar(x0(1), y, w1, 22, c, `${chLab(o)}: e to the power ${zs[i].toFixed(2)} ÷ ${T} = ${ex[i].toFixed(2)}`) + chT(x0(1) + w1 + 6, y + 16, ex[i].toFixed(2), 'start', 'b') + chBar(x0(2), y, w2, 22, c, `${chLab(o)}: ${ex[i].toFixed(2)} of ${ex.reduce((q, v) => q + v, 0).toFixed(2)} in total = ${pc(p)}`) + chT(x0(2) + w2 + 6, y + 16, pc(p), 'start', 'b'); });
  return `<div class="ch-x">${chSvg(W, H, 'How the lead over chance becomes a percentage', b)}</div>`;
}

/* 5. checks before a pick is made */
function chChecks() {
  const s = engineSettings(), t = R.outcomes[R.ranked[0]], why = R.passWhy || [], tired = why.find(w => /played yesterday/.test(w));
  const num = [['Share lead', R.gap, s.leanGap ?? 10, ' points'], ['Spreads above chance', t.z, s.minZ ?? 1, ''], ['Total ahead of the next result', R.margin, s.passMargin ?? 10, '%']];
  const st = ok => `<b class="ch-st ${ok ? 'ok' : 'no'}">${ok ? '✓ Passed' : '✕ Failed'}</b>`, f = v => (Math.round(v * 10) / 10).toFixed(1);
  const two = s.twoCiphers !== false ? `<li><span>A number confirmed by two ciphers</span>${st(!!t.confluence)}<p>${t.confluence ? `${t.confluence.n}: ${chE(t.confluence.a)} and ${chE(t.confluence.b)}` : 'None found.'}</p></li>` : '';
  return `<ul class="ch-ck">${num.map(([l, v, need, u]) => { const mx = Math.max(v, need, .01) * 1.2; return `<li><span>${l}</span>${st(v >= need)}<div class="ch-meter"><i style="width:${Math.max(0, v) / mx * 100}%"></i><u style="left:${need / mx * 100}%"></u></div><p>${f(v)}${u}, needs ${need}${u}</p></li>`; }).join('')}${two}${s.tiredPass !== false && S.game.sport === 'nhl' ? `<li><span>Not a tired team</span>${st(!tired)}<p>${tired ? chE(cap(tired)) + '.' : 'The leading team did not play yesterday, or both teams did.'}</p></li>` : ''}</ul>
    <p class="ch-end">${R.lean ? `All passed. Pick: <b>${chE(chLab(R.lean))}</b>` : `<b>Pass.</b> ${chE(cap(why.join(', ') || 'too close'))}.`}</p>`;
}

/* 6. which side each source helps */
function chSources(W) {
  const D = chData(), S1 = [...new Set(D.map(d => d.s))].map(s => ({ s, v: R.outs.map(o => D.filter(d => d.s === s && d.o === o).reduce((a, d) => a + d.v, 0)) })).sort((a, b) => b.v.reduce((p, q) => p + q, 0) - a.v.reduce((p, q) => p + q, 0));
  const bh = 12, gh = R.outs.length * (bh + 2) + 18, L = 190, mx = Math.max(...S1.flatMap(x => x.v), 1), X = v => v / mx * (W - L - 60), H = S1.length * gh + 6;
  let b = `<line class="ax" x1="${L}" x2="${L}" y1="0" y2="${H - 6}"/>`;
  S1.forEach((x, i) => { b += chT(L - 12, i * gh + (gh - 18) / 2 + 10, x.s, 'end', 'b'); const top = Math.max(...x.v); x.v.forEach((v, k) => { const y = i * gh + 4 + k * (bh + 2); if (v > 0) b += chBar(L, y, Math.max(X(v), 2), bh, chC[R.outs[k]], `${x.s} for ${chLab(R.outs[k])}: ${chF(v)}`) + (v === top ? chT(L + X(v) + 7, y + 10, chF(v), 'start', 'b') : ''); }); });
  return chLegend() + `<div class="ch-x">${chSvg(W, H, 'Strength each source gives each result', b)}</div>` + chTable(['Source', ...R.outs.map(chLab)], S1.map(x => [x.s, ...x.v.map(chF)]));
}

/* 7. every link as a dot: its number and its strength */
function chMap(W) {
  const P = lmRows().sort((a, b) => b.pts - a.pts), H = 500, L = 56, Rr = 24, T = 16, B = 46, lx = Math.log10(Math.max(1, Math.min(...P.map(p => p.n)) * .85)), hx = Math.log10(Math.max(...P.map(p => p.n)) * 1.2), mx = Math.max(...P.map(p => p.pts), 1) * 1.08;
  const X = n => L + (Math.log10(n) - lx) / (hx - lx) * (W - L - Rr), Y = v => H - B - v / mx * (H - B - T), col = p => p.res.length === 1 ? chC[p.res[0]] : 'var(--accent)', rad = p => Math.min(16, 4 + Math.sqrt(p.hits.length) * 1.7);
  let b = chTicks(mx).map(v => `<line class="g" x1="${L}" x2="${W - Rr}" y1="${Y(v)}" y2="${Y(v)}"/>` + chT(L - 10, Y(v) + 4, v, 'end', 'm')).join('') + [5, 10, 20, 50, 100, 200, 500, 1000, 2000, 5000].filter(n => Math.log10(n) >= lx && Math.log10(n) <= hx).map(n => chT(X(n), H - B + 20, n.toLocaleString('en-US'), 'middle', 'm')).join('') + chT((L + W - Rr) / 2, H - 4, 'Number', 'middle', 'm');
  b += P.map(p => `<circle cx="${X(p.n).toFixed(1)}" cy="${Y(p.pts).toFixed(1)}" r="${rad(p).toFixed(1)}" fill="${col(p)}" class="ring pt" data-num="${p.n}"${chTip(`${p.t}\nFor ${p.res.map(chLab).join(', ')}\nStrength ${chF(p.pts)}, ${tmPlural(p.hits.length, 'source')}`)}/>`).join('');
  const put = []; for (const p of P.slice(0, 16)) { const t = p.kinds[0] === 'run' ? `${p.n}-game run` : `${p.n} ${CH_KIND[p.kinds[0]].replace(/^[A-Z](?=[a-z])/, c => c.toLowerCase())}`, w = t.length * 7.2, r = rad(p), x = X(p.n), y = Y(p.pts), right = x + r + 6 + w < W - Rr, bx = right ? x + r + 6 : x - r - 6 - w; if (put.some(q => bx < q.x + q.w + 4 && bx + w + 4 > q.x && Math.abs(q.y - y) < 16) || P.some(q => q !== p && Math.abs(Y(q.pts) - y) < rad(q) + 6 && X(q.n) + rad(q) > bx && X(q.n) - rad(q) < bx + w)) continue; put.push({ x: bx, y, w }); b += chT(right ? bx : bx + w, y + 4, t, right ? 'start' : 'end', 'b halo'); if (put.length > 9) break; }
  return chLegend(P.some(p => p.res.length > 1) ? '<span><i style="background:var(--accent)"></i>More than one result</span>' : '') + `<div class="ch-x">${chSvg(W, H, 'Every link by number and strength', b)}</div>` + chTable(['Link', 'Number', 'Strength', 'Sources'], P.map(p => [p.t, p.n, chF(p.pts), p.hits.length]));
}

/* 8. where the strongest codes land */
function chCodes(W) {
  const C = tmCodes().slice(0, 14), cols = R.ranked.flatMap(o => [...(R.outcomes[o].matches || [])].sort((a, b) => mPts(b) - mPts(a)).slice(0, R.outs.length > 2 ? 8 : 12).map(m => ({ o, m }))); if (!C.length) return '<p class="tm-note">No code stands behind more than one link here.</p>';
  const L = 250, cw = Math.max(34, (W - L - 10) / cols.length), rh = 34, T = 66, w = L + cw * cols.length + 10, H = T + C.length * rh + 6, cell = (c, x) => c.links.get(x.o + '|' + x.m.e.key + x.m.e.t)?.p || 0, mx = Math.max(...C.flatMap(c => cols.map(x => cell(c, x))), 1);
  const cut = s => { s = cap(s).replace(/ \([^()]*→[^()]*\)/, ''); return s.length > 36 ? null : s; }; // long span names take two lines
  let b = '', at = 0; for (const o of R.ranked) { const n = cols.filter(x => x.o === o).length; if (!n) continue; b += `<rect x="${L + at * cw + 2}" y="18" width="${n * cw - 4}" height="3" rx="1.5" fill="${chC[o]}"/>` + chT(L + at * cw + 2, 12, chLab(o), 'start', 'b'); at += n; }
  cols.forEach((x, i) => { b += chT(L + (i + .5) * cw, 40, x.m.e.n, 'middle', 'b') + chT(L + (i + .5) * cw, 55, { rec: 'rec', win: 'W', loss: 'L', draw: 'D', pts: 'pts', ot: 'OT', run: 'run' }[lmKinds1(x.m)[0]], 'middle', 'm'); });
  C.forEach((c, r) => { const y = T + r * rh, s = cut(c.key); b += `<line class="g" x1="0" x2="${w}" y1="${y}" y2="${y}"/>`;
    if (s) b += chT(L - 12, y + 21, s, 'end', 'b'); else { const q = cap(c.key).replace(/ \([^()]*→[^()]*\)/, '').split(' '), a = []; while (q.length && (a.join(' ') + q[0]).length < 36) a.push(q.shift()); b += chT(L - 12, y + 14, a.join(' '), 'end', 'b') + chT(L - 12, y + 28, q.join(' '), 'end', 'b'); }
    cols.forEach((x, i) => { const p = cell(c, x); if (p > 0) b += `<circle cx="${(L + (i + .5) * cw).toFixed(1)}" cy="${y + rh / 2}" r="${Math.max(2.5, Math.sqrt(p / mx) * 14).toFixed(1)}" fill="${chC[x.o]}"${chTip(`${cap(c.key)}\n${x.m.e.t}\nAdds ${chF(p)}`)}/>`; }); });
  return `<div class="ch-x">${chSvg(w, H, 'Strength the top codes add to the top links', b)}</div>` + chTable(['Code', ...R.outs.map(chLab)], C.map(c => [cap(c.key), ...R.outs.map(o => chF(c.by[o] || 0))]));
}

/* 9. what decides it: the match decoded again without one thing at a time */
const chTrials = new WeakMap(); // per decode: name -> trial
const chJobs = () => { const { src, rec } = tmGroups(); return [...src.map(([k, l]) => [k, l]), ...rec.map(([k, l]) => [k, l]), ...tmCodes().slice(0, 8).map(c => ['key:' + c.key, cap(c.key).replace(/ \([^()]*→[^()]*\)/, '')])]; };
function chDecides(W) {
  const J = chJobs(), M = chTrials.get(R) || new Map(), top = R.ranked[0], base = R.outcomes[top].proj, rows = J.filter(([k]) => M.get(k)?.outs).map(([k, l]) => ({ l, X: M.get(k), p: M.get(k).outcomes[top].proj })).sort((a, b) => a.p - b.p), done = J.filter(([k]) => M.has(k)).length;
  const L = Math.min(330, W * .36), Rr = 190, rh = 32, H = 30 + rows.length * rh + 26, vs = [base, ...rows.map(r => r.p)], lo = Math.max(0, Math.floor((Math.min(...vs) - .04) * 20) / 20), hi = Math.min(1, Math.ceil((Math.max(...vs) + .04) * 20) / 20), X = v => L + (v - lo) / (hi - lo) * (W - L - Rr);
  let b = ''; for (let v = lo; v <= hi + 1e-9; v += hi - lo > .5 ? .1 : .05) b += `<line class="g" x1="${X(v)}" x2="${X(v)}" y1="24" y2="${H - 24}"/>` + chT(X(v), H - 6, pc(v), 'middle', 'm');
  b += `<line class="ref" x1="${X(base)}" x2="${X(base)}" y1="20" y2="${H - 24}"/>` + chT(X(base), 13, `now ${pc(base)}`, 'middle', 'b');
  rows.forEach((r, i) => { const y = 30 + i * rh + rh / 2, t = r.X.outs.slice().sort((p, q) => r.X.outcomes[q].proj - r.X.outcomes[p].proj)[0], c = chC[t], say = r.X.lean ? (r.X.lean === R.lean ? 'same pick' : `pick: ${chLab(r.X.lean)}`) : R.lean ? 'becomes a Pass' : 'still a Pass', lbl = r.l.length > L / 7.2 ? r.l.replace(/^(.{20,}?) (?=since|before|after|until)/, '$1\n').split('\n') : [r.l];
    lbl.forEach((q, k) => { b += chT(L - 14, y + 4 + (k - (lbl.length - 1) / 2) * 14, q, 'end', 'b'); });
    b += `<line x1="${X(base)}" x2="${X(r.p)}" y1="${y}" y2="${y}" stroke="${c}" stroke-width="3" opacity=".55"/><circle cx="${X(r.p)}" cy="${y}" r="7" fill="${c}" class="ring"${chTip(`Without ${r.l}: ${chLab(top)} ${pc(r.p)}, was ${pc(base)}`)}/>` + chT(W - Rr + 16, y + 4, `${pc(r.p)}, ${say}`, 'start'); });
  return `<p class="tm-note" aria-live="polite">${done < J.length ? `Decoding again without each one: ${done} of ${J.length}` : `Share of ${chE(chLab(top))} when one thing is left out. The dot takes the colour of the result that leads then.`}</p><div class="ch-x">${rows.length ? chSvg(W, H, 'Share of the leading result with one source left out', b) : ''}</div>`;
}
function chRunTrials() {
  const gen = ++tmGen, r0 = R, M = chTrials.get(R) || new Map(); chTrials.set(R, M); const todo = chJobs().filter(([k]) => !M.has(k)); let drawn = 0;
  const step = () => {
    if (gen !== tmGen || R !== r0 || TM.view !== 'charts' || !$('lkMenu')?.open) return; const j = todo.shift(); if (!j) return;
    const { g, st } = tmTrial([j[0]]);
    analyzeAsync(g, st, true).then(X => M.set(j[0], X || {}), () => M.set(j[0], {})).then(() => { if (gen !== tmGen || TM.view !== 'charts') return; if (!todo.length || performance.now() - drawn > 1500) { drawn = performance.now(); const el = $('ch-decides')?.querySelector('.ch-in'); if (el) el.innerHTML = chDecides(chWidth()); } step(); });
  };
  step();
}

const CH_ALL = [
  ['flow', 'Flow', 'From sources to results', 'Each band is link strength. It starts at a source, passes the kind of record it lands on, and ends at the result it supports.', chFlow],
  ['build', 'Build-up', 'How each total grows', 'Links are added from the strongest down. The last step adds the bonus for one source on several numbers and for Peak links.', chBuild],
  ['chance', 'Chance', 'This match against random numbers', 'The engine swaps the records for random nearby numbers and scores them the same way. A result has to beat its own random totals.', chChance],
  ['share', 'Share', 'From the lead over chance to the percentages', 'The lead over chance is measured in usual spreads, turned into a weight, and the weights are split into 100%.', chShare],
  ['checks', 'Checks', 'The checks before a pick', 'The leading result becomes the pick only if it passes all of them.', chChecks],
  ['sources', 'Sources', 'Which side each source helps', 'Close bars mean the source says little about the winner.', chSources],
  ['map', 'Links', 'Every link in the match', 'Higher is stronger, bigger has more sources. Click a dot to open its number.', chMap],
  ['codes', 'Codes', 'Where the strongest codes land', 'Rows are codes, columns are each result’s top links. A bigger dot adds more. A long row is one code holding up many links.', chCodes],
  ['decides', 'What decides it', 'What the pick depends on', '', chDecides]];
const chWidth = () => Math.max(720, ($('ch-flow')?.clientWidth || 900));
let chRO = null, chW0 = 0;
function chDraw() { const w = chW0 = chWidth(); for (const [k, , , , f] of CH_ALL) { const el = $('ch-' + k)?.querySelector('.ch-in'); if (el) el.innerHTML = f(w); } }
function chView(el) {
  el.innerHTML = `<nav class="ch-nav pk-chips" aria-label="Charts">${CH_ALL.map(([k, l]) => `<button type="button" class="pk-chip" data-ch="${k}">${l}</button>`).join('')}</nav><div class="tm-scroll ch-sc"><div class="ch-wrap">
    <div class="ch-top">${R.ranked.map(o => `<div><i style="background:${chC[o]}"></i><strong>${pc(R.outcomes[o].proj)}</strong><span>${chE(chLab(o))}</span></div>`).join('')}<p>${R.lean ? `Pick: ${chE(chLab(R.lean))}` : 'Pass'}</p></div>
    ${CH_ALL.map(([k, , t, s]) => `<section id="ch-${k}" class="ch-s"><h3>${t}</h3>${s ? `<p class="tm-note">${s}</p>` : ''}<div class="ch-in"></div></section>`).join('')}</div></div><div class="ch-tip" hidden></div>`;
  chDraw(); chRunTrials();
  chRO?.disconnect(); let t = 0; chRO = new ResizeObserver(() => { clearTimeout(t); t = setTimeout(() => { if (TM.view === 'charts' && $('lkMenu')?.open && Math.abs(chWidth() - chW0) > 4) chDraw(); }, 120); }); chRO.observe(el.querySelector('.ch-wrap'));
  const tip = el.querySelector('.ch-tip'), sc = el.querySelector('.ch-sc'), hide = () => { tip.hidden = true; };
  sc.addEventListener('pointermove', e => { const m = e.target.closest('[data-tip]'); if (!m) return hide(); tip.textContent = m.dataset.tip; tip.hidden = false; const b = el.getBoundingClientRect(), w = tip.offsetWidth, h = tip.offsetHeight; tip.style.transform = `translate(${Math.max(8, Math.min(e.clientX - b.left + 16, b.width - w - 8))}px,${Math.max(8, Math.min(e.clientY - b.top + 16, b.height - h - 8))}px)`; });
  sc.addEventListener('pointerleave', hide); sc.addEventListener('scroll', hide, { passive: true });
}
const chGo = k => $('ch-' + k)?.scrollIntoView({ block: 'start', behavior: matchMedia('(prefers-reduced-motion:reduce)').matches ? 'auto' : 'smooth' });
