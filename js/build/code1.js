/* js/engine/ciphers.js */
/* ===== Gematria engine · Ciphers: letter values and phrase totals ===== */
const A = 'abcdefghijklmnopqrstuvwxyz';
const red = n => { while (n > 9) n = String(n).split('').reduce((s, d) => s + +d, 0); return n; };
const once = n => n > 9 ? String(n).split('').reduce((s, d) => s + +d, 0) : n;
const PR = [2,3,5,7,11,13,17,19,23,29,31,37,41,43,47,53,59,61,67,71,73,79,83,89,97,101];
const FIB = [1,1,2,3,5,8,13,21,34,55,89,144,233,233,144,89,55,34,21,13,8,5,3,2,1,1];
const JEW = [1,2,3,4,5,6,7,8,9,600,10,20,30,40,50,60,70,80,90,100,200,700,900,300,400,500];
const CIPHERS = {
  ord:  { name: 'English Ordinal', short: 'Ordinal', v: i => i + 1, on: true },
  red:  { name: 'Full Reduction', short: 'Reduction', v: i => red(i + 1), on: true },
  rev:  { name: 'Reverse Ordinal', short: 'Reverse', v: i => 26 - i, on: true },
  rred: { name: 'Reverse Full Reduction', short: 'Rev Reduction', v: i => red(26 - i), on: true },
  sred: { name: 'Single Reduction', short: 'Single Red.', v: i => once(i + 1), on: false },
  rsred:{ name: 'Reverse Single Reduction', short: 'Rev Single Red.', v: i => once(26 - i), on: false },
  jew:  { name: 'Latin (Jewish)', short: 'Latin', v: i => JEW[i], on: false },
  sat:  { name: 'Satanic', short: 'Satanic', v: i => i + 36, on: false },
  fib:  { name: 'Fibonacci', short: 'Fibonacci', v: i => FIB[i], on: false },
  rkv:  { name: 'Reduction KV Exception', short: 'KV Exc.', v: i => i === 10 ? 11 : i === 21 ? 22 : red(i + 1), on: false },
  rep:  { name: 'Reverse Reduction EP Exception', short: 'EP Exc.', v: i => i === 4 ? 22 : i === 15 ? 11 : red(26 - i), on: false },
  rsat: { name: 'Reverse Satanic', short: 'Rev Satanic', v: i => 61 - i, on: false },
  ext:  { name: 'English Extended', short: 'Extended', v: i => i < 9 ? i + 1 : i < 18 ? (i - 8) * 10 : (i - 17) * 100, on: false },
  chal: { name: 'Chaldean', short: 'Chaldean', v: i => [1,2,3,4,5,8,3,5,1,1,2,3,4,5,7,8,1,2,3,4,6,6,6,5,1,7][i], on: false },
  pri:  { name: 'Primes', short: 'Primes', v: i => PR[i], on: false },
  rpri: { name: 'Reverse Primes', short: 'Rev Primes', v: i => PR[25 - i], on: false },
  tri:  { name: 'Trigonal', short: 'Trigonal', v: i => (i + 1) * (i + 2) / 2, on: false },
  rtri: { name: 'Reverse Trigonal', short: 'Rev Trigonal', v: i => (26 - i) * (27 - i) / 2, on: false },
  sqr:  { name: 'Squares', short: 'Squares', v: i => (i + 1) ** 2, on: false },
  rsqr: { name: 'Reverse Squares', short: 'Rev Squares', v: i => (26 - i) ** 2, on: false },
  sum:  { name: 'Sumerian', short: 'Sumerian', v: i => (i + 1) * 6, on: false },
  rsum: { name: 'Reverse Sumerian', short: 'Rev Sumerian', v: i => (26 - i) * 6, on: false },
  // case-aware (the letter as written): Capitals Mixed A=1 a=2 B=3 b=4 ... ("Houston" = 223); Capitals Added a=1..z=26, A=27..Z=52
  capm: { name: 'Capitals Mixed', short: 'Caps Mixed', v: i => 2 * i + 2, vc: (i, up) => up ? 2 * i + 1 : 2 * i + 2, on: false },
  capa: { name: 'Capitals Added', short: 'Caps Added', v: i => i + 1, vc: (i, up) => up ? i + 27 : i + 1, on: false },
};
// numbers inside a phrase count at face value ("August 25th" -> +25), like Gematrinator
function gem(phrase, key) {
  const c = CIPHERS[key]; let s = 0;
  const f = fold(phrase), t = f.toLowerCase();
  for (const m of t.match(/\d+/g) || []) s += +m;
  if (c.vc) { for (const ch of f) { const i = A.indexOf(ch.toLowerCase()); if (i >= 0) s += c.vc(i, ch !== ch.toLowerCase()); } return s; }
  for (const ch of t) { const i = A.indexOf(ch); if (i >= 0) s += c.v(i); }
  return s;
}
function letters(phrase, key) {
  const c = CIPHERS[key];
  return [...fold(phrase)].map(ch => { const i = A.indexOf(ch.toLowerCase()); return i >= 0 ? [ch, c.vc ? c.vc(i, ch !== ch.toLowerCase()) : c.v(i)] : null; }).filter(Boolean);
}
;
/* js/engine/numbers.js */
/* ===== Gematria engine · Primes and composites, and links between numbers ===== */
/* --- primes & composites --- */
const LIM = 300000;
const sieve = new Uint8Array(LIM + 1); sieve[0] = sieve[1] = 1;
for (let i = 2; i * i <= LIM; i++) if (!sieve[i]) for (let j = i * i; j <= LIM; j += i) sieve[j] = 1;
const primes = [], comps = [], pIdx = new Int32Array(LIM + 1), cIdx = new Int32Array(LIM + 1);
for (let n = 2; n <= LIM; n++) { if (!sieve[n]) { primes.push(n); pIdx[n] = primes.length; } else { comps.push(n); cIdx[n] = comps.length; } }
const ord = n => { const s = ['th','st','nd','rd'], v = n % 100; return n + (s[(v - 20) % 10] || s[v] || s[0]); };
const isPrime = n => n >= 2 && n <= LIM && !sieve[n];
function links(n, opt) {
  const out = [];
  if (n >= 2 && n <= LIM) {
    if (!sieve[n]) out.push({ n: pIdx[n], t: `${n} is the ${ord(pIdx[n])} prime` });
    else if (opt.composites !== false) out.push({ n: cIdx[n], t: `${n} is the ${ord(cIdx[n])} composite` });
  }
  if (n >= 1 && n <= primes.length) out.push({ n: primes[n - 1], t: `the ${ord(n)} prime is ${primes[n - 1]}` });
  if (opt.composites !== false && n >= 1 && n <= comps.length) out.push({ n: comps[n - 1], t: `the ${ord(n)} composite is ${comps[n - 1]}` });
  if (opt.digitSum && n > 9) { const s = String(n).split('').reduce((a, d) => a + +d, 0); out.push({ n: s, t: `${n} digits sum to ${s}` }); }
  if (opt.dropZeros && /0/.test(String(n)) && n > 100) { const z = +String(n).replace(/0/g, ''); if (z) out.push({ n: z, t: `${n} without zeros is ${z}` }); }
  if (opt.figurate && n >= 1 && n <= 20000) {
    const F = [['triangular', k => k * (k + 1) / 2], ['square', k => k * k], ['star', k => 6 * k * (k - 1) + 1], ['pentagonal', k => k * (3 * k - 1) / 2]];
    for (const [nm, f] of F) {
      let k = 1; while (f(k) < n) k++; if (f(k) === n && k > 1) out.push({ n: k, t: `${n} is the ${ord(k)} ${nm} number` });
      if (n <= 300) out.push({ n: f(n), t: `the ${ord(n)} ${nm} number is ${f(n)}` });
    }
  }
  if (opt.perm && n >= 100 && n <= 9999) {
    const ds = String(n).split(''), seen = new Set();
    const go = (pre, rest) => { if (!rest.length) { if (pre[0] !== '0') seen.add(+pre.join('')); return; } rest.forEach((c, i) => go([...pre, c], rest.filter((_, j) => j !== i))); };
    go([], ds); seen.delete(n);
    for (const r of seen) out.push({ n: r, t: `${n} rearranged is ${r}` });
  }
  if (opt.mirror && n > 9) { const r = +String(n).split('').reverse().join(''); if (r !== n && r > 0) out.push({ n: r, t: `${n} reversed is ${r}` }); }
  return out.filter(l => l.n > 0 && l.n <= 50000);
}
;
/* js/engine/dates.js */
/* ===== Gematria engine · Dates: spans between two dates, anniversaries, date numerology ===== */
/* --- dates (all UTC, date-only) --- */
const DAY = 864e5;
const MONTHS = ['January','February','March','April','May','June','July','August','September','October','November','December'];
const WD = ['Sunday','Monday','Tuesday','Wednesday','Thursday','Friday','Saturday'];
const pd = s => { const [y, m, d] = String(s).split('-').map(Number); return (y && m && d) ? Date.UTC(y, m - 1, d) : NaN; };
const fmt = t => { const d = new Date(t); return `${WD[d.getUTCDay()].slice(0,3)} ${MONTHS[d.getUTCMonth()].slice(0,3)} ${d.getUTCDate()} ${d.getUTCFullYear()}`; };
const diff = (a, b) => Math.round((b - a) / DAY);
const dim = (y, m) => new Date(Date.UTC(y, m + 1, 0)).getUTCDate();
function addM(t, k) { const d = new Date(t); const y = d.getUTCFullYear(), m = d.getUTCMonth() + k; const yy = y + Math.floor(m / 12), mm = ((m % 12) + 12) % 12; return Date.UTC(yy, mm, Math.min(d.getUTCDate(), dim(yy, mm))); }
function md(a, b) { const A = new Date(a), B = new Date(b); let m = Math.max(0, (B.getUTCFullYear() - A.getUTCFullYear()) * 12 + B.getUTCMonth() - A.getUTCMonth()); while (m > 0 && addM(a, m) > b) m--; while (addM(a, m + 1) <= b) m++; return [m, diff(addM(a, m), b)]; }
function ymd(a, b) { const [m, d] = md(a, b); return [Math.floor(m / 12), m % 12, d]; }
function anniv(orig, game) { // last occurrence <= game, next > game
  const o = new Date(orig), g = new Date(game), y = g.getUTCFullYear();
  const at = yr => Date.UTC(yr, o.getUTCMonth(), Math.min(o.getUTCDate(), dim(yr, o.getUTCMonth())));
  let last = at(y); if (last > game) last = at(y - 1);
  let next = at(y); if (next <= game) next = at(y + 1);
  return { last, next, yearsLast: new Date(last).getUTCFullYear() - o.getUTCFullYear(), yearsNext: new Date(next).getUTCFullYear() - o.getUTCFullYear() };
}
// "count the end day" moves the end of the span one day on, once, for every form (days, weeks, months, years, lunar), like durations()
function spans(a, b, inclusive) { // a < b
  if (inclusive) b += DAY;
  const days = diff(a, b);
  const [m, d] = md(a, b), w = Math.floor(days / 7), wd = days % 7;
  const out = [{ n: days, t: `${days} days`, form: 'd' }];
  if (m > 0 && d > 0) out.push({ n: +(`${m}${d}`), t: `${m} month${m>1?'s':''}, ${d} day${d>1?'s':''}`, form: 'md' });
  if (m > 0 && d === 0) out.push({ n: m, t: `exactly ${m} months`, form: 'm' });
  if (w > 0 && wd > 0) out.push({ n: +(`${w}${wd}`), t: `${w} week${w>1?'s':''}, ${wd} day${wd>1?'s':''}`, form: 'wd' });
  if (w > 0 && wd === 0) out.push({ n: w, t: `exactly ${w} weeks`, form: 'w' });
  return out;
}
// longer spans: also years+days, years-months-days, exact lunar and sidereal months
function spansX(a, b, inclusive) {
  if (inclusive) b += DAY;
  const out = spans(a, b), days = diff(a, b), [m, d] = md(a, b), y = Math.floor(m / 12);
  const pl = (n, u) => `${n} ${u}${n === 1 ? '' : 's'}`;
  if (y > 0) {
    const yd = diff(addM(a, 12 * y), b);
    if (yd > 0) out.push({ n: +`${y}${yd}`, t: `${pl(y, 'year')}, ${pl(yd, 'day')}`, form: 'yd' });
    else out.push({ n: y, t: `exactly ${pl(y, 'year')}`, form: 'y' });
    if (m % 12 > 0 && d > 0) out.push({ n: +`${y}${m % 12}${d}`, t: `${pl(y, 'year')}, ${pl(m % 12, 'month')}, ${pl(d, 'day')}`, form: 'ymd' });
    const yw = Math.floor(yd / 7), ywd = yd % 7;
    if (yw > 0) out.push({ n: +`${y}${yw}${ywd || ''}`, t: `${pl(y, 'year')}, ${pl(yw, 'week')}${ywd ? ', ' + pl(ywd, 'day') : ''}`, form: 'ywd' });
  }
  // only exact counts: no "full months" / "full weeks" (those drop the leftover days).
  // Lunar and sidereal months are never a whole number of days, so they count only on the day nearest k months (off by under half a day)
  const lm = Math.round(days / 29.530588853); if (lm >= 1 && Math.abs(days - lm * 29.530588853) < 0.5) out.push({ n: lm, t: `exactly ${lm} lunar months`, form: 'lm' });
  // sidereal months only when the span is a whole number of them: the nearest day to k × 27.321661 days (off by under half a day)
  const sm = Math.round(days / 27.321661); if (sm >= 1 && Math.abs(days - sm * 27.321661) < 0.5) out.push({ n: sm, t: `exactly ${sm} sidereal months`, form: 'sm' });
  return out;
}
// span tiers: exact day counts and lunar cycles first, then exact weeks / years, weeks + days, then month counts
const SPAN_TIER = { d: 1.25, lm: 1.25, sm: 1.25, w: 0.9, wd: 0.9, y: 0.9, yd: 0.9, m: 0.75, md: 0.75, ymd: 0.75, ywd: 0.75 };
// event age: full extra weight within 90 days of the match, then fading to half (about 1.0 at 90 days, 0.68 after a further year)
const EV_NEAR = 90, evAge = days => days <= EV_NEAR ? 1.5 : 0.5 + 0.5 * Math.exp(-(days - EV_NEAR) / 365);
function dateNums(t) {
  const d = new Date(t), M = d.getUTCMonth() + 1, D = d.getUTCDate(), Y = d.getUTCFullYear(), cc = Math.floor(Y / 100), yy = Y % 100;
  const dg = x => [...String(x)].map(Number), sum = a => a.reduce((x, y) => x + y, 0), j = a => a.join('+');
  const mD = dg(M), dD = dg(D), yD = dg(Y), yyD = dg(String(yy).padStart(2, '0'));
  const prod = a => a.filter(x => x).reduce((p, x) => p * x, 1), day = doy(t), left = diy(t) - day;
  return [
    { n: M + D + cc + yy, t: `(${M}) + (${D}) + (${cc}) + (${yy})` },
    { n: M + D + sum(yD), t: `(${M}) + (${D}) + ${j(yD)}` },
    { n: sum(mD) + sum(dD) + sum(yD), t: `${j(mD)} + ${j(dD)} + ${j(yD)}` },
    { n: M + D + yy, t: `(${M}) + (${D}) + (${yy})` },
    { n: sum(mD) + sum(dD) + sum(yyD), t: `${j(mD)} + ${j(dD)} + ${j(yyD)}` },
    { n: day, t: `Day of year (${MONTHS[M - 1].slice(0, 3)}-${D})`, kind: 'doy' },
    { n: left, t: `Days left in year (${MONTHS[M - 1].slice(0, 3)}-${D})`, kind: 'doy' },
    { n: M + D, t: `(${M}) + (${D})` },
    { n: sum(mD) + sum(dD) + cc + yy, t: `${j(mD)} + ${j(dD)} + (${cc}) + (${yy})` },
    { n: M + D + sum(yyD), t: `(${M}) + (${D}) + ${j(yyD)}` },
    { n: sum(mD) + sum(dD) + yy, t: `${j(mD)} + ${j(dD)} + (${yy})` },
    { n: prod([...mD, ...dD, ...yD]), t: [...mD, ...dD, ...yD].filter(x => x).join(' × '), kind: 'prod' },
    { n: prod([...mD, ...dD, ...yyD]), t: [...mD, ...dD, ...yyD].filter(x => x).join(' × '), kind: 'prod' }
  ];
}
function props(n) {
  n = Math.floor(Math.abs(n)); const o = { n };
  if (n >= 2 && n <= LIM) { if (!sieve[n]) o.primeIdx = pIdx[n]; else o.compIdx = cIdx[n]; }
  o.nth = { 'Prime #': n >= 1 && n <= primes.length ? primes[n - 1] : null, 'Composite #': n >= 1 && n <= comps.length ? comps[n - 1] : null,
    'Triangular #': n * (n + 1) / 2, 'Square #': n * n, 'Tetrahedral #': n * (n + 1) * (n + 2) / 6, 'Star #': 6 * n * (n - 1) + 1, 'Pentagonal #': n * (3 * n - 1) / 2 };
  const inv = f => { for (let k = 1; ; k++) { const v = f(k); if (v === n) return k; if (v > n) return null; } };
  o.is = {};
  if (n >= 1) {
    o.is.Triangular = inv(k => k * (k + 1) / 2); o.is.Square = inv(k => k * k); o.is.Tetrahedral = inv(k => k * (k + 1) * (k + 2) / 6);
    o.is.Star = inv(k => 6 * k * (k - 1) + 1); o.is.Pentagonal = inv(k => k * (3 * k - 1) / 2);
    let a = 1, b = 1, i = 2; if (n === 1) o.is.Fibonacci = 1; else { while (b < n) { [a, b] = [b, a + b]; i++; } o.is.Fibonacci = b === n ? i : null; }
  }
  const f = []; let m = n; for (let p = 2; p * p <= m; p++) { let e = 0; while (m % p === 0) { m /= p; e++; } if (e) f.push([p, e]); } if (m > 1) f.push([m, 1]);
  o.factors = f;
  if (n >= 1 && n <= 1e8) { const dv = []; for (let k = 1; k * k <= n; k++) if (n % k === 0) { dv.push(k); if (k * k !== n) dv.push(n / k); } dv.sort((x, y) => x - y); o.divisors = dv; o.divSum = dv.reduce((x, y) => x + y, 0); }
  const s = String(n);
  o.from = { Octal: /^[0-7]+$/.test(s) ? parseInt(s, 8) : null, Duodecimal: parseInt(s, 12), Hexadecimal: parseInt(s, 16), Binary: /^[01]+$/.test(s) ? parseInt(s, 2) : null };
  o.to = { Octal: n.toString(8), Duodecimal: n.toString(12), Hexadecimal: n.toString(16), Binary: n.toString(2) };
  o.digitSum = [...s].reduce((x, c) => x + +c, 0); o.reversed = +[...s].reverse().join('');
  return o;
}
function durations(a, b, inclusive) {
  if (a > b) [a, b] = [b, a];
  const end = inclusive ? b + DAY : b, days = diff(a, end), [m, d] = md(a, end), y = Math.floor(m / 12), yd = diff(addM(a, 12 * y), end);
  return { days, y, yd, ym: m % 12, ymd: d, m, md: d, w: Math.floor(days / 7), wd: days % 7, end };
}
function breakdown(a, b, units, inclusive) {
  if (a > b) [a, b] = [b, a];
  const end = inclusive ? b + DAY : b; let cur = a; const out = {};
  if (units.y) { let k = 0; while (addM(a, 12 * (k + 1)) <= end) k++; out.y = k; cur = addM(a, 12 * k); }
  if (units.m) { let k = 0; while (addM(cur, k + 1) <= end) k++; out.m = k; cur = addM(cur, k); }
  let r = diff(cur, end);
  if (units.w) { out.w = Math.floor(r / 7); r %= 7; }
  if (units.d || (!units.y && !units.m && !units.w)) out.d = r; else if (r) out.rest = r;
  return out;
}
const doy = t => { const y = new Date(t).getUTCFullYear(); return diff(Date.UTC(y, 0, 1), t) + 1; };
const diy = t => { const y = new Date(t).getUTCFullYear(); return (y % 4 === 0 && y % 100 !== 0) || y % 400 === 0 ? 366 : 365; };
;
/* js/engine/sky.js */
/* ===== Gematria engine · Sun and Moon positions ===== */
/* --- Sun & Moon (tropical, low precision ~0.3°) --- */
const SIGNS = ['Aries','Taurus','Gemini','Cancer','Leo','Virgo','Libra','Scorpio','Sagittarius','Capricorn','Aquarius','Pisces'];
const rad = x => x * Math.PI / 180, norm = x => ((x % 360) + 360) % 360;
function sky(ms) {
  const jd = ms / DAY + 2440587.5, T = (jd - 2451545) / 36525, dd = jd - 2451545;
  const moon = norm(218.32 + 481267.881 * T + 6.29 * Math.sin(rad(135.0 + 477198.87 * T)) - 1.27 * Math.sin(rad(259.3 - 413335.36 * T))
    + 0.66 * Math.sin(rad(235.7 + 890534.22 * T)) + 0.21 * Math.sin(rad(269.9 + 954397.74 * T))
    - 0.19 * Math.sin(rad(357.5 + 35999.05 * T)) - 0.11 * Math.sin(rad(186.5 + 966404.03 * T)));
  const g = rad(357.528 + 0.9856003 * dd);
  const sun = norm(280.460 + 0.9856474 * dd + 1.915 * Math.sin(g) + 0.020 * Math.sin(2 * g));
  const near = x => Math.min(x % 30, 30 - (x % 30)) < 1.2;
  const el = norm(moon - sun), illum = Math.round((1 - Math.cos(rad(el))) / 2 * 100), age = Math.floor(el / 360 * 29.530588853);
  const PH = ['New Moon', 'Waxing Crescent', 'First Quarter', 'Waxing Gibbous', 'Full Moon', 'Waning Gibbous', 'Last Quarter', 'Waning Crescent'];
  const phase = PH[Math.floor(((el + 22.5) % 360) / 45)];
  return { moon: SIGNS[Math.floor(moon / 30)], moonNear: near(moon), sun: SIGNS[Math.floor(sun / 30)], sunNear: near(sun), phase, illum, age };
}
;
/* js/engine/categories.js */
/* ===== Gematria engine · Event groups and source categories ===== */
const EV_GROUPS = { soc: 'Secret societies', s911: '9/11 & WTC', pap: 'Papacy & Vatican', ecl: 'Eclipses', pi: 'Pi (3.14)', moon: 'Moon & space', trag: 'Tragedies', hist: 'History & culture', sport: 'Sports milestones', hol: 'Holidays', mine: 'My events' };
const CATS = {
  team: 'Team names & cities', name: 'Player & coach names', lib: 'Phrase library', datec: 'Weekday & date', sky: 'Moon & Sun',
  phrase: 'Match phrases', num: 'Date numerology', doy: 'Day of year & month', bday: 'Birthdays', ann: 'Key dates', venue: 'Venue (neutral site)',
  teamdate: 'Team result dates', drought: 'Since last goal', count: 'Game counts', age: 'Ages', jersey: 'Jersey numbers',
  custom: 'Custom numbers', chain: 'Span chains', echo: 'Echoes',
  ...Object.fromEntries(Object.entries(EV_GROUPS).map(([k, v]) => ['ev_' + k, 'Events: ' + v])),
  season: 'Season start & first game', club: 'Club history', pmile: 'Player milestones', kin: 'Birth ties', ahead: 'Next match'
};
;
/* js/engine/names.js */
/* ===== Gematria engine · Name forms and goalscorer phrases ===== */
/* --- name forms: full name, surname alone, short or long first name --- */
const NICK = [['alexander', 'alex'], ['alexandre', 'alex'], ['aleksandr', 'alex'], ['alessandro', 'alex'], ['andrew', 'andy'], ['anthony', 'tony'], ['benjamin', 'ben'], ['bradley', 'brad'],
  ['cameron', 'cam'], ['christopher', 'chris'], ['daniel', 'dan'], ['daniel', 'danny'], ['david', 'dave'], ['dominic', 'dom'], ['edward', 'eddie'], ['frederick', 'fred'], ['gabriel', 'gabe'],
  ['gregory', 'greg'], ['jacob', 'jake'], ['james', 'jamie'], ['james', 'jim'], ['jeffrey', 'jeff'], ['jonathan', 'jon'], ['joseph', 'joe'], ['joshua', 'josh'], ['kristopher', 'kris'],
  ['matthew', 'matt'], ['maximilian', 'max'], ['michael', 'mike'], ['mitchell', 'mitch'], ['nathan', 'nate'], ['nicholas', 'nick'], ['nicolas', 'nico'], ['patrick', 'pat'], ['peter', 'pete'],
  ['philip', 'phil'], ['raymond', 'ray'], ['richard', 'rick'], ['robert', 'rob'], ['robert', 'bobby'], ['samuel', 'sam'], ['stephen', 'steve'], ['steven', 'steve'], ['thomas', 'tom'],
  ['timothy', 'tim'], ['vincent', 'vince'], ['william', 'will'], ['william', 'bill'], ['zachary', 'zach']];
const PARTICLES = new Set(['van', 'von', 'de', 'da', 'di', 'del', 'della', 'der', 'den', 'le', 'la', 'dos', 'das', 'du', 'ter', 'ten', 'st', 'st.']);
const capW = w => w.charAt(0).toUpperCase() + w.slice(1);
function nameForms(name) {
  const full = String(name || '').trim().replace(/\s+/g, ' '); if (!full) return [];
  const out = [{ t: full, form: 'full' }], w = full.split(' ');
  while (w.length > 2 && /^(jr\.?|sr\.?|ii|iii|iv)$/i.test(w[w.length - 1])) w.pop();
  if (w.length >= 2) {
    let i = w.length - 1; while (i > 1 && PARTICLES.has(w[i - 1].toLowerCase())) i--;
    out.push({ t: w.slice(i).join(' '), form: 'surname' });
    const first = w[0].toLowerCase(), rest = w.slice(1).join(' ');
    const sh = NICK.filter(([l]) => l === first).map(([, x]) => x), lg = NICK.find(([, x]) => x === first);
    for (const x of sh) out.push({ t: `${capW(x)} ${rest}`, form: 'short' });
    if (lg) out.push({ t: `${capW(lg[0])} ${rest}`, form: 'long' });
  }
  const seen = new Set(); return out.filter(f => { const k = f.t.toLowerCase(); if (seen.has(k)) return false; seen.add(k); return true; });
}
const FORM_LABEL = { full: 'full name', surname: 'surname', short: 'short first name', long: 'long first name', goal: 'name + stat', alias: 'nickname' };
// goalscorer phrases for football: full name, surname and every nickname / full legal name, each with these endings
const GOAL_ENDS = ['Goal', 'Goalscorer', 'Goal Scorer', 'First Goalscorer', 'First Goal Scorer', 'Anytime Goalscorer', 'To Score', 'Scores', 'Scores First'];
const goalPhrases = (p, forms) => [...new Set([...forms.filter(f => f.form === 'full' || f.form === 'surname').map(f => f.t), ...String(p.aliases || '').split(',').map(x => x.trim()).filter(Boolean)])]
  .flatMap(b => GOAL_ENDS.map(e => `${b} ${e}`));

// the same first name in other languages (George = Jorge = Giorgio...): a player is also read under each (user's choice, 19 Dec 2026,
// after Gematrinator's "Jorge is Spanish for George"). Off with s.nameTrans === false.
const NAME_TR = [
  ['george', 'jorge', 'georg', 'giorgio', 'georges', 'yuri', 'jiri'], ['john', 'juan', 'jean', 'johann', 'johannes', 'giovanni', 'ivan', 'jan', 'sean', 'joao', 'hans'],
  ['james', 'diego', 'jaime', 'jacques', 'giacomo', 'jakob', 'iago'], ['jacob', 'jacobo', 'jakub', 'yakov'], ['michael', 'miguel', 'michel', 'michele', 'mikhail', 'mikael', 'mikkel', 'michal'],
  ['peter', 'pedro', 'pierre', 'pietro', 'pyotr', 'petr', 'piotr', 'pieter', 'per'], ['paul', 'pablo', 'paolo', 'pavel', 'pal', 'pau'], ['joseph', 'jose', 'giuseppe', 'josef', 'jozef', 'iosif'],
  ['matthew', 'mateo', 'matteo', 'mathieu', 'matthias', 'mattias', 'matvei', 'mateus', 'mateusz'], ['alexander', 'alejandro', 'alessandro', 'aleksandr', 'alexandre', 'aleksander', 'alexandr'],
  ['anthony', 'antonio', 'antoine', 'anton', 'antoni'], ['andrew', 'andres', 'andre', 'andrea', 'andrei', 'andrej', 'anders', 'andreas', 'andrzej'],
  ['nicholas', 'nicolas', 'nicola', 'nikolai', 'nikolaj', 'niklas', 'nicolai', 'nikola', 'mikolaj'], ['william', 'guillermo', 'guillaume', 'guglielmo', 'wilhelm', 'willem', 'vilhelm'],
  ['henry', 'enrique', 'henri', 'enrico', 'heinrich', 'henrik'], ['stephen', 'steven', 'esteban', 'stephane', 'stefano', 'stefan', 'stepan'], ['francis', 'francisco', 'francois', 'francesco', 'franz', 'frantisek', 'franciszek'],
  ['charles', 'carlos', 'carlo', 'karl', 'karel', 'carl'], ['thomas', 'tomas', 'tommaso', 'tomasz', 'tomas'], ['mark', 'marcos', 'marc', 'marco', 'marek', 'markus', 'marcus'],
  ['luke', 'lucas', 'luc', 'luca', 'lukas', 'lukasz'], ['leo', 'leon', 'leone'], ['martin', 'martino', 'marten'], ['robert', 'roberto', 'robin'], ['edward', 'eduardo', 'edouard', 'edoardo', 'eduard'],
  ['vincent', 'vicente', 'vincenzo', 'vincenz'], ['christopher', 'cristobal', 'christophe', 'cristoforo', 'christoph', 'krzysztof'], ['lawrence', 'lorenzo', 'laurent', 'lorenz', 'lars'],
  ['philip', 'felipe', 'philippe', 'filippo', 'philipp', 'filip'], ['daniel', 'daniele', 'danilo'], ['david', 'davide', 'dawid'], ['gabriel', 'gabriele'], ['samuel', 'samuele'], ['emmanuel', 'manuel', 'emanuele'],
  ['joshua', 'josue'], ['elijah', 'elias', 'ilya', 'elia'], ['benjamin', 'beniamino'], ['richard', 'ricardo', 'riccardo', 'richárd'], ['frederick', 'federico', 'frederic', 'friedrich', 'fredrik'],
  ['oliver', 'olivier', 'oliviero'], ['adrian', 'adriano', 'adrien'], ['victor', 'vittorio', 'viktor'], ['julian', 'julien', 'giuliano', 'julius'], ['dominic', 'domingo', 'dominique', 'domenico', 'dominik']];
function nameTrans(name) {
  const w = String(name || '').trim().split(/\s+/); if (w.length < 2) return [];
  const f = w[0].normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase(), rest = w.slice(1).join(' ');
  const grp = NAME_TR.find(g => g.includes(f)); if (!grp) return [];
  return [...new Set(grp.filter(x => x !== f))].map(x => ({ t: `${capW(x)} ${rest}`, form: 'trans' }));
}
;
/* js/engine/helpers.js */
/* ===== Gematria engine · Small shared helpers and constants ===== */
const has = v => v !== '' && v != null && !Number.isNaN(+v);
const word = stat => ({ goals: 'Goal', 'home runs': 'Home Run', touchdowns: 'Touchdown', points: 'Point' }[stat] || (stat ? stat.replace(/s$/, '').replace(/\b\w/g, c => c.toUpperCase()) : ''));
const SIGN_RULER = { Aries: 'Mars', Taurus: 'Venus', Gemini: 'Mercury', Cancer: 'Moon', Leo: 'Sun', Virgo: 'Mercury', Libra: 'Venus', Scorpio: 'Pluto', Sagittarius: 'Jupiter', Capricorn: 'Saturn', Aquarius: 'Uranus', Pisces: 'Neptune' };
const RULER = { Sunday: 'Sun', Monday: 'Moon', Tuesday: 'Mars', Wednesday: 'Mercury', Thursday: 'Jupiter', Friday: 'Venus', Saturday: 'Saturn' };
const md2 = t => { const d = new Date(t); return [d.getUTCMonth() + 1, d.getUTCDate()]; };
const BLN0 = Date.UTC(2000, 0, 6, 18, 14), SYN = 29.530588853, SID = 27.321661;
const DCALC_TOP = 1.5; // weight of the date calculator rows above "Days left in year" vs that row and the ones below
const bln = t => 953 + Math.floor((t - BLN0) / (SYN * DAY));
;
/* js/engine/analyze.js */
/* ===== Gematria engine · The match decode: sources, records, outcomes, scores and players ===== */
/* --- main analysis ---
   1. decode every word, date and number around the match (signals), then link them by prime/composite position
   2. list the record numbers each possible result would create
   3. cross-reference: score each record number by the signals that hit it, with convergence, web, team affinity and span-chain bonuses
   4. refill the records with random nearby numbers to get the chance level, then project each result
   5. do the same for scorelines and for goalscorers */
// a person is a coach or a player; files can say so, otherwise anyone with no playing stats is a coach
const PLAYER_KEYS = ['careerDebut', 'careerFirstGoal', 'cg', 'debut', 'signed', 'firstGoal', 'gpClub', 'gsClub', 'jersey', 'gs', 'ga', 'gsVs', 'gaVs', 'gsVenue', 'gaVenue', 'lastGoal', 'lastVs', 'lastHome', 'lastAway', 'lastOther', 'tallies', 'gpVs'];
const roleOf = p => p.role === 'coach' || p.role === 'player' ? p.role : PLAYER_KEYS.some(k => p[k] !== '' && p[k] != null) ? 'player' : 'coach';
// NHL: which teams played the day before this match (from their last win and last loss)
function playedYesterday(g) {
  const out = { home: false, away: false }; if (g?.sport !== 'nhl' || !/^\d{4}-\d\d-\d\d$/.test(g.date || '')) return out;
  const y = new Date(Date.parse(g.date + 'T00:00:00Z') - 864e5).toISOString().slice(0, 10);
  for (const sd of ['home', 'away']) out[sd] = g[sd]?.lastWin === y || g[sd]?.lastLoss === y;
  return out;
}
/* coach and arena links come after records, team names and points (user's choice, 23 Dec 2026): half weight, so a coach's name or an
   arena date hitting directly (1.5) stays below a team name two steps away (1.69); no bonus as an extra kind of source; listed last */
const LATE_W = 0.5, LATE_DATE = /\b(head coach|coach|manager)\b|\b(arena|stadium|centre|center|garden|park|field|place)\b.*\bopened\b/i;
/* THE USER'S ORDER OF LINKS, NHL and NBA (29 Dec 2026, chosen pair by pair; tools/link_order_test.js holds the answers): how much
   link h counts on record line e under result o. Sources: a count from the two teams' last meeting, any other last win or loss, a team
   name, the start of the season; theme phrases, today's date, events, coaches, arenas and cities are weak, except a phrase on an
   all-time number. Lines: a win-loss record or an all-time win or loss is worth more, points and overtime losses less. Win to win and loss to loss beat a crossed pair. */
const ORDERED = new Set(['nhl', 'nba']), STRONG_LINK = 1, ALL_TIME = /all-time/i, LOW_LINE = /^[po]$/; // points and overtime losses
function linkSource(h, e, g) {
  if (h.late) return 0.3;
  if (h.cat === 'teamdate') return !h.span ? 0.8 : / vs /.test(h.t) ? 2.4 : 1.4;
  if (h.cat === 'team') return [g.home?.city, g.away?.city].some(c => c && h.ph && h.ph.toLowerCase() === c.toLowerCase()) ? 0.4 : 1.3;
  if (h.cat === 'season') return 1.1;
  if (h.cat === 'club') return 0.8;
  return h.cat === 'lib' && ALL_TIME.test(e.t) && !LOW_LINE.test(e.key.split('|')[1]) ? 1.8 : 0.3;
}
function linkOrder(h, e, o, g) {
  const f = e.key.split('|')[1], last = h.cat === 'teamdate' && h.span ? /'s last (win|loss)\b/.exec(h.t)?.[1] : null;
  const same = last && !LOW_LINE.test(f) && h.owner === e.side && (last === 'win') === (o === e.side);
  return linkSource(h, e, g) * (LOW_LINE.test(f) ? 0.6 : /^c/.test(f) || ALL_TIME.test(e.t) ? 1.3 : 1) * (same ? 1.5 : 1);
}
function analyze(g, s) {
  const ordered = ORDERED.has(g.sport);
  const cips = Object.keys(CIPHERS).filter(k => s.ciphers[k]);
  const gt = pd(g.date);
  if (isNaN(gt)) return { error: 'Set a match date.' };
  const stat = s.stat || '', W1 = word(stat), w1 = W1.toLowerCase();
  const base = [], fams = new Map();
  let famId = 0;
  let curLate = false; // reading an arena or a coach date (coach and arena come after records, team names and points)
  let curPerson = null, curRole = null, curEw = 1; // curEw: age weight of the event being read (evAge)
  const add = (n, t, cat, owner = null, key = t, fam = null, form = null, meta = null) => {
    if (!Number.isInteger(n) || n < 1 || s.cats[cat] === false) return; // exact whole numbers only, nothing rounded
    const late = curLate || (!!curPerson && curRole === 'coach');
    if ((late && s.dropLate) || (s.dropKeys && s.dropKeys.includes(key))) return; // What if (tools menu): sources switched off for one trial
    const x = { n, t, cat, owner, key, fam, form, person: curPerson, role: curPerson ? curRole : null, ...(curEw !== 1 ? { ew: curEw } : {}), ...(late ? { late: true } : {}), ...(meta || {}) };
    base.push(x); if (fam != null) fams.get(fam).members.push(x);
  };
  const satOK = (k, v) => (k !== 'sat' && k !== 'rsat') || v >= (s.satMin ?? 300);
  const variants = p => { const out = [p]; if (/ and /i.test(p)) out.push(p.replace(/ and /gi, ' & ')); if (/&/.test(p)) out.push(p.replace(/\s*&\s*/g, ' and ')); return out; };
  const phrase = (p, cat, owner = null) => { p = String(p || '').trim(); if (!p) return; for (const v of variants(p)) for (const k of cips) if (satOK(k, gem(v, k))) add(gem(v, k), `"${v}" = ${gem(v, k)} (${CIPHERS[k].short})`, cat, owner, `"${v}"`, null, null, { ph: v, ck: k }); };
  // a span family: every form of one span (days, weeks+days, months+days...) so chains can be found
  const spanFam = (a, b, label, cat, owner, ext, meta = {}) => {
    const id = famId++; fams.set(id, { id, label, from: a, to: b, members: [], ...meta });
    const seenN = new Set(); for (const x of (ext ? spansX : spans)(a, b, s.inclusive)) { if (seenN.has(x.n)) continue; seenN.add(x.n); add(x.n, `${x.t} ${label}`, cat, owner, `${x.t} ${label}`, id, x.form, { ...meta, span: { from: a, to: b, read: x.t } }); }
  };
  const dateAsNum = (t, label, cat, owner) => { const [M, D] = md2(t); add(+`${M}${D}`, `${label} ${M}/${D} → ${M}${D}`, cat, owner); if (M !== D) add(+`${D}${M}`, `${label} ${D}/${M} → ${D}${M}`, cat, owner); };
  const teams = { home: g.home || {}, away: g.away || {} };
  const nameOf = side => teams[side].name || (side === 'home' ? 'Home' : 'Away');
  for (const side of ['home', 'away']) { const t = teams[side], ow = s.nameSwap ? (side === 'home' ? 'away' : 'home') : side; phrase(t.name, 'team', ow); for (const a of String(t.aliases || '').split(',')) phrase(a, 'team', ow); phrase(t.city, 'team', ow); } // nameSwap: each team's names credited to the other (Swap check)
  if (s.useLib) for (const p of s.library || []) phrase(p, 'lib');

  // the date itself
  const d = new Date(gt), wd = WD[d.getUTCDay()], mo = MONTHS[d.getUTCMonth()], dn = d.getUTCDate(), M = d.getUTCMonth() + 1;
  phrase(wd, 'datec'); phrase(`${mo} ${ord(dn)}`, 'datec'); phrase(`${mo} ${dn}`, 'datec');
  const ruler = RULER[wd]; phrase(ruler, 'datec'); for (const k of cips) if (satOK(k, gem(ruler, k))) add(gem(ruler, k), `${wd} is ruled by ${ruler}: "${ruler}" = ${gem(ruler, k)} (${CIPHERS[k].short})`, 'datec', null, `"${ruler}"`);
  dateAsNum(gt, 'match date', 'datec');
  let ms = gt; const tm = /^(\d{1,2}):(\d{2})$/.exec(g.time || '');
  if (tm) ms += (+tm[1] * 60 + +tm[2]) * 6e4 - (+g.tz || 0) * 36e5;
  const sk = sky(ms), moonSign = g.moonOverride || sk.moon;
  phrase(moonSign, 'sky'); phrase(sk.sun, 'sky'); phrase(sk.phase, 'sky');
  const mRuler = SIGN_RULER[moonSign]; if (mRuler) for (const k of cips) if (satOK(k, gem(mRuler, k))) add(gem(mRuler, k), `the Moon is in ${moonSign}, ruled by ${mRuler}: "${mRuler}" = ${gem(mRuler, k)} (${CIPHERS[k].short})`, 'sky', null, `"${mRuler}"`, null, null, { ph: mRuler, ck: k });
  // the Moon's % lit is shown with the sky info but never connected
  // the Moon's age is a fraction of days cut to a whole number, so like % lit it is shown but never connected
  add(bln(ms), `Brown Lunation #${bln(ms)}`, 'sky');
  (g.phrases || []).forEach((p, i) => { curLate = i === 0; phrase(p, 'phrase'); }); // the first phrase is the venue
  curLate = true;
  // a neutral-site venue (VENUES): its city, country and words, shared by both teams
  const VEN = (s.venueOn !== false && typeof VENUES !== 'undefined') ? VENUES[String((g.phrases || [])[0] || '').trim()] : null;
  if (VEN) for (const w of [VEN.city, VEN.country, ...(VEN.words || [])]) phrase(w, 'venue');
  curLate = false;
  const facts = new Map();
  const fact = (n, label) => { if (n >= 1 && !facts.has(n)) facts.set(n, label); };
  // date calculator rows: the five numerologies and the day of year (above "Days left in year") weigh DCALC_TOP, the rest 1
  dateNums(gt).forEach((x, i) => { if (x.kind !== 'doy') add(x.n, `${x.n} date numerology: ${x.t}`, 'num', null, undefined, null, null, { dw: i < 5 ? DCALC_TOP : 1 }); if (!x.kind && i < 5) fact(x.n, `date numerology ${x.n}`); });
  const dy = doy(gt), left = diy(gt) - dy;
  add(dy, `${ord(dy)} day of the year`, 'doy', null, undefined, null, null, { dw: DCALC_TOP }); add(left, `${left} days left in the year`, 'doy', null, undefined, null, null, { dw: 1 }); add(dn, `the ${ord(dn)} of the month`, 'doy', null, undefined, null, null, { dw: 1 });
  fact(dn, `the ${ord(dn)} of the month`); fact(dy, `day ${dy} of the year`); fact(left, `${left} days left in the year`);
  // the match-day numbers spelled out and decoded ("one hundred sixteen")
  for (const [n, l] of [...facts]) if (n >= 10 && n < 10000) { const w = numWords(n); for (const k of cips) { const v = gem(w, k); if (satOK(k, v)) add(v, `${l} in words: "${w}" = ${v} (${CIPHERS[k].short})`, 'num', null, `"${w}"`, null, null, { ph: w, ck: k, nw: true }); } }

  // people
  for (const p of g.people || []) {
    if (!p.name) continue;
    curPerson = p.name; curRole = roleOf(p);
    const ow = p.side === 'home' || p.side === 'away' ? p.side : null, opp = nameOf(p.side === 'home' ? 'away' : 'home');
    const forms = s.nameForms !== false ? nameForms(p.name) : [{ t: p.name, form: 'full' }];
    for (const f of forms) phrase(f.t, 'name', ow);
    for (const a of String(p.aliases || '').split(',')) phrase(a, 'name', ow);
    if (s.nameTrans !== false && curRole === 'player') for (const f of nameTrans(p.name)) phrase(f.t, 'name', ow); // George = Jorge
    if (W1 && (has(p.gs) || has(p.ga) || p.tallies)) { phrase(`${p.name} ${W1}`, 'name', ow); const sur = forms.find(f => f.form === 'surname'); if (sur) phrase(`${sur.t} ${W1}`, 'name', ow); }
    if (W1 === 'Goal' && s.goalPhrases !== false && curRole === 'player') for (const t of goalPhrases(p, forms)) if (!new RegExp(` ${W1}$`).test(t) || !(has(p.gs) || has(p.ga) || p.tallies)) phrase(t, 'name', ow);
    if (has(p.jersey)) add(+p.jersey, `${p.name} wears #${p.jersey}`, 'jersey', ow);
    if (has(p.gp)) add(+p.gp + 1, `${p.name}'s ${ord(+p.gp + 1)} game this season`, 'count', ow);
    if (has(p.cg) && curRole === 'player') add(+p.cg + 1, `${p.name}'s ${ord(+p.cg + 1)} career game`, 'count', ow);
    if (has(p.draft) && +p.draft >= 1 && curRole === 'player') add(+p.draft, `${p.name} was the ${ord(+p.draft)} pick in his draft`, 'pmile', ow, undefined, null, null, { pOnly: true });
    if (has(p.gpVs)) add(+p.gpVs + 1, `${p.name}'s ${ord(+p.gpVs + 1)} game vs ${opp}`, 'count', ow);
    if (has(p.gpClub)) add(+p.gpClub + 1, `${p.name}'s ${ord(+p.gpClub + 1)} game for ${nameOf(p.side === 'away' ? 'away' : 'home')}`, 'count', ow);
    // signing dates (p.signed) are kept in the data but never connected
    for (const [k, lab] of [['debut', 'club debut'], ['firstGoal', `first ${w1 || 'goal'} for the club`], ['careerDebut', 'first career game'], ['careerFirstGoal', `first career ${w1 || 'goal'}`]]) {
      const t = pd(p[k]); if (isNaN(t) || t >= gt) continue;
      const lbl = `${p.name}'s ${lab}`;
      spanFam(t, gt, `since ${lbl} (${fmt(t)} → ${fmt(gt)})`, 'pmile', ow, true);
      const an = anniv(t, gt);
      if (an.last === gt) add(an.yearsLast, `match is on the ${ord(an.yearsLast)} anniversary of ${p.name}'s ${lab}`, 'pmile', ow);
      else if (an.last !== t) spanFam(an.last, gt, `after the anniversary of ${p.name}'s ${lab} (${fmt(an.last)} → ${fmt(gt)})`, 'pmile', ow, false);
      spanFam(gt, an.next, `before the anniversary of ${p.name}'s ${lab} (${fmt(gt)} → ${fmt(an.next)})`, 'pmile', ow, false);
    }
    const bt = pd(p.born);
    if (!isNaN(bt) && bt < gt) {
      const an = anniv(bt, gt);
      add(an.yearsLast, `${p.name} is ${an.yearsLast} years old`, 'age', ow);
      if (an.last === gt) add(an.yearsLast, `match is on ${p.name}'s ${ord(an.yearsLast)} birthday`, 'bday', ow);
      else spanFam(an.last, gt, `after ${p.name}'s birthday (${fmt(an.last)} → ${fmt(gt)})`, 'bday', ow, false);
      spanFam(gt, an.next, `before ${p.name}'s birthday (${fmt(gt)} → ${fmt(an.next)})`, 'bday', ow, false);
      dateAsNum(bt, `${p.name} born`, 'bday', ow);
      spanFam(bt, gt, `since ${p.name} was born (${fmt(bt)} → ${fmt(gt)})`, 'bday', ow, true);
      { const by = new Date(bt).getUTCFullYear(), bd = doy(bt); add(by, `${p.name} was born in ${by}`, 'bday', ow); add(bd, `${p.name} was born on day ${bd} of the year`, 'bday', ow); add(diy(bt) - bd, `${p.name} was born with ${diy(bt) - bd} days left in the year`, 'bday', ow); }
    }
    // birth ties (user's choice, 19 Dec 2026, Gematrinator-style): a player's birth against his own coach's and every
    // person born in the event library ("Pope Francis born"), in every unit; and being born on one of their birthdays. Player decode only.
    // Never against another player's birthday (user's choice, 27 Dec 2026).
    if (s.birthLinks !== false && curRole === 'player' && !isNaN(bt)) {
      const P = { pOnly: true }, ties = [];
      for (const q of g.people || []) {
        if (q === p || !q.name || q.side !== p.side) continue; const qt = pd(q.born); if (isNaN(qt)) continue;
        if (roleOf(q) === 'coach') ties.push([qt, `coach ${q.name}`, true]);
      }
      if (s.useEvents !== false) for (const e of s.events || []) { const m = /^(.*?)\s+born$/i.exec(String(e.name || '').trim()); const et = pd(e.date); if (m && !isNaN(et) && (s.evGroups || {})[e.group] !== false) ties.push([et, m[1], true]); }
      for (const [qt, who, ext] of ties) {
        if (qt === bt) continue;
        const [a, b] = qt < bt ? [qt, bt] : [bt, qt], rel = qt < bt ? `after ${who}` : `before ${who}`;
        spanFam(a, b, `${p.name} was born ${rel} (${fmt(qt)} / ${fmt(bt)})`, 'kin', ow, ext, P);
        const ad = new Date(a), bd2 = new Date(b);
        if (ad.getUTCMonth() === bd2.getUTCMonth() && ad.getUTCDate() === bd2.getUTCDate()) { const yrs = bd2.getUTCFullYear() - ad.getUTCFullYear(); add(yrs, qt < bt ? `${p.name} was born on ${who}'s ${ord(yrs)} birthday` : `${who} was born on ${p.name}'s ${ord(yrs)} birthday`, 'kin', ow, undefined, null, null, P); }
      }
    }
    const goalDates = [];
    if (p.lastGoal) goalDates.push([p.lastGoal, `${p.name}'s last ${w1 || 'goal'}`]);
    if (p.lastVs) goalDates.push([p.lastVs, `${p.name}'s last ${w1 || 'goal'} vs ${opp}`]);
    if (p.lastHome) goalDates.push([p.lastHome, `${p.name}'s last ${w1 || 'goal'} at home`]);
    if (p.lastAway) goalDates.push([p.lastAway, `${p.name}'s last ${w1 || 'goal'} away`]);
    for (const part of String(p.lastOther || '').split(',')) { const m = /^(.*?)\s*(\d{4}-\d{2}-\d{2})\s*$/.exec(part.trim()); if (m) goalDates.push([m[2], `${p.name}'s last ${w1 || 'goal'} ${m[1] || ''}`.trim()]); }
    for (const [ds, lab] of goalDates) { const t = pd(ds); if (!isNaN(t) && t < gt) spanFam(t, gt, `since ${lab} (${fmt(t)} → ${fmt(gt)})`, 'drought', ow, true); }
    curPerson = null; curRole = null;
  }
  // team result dates
  const TD = [['lastWin', 'last win'], ['lastLoss', 'last loss'], ['lastDraw', 'last draw'], ['lastWinVenue', 'last win {ven}'], ['lastLossVenue', 'last loss {ven}'], ['lastDrawVenue', 'last draw {ven}'],
    ['lastWinVs', 'last win vs {opp}'], ['lastLossVs', 'last loss vs {opp}'], ['lastDrawVs', 'last draw vs {opp}'], ['lastWinVsVenue', 'last win vs {opp} {ven}'], ['lastLossVsVenue', 'last loss vs {opp} {ven}']];
  for (const side of ['home', 'away']) for (const [k, lab] of TD) {
    const t = pd(teams[side][k]); if (isNaN(t) || t >= gt) continue;
    const l = lab.replace('{opp}', nameOf(side === 'home' ? 'away' : 'home')).replace('{ven}', side === 'home' ? 'at home' : 'on the road');
    dateAsNum(t, `${nameOf(side)}'s ${l}`, 'teamdate', side);
    spanFam(t, gt, `since ${nameOf(side)}'s ${l} (${fmt(t)} → ${fmt(gt)})`, 'teamdate', side, true);
  }
  // key dates and the event library
  const dated = [...(g.keyDates || []).filter(k => k.label).map(k => ({ name: k.label, date: k.date, cat: 'ann' })), ...(s.events || []).map(e => ({ name: e.name, date: e.date, cat: 'ev_' + (e.group || 'mine'), annual: e.annual })), ...((VEN && VEN.dates) || []).map(x => ({ name: x.label, date: x.date, cat: 'venue' }))];
  for (const e of dated) {
    const et = pd(e.date); if (isNaN(et)) continue; curLate = e.cat === 'venue' || (e.cat === 'ann' && LATE_DATE.test(e.name));
    // Events library: near events weigh more, old ones less; a match exactly on the anniversary keeps the top weight
    if (s.evDecay !== false && e.cat.startsWith('ev_')) {
      const an = anniv(et, gt), on = an.last === gt && (e.annual || an.yearsLast >= 1);
      curEw = on ? 1.5 : evAge(e.annual ? Math.min(diff(an.last, gt), diff(gt, an.next)) : Math.abs(diff(et, gt)));
    }
    if (!e.annual) {
      if (et < gt) spanFam(et, gt, `since ${e.name} (${fmt(et)} → ${fmt(gt)})`, e.cat, null, true);
      else if (et > gt) spanFam(gt, et, `before ${e.name} (${fmt(gt)} → ${fmt(et)})`, e.cat, null, true);
      if (et >= Date.UTC(1923, 0, 17)) add(bln(et), `${e.name} fell in Brown Lunation #${bln(et)}`, e.cat);
    }
    if (et < gt || e.annual) {
      const an = anniv(et, gt);
      if (an.last === gt) add(e.annual ? dn : an.yearsLast, e.annual ? `match is on ${e.name}` : `match is on the ${ord(an.yearsLast)} anniversary of ${e.name}`, e.cat, null, undefined, null, null, e.annual ? null : { span: { from: et, to: gt, read: `${an.yearsLast} years` } });
      else if (e.annual || an.last !== et) spanFam(an.last, gt, `after ${e.annual ? '' : 'the anniversary of '}${e.name} (${fmt(an.last)} → ${fmt(gt)})`, e.cat, null, false);
      spanFam(gt, an.next, `before ${e.annual ? '' : `the ${ord(an.yearsNext)} anniversary of `}${e.name} (${fmt(gt)} → ${fmt(an.next)})`, e.cat, null, false);
    }
    const eDoy = doy(et), eLeft = diy(et) - eDoy;
    add(eDoy, `${e.name} fell on day ${eDoy} of the year`, e.cat); add(eLeft, `${e.name} fell with ${eLeft} days left in the year`, e.cat);
    dateAsNum(et, e.name, e.cat);
    if (!e.annual) add(new Date(et).getUTCFullYear(), `${e.name} in ${new Date(et).getUTCFullYear()}`, e.cat);
    curEw = 1; curLate = false;
  }
  // club history: founded, stadium, trophies and other club dates (from the Clubs library)
  const clubDate = (label, ds, cat, owner, person) => {
    const v = String(ds || '').trim(); if (!v) return;
    if (/^\d{4}$/.test(v)) { const age = d.getUTCFullYear() - +v; if (age >= 1) add(age, `${label} ${v}: ${age} years`, cat, owner); return; }
    const et = pd(v); if (isNaN(et) || et >= gt) return;
    spanFam(et, gt, `since ${label} (${fmt(et)} → ${fmt(gt)})`, cat, owner, true);
    const an = anniv(et, gt);
    if (an.last === gt) add(an.yearsLast, `match is on the ${ord(an.yearsLast)} anniversary of ${label}`, cat, owner);
    else if (an.last !== et) spanFam(an.last, gt, `after the anniversary of ${label} (${fmt(an.last)} → ${fmt(gt)})`, cat, owner, false);
    spanFam(gt, an.next, `before the ${ord(an.yearsNext)} anniversary of ${label} (${fmt(gt)} → ${fmt(an.next)})`, cat, owner, false);
    if (an.yearsLast >= 1) add(an.yearsLast, `${an.yearsLast} years since ${label}`, cat, owner);
    dateAsNum(et, label, cat, owner);
  };
  if (s.clubsOn !== false) for (const side of ['home', 'away']) {
    const c = (s.clubs || {})[teams[side].name]; if (!c) continue; const nm0 = nameOf(side);
    curLate = true; if (c.stadium) phrase(c.stadium, 'club', side); curLate = false;
    clubDate(`${nm0} founded`, c.founded, 'club', side);
    { const fy = +String(c.founded || '').slice(0, 4); if (fy > 1000) add(fy, `${nm0} founded in ${fy}`, 'club', side); }
    curLate = true; if (c.stadium) clubDate(`${c.stadium} opened`, c.opened, 'club', side);
    for (const x of c.dates || []) if (x.label) { curLate = LATE_DATE.test(x.label); clubDate(x.label, x.date, 'club', side); }
    curLate = false;
  }
  // franchise founding (TEAM_FOUNDED, exact days only): for the player decode only (user's choice, 18 Dec 2026), never the team pick
  if (s.playerWide !== false && typeof TEAM_FOUNDED !== 'undefined') for (const side of ['home', 'away']) {
    const f = TEAM_FOUNDED[teams[side].name]; if (!f || /^\d{4}-\d{2}-\d{2}$/.test(String(((s.clubs || {})[teams[side].name] || {}).founded || ''))) continue; // a club entry with an exact day already covers it
    const et = pd(f[0]); if (isNaN(et) || et >= gt) continue; const P = { pOnly: true }, an = anniv(et, gt);
    spanFam(et, gt, `since ${f[1]} (${fmt(et)} → ${fmt(gt)})`, 'club', side, true, P);
    if (an.last === gt) add(an.yearsLast, `match is on the ${ord(an.yearsLast)} anniversary of ${f[1]}`, 'club', side, undefined, null, null, P);
    else if (an.last !== et) spanFam(an.last, gt, `after the anniversary of ${f[1]} (${fmt(an.last)} → ${fmt(gt)})`, 'club', side, false, P);
    spanFam(gt, an.next, `before the ${ord(an.yearsNext)} anniversary of ${f[1]} (${fmt(gt)} → ${fmt(an.next)})`, 'club', side, false, P);
  }
  // season start for this league, and each team's first game of the season
  const ssT = (s.seasonStarts || []).map(pd).filter(t => !isNaN(t) && t <= gt && gt - t < 330 * DAY).sort((a, b) => b - a)[0];
  if (ssT != null) { if (ssT === gt) add(1, 'match is on the opening day of the season', 'season'); else spanFam(ssT, gt, `since the season started (${fmt(ssT)} → ${fmt(gt)})`, 'season', null, true); }
  for (const side of ['home', 'away']) { const t = pd(teams[side].firstGame); if (!isNaN(t) && t < gt && gt - t < 330 * DAY) spanFam(t, gt, `since ${nameOf(side)}'s first game of the season (${fmt(t)} → ${fmt(gt)})`, 'season', side, true); }
  // next match (look-ahead): today's new records are checked against the next game's date and opponent, like any other source
  for (const side of ['home', 'away']) {
    const nx = teams[side].next || {}, nt = pd(nx.date); if (isNaN(nt) || nt <= gt) continue;
    const lab = `${nameOf(side)}'s next match${nx.opp ? ` vs ${nx.opp}` : ''} (${fmt(nt)})`, opp = String(nx.opp || '').trim();
    if (opp) for (const k of cips) { const v = gem(opp, k); if (satOK(k, v)) add(v, `next opponent "${opp}" = ${v} (${CIPHERS[k].short})`, 'ahead', side, `"${opp}"`, null, null, { ph: opp, ck: k }); }
    dateNums(nt).forEach(x => add(x.n, `${lab}: ${x.kind === 'doy' ? lc1(x.t) : `date numerology ${x.t}`}`, 'ahead', side));
    dateAsNum(nt, lab, 'ahead', side);
    spanFam(gt, nt, `until ${lab}`, 'ahead', side, false);
  }
  for (const c of g.numbers || []) if (c.label && has(c.value) && !/ (division|conference) position$/i.test(c.label)) /* the user's rule: conference and division places are not a source */ add(+c.value, `${c.label} = ${c.value}`, 'custom');

  // which span forms are forced by the calendar (e.g. days since the last day of last month = today's date)
  const forced = (f, x) => {
    if (x.form !== 'd' || f.to !== gt) return false;
    const fd = new Date(f.from), lastOfPrev = Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), 0);
    if (s.inclusive) return (fd.getUTCDate() === 1 && fd.getUTCMonth() === d.getUTCMonth() && fd.getUTCFullYear() === d.getUTCFullYear() && x.n === dn) || (f.from === Date.UTC(d.getUTCFullYear(), 0, 1) && x.n === dy);
    return (f.from === lastOfPrev && x.n === dn) || (fd.getUTCMonth() === 11 && fd.getUTCDate() === 31 && fd.getUTCFullYear() === d.getUTCFullYear() - 1 && x.n === dy);
  };
  const PRIMARY = new Set(['d', 'md', 'wd', 'w', 'm', 'yd', 'ymd']);
  // chain partner: another form of the same span that lands on a date fact
  const chainOf = h => {
    if (h.fam == null || s.chains === false || s.cats.chain === false) return null;
    const f = fams.get(h.fam);
    for (const x of f.members) if (x !== h && x.n !== h.n && PRIMARY.has(x.form) && facts.has(x.n) && !forced(f, x)) return { x, fact: facts.get(x.n) };
    return null;
  };

  // link expansion
  const sig = base.map(b => ({ ...b, hop: 0, chain: [] }));
  let frontier = sig.slice();
  for (let h = 1; h <= s.hops; h++) {
    const next = [];
    for (const x of frontier) for (const l of links(x.n, s)) next.push({ ...x, n: l.n, hop: h, chain: [...x.chain, l.t] });
    for (const x of next) sig.push(x); frontier = next; // a loop, not push(...next): big hop lists overflow the stack in the worker
  }
  // prime chains: 127 is the 31st prime, 31 is the 11th prime, 11 is the 5th prime... every step is checked like any other number
  const pcRaw = [];
  if (s.primeChain !== false && s.hops >= 1) {
    const seenPC = new Set();
    for (const b of base) {
      if (b.n <= 10 || !isPrime(b.n) || seenPC.has(b.key + '|' + b.n)) continue; seenPC.add(b.key + '|' + b.n);
      const steps = []; let n = b.n, chain = [];
      while (isPrime(n) && steps.length < 6) {
        const k = pIdx[n]; if (k < (s.minNum ?? 8)) break; const t = `${n} is the ${ord(k)} prime`; chain = [...chain, t]; steps.push({ n: k, t });
        if (steps.length >= 2 && !(s.hops >= 2 && steps.length === 2)) sig.push({ ...b, n: k, hop: 2, chain, pchain: true });
        n = k;
      }
      pcRaw.push({ src: b, steps });
    }
  }
  const byNum = new Map();
  for (const x of sig) { if (!byNum.has(x.n)) byNum.set(x.n, []); byNum.get(x.n).push(x); }

  const LK = Math.min(1, Math.max(0.25, s.linkWeight ?? 0.75)), W = [3, 3 * LK, 3 * LK * LK], lw = s.learned || {};
  // sources strong enough that a one-link connection from them is shown as a key decode
  const STRONG = new Set(['team', 'datec', 'num', 'doy', 'teamdate', 'season', 'club', 'phrase', 'ann', 'venue']);
  const lwOf = c => s.learn && !ordered ? (lw[c] ?? 1) : 1;
  // date calculator rows (num/doy with dw) share one learned factor, so the top rows always outweigh "Days left in year" and below
  const lwDate = (lwOf('num') + lwOf('doy')) / 2, srcW = h => h.dw ? h.dw * lwDate : lwOf(h.cat);
  const teamSource = h => !h.nw && !h.pOnly && (!h.person || (h.role === 'coach' ? s.teamUsesCoaches !== false : s.teamUsesPlayers === true));
  /* rarity: how crowded the numbers around n are with this match's own direct sources. 1 at 100; crowded two-digit numbers go
     down to 0.6, thin three- and four-digit ones up to 1.6. Read from the 15 numbers around n, not from n itself, so a number
     where many sources meet is not punished for it. */
  const rarC = new Map(), crowd = n => { let c = 0, k = 0; for (let q = Math.max(1, n - 7); q <= n + 7; q++) { k++; c += new Set((byNum.get(q) || []).filter(h => h.hop === 0 && teamSource(h)).map(h => h.t)).size; } return c / k; };
  const crowd100 = crowd(100);
  const rar = n => { if (ordered || s.rarity === false || !crowd100) return 1; if (!rarC.has(n)) { const c = crowd(n); rarC.set(n, c ? Math.min(1.6, Math.max(0.6, (crowd100 / c) ** 0.3)) : 1.6); } return rarC.get(n); };
  /* THE WEIGHT OF ONE LINK (results and scores):
     step (direct 3, then x linkWeight per step) x rule record (Track record) x event age x span tier x rarity of the number.
     plain = the player decode: step and date rows only, as before */
  const makeScore = (filter, plain) => { const cache = new Map(); return function scoreNum(n) {
    if (cache.has(n)) return cache.get(n);
    const hits = (byNum.get(n) || []).filter(h => !filter || filter(h)), direct = new Set(hits.filter(h => h.hop === 0).map(h => h.t)), seen = new Set();
    const out = { pts: 0, raw: {}, hits: [] };
    for (const h of hits.slice().sort((a, b) => a.hop - b.hop)) {
      if (h.hop > 0 && direct.has(h.t)) continue;
      const key = h.t + '|' + h.hop; if (seen.has(key)) continue; seen.add(key);
      const wt = plain ? W[h.hop] * (h.dw || 1) : W[h.hop] * srcW(h) * (h.ew || 1) * (s.spanTiers !== false && h.fam != null ? SPAN_TIER[h.form] || 1 : 1) * rar(n) * (s.lateCA !== false && h.late ? LATE_W : 1), ch = chainOf(h);
      const cw = ch ? 1.5 * (plain ? 1 : lwOf('chain') * (s.lateCA !== false && h.late ? LATE_W : 1)) : 0;
      out.pts += wt; out.raw[h.cat] = (out.raw[h.cat] || 0) + W[h.hop];
      if (ch) { out.pts += cw; out.raw.chain = (out.raw.chain || 0) + 1.5; }
      out.hits.push({ ...h, wt, cw, chainWith: ch });
    }
    if (!plain && s.lateCA !== false) out.hits.sort((a, b) => !!a.late - !!b.late);
    cache.set(n, out); return out;
  }; };
  const scoreNum = makeScore(teamSource);
  const chance = n => { let t = 0, c = 0; for (let k = Math.max(1, n - 15); k <= n + 15; k++) { if (k === n) continue; c++; t += scoreNum(k).pts; } return c ? t / c : 0; };

  // jersey numbers checked against the match date (directly or one prime/composite step) and the player's own record
  const dayWords = new Map();
  for (const w of [wd, ruler, moonSign, sk.sun, SIGN_RULER[moonSign]].filter(Boolean)) for (const k of cips) { const v = gem(w, k); if (satOK(k, v) && !dayWords.has(v)) dayWords.set(v, `"${w}" = ${v} (${CIPHERS[k].short})`); }
  const dayFact = n => facts.get(n) || dayWords.get(n) || null;
  const jerseys = [];
  for (const p of g.people || []) {
    if (!p.name || !has(p.jersey) || s.cats.jersey === false) continue;
    const j = +p.jersey, found = [];
    for (const b of base) if (b.person === p.name && b.fam != null && b.n === j && PRIMARY.has(b.form) && !found.some(x => x.includes(b.t))) found.push(`#${j} = ${b.t}`);
    { const os = p.side === 'away' ? 'home' : 'away', ot = teams[os] || {}; for (const w of [ot.name, ...String(ot.aliases || '').split(',')].map(x => String(x || '').trim()).filter(Boolean)) for (const k of cips) if (gem(w, k) === j) found.push(`#${j} = opponent "${w}" = ${j} (${CIPHERS[k].short})`); }
    if (dayFact(j)) found.push(`#${j} matches ${dayFact(j)}`);
    for (const l of links(j, { composites: s.composites })) if (dayFact(l.n)) found.push(`${l.t}, which matches ${dayFact(l.n)}`);
    for (const r of g.records || []) if (r.who && r.who.trim().toLowerCase() === p.name.trim().toLowerCase() && has(r.w) && has(r.l) && +`${r.w}${r.l}` === j) found.push(`#${j} matches his ${r.split || ''} record ${r.w}-${r.l}`.replace('  ', ' '));
    if (found.length) jerseys.push({ name: p.name, side: p.side, jersey: j, why: found.slice(0, 3) });
  }

  // outcomes
  const outs = s.draws ? ['home', 'draw', 'away'] : ['home', 'away'];
  const label = o => o === 'draw' ? 'Draw' : `${nameOf(o)} win`;
  const ents = {};
  for (const o of outs) {
    const L = [];
    (g.records || []).forEach((r, i) => {
      if (r.side !== 'home' && r.side !== 'away') return;
      const who = `${r.who || nameOf(r.side)}${r.split ? ` (${r.split})` : ''}`;
      const res = o === r.side ? 'W' : o === 'draw' ? 'D' : 'L';
      const w = +r.w, dd = +r.d, l = +r.l, ot = +r.o, ti = +r.t;
      const push = (f, n, t, alt = 1) => L.push({ key: `${i}|${f}|${n}`, n, t: `${who} ${t}`, alt, side: r.side });
      const useO = s.otl && has(r.o);
      if (has(r.w)) res === 'W' ? push('w', w + 1, `can improve to ${w + 1} wins`) : push('w', w, `can stay on ${w} wins`);
      if (s.draws && has(r.d)) res === 'D' ? push('d', dd + 1, `can reach ${dd + 1} draws`) : push('d', dd, `can stay on ${dd} draws`);
      if (has(r.l)) res === 'L' ? push('l', l + 1, `can drop to ${l + 1} losses`) : push('l', l, `can stay on ${l} losses`);
      if (useO) res === 'L' ? push('o', ot + 1, `can reach ${ot + 1} OT losses (if it goes to overtime)`, 0.5) : push('o', ot, `can stay on ${ot} OT losses`);
      const h2h = /\bvs\b|all-time|h2h|head/i.test(r.split || '');
      const pts0 = has(r.pts) ? +r.pts : (!h2h && s.ptsWin && has(r.w) && (!s.draws || has(r.d)) ? s.ptsWin * w + (s.draws ? s.ptsDraw * dd : 0) + (useO ? (s.ptsOtl || 0) * ot : 0) + (has(r.t) ? (s.ptsTie || 0) * ti : 0) : null);
      if (pts0 != null && !r.noPts && (s.ptsWin || has(r.pts))) {
        const pw = s.ptsWin || 2, pdw = s.ptsDraw || 1;
        const p = pts0 + (res === 'W' ? pw : res === 'D' ? pdw : 0);
        push('p', p, res === 'L' ? `can stay on ${p} points` : `can move to ${p} points`);
        if (res === 'L' && s.otl && s.ptsOtl) push('p', pts0 + s.ptsOtl, `can move to ${pts0 + s.ptsOtl} points with an OT loss`, 0.5);
      }
      if (s.concat && has(r.w) && has(r.l)) {
        const nw = res === 'W' ? w + 1 : w, nd = res === 'D' ? dd + 1 : dd, nl = res === 'L' ? l + 1 : l;
        const verb = res === 'W' ? 'improve' : res === 'D' ? 'go' : 'drop';
        if (s.draws && has(r.d)) push('c', +`${nw}${nd}${nl}`, `can ${verb} to ${nw}-${nd}-${nl}`);
        if (useO) push('c', +`${nw}${nl}${ot}`, `can ${verb} to ${nw}-${nl}-${ot}`);
        push('c2', +`${nw}${nl}`, `can ${verb} to ${nw}-${nl}${s.draws || useO ? ' (wins-losses)' : ''}`);
        // unbeaten, the record reads wins-draws: Arsenal 7-1-0 at home is "7-1" ("Manchester United" = 71)
        if (s.draws && has(r.d) && nl === 0 && nd > 0) push('c3', +`${nw}${nd}`, `can ${verb} to ${nw}-${nd} (unbeaten)`);
        // the record reads exactly as the match date (12-19 on 12/19, or 19-12): rare, so it counts like the game's strongest link
        const [MM, DD] = md2(gt);
        if ((nw === MM && nl === DD) || (nw === DD && nl === MM)) L[L.length - 1].mirror = `record ${nw}-${nl} = match date ${MM}/${DD}`;
      }
    });
    // runs: games without a win / without a loss, wins / losses in a row (from the season's results)
    for (const [i, r] of (g.streaks || []).entries()) {
      if (r.side !== 'home' && r.side !== 'away') continue;
      const who = r.who || nameOf(r.side), res = o === r.side ? 'W' : o === 'draw' ? 'D' : 'L';
      const push = (f, n, t) => { if (n >= 2) L.push({ key: `run${i}|${f}|${n}`, n, t: `${who} ${t}`, alt: 1, side: r.side }); };
      const wl = +r.winless || 0, ub = +r.unbeaten || 0, ws = +r.wins || 0, ls = +r.losses || 0;
      if (has(r.winless)) res === 'W' ? push('wl', wl, `can end a ${wl}-game winless run`) : push('wl', wl + 1, `can go ${wl + 1} games without a win`);
      if (has(r.unbeaten)) res === 'L' ? push('ub', ub, `can end a ${ub}-game unbeaten run`) : push('ub', ub + 1, `can go ${ub + 1} games unbeaten`);
      if (has(r.wins)) res === 'W' ? push('ws', ws + 1, `can win ${ws + 1} in a row`) : push('ws', ws, `can end a ${ws}-game winning run`);
      if (has(r.losses)) res === 'L' ? push('ls', ls + 1, `can lose ${ls + 1} in a row`) : push('ls', ls, `can end a ${ls}-game losing run`);
    }
    // both teams on the same season record after this result (Forest 4-6-6 with a win, Everton 4-6-6 with a loss)
    {
      const sr = side => (g.records || []).find(r => r.side === side && /^season$/i.test(r.split || '') && has(r.w) && has(r.l));
      const H = sr('home'), A = sr('away');
      if (H && A) {
        const after = (r, side) => { const res = o === side ? 'W' : o === 'draw' ? 'D' : 'L'; const useD = s.draws && has(r.d), useO = !s.draws && s.otl && has(r.o);
          return [+r.w + (res === 'W'), ...(useD ? [+r.d + (res === 'D')] : []), +r.l + (res === 'L'), ...(useO ? [+r.o] : [])]; };
        const x = after(H, 'home'), y = after(A, 'away');
        if (x.join('-') === y.join('-')) {
          const how = side => o === side ? 'a win' : o === 'draw' ? 'a draw' : 'a loss';
          L.push({ key: `same|${x.join('-')}`, n: +x.join(''), t: `${nameOf('home')} (with ${how('home')}) and ${nameOf('away')} (with ${how('away')}) can both sit on ${x.join('-')}`, alt: 1, side: 'home' });
        }
      }
    }
    ents[o] = L.filter(e => e.n >= s.minNum);
  }
  const cnt = new Map();
  for (const o of outs) for (const e of ents[o]) cnt.set(e.key, (cnt.get(e.key) || 0) + 1);

  /* cross-reference strength of a set of numbers for one result:
     best hit per rule type in full, more of the same type at 35%; ×1.25 per extra rule type meeting on a number;
     +0.75 for each extra number one source reaches (web); team affinity ×1.25 / ×0.9; span chains add 1.5 */
  // per-number contribution is fixed for a given result, so it is worked out once and reused by every random trial
  const infoCache = new Map();
  // NHL and NBA: the same hits weighed for one record line, strongest first
  const byLine = (e, sfn) => ordered && sfn === scoreNum && !!e.side;
  const forLine = (sc, e, o) => ({ ...sc, hits: sc.hits.map(h => { const k = linkOrder(h, e, o, g); return { ...h, wt: h.wt * k, cw: h.cw * k, src: linkSource(h, e, g) }; }).sort((a, b) => b.wt - a.wt) });
  function numInfo(n, win, sfn, e) {
    let m = infoCache.get(sfn); if (!m) infoCache.set(sfn, m = new Map());
    const line = byLine(e, sfn), ck = win + '|' + n + (line ? `|${e.side}|${e.key.split('|')[1]}|${ALL_TIME.test(e.t)}` : ''); if (m.has(ck)) return m.get(ck);
    const sc = line ? forLine(sfn(n), e, win) : sfn(n); let r = null;
    if (sc.hits.length) {
      const byCat = {}; let chainB = 0; const keys = new Set();
      for (const h of sc.hits) {
        const al = s.affinity && h.owner && win && win !== 'draw' ? (h.owner === win ? 1.25 : 0.9) : 1;
        const weak = line && h.src < STRONG_LINK /* these count once together, so a pile of them never beats a good link */, kind = weak ? 'weak' : s.lateCA !== false && h.late ? 'late' : h.cat; (byCat[kind] = byCat[kind] || []).push(h.wt * al);
        if (weak) continue;
        if (h.chainWith) chainB += h.cw;
        keys.add(h.key);
      }
      let sum = 0, k = 0;
      for (const c in byCat) { const ws = byCat[c].sort((x, y) => y - x); sum += ws[0]; if (c === 'weak') continue; sum += 0.35 * ws.slice(1).reduce((x, y) => x + y, 0); if (c !== 'late') k++; }
      const conv = 1 + 0.25 * Math.min(Math.max(k, 1) - 1, 4);
      // owners of team-name hits (name, nickname, city): such a hit on that same team's record counts more (strength below)
      const own = [...new Set(sc.hits.filter(h => h.cat === 'team' && h.owner).map(h => h.owner))];
      // proof kinds (user's choice, 21 Dec 2026): the match day itself (days left / day of the year) and either team's name
      const doy = sc.hits.some(h => h.cat === 'doy'), team = own.length > 0;
      r = { base: sum * conv + chainB, k, conv, nh: sc.hits.length, chains: sc.hits.filter(h => h.chainWith).length, keys: [...keys], own, doy, team };
    }
    m.set(ck, r); return r;
  }
  function strength(list, win, nums, sfn = scoreNum, fast = false) {
    let C = 0, links = 0; const src = new Map(), per = [];
    for (let i = 0; i < list.length; i++) {
      const e = list[i], n = nums ? nums[i] : e.n, inf = numInfo(n, win, sfn, e);
      if (!inf) { if (!fast) per.push(null); continue; }
      // a team's own name/nickname/city landing on its own record ("Bolts" = 31, the 11th prime, on Tampa's 11 losses): ×1.5 (user's choice, 20 Dec 2026)
      const ownT = e.side && inf.own.includes(e.side);
      // on a result's count or record: its own team's name ×1.5, the other team's name ×1.35, the match day's place in the year ×1.5 more
      // ("11th win with 11 days left in the year", "7-1 at home" = "Manchester United" 71). The random baseline gets the same rule.
      const proof = !e.side || byLine(e, sfn) ? 1 : (ownT ? 1.5 : inf.team ? 1.35 : 1) * (inf.doy ? 1.5 : 1);
      const v = (e.share ?? 1) * inf.base * proof;
      C += v; links += inf.nh;
      for (const key of inf.keys) src.set(key, (src.get(key) || 0) + 1);
      if (!fast) per.push({ v, k: inf.k, conv: inf.conv, chains: inf.chains, ownT, proof });
    }
    let web = 0; const webSrc = [];
    for (const [key, cnt] of src) if (cnt > 1) { web += 0.75 * (cnt - 1); if (!fast) webSrc.push({ key, count: cnt }); }
    if (!fast) webSrc.sort((x, y) => y.count - x.count);
    return { C: C + web, web, links, per, webSrc };
  }
  let seed = 0; for (const ch of `${g.date}|${nameOf('home')}|${nameOf('away')}`) seed = (seed * 31 + ch.charCodeAt(0)) >>> 0;
  const rnd = () => { seed = (seed + 0x6D2B79F5) >>> 0; let t = seed; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  function baseline(list, win, C, trials = s.trials || 300, sfn = scoreNum, keep = false) {
    if (!list.length) return { mu: 0, sd: 0, z: 0, pct: 0.5 };
    const vals = [];
    for (let t = 0; t < trials; t++) {
      const nums = list.map(e => { let k; do { k = e.n - 15 + Math.floor(rnd() * 31); } while (k === e.n || k < 1); return k; });
      vals.push(strength(list, win, nums, sfn, true).C);
    }
    const mu = vals.reduce((a, b) => a + b, 0) / vals.length, sd = Math.sqrt(vals.reduce((a, b) => a + (b - mu) ** 2, 0) / vals.length);
    const below = vals.filter(v => v < C).length, ties = vals.filter(v => v === C).length;
    return { mu, sd, z: sd > 0 ? (C - mu) / sd : 0, pct: (below + ties / 2) / vals.length, ...(keep ? { vals } : {}) };
  }

  const outcomes = {}, bvals = {};
  for (const o of outs) {
    const list = ents[o]; let score = 0, exp = 0; const raw = {}, matches = [];
    for (const e of list) {
      e.share = e.alt / cnt.get(e.key);
      const sc = scoreNum(e.n); exp += chance(e.n) * e.share;
      if (sc.pts) { score += sc.pts * e.share; for (const c in sc.raw) raw[c] = (raw[c] || 0) + sc.raw[c] * e.share; }
    }
    const st = strength(list, o), { vals: bv, ...bl } = baseline(list, o, st.C, undefined, undefined, true); bvals[o] = bv;
    list.forEach((e, i) => { const sc = byLine(e, scoreNum) ? forLine(scoreNum(e.n), e, o) : scoreNum(e.n); if (sc.pts) matches.push({ e, sc, str: st.per[i] }); });
    const byN = new Map(); for (const e of list) { if (!byN.has(e.n)) byN.set(e.n, []); byN.get(e.n).push(e); }
    const echoes = [];
    if (s.cats.echo !== false) for (const [n, es] of byN) if (new Set(es.map(x => x.key.split('|')[0])).size > 1) { echoes.push({ n, es }); raw.echo = (raw.echo || 0) + 1; }
    matches.sort((a, b) => (b.str?.v || 0) - (a.str?.v || 0));
    outcomes[o] = { label: label(o), entries: list, matches, echoes, score, expected: exp, edge: score - exp, raw, C: st.C, web: st.web, webSrc: st.webSrc, links: st.links, ...bl,
      matched: new Set(matches.map(m => m.e.n)).size, total: new Set(list.map(e => e.n)).size };
  }
  // exact record = match date (user's choice, 20 Dec 2026): that link is raised to the game's strongest link
  {
    const top = Math.max(0, ...outs.flatMap(o => outcomes[o].matches.map(m => m.str?.v || 0)));
    for (const o of outs) {
      const O = outcomes[o]; let add = 0;
      for (const e of O.entries) {
        if (!e.mirror) continue;
        let m = O.matches.find(x => x.e === e);
        if (!m) { m = { e, sc: scoreNum(e.n), str: { v: 0, k: 1, conv: 1, chains: 0 } }; O.matches.push(m); }
        const v0 = m.str?.v || 0; if (top <= v0) continue;
        m.str = { ...(m.str || {}), v: top, mirror: e.mirror }; add += top - v0;
      }
      if (!add) continue;
      O.C += add; O.mirror = add; O.matches.sort((a, b) => (b.str?.v || 0) - (a.str?.v || 0));
      const v = bvals[o]; O.z = O.sd > 0 ? (O.C - O.mu) / O.sd : 0;
      if (v && v.length) O.pct = (v.filter(x => x < O.C).length + v.filter(x => x === O.C).length / 2) / v.length;
    }
  }
  // Peak links count in the decode (user's choice, 15 Dec 2026): the record a Peak link lands on counts again, times s.peakW
  const peaks = peakLinks({ outs, outcomes }, g), pW = s.peakW ?? 1;
  if (pW > 0) {
    const done = new Set();
    for (const p of peaks) {
      const k = p.o + '|' + p.m.e.key; if (done.has(k)) continue; done.add(k);
      const O = outcomes[p.o], add = pW * (p.m.str?.v || 0); O.C += add; O.peak = (O.peak || 0) + add;
    }
    for (const o of outs) {
      const O = outcomes[o], v = bvals[o]; if (!O.peak) continue;
      O.z = O.sd > 0 ? (O.C - O.mu) / O.sd : 0;
      if (v && v.length) O.pct = (v.filter(x => x < O.C).length + v.filter(x => x === O.C).length / 2) / v.length;
    }
  }
  const T = s.temp || 2.5;
  const ex = outs.map(o => Math.exp((outcomes[o].entries.length ? outcomes[o].z : 0) / T)), tot = ex.reduce((a, b) => a + b, 0);
  outs.forEach((o, i) => { outcomes[o].proj = ex[i] / tot; });
  const ranked = outs.slice().sort((a, b) => outcomes[b].proj - outcomes[a].proj);
  // a draw is the pick only with a clear lead: the 4-season backtest showed the decode picks too many draws (docs/MISS-PATTERNS.md)
  if (ranked[0] === 'draw' && ranked.length > 1 && (outcomes.draw.proj - outcomes[ranked[1]].proj) * 100 < (s.drawGap ?? 10)) ranked.splice(0, 2, ranked[1], 'draw');
  // rested team first (since 27 Dec 2026): when only the leader played the day before, the pick moves to the other team. Over
  // three NHL seasons such a leader was right 42% of the time (174 of 410), the rested team 58%
  const ty = s.tiredPass !== false ? playedYesterday(g) : null, tp = ranked[0], op = tp === 'home' ? 'away' : 'home';
  const tired = ty && ty[tp] && !ty[op] && outs.includes(op) ? tp : null; if (tired) { ranked.splice(ranked.indexOf(op), 1); ranked.unshift(op); }
  const gap = ranked.length > 1 ? (outcomes[ranked[0]].proj - outcomes[ranked[1]].proj) * 100 : 0;
  const topO = outcomes[ranked[0]];
  /* differential scoring: every result has its own weighted total (C) and its own chance level (mu, the same records with random
     nearby numbers), so home, draw and away compare fairly although they hold different numbers of records. The
     leading result, or the rested team, is always the pick (since 27 Dec 2026 there is no Pass); the checks it fails are kept as its doubts, and a
     pick without any is a clear one. */
  for (const o of outs) {
    const O = outcomes[o]; O.wsum = O.C; O.lift = O.mu > 0 ? O.C / O.mu : 1;
    // two ciphers: a number only this result creates, hit directly by two different words in two different ciphers
    O.confluence = null;
    for (const e of O.entries) {
      if (cnt.get(e.key) !== 1) continue;
      const hs = scoreNum(e.n).hits.filter(h => h.hop === 0 && h.ck && h.ph);
      for (const a of hs) { const b = hs.find(x => x.ck !== a.ck && x.ph.toLowerCase() !== a.ph.toLowerCase()); if (b) { O.confluence = { n: e.n, a: a.t, b: b.t }; break; } }
      if (O.confluence) break;
    }
  }
  const nextLift = Math.max(...outs.filter(o => o !== ranked[0]).map(o => outcomes[o].lift)), margin = topO && nextLift > 0 ? (topO.lift / nextLift - 1) * 100 : 0;
  const doubts = tired ? [`${g[tired].name} played yesterday, so the pick goes to the rested team`] : [];
  if (topO?.entries.length) {
    if (gap < (s.leanGap ?? 10)) doubts.push(`share lead under ${s.leanGap ?? 10} points`);
    if (topO.z < (s.minZ ?? 1)) doubts.push('links no stronger than chance');
    if (margin < (s.passMargin ?? 10)) doubts.push(`weighted total less than ${s.passMargin ?? 10}% ahead`);
    if (s.twoCiphers !== false && !topO.confluence) doubts.push('no number confirmed by two ciphers');
  }
  const lean = ranked[0] || null, clear = topO?.entries.length && !doubts.length ? lean : null;

  // scorelines: each score read as a number (winner first, and home first), judged like the results
  let scores = [], scorePick = null;
  const sc0 = s.scoreCfg;
  if (sc0 && s.scoresOn !== false) {
    const vals = sc0.list || Array.from({ length: (sc0.max ?? 5) + 1 }, (_, i) => i);
    const trials = vals.length > 14 ? 60 : 120;
    for (const h of vals) for (const a of vals) {
      const o = h > a ? 'home' : h < a ? 'away' : 'draw';
      if (!outs.includes(o) || (sc0.maxTotal && !sc0.list && h + a > sc0.maxTotal)) continue;
      const hi = Math.max(h, a), lo = Math.min(h, a), L = [];
      const n1 = +`${hi}${lo}`, n2 = +`${h}${a}`;
      if (n1 >= 1) L.push({ n: n1, t: `${hi}-${lo} read as ${n1}`, share: 1 });
      if (n2 !== n1 && n2 >= 1) L.push({ n: n2, t: `${h}-${a} (home first) read as ${n2}`, share: 1 });
      if (!L.length) { scores.push({ h, a, o, label: `${h}-${a}`, C: 0, z: 0, pct: 0.5, matches: [] }); continue; }
      const st = strength(L, o), bl = baseline(L, o, st.C, trials);
      const matches = []; L.forEach((e, i) => { const q = scoreNum(e.n); if (q.pts) matches.push({ e, sc: q, str: st.per[i] }); });
      scores.push({ h, a, o, label: `${h}-${a}`, C: st.C, ...bl, matches });
    }
    scores.sort((x, y) => y.z - x.z || y.C - x.C);
    scorePick = scores.find(x => x.o === (lean || ranked[0])) || null;
  }

  // name values of a person in every form and cipher: value -> list of readings
  const nameVals = (forms) => { const m = new Map(); for (const f of forms) for (const k of cips) { const v = gem(f.t, k); if (v < 1 || !satOK(k, v)) continue; if (!m.has(v)) m.set(v, []); m.get(v).push({ ...f, ck: k, v }); } return m; };
  const rd = r => `"${r.t}" = ${r.v} (${CIPHERS[r.ck].short})`;
  // famous people: the game is N days from their birthday, and N is also one of their name values
  const famous = [];
  if (s.twins !== false) for (const f of s.famous || []) {
    const bt = pd(f.born); if (!f.name || isNaN(bt) || bt >= gt) continue;
    const an = anniv(bt, gt), after = diff(an.last, gt), before = diff(gt, an.next);
    famous.push({ name: f.name, born: f.born, after: after + (s.inclusive ? 1 : 0), before: before + (s.inclusive ? 1 : 0), vals: nameVals(nameForms(f.name).filter(x => x.form === 'full' || x.form === 'surname')) });
  }
  // goalscorers: decoded in js/engine/players.js
  const { scorers, scorerPick } = decodePlayers({ PRIMARY, W1, base, baseline, d, dayWords, ents, facts, famous, g, gt, jerseys, label, left, lwOf: () => 1, makeScore: f => makeScore(f, true), nameOf, nameVals, outs, phrase, ranked, rd, s, stat, strength, w1 });

  // key findings, written as sentences: chains first, then the strongest exact matches
  const findings = [];
  for (const o of outs) for (const m of outcomes[o].matches) for (const h of m.sc.hits) {
    const via = h.chain.length ? ` (${h.chain.join(' → ')})` : '';
    if (h.chainWith) findings.push({ o, n: m.e.n, w: 100 + h.wt, chain: true, text: `${cap1(h.t)}: the same span also gives ${h.chainWith.x.n}, ${h.chainWith.fact}. ${m.e.t}${via ? ' ' + via : ''}.` });
    else if (h.hop === 0) findings.push({ o, n: m.e.n, w: h.wt * (m.str?.conv || 1) * m.e.share, text: `${cap1(h.t)} → ${m.e.t}` });
    else if (h.hop === 1 && STRONG.has(h.cat)) findings.push({ o, n: m.e.n, link: true, w: h.wt * (m.str?.conv || 1) * m.e.share * (h.owner && h.owner === o ? 1.25 : 1) * (h.cat === 'team' ? 1.5 : 1), text: `${cap1(h.t)}, and ${h.chain[0]} → ${m.e.t}` });
  }
  const seenF = new Set();
  const fs0 = findings.sort((a, b) => b.w - a.w).filter(f => { const k = f.text; if (seenF.has(k)) return false; seenF.add(k); return true; });
  const fch = fs0.filter(f => f.chain), fj = fs0.filter(f => f.jersey), fl = fs0.filter(f => f.link), fx = fs0.filter(f => !f.chain && !f.jersey && !f.link);
  const findingsTop = [...fch.slice(0, 4), ...fj.slice(0, 3), ...fl.slice(0, 4), ...fch.slice(4), ...fx, ...fl.slice(4)].slice(0, 12);

  // every one-link connection from a team's own names (Chelsea = 37, the 12th prime, Forest to 12 points)
  const teamLinks = [], seenTL = new Set();
  for (const o of outs) for (const m of outcomes[o].matches) for (const h of m.sc.hits) if (h.hop === 1 && h.cat === 'team') {
    const text = `${cap1(h.t)}, and ${h.chain[0]} → ${m.e.t}`; if (seenTL.has(text)) continue; seenTL.add(text);
    teamLinks.push({ o, n: m.e.n, own: h.owner === o, text });
  }
  teamLinks.sort((a, b) => b.own - a.own || a.n - b.n);
  const themes = [], baseBy = new Map();
  for (const b of base) { if (!baseBy.has(b.n)) baseBy.set(b.n, []); baseBy.get(b.n).push(b); }
  const xref = [];
  {
    const meet = new Map();
    for (const x of sig) { if (x.n < s.minNum || !teamSource(x)) continue; if (!meet.has(x.n)) meet.set(x.n, new Map()); const m = meet.get(x.n); if (!m.has(x.key)) m.set(x.key, x); else if (x.hop < m.get(x.key).hop) m.set(x.key, x); }
    for (const [n, m] of meet) {
      const srcs = [...m.values()], cats = new Set(srcs.map(x => x.cat));
      if (srcs.length < 2 || cats.size < 2) continue;
      const feeds = outs.flatMap(o => outcomes[o].entries.filter(e => e.n === n).map(e => ({ o, label: outcomes[o].label, t: e.t })));
      xref.push({ n, srcs: srcs.sort((a, b) => a.hop - b.hop), cats: cats.size, feeds, w: srcs.reduce((a, x) => a + W[x.hop], 0) * (1 + 0.25 * Math.min(cats.size - 1, 4)) });
    }
    xref.sort((a, b) => (b.feeds.length > 0) - (a.feeds.length > 0) || b.w - a.w);
  }
  const primeChains = [];
  for (const c of pcRaw) {
    if (!teamSource(c.src)) continue;
    let hits = 0, fed = 0;
    const steps = c.steps.map(st => {
      if (st.n < s.minNum) return { ...st, srcs: [], feeds: [] };
      const srcs = [...new Set((baseBy.get(st.n) || []).filter(x => x.key !== c.src.key && teamSource(x)).map(x => x.t))].slice(0, 4);
      const feeds = outs.flatMap(o => outcomes[o].entries.filter(e => e.n === st.n).map(e => ({ o, label: outcomes[o].label, t: e.t })));
      hits += srcs.length + feeds.length; fed += feeds.length; return { ...st, srcs, feeds };
    });
    if (hits) primeChains.push({ src: c.src, steps, hits, fed });
  }
  primeChains.sort((a, b) => (b.fed > 0) - (a.fed > 0) || b.hits - a.hits || b.steps.length - a.steps.length);
  /* key numbers (triangulation): a record or score number reached by 3+ different KINDS of source,
     e.g. a name in a cipher + a date span + the date numerology. Prime/composite steps count as a bridge.
     Shown as a marker and in the Story; it does not change the shares. */
  const KIND = x => x.nw ? 'Number words' : x.ph ? 'Gematria' : x.fam != null ? 'Date spans' : (x.cat === 'num' || x.cat === 'doy' || x.cat === 'datec') ? 'Date numerology' : x.cat === 'sky' ? 'Moon' : /^ev_|^ann$|^club$|^season$/.test(x.cat) ? 'Event dates' : 'Counts';
  const feedsOf = new Map(), feed = (n, f) => { if (!feedsOf.has(n)) feedsOf.set(n, []); feedsOf.get(n).push(f); };
  for (const o of outs) for (const e of outcomes[o].entries) feed(e.n, { o, label: outcomes[o].label, t: e.t, rec: true });
  for (const sc of scores) { const hi = Math.max(sc.h, sc.a), lo = Math.min(sc.h, sc.a), n1 = +`${hi}${lo}`, n2 = +`${sc.h}${sc.a}`; feed(n1, { o: sc.o, label: `${sc.label} score`, t: `${hi}-${lo} read as ${n1}` }); if (n2 !== n1) feed(n2, { o: sc.o, label: `${sc.label} score`, t: `${sc.h}-${sc.a} (home first) read as ${n2}` }); }
  const keyNums = [];
  for (const [n, fd] of feedsOf) {
    // 20+ only (small numbers meet three kinds by chance); the three kinds must be direct and include a name in a cipher and a date
    if (n < Math.max(20, s.minNum ?? 8)) continue;
    const m = new Map(); for (const x of byNum.get(n) || []) { if (!teamSource(x) || x.hop > 1) continue; const k0 = x.key; if (!m.has(k0) || x.hop < m.get(k0).hop) m.set(k0, x); }
    const srcs = [...m.values()], kinds = new Set(srcs.filter(x => !x.hop).map(KIND));
    if (kinds.size < 3 || !kinds.has('Gematria') || !(kinds.has('Date spans') || kinds.has('Date numerology'))) continue;
    const os = new Set(fd.filter(f => f.rec).map(f => f.o));
    keyNums.push({ n, kinds: [...kinds], srcs: srcs.sort((x, y) => x.hop - y.hop || KIND(x).localeCompare(KIND(y))).map(x => ({ t: x.t, kind: x.hop ? 'Prime bridge' : KIND(x), cat: x.cat, hop: x.hop, chain: x.chain, owner: x.owner })), feeds: fd, outs: [...os], w: kinds.size * 10 + Math.min(srcs.length, 12) });
  }
  keyNums.sort((x, y) => y.w - x.w || x.n - y.n);
  for (const o of outs) outcomes[o].keys = keyNums.filter(k => k.outs.length === 1 && k.outs[0] === o).length;
  return { keyNums: keyNums.slice(0, 24), base, outs, outcomes, ranked, lean, clear, tired, pass: false, doubts, margin, gap, peaks, scorers, scorerPick, primeChains: primeChains.slice(0, 30), scores: scores.slice(0, 12), scoresAll: scores, teamLinks, scorePick, findings: findingsTop, jerseys, themes, xref: xref.slice(0, 40), temp: T,
    sky: sk, moonSign, ruler, weekday: wd, dateLabel: fmt(gt), doy: dy, left, bln: bln(ms) };
}

/* ---------- Peak links (rules from the 11 and 12 Dec results) ----------
   1. A team's SEASON record lands on the time since a past meeting of the two teams,
      and the result points the same way as that meeting (its winner wins again).
   2. The date of a past meeting, read as a number, lands on the records of one result only.
      If meeting dates point to different results, they cancel out and none is marked. */
function peakLinks(RR, g) {
  if (!RR || !RR.outcomes) return [];
  const H2H_RE = /since (.+?)'s last (win|loss|draw) vs (.+?)(?: at home| on the road)? \(/;
  const all = [];
  for (const k of RR.outs) for (const m of RR.outcomes[k].matches || []) for (const h of m.sc.hits || []) {
    if (h.hop || h.cat !== 'teamdate' || !h.span) continue;
    const x = h.t.match(H2H_RE); if (x) all.push({ k, m, h, x });
  }
  const out = [], seen = new Set(), keys = [];
  for (const a of all) {
    if (!/\(season\)/.test(a.m.e.t)) continue;
    const [, X, res, Y] = a.x, lastWinner = res === 'draw' ? 'draw' : res === 'win' ? X : Y;
    const winner = a.k === 'draw' ? 'draw' : g[a.k]?.name;
    if (winner !== lastWinner) continue;
    keys.push(a.k + '|' + a.h.key);
    const key = a.k + '|' + a.m.e.key; if (seen.has(key)) continue; seen.add(key);
    out.push({ o: a.k, m: a.m, h: a.h, why: lastWinner === 'draw' ? 'That meeting was a draw, and this points to another draw' : `${lastWinner} won that meeting and win again here` });
  }
  const DATE_RE = /^(.+?)'s last (win|loss|draw) vs (.+?)(?: at home| on the road)? \d+\/\d+ → \d+$/, byT = new Map();
  for (const k of RR.outs) for (const m of RR.outcomes[k].matches || []) for (const h of m.sc.hits || []) {
    if (h.hop || h.cat !== 'teamdate' || h.span || !DATE_RE.test(h.t)) continue;
    if (!byT.has(h.t)) byT.set(h.t, []); byT.get(h.t).push({ k, m, h });
  }
  const one = [...byT.values()].filter(L => new Set(L.map(a => a.k)).size === 1);
  const dOuts = new Set(one.map(L => L[0].k));
  for (const L of dOuts.size === 1 ? one : []) for (const a of L) {
    keys.push(a.k + '|' + a.h.key);
    const key = a.k + '|' + a.m.e.key; if (seen.has(key)) continue; seen.add(key);
    out.push({ o: a.k, m: a.m, h: a.h, date: true, why: 'The date of that meeting lands only on this result' });
  }
  out.pkKeys = new Set(keys);
  return out;
}
;
/* js/engine/players.js */
/* ===== Gematria engine · Players: each player's own decode, link levels and strength ===== */
// called by analyze() (js/engine/analyze.js) with what it has worked out for the match; returns every player and the scorer pick
function decodePlayers(ctx) {
  const { PRIMARY, W1, base, baseline, d, dayWords, ents, facts, famous, g, gt, jerseys, label, left, lwOf, makeScore, nameOf, nameVals, outs, phrase, ranked, rd, s, stat, strength, w1 } = ctx;
  // athletes in the famous people list: a player is never linked to another player's birthday
  const OTHER_PLAYERS = new Set(['Michael Jordan', 'LeBron James', 'Kobe Bryant', 'Tom Brady', 'Babe Ruth', 'Tiger Woods', 'Roger Federer', 'Serena Williams', 'Pele', 'Diego Maradona', 'Cristiano Ronaldo', 'Lionel Messi', 'David Beckham', 'Wayne Gretzky', 'Mario Lemieux', 'Sidney Crosby', 'Gordie Howe', 'Bobby Orr', 'Jaromir Jagr']);
  const NOT_PERSONAL = new Set(['teamdate', 'ann', 'echo']);
  // events reach players only from Skull and Bones (and its Bonesmen, Yale, Russell, Taft) and 9/11 (WTC, bin Laden); every other event stays with the teams
  const PLAYER_EV = /skull and bones|bonesm[ae]n|yale founded|huntington russell|alphonso taft|9\/11|world trade center|\bwtc\b|bin laden/i;
  // a player's decode uses only his own sources (birthday, goals, games, jersey, milestones, his spans) and the match day itself
  // (weekday, date numerology, day of year, Moon and Sun, the phrase library, Skull and Bones / 9/11 events). Nothing about the teams:
  // no team names, venue, team results, club history, season start, key dates, coaches or team records.
  const DAY_CATS = new Set(['datec', 'doy', 'num', 'sky', 'lib', 'venue']);
  // wider ties (user's choice, 18 Dec 2026, Gematrinator-style touchdown decodes): his own team's name and city, its founding date,
  // and every event reach the player too. Off with s.playerWide === false (back to Skull and Bones / 9/11 only, no team sources)
  const wide = s.playerWide !== false, evPass = b => wide || PLAYER_EV.test(b.t || '');
  // his age never counts toward his goals (user's choice, 27 Dec 2026)
  const ownOf = p => b => b.person ? b.person === p.name && b.cat !== 'age' : DAY_CATS.has(b.cat) || (String(b.cat || '').startsWith('ev_') && evPass(b))
    || (wide && b.owner === p.side && (b.cat === 'team' || (b.cat === 'club' && /founded|awarded|approved/.test(b.t || ''))));
  const scorers = [];
  // link levels: numbers by source, to measure how rare a kind of match is around a number
  const baseByN = new Map(); for (const b of base) { if (!baseByN.has(b.n)) baseByN.set(b.n, []); baseByN.get(b.n).push(b); }
  const kindAt = (n, kind, ok) => (baseByN.get(n) || []).some(b => b.cat === kind && ok(b));
  // rarity = share of the 30 nearest numbers that also have a source of this kind (0 = only this number, 1 = everywhere)
  const rarity = (n, kind, ok) => { let c = 0, t = 0; for (let k = Math.max(1, n - 15); k <= n + 15; k++) { if (k === n) continue; t++; if (kindAt(k, kind, ok)) c++; } return t ? c / t : 1; };
  // gold needs a direct match with a source about this match; events, library words and the sky stay bronze, prime/composite steps reach silver at most
  const CORE = new Set(['team', 'name', 'datec', 'doy', 'num', 'season', 'teamdate', 'club', 'pmile', 'bday', 'kin', 'drought', 'count', 'jersey', 'phrase', 'venue']);
  const LEVEL = (r, cat, hop) => !CORE.has(cat) ? 'bronze' : hop ? (r < 0.1 ? 'silver' : 'bronze') : r < 0.1 ? 'gold' : r < 0.3 ? 'silver' : 'bronze';
  const isPlayer = p => roleOf(p) === 'player';
  // a coach's birthday spans and age only count for team records, never for players
  const coachBday = b => b.role === 'coach' && (b.cat === 'bday' || b.cat === 'age');
  // timespan rule (user's choice, 18 Dec 2026): a player can score on any day, so a word or name matching a number proves nothing alone.
  // A player's record or name link only counts when that number is also a timespan to the match day (his birthday, debut, last goal,
  // a Skull and Bones / 9/11 date, or the day of the year). Off with s.playerSpans === false.
  const spanRule = s.playerSpans !== false;
  const isSpan = b => !!b.span || b.cat === 'doy';
  if (stat) for (const p of g.people || []) {
    if (!isPlayer(p)) continue;
    if (!p.name) continue;
    const L = [];
    const oppN = nameOf(p.side === 'home' ? 'away' : 'home'), venue = p.side === 'away' ? 'on the road' : 'at home';
    if (has(p.gs)) L.push({ n: +p.gs + 1, t: `${p.name} can reach ${+p.gs + 1} ${stat} this season`, kind: 'Season' });
    if (has(p.ga)) L.push({ n: +p.ga + 1, t: `${p.name} can score career ${w1} #${+p.ga + 1}`, kind: 'Career' });
    if (has(p.gsVs)) L.push({ n: +p.gsVs + 1, t: `${p.name} can score ${w1} #${+p.gsVs + 1} vs ${oppN} this season`, kind: `vs ${oppN}, season` });
    if (has(p.gaVs)) L.push({ n: +p.gaVs + 1, t: `${p.name} can score ${w1} #${+p.gaVs + 1} vs ${oppN} all-time`, kind: `vs ${oppN}, all-time` });
    if (has(p.gsVenue)) L.push({ n: +p.gsVenue + 1, t: `${p.name} can score ${w1} #${+p.gsVenue + 1} ${venue} this season`, kind: `${venue}, season` });
    if (has(p.gsClub)) L.push({ n: +p.gsClub + 1, t: `${p.name} can score ${w1} #${+p.gsClub + 1} for ${nameOf(p.side === 'away' ? 'away' : 'home')}`, kind: 'Club' });
    if (has(p.gaVenue)) L.push({ n: +p.gaVenue + 1, t: `${p.name} can score ${w1} #${+p.gaVenue + 1} ${venue} all-time`, kind: `${venue}, all-time` });
    if (has(p.draft) && +p.draft >= 1 && s.birthLinks !== false) L.push({ n: +p.draft, t: `${p.name} was the ${ord(+p.draft)} pick in his draft`, kind: 'Draft' });
    for (const part of String(p.tallies || '').split(',')) {
      const m = /^\s*(.*?)\s*(\d+)\s*$/.exec(part); if (!m) continue;
      L.push({ n: +m[2] + 1, t: `${p.name} can score ${m[1] || 'other'} ${w1} #${+m[2] + 1}`, kind: m[1] || 'other' });
    }
    const list = L.filter(e => e.n >= 1).map(e => ({ ...e, share: 1, key: e.t }));
    if (!list.length) continue;
    const ow = p.side === 'home' || p.side === 'away' ? p.side : null;
    // personal decode: only this player's own sources, plus match-day, library, event and team-name sources
    const own = ownOf(p);
    const mine = h => !h.nw && own(h);
    const sfn0 = makeScore(mine), NOPE = { pts: 0, raw: {}, hits: [] };
    const sfn = !spanRule ? sfn0 : n => { const q = sfn0(n); return q.hits.some(isSpan) ? q : NOPE; };
    const st = strength(list, ow, null, sfn), bl = baseline(list, ow, st.C, s.trials || 300, sfn);
    const matches = []; list.forEach((e, i) => { const q = sfn(e.n); if (q.pts) matches.push({ e, sc: q, str: st.per[i] }); });
    const jc = jerseys.find(x => x.name === p.name), jb = jc ? 0.5 * lwOf('jersey') : 0;
    // his name (every form) against the match-day numbers and his own spans to the match
    const forms = s.nameForms !== false ? nameForms(p.name) : [{ t: p.name, form: 'full' }];
    const allForms = [...forms, ...String(p.aliases || '').split(',').map(x => x.trim()).filter(Boolean).map(t => ({ t, form: 'alias' }))];
    if (s.nameTrans !== false) for (const f of nameTrans(p.name)) if (!allForms.some(x => x.t === f.t)) allForms.push(f);
    if (W1) for (const f of forms.filter(x => x.form === 'full' || x.form === 'surname')) allForms.push({ t: `${f.t} ${W1}`, form: 'goal' });
    if (W1 === 'Goal' && s.goalPhrases !== false && roleOf(p) === 'player') for (const t of goalPhrases(p, forms)) if (!allForms.some(f => f.t === t)) allForms.push({ t, form: 'goal' });
    const pv = nameVals(allForms);
    const dayName = [];
    if (s.nameDay !== false) {
      const dayNums = new Map(); let rank = 0; const put = (n, l) => { if (n >= 1 && !dayNums.has(n)) dayNums.set(n, { l, r: rank }); };
      // his own spans first (birthday, last goals), then the season, then the date itself
      for (const b of base) if (b.fam != null && b.person === p.name && PRIMARY.has(b.form)) put(b.n, b.t);
      rank = 1;
      // the date calculator rows above "Days left in year" first, then "Days left", the day of the month and the rest
      const dnLab = x => x.kind === 'doy' ? lc1(x.t) : `date numerology ${x.n} (${x.t})`;
      rank = 2; dateNums(gt).forEach((x, i) => { if (i <= 5) put(x.n, dnLab(x)); });
      rank = 2.5; for (const [n, l] of facts) put(n, l); dateNums(gt).forEach((x, i) => { if (i > 5) put(x.n, dnLab(x)); });
      rank = 3; for (const [n, l] of dayWords) put(n, `the match day: ${l}`);
      const evNums = new Map();
      if (s.goalPhrases !== false) for (const b of base) if (b.fam != null && !b.person && String(b.cat).startsWith('ev_') && own(b) && PRIMARY.has(b.form) && b.n >= 10 && !evNums.has(b.n)) evNums.set(b.n, b.t);
      const seenDN = new Set();
      for (const [n, rs0] of pv) {
        const cands = [[n, '']];
        if (s.dropZeros !== false && n > 100 && /0/.test(String(n))) { const z = +String(n).replace(/0/g, ''); if (z) cands.push([z, `, ${n} without zeros is ${z},`]); }
        for (const [c, how] of cands) {
          let reads = rs0, day = null, r = 0;
          if (dayNums.has(c)) { day = dayNums.get(c).l; r = dayNums.get(c).r; }
          else { reads = rs0.filter(x => x.form === 'goal'); if (reads.length && evNums.has(c)) { day = evNums.get(c); r = 4; } }
          const k = c + '|' + day; if (!day || seenDN.has(k)) continue; seenDN.add(k);
          dayName.push({ n: c, reads, how, day, rank: r });
        }
      }
      dayName.sort((a, b) => a.rank - b.rank || a.n - b.n);
    }
    const twins = [];
    for (const f of famous) {
      if (f.name.trim().toLowerCase() === p.name.trim().toLowerCase()) continue;
      for (const [d, how] of OTHER_PLAYERS.has(f.name) ? [] : [[f.after, 'after'], [f.before, 'before']]) if (d >= 1 && f.vals.has(d) && pv.has(d)) twins.push({ n: d, famous: f.name, born: f.born, how, mine: pv.get(d), theirs: f.vals.get(d) });
    }
    // his own spans (birthday, last goals) that land on a match-day number, directly or without zeros
    const spanDay = [], seenSD = new Set();
    if (s.nameDay !== false) for (const b of base) {
      if (b.fam == null || b.person !== p.name) continue;
      const cands = [[b.n, '']]; if (b.n > 100 && /0/.test(String(b.n))) cands.push([+String(b.n).replace(/0/g, ''), `${b.n} without zeros is `]);
      for (const [c, how] of cands) if (c >= 1 && facts.has(c) && !seenSD.has(b.t)) { seenSD.add(b.t); spanDay.push({ n: c, span: b.t, text: `${cap1(b.t)}: ${how}${c}, ${facts.get(c)}.` }); }
    }
    // the story in his name: a symbol in the name opens a theme of words and dates
    const story = [], echo = [], deep = [], seenS = new Set(), low = allForms.map(f => f.t.toLowerCase()).join(' | ');
    if (s.stories !== false) for (const th of s.themes || []) {
      const every = (th.triggers || []).includes('*'); // '*' opens the theme for every player, but only his own name or shirt counts
      if (!every && !(th.triggers || []).some(t => low.includes(t))) continue;
      const wv = nameVals((th.words || []).map(t => ({ t, form: 'symbol' })));
      if (!every && has(p.jersey)) for (const r of wv.get(+p.jersey) || []) if (echo.length < 6) echo.push({ n: +p.jersey, mine: { t: `shirt #${p.jersey}` }, theirs: r });
      if (!every) for (const [v, mine] of pv) for (const r of wv.get(v) || []) if (!mine.some(m => m.t.toLowerCase() === r.t.toLowerCase()) && echo.length < 6 && !echo.some(e => e.theirs.t === r.t)) echo.push({ n: v, mine: mine[0], theirs: r });
      const evs = [], ser = new Map();
      for (const e of th.events || []) {
        if (!wide && !PLAYER_EV.test(e.name || '')) continue;
        const et = pd(e.date); if (isNaN(et)) continue;
        if (e.annual) { const an = anniv(et, gt); if (an.last !== gt) evs.push({ name: e.name, t: an.last }); evs.push({ name: e.name, t: an.next }); continue; }
        if (e.series) { const k = ser.get(e.series) || {}; if (et < gt && (!k.last || et > k.last.t)) k.last = { name: e.name, t: et }; if (et > gt && (!k.next || et < k.next.t)) k.next = { name: e.name, t: et }; ser.set(e.series, k); continue; }
        if (et !== gt) evs.push({ name: e.name, t: et });
      }
      for (const k of ser.values()) { if (k.last) evs.push(k.last); if (k.next) evs.push(k.next); }
      if (every) {
        // a theme open to every player needs depth: 4+ kinds of tie on one number, at least one his own and one from the theme
        const ties = new Map(), tie = (n, kind, text) => { if (!(n >= 10)) return; if (!ties.has(n)) ties.set(n, new Map()); if (!ties.get(n).has(kind)) ties.get(n).set(kind, text); };
        for (const [v, rs] of pv) tie(v, 'name', rd(rs[0]));
        if (has(p.jersey)) tie(+p.jersey, 'shirt', `shirt #${p.jersey}`);
        for (const e of list) tie(e.n, 'goal', e.t);
        for (const [v, rs] of wv) tie(v, 'word', rd(rs[0]));
        for (const e of evs) { const past = e.t < gt, [a, b] = past ? [e.t, gt] : [gt, e.t]; for (const x of spansX(a, b, s.inclusive)) tie(x.n, 'date', `${x.t} ${past ? 'after' : 'before'} ${e.name} (${fmt(e.t)})`); }
        for (const [n, l] of facts) tie(n, 'day', l);
        dateNums(gt).forEach(x => tie(x.n, 'day', `date numerology ${x.n}`));
        for (const [n, m] of ties) { const k = [...m.keys()]; if (k.length >= 4 && k.some(x => x === 'name' || x === 'shirt' || x === 'goal') && k.some(x => x === 'word' || x === 'date')) deep.push({ n, theme: th.name, ties: [...m.values()] }); }
        continue;
      }
      for (const e of evs) {
        const past = e.t < gt, [a, b] = past ? [e.t, gt] : [gt, e.t];
        for (const x of spansX(a, b, s.inclusive)) {
          if (x.n < 10) continue;
          const mine = pv.get(x.n), word = wv.get(x.n), r = mine ? mine[0] : word ? word[0] : null; if (!r) continue;
          const key = x.n + '|' + r.t + (every ? '|' + e.name : ''); if (seenS.has(key)) continue; seenS.add(key);
          story.push({ n: x.n, strong: !!mine, every, theme: th.name, text: `${rd(r)}, and the match is ${x.t} ${past ? 'after' : 'before'} ${e.name} (${fmt(e.t)}).` });
        }
      }
    }
    story.sort((a, b) => b.strong - a.strong || a.n - b.n);
    const all = [], seenA = new Set();
    for (const b of base) {
      if (!pv.has(b.n) || b.n < 10 || !own(b) || (b.person === p.name && b.cat === 'name')) continue;
      const k = b.n + '|' + b.t; if (seenA.has(k)) continue; seenA.add(k);
      all.push({ n: b.n, read: pv.get(b.n)[0], src: b.t, cat: b.cat });
    }
    for (const [v, rs0] of pv) for (const l of links(v, s)) {
      const tg = list.filter(e => e.n === l.n).map(e => e.t);
      if (facts.has(l.n)) tg.push(facts.get(l.n));
      for (const t of tg) { const k = l.n + '|' + rs0[0].t + '|' + t; if (seenA.has(k)) continue; seenA.add(k); all.push({ n: l.n, read: rs0[0], src: `${l.t}, which matches ${t}`, cat: 'link' }); }
    }
    const prio = c => c === 'record' ? 0 : ['pmile', 'bday', 'kin', 'drought', 'datec', 'doy', 'num', 'season', 'teamdate', 'club', 'team', 'ann'].includes(c) ? 1 : 2;
    all.sort((a, b) => prio(a.cat) - prio(b.cat) || a.n - b.n);
    // every link of his name or goal numbers, ranked by how rare that kind of match is (a prime/composite step counts as 3x as common)
    const ok = b => own(b) && !(b.person === p.name && b.cat === 'name'), lv = [], seenL = new Set();
    const addL = (n, mine, b, hop, via) => { const k = n + '|' + mine + '|' + b.t; if (n < 10 || seenL.has(k)) return; seenL.add(k);
      const r = Math.min(1, rarity(n, b.cat, ok) * (hop ? 3 : 1)); lv.push({ n, mine, src: b.t, via, cat: b.cat, r: +r.toFixed(3), level: LEVEL(r, b.cat, hop) }); };
    const myNums = [...[...pv].map(([v, rs0]) => [v, rd(rs0[0])]), ...list.map(e => [e.n, e.t])];
    const spanAt = n => !spanRule || (baseByN.get(n) || []).some(b => ok(b) && isSpan(b));
    const nPV = pv.size;
    myNums.forEach(([v, mine], i) => {
      const okR = b => ok(b) && !(i >= nPV && b.nw); // the goal-count rows come after his name values
      if (spanAt(v)) for (const b of baseByN.get(v) || []) if (okR(b)) addL(v, mine, b, false);
      for (const l of links(v, s)) if (spanAt(l.n)) for (const b of baseByN.get(l.n) || []) if (okR(b)) addL(l.n, mine, b, true, l.t);
    });
    const LO = { gold: 0, silver: 1, bronze: 2 }; lv.sort((a, b) => LO[a.level] - LO[b.level] || a.r - b.r || a.n - b.n);
    const uniq = l => new Set(lv.filter(x => x.level === l).map(x => x.n)).size; // each number counts once per level
    const levels = { gold: uniq('gold'), silver: uniq('silver'), bronze: uniq('bronze'), list: lv.slice(0, 40) };
    levels.score = +(levels.gold + 0.3 * levels.silver).toFixed(2);
    const nd = (spanRule ? 0 : Math.min(3, new Set(dayName.map(x => x.n)).size)) * 0.4 * lwOf('nameday'), tb = Math.min(2, twins.length) * 0.5 * lwOf('twin');
    const sdb = Math.min(2, spanDay.length) * 0.3 * lwOf('nameday'), stb = Math.min(1, story.reduce((a, x) => a + (x.every ? 0 : x.strong ? 0.5 : 0.25), 0)) * lwOf('story'); // themes open to every player only show, never score
    matches.sort((a, b) => (b.str?.v || 0) - (a.str?.v || 0));
    const pf = [];
    for (const x of dayName.slice(0, 3)) pf.push({ nameday: true, n: x.n, text: `${x.reads.slice(0, 2).map(rd).join(', ')}${x.how || ''} matches ${x.day}.`, w: 50 });
    for (const x of story.filter(x => x.strong && !x.every).slice(0, 2)) pf.push({ story: true, n: x.n, text: x.text, w: 70 });
    for (const x of spanDay.slice(0, 2)) pf.push({ spanday: true, n: x.n, text: x.text, w: 55 });
    for (const x of twins.slice(0, 2)) pf.push({ twin: true, n: x.n, text: `Birthday twin: ${rd(x.mine[0])} and ${rd(x.theirs[0])}, and the match is ${x.n} days ${x.how} ${x.famous}'s birthday (born ${x.born}).`, w: 60 });
    if (jc) pf.push({ jersey: true, n: jc.jersey, text: `${p.name} wears #${jc.jersey}: ${jc.why.join('; ')}.` });
    for (const m of matches) for (const h of m.sc.hits) if (h.hop === 0 || h.chainWith) pf.push({ n: m.e.n, chain: !!h.chainWith, text: h.chainWith ? `${cap1(h.t)}: the same span also gives ${h.chainWith.x.n}, ${h.chainWith.fact}. ${m.e.t}.` : `${cap1(h.t)} → ${m.e.t}`, w: h.chainWith ? 100 : h.wt });
    const lgT = pd(p.lastGoal), drought = isNaN(lgT) ? null : Math.round((gt - lgT) / 864e5);
    scorers.push({ name: p.name, side: p.side, label: p.name, drought, entries: list, matches, C: st.C, web: st.web, webSrc: st.webSrc, links: st.links, ...bl, zBase: bl.z, z: bl.z + jb + nd + tb + sdb + stb, zRec: bl.z + jb + nd + tb + sdb + stb, pctRec: bl.pct, gs: has(p.gs) ? +p.gs : 0, jersey: jc || null, dayName, twins, spanDay, story, echo, deep: deep.sort((a, b) => b.ties.length - a.ties.length || a.n - b.n), all, levels, forms: allForms, findings: pf.slice(0, 1).concat(pf.slice(1).sort((a, b) => (b.w || 0) - (a.w || 0))).slice(0, 8) });
  }
  // strength: one third each of record numbers (vs random, with name bonuses), gold/silver name links and season goals,
  // each ranked among this match's players. Over 4 EPL seasons the top player scored 34.9% of the time (records alone 26.5%, random 23.3%)
  if (s.strengthMix !== false && scorers.length > 1) {
    const rk = f => { const v = scorers.map(f); return v.map(x => (v.filter(y => y < x).length + 0.5 * (v.filter(y => y === x).length - 1)) / (v.length - 1)); };
    const a = rk(p => p.zRec), b = rk(p => p.levels.score), c = rk(p => p.gs);
    const m = scorers.map((p, i) => (a[i] + b[i] + c[i]) / 3), mu = m.reduce((x, y) => x + y, 0) / m.length;
    const sd = Math.sqrt(m.reduce((x, y) => x + (y - mu) ** 2, 0) / m.length);
    scorers.forEach((p, i) => { p.mix = { rec: a[i], links: b[i], goals: c[i] }; p.pct = m[i]; p.z = sd > 0 ? (m[i] - mu) / sd : 0; });
  }
  scorers.sort((a, b) => b.z - a.z);
  // form gate (user's choice, 16 Dec 2026): the pick and "Solid" need a league goal this season and, when the date is known,
  // a goal in the last s.formDays days (45). Past seasons: Premier League #1 hit 17.4% -> 20.9% (2025-26), 10.0% -> 15.1% (2026-27); NHL about the same
  const fd = s.formDays ?? 45;
  scorers.forEach(p => { p.form = fd <= 0 || (p.gs > 0 && (p.drought == null || p.drought <= fd)); });
  // "Solid": the few players who stand clearly above this match's field, like a team lean (display only, never changes the scorer pick)
  const solidZ = s.solidZ ?? 1.5, solidMax = s.solidMax ?? 3;
  scorers.forEach(p => { p.solid = false; });
  scorers.filter(p => p.z >= solidZ && p.form).slice(0, solidMax).forEach(p => { p.solid = true; });
  const top = scorers.find(p => p.form), scorerPick = top && top.z >= (s.scorerZ ?? 1.5) ? top : null;
  return { scorers, scorerPick };
}
;
/* js/engine/text.js */
/* ===== Gematria engine · Text helpers: number words, accent folding ===== */
const cap1 = t => t.charAt(0).toUpperCase() + t.slice(1);
const ONES = ['zero', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten', 'eleven', 'twelve', 'thirteen', 'fourteen', 'fifteen', 'sixteen', 'seventeen', 'eighteen', 'nineteen'];
const TENS = ['', '', 'twenty', 'thirty', 'forty', 'fifty', 'sixty', 'seventy', 'eighty', 'ninety'];
// American style, no "and": 599 -> "five hundred ninety nine"
function numWords(n) {
  if (n < 20) return ONES[n]; if (n < 100) return TENS[Math.floor(n / 10)] + (n % 10 ? ' ' + ONES[n % 10] : '');
  if (n < 1000) return ONES[Math.floor(n / 100)] + ' hundred' + (n % 100 ? ' ' + numWords(n % 100) : '');
  return numWords(Math.floor(n / 1000)) + ' thousand' + (n % 1000 ? ' ' + numWords(n % 1000) : '');
}
const FOLD = { 'ø': 'o', 'Ø': 'O', 'æ': 'ae', 'Æ': 'Ae', 'ß': 'ss', 'đ': 'd', 'Đ': 'D', 'ł': 'l', 'Ł': 'L', 'ı': 'i', 'œ': 'oe', 'Œ': 'Oe' };
const fold = p => String(p).normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[øØæÆßđĐłŁıœŒ]/g, c => FOLD[c]);
const lc1 = t => t.charAt(0).toLowerCase() + t.slice(1);
;
/* js/engine/index.js */
/* ===== Gematria engine: the public API the app uses ===== */
const GE = { peakLinks, EV_GROUPS, numWords, nameForms, FORM_LABEL, bln, spansX, CIPHERS, CATS, SIGNS, gem, letters, analyze, playedYesterday, sky, links, isPrime, ord, dateNums, props, durations, breakdown, anniv, spans, pd, fmt, diff, addM, DAY, MONTHS, WD };
if (typeof module !== 'undefined') module.exports = GE;
;
/* js/app/util.js */
/* Tiny DOM and text helpers */
// start-up jobs that need every file loaded first; js/app/main.js runs them in order
const BOOT = [];
const $ = id => document.getElementById(id);
const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const clone = o => JSON.parse(JSON.stringify(o));
const nb = n => Number.isFinite(+n) && n !== '' && n != null ? `<button type="button" class="nb" data-num="${+n}">${+n}</button>` : esc(n);
;
/* js/app/sports.js */
/* ---------- sports & teams ---------- */
const ST = { Atlanta: 'Georgia', Baltimore: 'Maryland', Boston: 'Massachusetts', Chicago: 'Illinois', Cincinnati: 'Ohio', Cleveland: 'Ohio', Detroit: 'Michigan', Houston: 'Texas', 'Kansas City': 'Missouri', 'Los Angeles': 'California', Miami: 'Florida', Milwaukee: 'Wisconsin', 'New York': 'New York', Philadelphia: 'Pennsylvania', Pittsburgh: 'Pennsylvania', 'San Diego': 'California', 'San Francisco': 'California', Seattle: 'Washington', 'St. Louis': 'Missouri', Toronto: 'Ontario', Dallas: 'Texas', Denver: 'Colorado', Brooklyn: 'New York', Charlotte: 'North Carolina', Memphis: 'Tennessee', 'New Orleans': 'Louisiana', 'Oklahoma City': 'Oklahoma', Orlando: 'Florida', Phoenix: 'Arizona', Portland: 'Oregon', Sacramento: 'California', 'San Antonio': 'Texas', Buffalo: 'New York', Jacksonville: 'Florida', 'Green Bay': 'Wisconsin', Indianapolis: 'Indiana', 'Las Vegas': 'Nevada', Nashville: 'Tennessee', Anaheim: 'California', Calgary: 'Alberta', Columbus: 'Ohio', Edmonton: 'Alberta', Montreal: 'Quebec', Ottawa: 'Ontario', 'San Jose': 'California', Vancouver: 'British Columbia', Winnipeg: 'Manitoba' };
const us = list => list.map(x => { const [c, n, loc] = x.split('|'); return [c ? `${c} ${n}` : n, n, loc || (c === 'Washington' ? 'Washington D.C.' : `${c}, ${ST[c] || ''}`)]; });
const uk = (list, nation = 'England') => list.map(([n, a, c]) => [n, a, `${c}, ${nation}`]);
const SPORTS = {
  epl: { label: 'Premier League', scoreCfg: { max: 4, maxTotal: 5 }, draws: true, ptsWin: 3, ptsDraw: 1, stat: 'goals', tz: 0, time: '15:00', teams: uk([
    ['Arsenal', 'Gunners, Arsenal FC', 'London'], ['Aston Villa', 'Villa, Aston Villa FC', 'Birmingham'], ['Bournemouth', 'Cherries, AFC Bournemouth', 'Bournemouth'], ['Brentford', 'Bees, Brentford FC', 'London'], ['Brighton & Hove Albion', 'Brighton, Seagulls, Brighton & Hove Albion FC', 'Brighton'],
    ['Chelsea', 'Blues, Chelsea FC', 'London'], ['Coventry City', 'Coventry, Sky Blues, Coventry City FC', 'Coventry'], ['Crystal Palace', 'Palace, Eagles, Crystal Palace FC', 'London'], ['Everton', 'Toffees, Everton FC', 'Liverpool'], ['Fulham', 'Cottagers, Fulham FC', 'London'],
    ['Hull City', 'Hull, Tigers, Hull City AFC', 'Hull'], ['Ipswich Town', 'Ipswich, Tractor Boys, Ipswich Town FC', 'Ipswich'], ['Leeds United', 'Leeds, Leeds United FC', 'Leeds'], ['Liverpool', 'Reds, Liverpool FC', 'Liverpool'], ['Manchester City', 'Man City, Citizens, Manchester City FC', 'Manchester'],
    ['Manchester United', 'Man United, Red Devils, Manchester United FC', 'Manchester'], ['Newcastle United', 'Newcastle, Magpies, Newcastle United FC', 'Newcastle upon Tyne'], ['Nottingham Forest', 'Forest, Nottingham Forest FC', 'Nottingham'], ['Sunderland', 'Black Cats, Sunderland AFC', 'Sunderland'], ['Tottenham Hotspur', 'Tottenham, Spurs, Tottenham Hotspur FC', 'London']]) },
  laliga: { label: 'La Liga', short: 'Liga', espn: 'esp.1', scoreCfg: { max: 4, maxTotal: 5 }, draws: true, ptsWin: 3, ptsDraw: 1, stat: 'goals', tz: 1, time: '20:45', teams: uk([["Alaves", "Deportivo Alaves, Babazorros, El Glorioso", "Vitoria-Gasteiz"], ["Athletic Club", "Athletic Bilbao, Athletic, Lions", "Bilbao"], ["Atletico Madrid", "Atletico, Atleti, Colchoneros, Rojiblancos", "Madrid"], ["Barcelona", "Barca, FC Barcelona, Blaugrana, Cules", "Barcelona"], ["Celta Vigo", "Celta, Celestes, RC Celta de Vigo", "Vigo"], ["Deportivo", "Deportivo La Coruna, Depor, Blanquiazules, Deportivo de A Coruna", "A Coruna"], ["Elche", "Elche CF, Franjiverdes", "Elche"], ["Espanyol", "RCD Espanyol, Periquitos, Pericos", "Barcelona"], ["Getafe", "Getafe CF, Azulones", "Getafe"], ["Levante", "Levante UD, Granotas", "Valencia"], ["Malaga", "Malaga CF, Boquerones", "Malaga"], ["Osasuna", "CA Osasuna, Rojillos", "Pamplona"], ["Racing Santander", "Racing, Racinguistas, Racing de Santander", "Santander"], ["Rayo Vallecano", "Rayo, Franjirrojos", "Madrid"], ["Real Betis", "Betis, Verdiblancos", "Seville"], ["Real Madrid", "Madrid, Los Blancos, Merengues, Real Madrid CF", "Madrid"], ["Real Sociedad", "La Real, Txuri-Urdin", "San Sebastian"], ["Sevilla", "Sevilla FC, Sevillistas", "Seville"], ["Valencia", "Valencia CF, Los Che", "Valencia"], ["Villarreal", "Villarreal CF, Yellow Submarine, Submarino Amarillo", "Villarreal"]], 'Spain') },
  bundesliga: { label: 'Bundesliga', short: 'BL', espn: 'ger.1', scoreCfg: { max: 4, maxTotal: 5 }, draws: true, ptsWin: 3, ptsDraw: 1, stat: 'goals', tz: 1, time: '20:45', teams: uk([["1. FC Union Berlin", "Union Berlin, Union, Die Eisernen", "Berlin"], ["Bayer Leverkusen", "Leverkusen, Bayer 04, Werkself, Bayer 04 Leverkusen", "Leverkusen"], ["Bayern Munich", "Bayern, FC Bayern, Bayern Munchen, Die Roten, FC Bayern Munich", "Munich"], ["Borussia Dortmund", "Dortmund, BVB, Die Schwarzgelben", "Dortmund"], ["Borussia Monchengladbach", "Gladbach, Monchengladbach, Die Fohlen", "Monchengladbach"], ["Eintracht Frankfurt", "Frankfurt, Eintracht, Die Adler", "Frankfurt"], ["FC Augsburg", "Augsburg, Fuggerstadter", "Augsburg"], ["FC Cologne", "Koln, FC Koln, 1. FC Koln, Cologne, Billy Goats", "Cologne"], ["Hamburg SV", "Hamburg, HSV, Hamburger SV, Die Rothosen", "Hamburg"], ["Mainz", "Mainz 05, FSV Mainz, Die Nullfunfer, 1. FSV Mainz 05", "Mainz"], ["RB Leipzig", "Leipzig, Die Roten Bullen", "Leipzig"], ["SC Freiburg", "Freiburg, Breisgau-Brasilianer", "Freiburg"], ["SC Paderborn 07", "Paderborn, SC Paderborn", "Paderborn"], ["SV Elversberg", "Elversberg", "Spiesen-Elversberg"], ["Schalke 04", "Schalke, Die Knappen, Konigsblauen, FC Schalke 04", "Gelsenkirchen"], ["TSG Hoffenheim", "Hoffenheim, TSG, TSG 1899 Hoffenheim", "Sinsheim"], ["VfB Stuttgart", "Stuttgart, VfB, Die Schwaben", "Stuttgart"], ["Werder Bremen", "Bremen, Werder, SV Werder Bremen", "Bremen"]], 'Germany') },
  seriea: { label: 'Serie A', short: 'SA', espn: 'ita.1', scoreCfg: { max: 4, maxTotal: 5 }, draws: true, ptsWin: 3, ptsDraw: 1, stat: 'goals', tz: 1, time: '20:45', teams: uk([["AC Milan", "Milan, Rossoneri, Diavolo", "Milan"], ["AS Roma", "Roma, Giallorossi, Lupi", "Rome"], ["Atalanta", "La Dea, Nerazzurri, Atalanta BC", "Bergamo"], ["Bologna", "Rossoblu, Felsinei, Bologna FC 1909, Bologna FC", "Bologna"], ["Cagliari", "Isolani, Rossoblu, Cagliari Calcio", "Cagliari"], ["Como", "Lariani, Como 1907", "Como"], ["Fiorentina", "Viola, La Viola, ACF Fiorentina", "Florence"], ["Frosinone", "Ciociari, Canarini, Frosinone Calcio", "Frosinone"], ["Genoa", "Grifone, Rossoblu, Genoa CFC", "Genoa"], ["Internazionale", "Inter, Inter Milan, Nerazzurri", "Milan"], ["Juventus", "Juve, Bianconeri, Old Lady, Juventus FC", "Turin"], ["Lazio", "Biancocelesti, Aquile, SS Lazio", "Rome"], ["Lecce", "Giallorossi, Lupi, US Lecce", "Lecce"], ["Monza", "Brianzoli, AC Monza", "Monza"], ["Napoli", "Partenopei, Azzurri, SSC Napoli", "Naples"], ["Parma", "Crociati, Ducali, Parma Calcio 1913, Parma Calcio", "Parma"], ["Sassuolo", "Neroverdi, US Sassuolo Calcio", "Sassuolo"], ["Torino", "Toro, Granata, Torino FC", "Turin"], ["Udinese", "Bianconeri, Friulani, Zebrette, Udinese Calcio", "Udine"], ["Venezia", "Lagunari, Arancioneroverdi, Venezia FC", "Venice"]], 'Italy') },
  ligue1: { label: 'Ligue 1', short: 'L1', espn: 'fra.1', scoreCfg: { max: 4, maxTotal: 5 }, draws: true, ptsWin: 3, ptsDraw: 1, stat: 'goals', tz: 1, time: '20:45', teams: uk([["AJ Auxerre", "Auxerre, AJA", "Auxerre"], ["AS Monaco", "Monaco, Les Monegasques, AS Monaco FC", "Monaco"], ["Angers", "Angers SCO, SCO", "Angers"], ["Brest", "Stade Brestois, Les Pirates, Stade Brestois 29", "Brest"], ["Le Havre AC", "Le Havre, HAC", "Le Havre"], ["Le Mans", "Le Mans FC", "Le Mans"], ["Lens", "RC Lens, Sang et Or", "Lens"], ["Lille", "LOSC, Les Dogues, Lille OSC", "Lille"], ["Lorient", "FC Lorient, Les Merlus", "Lorient"], ["Lyon", "Olympique Lyonnais, OL, Les Gones", "Lyon"], ["Marseille", "Olympique de Marseille, OM, Les Phoceens", "Marseille"], ["Nice", "OGC Nice, Les Aiglons", "Nice"], ["Paris FC", "PFC", "Paris"], ["Paris Saint-Germain", "PSG, Paris, Les Parisiens, Paris Saint-Germain FC", "Paris"], ["Stade Rennais", "Rennes, Les Rouge et Noir, Stade Rennais FC", "Rennes"], ["Strasbourg", "RC Strasbourg, Racing, RC Strasbourg Alsace", "Strasbourg"], ["Toulouse", "TFC, Les Violets, Toulouse FC", "Toulouse"], ["Troyes", "ESTAC, ES Troyes AC", "Troyes"]], 'France') },
  eredivisie: { label: 'Eredivisie', short: 'ERE', espn: 'ned.1', scoreCfg: { max: 4, maxTotal: 5 }, draws: true, ptsWin: 3, ptsDraw: 1, stat: 'goals', tz: 1, time: '20:45', teams: uk([["ADO Den Haag", "ADO, Den Haag, Ooievaars", "The Hague"], ["AZ Alkmaar", "AZ, Alkmaarders", "Alkmaar"], ["Ajax Amsterdam", "Ajax, Godenzonen, AFC Ajax", "Amsterdam"], ["Excelsior", "Excelsior Rotterdam", "Rotterdam"], ["FC Groningen", "Groningen", "Groningen"], ["FC Twente", "Twente, Tukkers", "Enschede"], ["FC Utrecht", "Utrecht", "Utrecht"], ["Feyenoord Rotterdam", "Feyenoord", "Rotterdam"], ["Fortuna Sittard", "Fortuna", "Sittard"], ["Go Ahead Eagles", "GAE, Eagles", "Deventer"], ["Heerenveen", "SC Heerenveen, Superfriezen", "Heerenveen"], ["NEC Nijmegen", "NEC", "Nijmegen"], ["PEC Zwolle", "Zwolle, Blauwvingers", "Zwolle"], ["PSV Eindhoven", "PSV, Boeren", "Eindhoven"], ["SC Cambuur", "Cambuur", "Leeuwarden"], ["Sparta Rotterdam", "Sparta", "Rotterdam"], ["Telstar", "Witte Leeuwen, SC Telstar", "Velsen"], ["Willem II", "Tricolores, Willem II Tilburg", "Tilburg"]], 'Netherlands') },
  mlb: { label: 'MLB', scoreCfg: { max: 12, maxTotal: 16 }, draws: false, ptsWin: 0, ptsDraw: 0, stat: 'home runs', tz: -5, time: '19:05', teams: us(['Arizona|Diamondbacks|Phoenix, Arizona', 'Atlanta|Braves', 'Baltimore|Orioles', 'Boston|Red Sox', 'Chicago|Cubs', 'Chicago|White Sox', 'Cincinnati|Reds', 'Cleveland|Guardians', 'Colorado|Rockies|Denver, Colorado', 'Detroit|Tigers', 'Houston|Astros', 'Kansas City|Royals', 'Los Angeles|Angels|Anaheim, California', 'Los Angeles|Dodgers', 'Miami|Marlins', 'Milwaukee|Brewers', 'Minnesota|Twins|Minneapolis, Minnesota', 'New York|Mets', 'New York|Yankees', '|Athletics|Sacramento, California', 'Philadelphia|Phillies', 'Pittsburgh|Pirates', 'San Diego|Padres', 'San Francisco|Giants', 'Seattle|Mariners', 'St. Louis|Cardinals', 'Tampa Bay|Rays|Tampa Bay, Florida', 'Texas|Rangers|Arlington, Texas', 'Toronto|Blue Jays', 'Washington|Nationals']) },
  nba: { label: 'NBA', draws: false, ptsWin: 0, ptsDraw: 0, stat: 'points', tz: -5, time: '19:30', teams: us(['Atlanta|Hawks', 'Boston|Celtics', 'Brooklyn|Nets', 'Charlotte|Hornets', 'Chicago|Bulls', 'Cleveland|Cavaliers', 'Dallas|Mavericks', 'Denver|Nuggets', 'Detroit|Pistons', 'Golden State|Warriors|San Francisco, California', 'Houston|Rockets', 'Indiana|Pacers|Indianapolis, Indiana', 'LA|Clippers|Los Angeles, California', 'Los Angeles|Lakers', 'Memphis|Grizzlies', 'Miami|Heat', 'Milwaukee|Bucks', 'Minnesota|Timberwolves|Minneapolis, Minnesota', 'New Orleans|Pelicans', 'New York|Knicks', 'Oklahoma City|Thunder', 'Orlando|Magic', 'Philadelphia|76ers', 'Phoenix|Suns', 'Portland|Trail Blazers', 'Sacramento|Kings', 'San Antonio|Spurs', 'Toronto|Raptors', 'Utah|Jazz|Salt Lake City, Utah', 'Washington|Wizards']) },
  nfl: { label: 'NFL', scoreCfg: { list: [0, 3, 6, 7, 10, 13, 14, 16, 17, 20, 21, 23, 24, 27, 28, 30, 31, 34, 35, 38] }, draws: false, ptsWin: 0, ptsDraw: 0, stat: 'touchdowns', tz: -5, time: '13:00', teams: us(['Arizona|Cardinals|Glendale, Arizona', 'Atlanta|Falcons', 'Baltimore|Ravens', 'Buffalo|Bills', 'Carolina|Panthers|Charlotte, North Carolina', 'Chicago|Bears', 'Cincinnati|Bengals', 'Cleveland|Browns', 'Dallas|Cowboys', 'Denver|Broncos', 'Detroit|Lions', 'Green Bay|Packers', 'Houston|Texans', 'Indianapolis|Colts', 'Jacksonville|Jaguars', 'Kansas City|Chiefs', 'Las Vegas|Raiders', 'Los Angeles|Chargers', 'Los Angeles|Rams', 'Miami|Dolphins', 'Minnesota|Vikings|Minneapolis, Minnesota', 'New England|Patriots|Foxborough, Massachusetts', 'New Orleans|Saints', 'New York|Giants', 'New York|Jets', 'Philadelphia|Eagles', 'Pittsburgh|Steelers', 'San Francisco|49ers', 'Seattle|Seahawks', 'Tampa Bay|Buccaneers|Tampa, Florida', 'Tennessee|Titans|Nashville, Tennessee', 'Washington|Commanders']) },
  nhl: { label: 'NHL', scoreCfg: { max: 7, maxTotal: 10 }, draws: false, otl: true, ptsWin: 2, ptsDraw: 0, ptsOtl: 1, ptsTie: 1, stat: 'goals', tz: -5, time: '19:00', teams: us(['Anaheim|Ducks', 'Boston|Bruins', 'Buffalo|Sabres', 'Calgary|Flames', 'Carolina|Hurricanes|Raleigh, North Carolina', 'Chicago|Blackhawks', 'Colorado|Avalanche|Denver, Colorado', 'Columbus|Blue Jackets', 'Dallas|Stars', 'Detroit|Red Wings', 'Edmonton|Oilers', 'Florida|Panthers|Sunrise, Florida', 'Los Angeles|Kings', 'Minnesota|Wild|Saint Paul, Minnesota', 'Montreal|Canadiens', 'Nashville|Predators', 'New Jersey|Devils|Newark, New Jersey', 'New York|Islanders', 'New York|Rangers', 'Ottawa|Senators', 'Philadelphia|Flyers', 'Pittsburgh|Penguins', 'San Jose|Sharks', 'Seattle|Kraken', 'St. Louis|Blues', 'Tampa Bay|Lightning|Tampa, Florida', 'Toronto|Maple Leafs', 'Utah|Mammoth|Salt Lake City, Utah', 'Vancouver|Canucks', 'Vegas|Golden Knights|Las Vegas, Nevada', 'Washington|Capitals', 'Winnipeg|Jets']) },
  other: { label: 'Other sport or league', teams: [] }
};
// football: the Premier League plus the European leagues, one section in the sport switcher
const FOOTBALL = ['epl', 'laliga', 'bundesliga', 'seriea', 'ligue1', 'eredivisie'];
const isFootball = sp => FOOTBALL.includes(sp);
const sectionOf = sp => isFootball(sp) ? 'epl' : sp;
const cfg = () => { const g = S.game, p = SPORTS[g.sport] || SPORTS.epl; return g.sport === 'other' ? { draws: !!g.custom?.draws, otl: false, ptsWin: +g.custom?.ptsWin || 0, ptsDraw: +g.custom?.ptsDraw || 0, stat: g.custom?.stat ?? 'goals', scoreCfg: { max: 5, maxTotal: 7 } } : p; };

const today = () => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
const blank = sport => { const p = SPORTS[sport] || SPORTS.epl; return { sport, date: today(), time: p.time || '15:00', tz: p.tz ?? 0, moonOverride: '', custom: { draws: true, ptsWin: 3, ptsDraw: 1, stat: 'goals' }, home: { name: '', aliases: '', city: '', firstGame: '' }, away: { name: '', aliases: '', city: '', firstGame: '' }, phrases: [], people: [], records: [], keyDates: [], numbers: [] }; };
;
/* js/data/library.js */
/* Phrase library: words and names checked in every decode */
const LIB_DEFAULT = ['Pi Day', 'Three point one four', 'Skull and Bones', 'Skull and Crossbones', 'Jesuit Order', 'Society of Jesus', 'Jesuit', 'Freemasonry', 'Freemason', 'Scottish Rite', 'Bavarian Illuminati', 'Illuminati', 'Pope Francis', 'Pope Leo', 'Vatican', 'Knights Templar', 'Ignatius of Loyola', 'Loyola'];
/* Generic phrases: made only of everyday words (win, team, season, Friday ...) or three letters or fewer. They fit any match,
   so the decode skips them unless you keep one (Library page). Names and symbols stay. */
const GENERIC_WORDS = new Set(('game games match matches win wins winner winning lose loses loss losing draw tie team teams club player players score scores scorer goal goals point points sport sports ' +
  'football soccer hockey baseball basketball league season cup final finals champion champions championship title victory defeat home away coach captain stadium arena ball puck play plays playoff playoffs first last next one two three ' +
  'day days night week month year today tonight tomorrow yesterday time date number numbers code name names big new old great good best top people man men woman women world life ' +
  'monday tuesday wednesday thursday friday saturday sunday january february march april may june july august september october november december').split(' '));
const GENERIC_SKIP = new Set(['the', 'a', 'an', 'of', 'and', 'in', 'on', 'at', 'to', 'for', 'by', 'vs']);
function genericPhrase(p) {
  const w = String(p || '').toLowerCase().match(/[\p{L}\d]+/gu) || [], core = w.filter(x => !GENERIC_SKIP.has(x));
  if (!core.length) return 'filler words only';
  if (core.every(x => GENERIC_WORDS.has(x))) return core.length > 1 ? 'everyday words only' : 'everyday word';
  return w.join('').length <= 3 ? 'too short' : '';
}
const libSkips = (st, p) => st.skipGeneric !== false && !!genericPhrase(p) && !(st.libKeep || []).includes(String(p).toLowerCase());
const libUsed = st => (st.library || []).filter(p => !libSkips(st, p));
;
/* js/data/rule-fav.js */
/* Which result each rule type favoured in the matches decoded before the freeze stored it itself (OFFICIAL[id].fav). */
const RULE_FAV = {"anaheim-ducks-vegas-golden-knights-2026-12-22":{"away":["team","lib","datec","phrase","num","bday","custom","chain","ev_soc","ev_s911","ev_pap","ev_moon","ev_trag","ev_hist","ev_hol","season"],"home":["name","sky","doy","ev_ecl","ev_pi","ev_sport","club"]},"tampa-bay-lightning-st-louis-blues-2026-12-22":{"away":["team","name","sky","doy","ev_soc","ev_s911","ev_pi"],"home":["lib","datec","num","bday","teamdate","custom","chain","ev_pap","ev_ecl","ev_moon","ev_trag","ev_hist","ev_sport","ev_hol","season","club"]},"columbus-blue-jackets-montreal-canadiens-2026-12-22":{"away":["team","datec","age","echo","ev_soc","ev_s911","ev_pap","ev_moon","ev_trag","ev_sport","ev_hol","club"],"home":["name","lib","sky","num","doy","bday","teamdate","custom","chain","ev_ecl","ev_pi","ev_hist","season"]},"new-york-islanders-boston-bruins-2026-12-22":{"home":["team","datec","bday","custom","chain","ev_soc","ev_pap","ev_moon","ev_trag","ev_hist","ev_sport","ev_hol","season","club"],"away":["name","lib","sky","phrase","num","doy","teamdate","age","echo","ev_s911","ev_ecl","ev_pi"]},"new-york-rangers-new-jersey-devils-2026-12-22":{"away":["team","lib","datec","sky","teamdate","custom","chain","ev_s911","ev_pap","ev_ecl","ev_hist","ev_sport","ev_hol","season"],"home":["name","phrase","num","doy","bday","age","echo","ev_soc","ev_pi","ev_moon","ev_trag","club"]},"pittsburgh-penguins-buffalo-sabres-2026-12-22":{"home":["team","name","lib","sky","num","doy","teamdate","custom","ev_s911","ev_pap","ev_ecl","ev_pi","ev_trag","ev_sport","season"],"away":["datec","phrase","bday","chain","ev_soc","ev_moon","ev_hist","club"]},"detroit-red-wings-toronto-maple-leafs-2026-12-22":{"home":["team","name","datec","phrase","num","custom","chain","ev_soc","ev_pap","ev_pi","ev_moon","ev_trag","ev_sport","season"],"away":["lib","sky","doy","bday","teamdate","age","echo","ev_s911","ev_ecl","ev_hist","club"]},"nashville-predators-winnipeg-jets-2026-12-22":{"home":["team","lib","sky","num","doy","bday","custom","chain","ev_s911","ev_ecl","ev_sport"],"away":["name","datec","teamdate","ev_soc","ev_pap","ev_pi","ev_moon","ev_trag","ev_hist","ev_hol","season","club"]},"dallas-stars-calgary-flames-2026-12-22":{"home":["team","lib","phrase","doy","custom","ev_s911","ev_pi","ev_hist","ev_sport","club"],"away":["name","datec","sky","num","bday","teamdate","chain","ev_soc","ev_pap","ev_ecl","ev_moon","ev_trag","ev_hol","season"]},"minnesota-wild-los-angeles-kings-2026-12-22":{"away":["team","sky","num","doy","bday","custom","echo","ev_soc","ev_s911","ev_pap","ev_moon","ev_hist","ev_sport","season","club"],"home":["name","lib","datec","teamdate","chain","ev_ecl","ev_pi","ev_trag","ev_hol"]},"seattle-kraken-san-jose-sharks-2026-12-22":{"home":["team","name","sky","num","doy","teamdate","age","ev_pap","ev_ecl","ev_trag","ev_sport","ev_hol"],"away":["lib","datec","bday","custom","chain","ev_soc","ev_s911","ev_pi","ev_moon","ev_hist","season","club"]},"philadelphia-flyers-columbus-blue-jackets-2026-12-21":{"away":["team","lib","datec","sky","teamdate","custom","ev_soc","ev_s911","ev_pap","ev_ecl","ev_moon","ev_trag","ev_hist","ev_sport","ev_hol","season"],"home":["name","phrase","num","doy","bday","ev_pi","club"]},"toronto-maple-leafs-washington-capitals-2026-12-21":{"home":["team","sky","phrase","num","bday","teamdate","chain","echo","ev_ecl","ev_pi","ev_trag","ev_sport","ev_hol","season","club"],"away":["name","lib","datec","doy","age","custom","ev_soc","ev_s911","ev_pap","ev_moon","ev_hist"]},"florida-panthers-st-louis-blues-2026-12-21":{"away":["team","name","datec","sky","phrase","doy","teamdate","echo","ev_soc","ev_s911","ev_pap","ev_ecl","ev_pi","ev_trag","ev_hist"],"home":["lib","num","bday","age","custom","chain","ev_moon","ev_sport","season","club"]},"vancouver-canucks-utah-mammoth-2026-12-21":{"home":["team","name","lib","datec","doy","bday","teamdate","age","custom","ev_soc","ev_s911","ev_pap","ev_ecl","ev_pi","ev_trag","ev_sport","season","club"],"away":["sky","num","chain","echo","ev_moon","ev_hist","ev_hol"]},"vegas-golden-knights-carolina-hurricanes-2026-12-21":{"away":["team","name","lib","doy","teamdate","chain","ev_s911","ev_moon","ev_trag","ev_sport"],"home":["datec","sky","phrase","num","bday","age","ev_soc","ev_pap","ev_ecl","ev_pi","ev_hist","season","club"]},"chelsea-aston-villa-2026-12-21":{"home":["team","name","sky","doy","teamdate","chain","ev_pap","ev_ecl","ev_pi","ev_hist","ev_hol"],"away":["lib","num","bday","age","ev_s911","ev_sport"],"draw":["datec","ann","ev_soc","ev_moon","ev_trag","season","club"]},"athletic-club-real-betis-2026-12-21":{"home":["team","lib","custom","echo","ev_s911","ev_pap","ev_pi","ev_moon","season"],"away":["datec","sky","doy","chain","ev_soc","ev_trag","ev_hist","ev_sport","club"],"draw":["phrase","num","teamdate","ev_ecl","ev_hol"]},"rayo-vallecano-malaga-2026-12-20":{"away":["team","lib","sky","chain","ev_s911","ev_ecl"],"home":["datec","ev_pi","ev_trag","ev_hist","club"],"draw":["phrase","num","doy","teamdate","custom","ev_soc","ev_pap","ev_moon","ev_sport","ev_hol","season"]},"celta-vigo-atletico-madrid-2026-12-20":{"away":["team","lib","sky","phrase","teamdate","custom","echo","ev_pap","ev_trag","ev_hist"],"home":["datec","ev_ecl","ev_moon","ev_sport","ev_hol","season"],"draw":["num","ev_soc","ev_s911","club"]},"alaves-elche-2026-12-20":{"away":["team","teamdate","ev_s911","ev_moon","ev_hist"],"draw":["lib","num","doy","chain","echo","ev_soc","ev_ecl","ev_sport","season","club"],"home":["datec","sky","custom","ev_pap","ev_pi","ev_trag"]},"getafe-levante-2026-12-20":{"draw":["team","datec","sky","doy","echo","ev_ecl","ev_moon","ev_trag","ev_hist"],"home":["lib","num","teamdate","custom","chain","ev_soc","ev_s911","ev_pap","ev_sport","season","club"],"away":["ev_pi"]},"deportivo-real-madrid-2026-12-20":{"away":["team","datec","teamdate","ev_soc","ev_pap","ev_pi","ev_moon"],"home":["lib","phrase","custom","ev_ecl","ev_trag"],"draw":["num","doy","chain","ev_s911","ev_hist","ev_sport","season","club"]},"sc-freiburg-vfb-stuttgart-2026-12-20":{"draw":["team","lib","phrase","num","chain","ev_s911","ev_pap","ev_ecl","ev_pi","ev_sport"],"home":["datec","sky","custom","ev_hist"],"away":["doy","teamdate","ev_soc","ev_moon","ev_trag","ev_hol","season","club"]},"1-fc-union-berlin-tsg-hoffenheim-2026-12-20":{"draw":["team","phrase","ev_hist","club"],"home":["lib","datec","sky","num","chain","ev_soc","ev_s911","ev_pap","ev_ecl","ev_moon","ev_sport"],"away":["teamdate","custom","ev_pi","ev_trag","season"]},"schalke-04-borussia-monchengladbach-2026-12-20":{"home":["team","lib","sky","echo","ev_moon","ev_sport","ev_hol","club"],"away":["datec","phrase","teamdate","custom","chain","ev_soc","ev_pap","ev_ecl","ev_pi","season"],"draw":["num","doy","ev_s911","ev_trag","ev_hist"]},"fiorentina-bologna-2026-12-20":{"draw":["team","lib","ev_ecl","ev_trag","ev_hist","club"],"home":["datec","sky","num","teamdate","chain","ev_soc","ev_s911","ev_pi","ev_sport","season"],"away":["custom","ev_pap","ev_moon","ev_hol"]},"torino-cagliari-2026-12-20":{"home":["team","datec","custom","ev_pi","ev_moon","ev_hol","season","club"],"draw":["lib","sky","ev_s911","ev_pap","ev_trag","ev_sport"],"away":["num","doy","chain","ev_soc","ev_ecl","ev_hist"]},"venezia-monza-2026-12-20":{"draw":["team","lib","ev_soc","ev_pap","ev_pi","season"],"home":["datec","sky","echo","ev_ecl","ev_moon"],"away":["phrase","num","doy","teamdate","custom","chain","ev_s911","ev_trag","ev_hist","ev_sport","ev_hol","club"]},"genoa-udinese-2026-12-20":{"home":["team","num","doy","ev_s911","ev_pap","ev_moon"],"away":["lib","teamdate","chain","ev_soc","ev_pi","ev_trag","ev_hist"],"draw":["datec","sky","custom","ev_ecl","ev_sport"]},"atalanta-napoli-2026-12-20":{"home":["team","lib","sky","phrase","num","chain","ev_pap","ev_ecl","ev_hist","season","club"],"draw":["datec","echo","ev_s911","ev_trag"],"away":["teamdate","ev_soc","ev_pi","ev_moon","ev_sport","ev_hol"]},"nec-nijmegen-ado-den-haag-2026-12-20":{"away":["team","lib","num","ev_s911"],"draw":["datec","sky","teamdate","ev_pi","ev_hist"],"home":["custom","chain","ev_soc","ev_pap","ev_ecl","ev_moon","ev_trag","ev_sport","ev_hol","season"]},"feyenoord-rotterdam-fc-twente-2026-12-20":{"away":["team","datec","custom","echo","ev_soc","ev_sport","ev_hol"],"draw":["lib","num","doy","ev_s911","ev_pap","ev_hist","club"],"home":["sky","teamdate","chain","ev_ecl","ev_pi","ev_trag","season"]},"sc-cambuur-fc-groningen-2026-12-20":{"away":["team","sky","phrase","num","custom","chain","echo","ev_soc","ev_s911","ev_pap","ev_ecl","ev_trag","season"],"draw":["lib","datec","ev_pi","ev_moon","ev_hist","ev_sport"],"home":["doy","teamdate","club"]},"go-ahead-eagles-ajax-amsterdam-2026-12-20":{"draw":["team","lib","custom","ev_s911","ev_ecl","ev_sport","ev_hol","club"],"home":["datec","sky","echo"],"away":["phrase","num","doy","teamdate","chain","ev_soc","ev_pap","ev_moon","ev_trag","ev_hist"]},"psv-eindhoven-pec-zwolle-2026-12-20":{"home":["team","datec","sky","phrase","num","teamdate","ev_soc","ev_pap","ev_ecl","ev_moon","ev_trag","ev_hol","season","club"],"draw":["lib","ev_s911","ev_pi","ev_sport"],"away":["doy","chain","ev_hist"]},"buffalo-sabres-los-angeles-kings-2026-12-20":{"home":["team","sky","num","doy","teamdate","custom","chain","ev_soc","ev_pap","ev_ecl","ev_pi","ev_moon","ev_trag","ev_hol","season"],"away":["name","lib","datec","phrase","bday","echo","ev_s911","ev_hist","ev_sport","club"]},"detroit-red-wings-tampa-bay-lightning-2026-12-20":{"away":["team","name","lib","num","teamdate","custom","ev_soc","ev_s911","ev_ecl","ev_trag","ev_hist","ev_sport","ev_hol","season","club"],"home":["datec","sky","doy","bday","age","chain","ev_pap","ev_pi","ev_moon"]},"winnipeg-jets-dallas-stars-2026-12-20":{"home":["team","name","sky","phrase","doy","teamdate","custom","chain","echo","ev_pap","ev_ecl","ev_moon","ev_trag","ev_hist","ev_sport","club"],"away":["lib","datec","num","bday","ev_soc","ev_s911","ev_pi","season"]},"chicago-blackhawks-ottawa-senators-2026-12-20":{"away":["team","lib","sky","num","bday","venue","teamdate","age","custom","chain","ev_soc","ev_s911","ev_pap","ev_pi","ev_hol","season"],"home":["name","datec","phrase","doy","echo","ev_ecl","ev_moon","ev_trag","ev_hist","ev_sport","club"]},"boston-bruins-philadelphia-flyers-2026-12-20":{"home":["team","lib","num","doy","bday","teamdate","ev_pap","ev_pi","ev_moon"],"away":["name","datec","sky","phrase","custom","ev_soc","ev_s911","ev_ecl","ev_trag","ev_hist","ev_sport","ev_hol","club"]},"new-jersey-devils-nashville-predators-2026-12-20":{"away":["team","name","datec","sky","num","doy","age","echo","ev_soc","ev_s911","ev_ecl","ev_moon","ev_trag","ev_hol"],"home":["lib","phrase","bday","custom","chain","ev_pap","ev_pi","ev_hist","ev_sport","season","club"]},"new-york-islanders-new-york-rangers-2026-12-20":{"home":["team","name","lib","sky","phrase","num","doy","age","chain","ev_soc","ev_pap","ev_pi","ev_moon","ev_trag","ev_hist","ev_hol","season"],"away":["datec","bday","teamdate","custom","echo","ev_s911","ev_ecl","ev_sport","club"]},"edmonton-oilers-anaheim-ducks-2026-12-20":{"away":["team","lib","phrase","bday","ev_pap","ev_pi","ev_moon","ev_hist","ev_sport","ev_hol","club"],"home":["name","datec","sky","num","doy","teamdate","custom","chain","ev_soc","ev_s911","ev_ecl","ev_trag","season"]},"colorado-avalanche-seattle-kraken-2026-12-20":{"home":["team","lib","teamdate","ev_soc","ev_pap","ev_pi","ev_sport"],"away":["name","datec","sky","phrase","num","doy","bday","age","custom","ev_s911","ev_ecl","ev_moon","ev_trag","ev_hist","season","club"]},"brighton-ipswich-2026-12-20":{"draw":["team","lib","num","bday","ann","teamdate","chain","ev_ecl","ev_pi","club"],"away":["name","datec","age","ev_s911","ev_pap","ev_hist","ev_sport","season"],"home":["sky","custom","ev_soc","ev_moon","ev_trag","ev_hol"]},"nottingham-forest-everton-2026-12-20":{"draw":["team","sky","teamdate","age","chain","ev_pap","ev_sport","ev_hol"],"away":["name","datec","phrase","ev_s911","ev_ecl","ev_pi","ev_trag"],"home":["lib","num","doy","bday","ann","custom","echo","ev_soc","ev_hist","club"]},"sunderland-crystal-palace-2026-12-20":{"home":["team","name","lib","num","doy","teamdate","age","echo","ev_s911","ev_moon","ev_hist","ev_hol","season"],"away":["datec","sky","ann","custom","chain","ev_pap","ev_ecl","ev_trag","ev_sport"],"draw":["bday","ev_soc","ev_pi","club"]},"arsenal-manchester-united-2026-12-20":{"home":["team","num","doy","age","custom","echo","ev_soc","ev_s911","ev_pi","ev_moon","ev_hist","ev_sport","ev_hol","club"],"draw":["name","lib","datec","sky","phrase","ann","teamdate","chain","ev_pap","ev_ecl","ev_trag","season"],"away":["bday"]},"new-jersey-devils-boston-bruins-2026-12-19":{"away":["team","datec","sky","phrase","num","doy","teamdate","custom","ev_soc","ev_s911","ev_pap","ev_pi","ev_hist"],"home":["name","lib","bday","age","chain","echo","ev_ecl","ev_moon","ev_trag","ev_sport","club"]},"florida-panthers-calgary-flames-2026-12-19":{"home":["team","lib","datec","phrase","num","teamdate","age","chain","ev_soc","ev_pap","ev_ecl","ev_moon","ev_hist","ev_sport"],"away":["name","sky","doy","bday","custom","echo","ev_s911","ev_pi","ev_trag","ev_hol","club"]},"edmonton-oilers-utah-mammoth-2026-12-19":{"home":["team","name","lib","datec","sky","phrase","doy","bday","teamdate","age","custom","chain","ev_soc","ev_pap","ev_moon","ev_trag","ev_hist"],"away":["num","ev_s911","ev_ecl","ev_pi","ev_sport","ev_hol","season","club"]},"toronto-maple-leafs-tampa-bay-lightning-2026-12-19":{"away":["team","name","num","teamdate","custom","chain","ev_soc","ev_s911","ev_pi","ev_moon","ev_hist","season"],"home":["lib","datec","sky","phrase","doy","bday","echo","ev_pap","ev_ecl","ev_trag","ev_sport","ev_hol","club"]},"washington-capitals-st-louis-blues-2026-12-19":{"home":["team","name","num","age","custom","ev_s911","ev_pap","club"],"away":["lib","datec","sky","doy","bday","teamdate","chain","echo","ev_soc","ev_ecl","ev_pi","ev_trag","ev_hist","ev_sport","ev_hol","season"]},"columbus-blue-jackets-los-angeles-kings-2026-12-19":{"home":["team","datec","sky","num","doy","teamdate","custom","ev_s911","season","club"],"away":["name","lib","bday","age","chain","echo","ev_soc","ev_pap","ev_ecl","ev_pi","ev_moon","ev_trag","ev_hist","ev_sport"]},"minnesota-wild-montreal-canadiens-2026-12-19":{"away":["team","sky","doy","teamdate","ev_pap","ev_ecl","ev_pi","ev_trag","ev_hist","ev_sport","season","club"],"home":["name","lib","datec","num","bday","ev_soc","ev_s911","ev_moon"]},"winnipeg-jets-dallas-stars-2026-12-19":{"home":["team","lib","datec","sky","phrase","doy","ev_soc","ev_pap","ev_ecl","ev_moon","ev_trag","ev_hol","season"],"away":["name","num","bday","teamdate","custom","chain","echo","ev_s911","ev_pi","ev_hist","ev_sport","club"]},"vancouver-canucks-san-jose-sharks-2026-12-19":{"away":["team","name","lib","num","teamdate","age","custom","ev_ecl","ev_pi","ev_moon","ev_trag","ev_sport","club"],"home":["datec","sky","phrase","doy","bday","ev_soc","ev_s911","ev_pap","ev_hist","ev_hol"]},"brentford-newcastle-2026-12-19":{"home":["team","lib","ev_ecl","ev_trag","ev_sport","ev_hol","club"],"away":["name","datec","sky","bday","ann","age","custom","echo","ev_s911","ev_pi"],"draw":["num","doy","teamdate","ev_soc","ev_pap","ev_hist"]},"bournemouth-coventry-2026-12-19":{"draw":["team","teamdate","age","chain","ev_soc","ev_s911","ev_moon","ev_sport"],"away":["name","datec","num","doy","bday","ann","ev_trag","ev_hist","season"],"home":["lib","sky","custom","ev_pap","ev_ecl","ev_pi"]},"leeds-fulham-2026-12-19":{"home":["team","name","bday","age","echo","ev_moon","ev_hol","season","club"],"away":["lib","phrase","ann","custom","ev_hist"],"draw":["datec","sky","num","doy","teamdate","chain","ev_soc","ev_s911","ev_pap","ev_ecl","ev_pi","ev_trag","ev_sport"]},"manchester-city-hull-2026-12-19":{"away":["team","datec","teamdate","custom","ev_hol","season"],"draw":["lib","sky","ev_soc","ev_s911","ev_pap","ev_ecl","ev_trag","ev_sport"],"home":["doy","age","ev_pi","ev_hist","club"]},"liverpool-tottenham-2026-12-19":{"away":["team","datec","phrase","num","ann","custom"],"home":["name","lib","sky","doy","bday","age","ev_soc","ev_pap","ev_pi","ev_trag","ev_hist","club"],"draw":["teamdate","chain","ev_s911","ev_sport","season"]},"frosinone-lazio-2026-12-18":{"draw":["team","lib","datec","echo","ev_soc","ev_s911","ev_ecl","ev_pi","ev_hist"],"home":["sky","phrase","num","teamdate","club"],"away":["doy","custom","chain","ev_pap","ev_trag","ev_sport","ev_hol","season"]},"lecce-internazionale-2026-12-18":{"home":["team","ev_moon"],"away":["lib","datec","sky","num","teamdate","custom","chain","ev_s911","ev_ecl","ev_pi","ev_trag","ev_hist","ev_sport","season"],"draw":["ev_soc","ev_pap"]},"bayern-munich-werder-bremen-2026-12-18":{"home":["team","sky","custom","ev_soc","ev_s911","ev_pap","ev_ecl","ev_pi","ev_trag","ev_hol","season"],"away":["lib","phrase","doy","teamdate","ev_moon","ev_hist","ev_sport","club"],"draw":["datec","num","chain"]},"ottawa-senators-chicago-blackhawks-2026-12-18":{"home":["team","sky","phrase","venue","ev_moon","ev_hol","season","club"],"away":["name","lib","datec","num","doy","bday","teamdate","chain","ev_soc","ev_s911","ev_pap","ev_ecl","ev_pi","ev_trag","ev_hist","ev_sport"]},"new-york-rangers-nashville-predators-2026-12-18":{"away":["team","name","datec","phrase","doy","teamdate","echo","ev_soc","ev_s911","ev_ecl","ev_moon","ev_hist"],"home":["lib","sky","num","bday","custom","chain","ev_pap","ev_pi","ev_trag","ev_sport","ev_hol","club"]},"philadelphia-flyers-detroit-red-wings-2026-12-18":{"away":["team","datec","num","doy","bday","custom","chain","ev_sport","season","club"],"home":["name","lib","sky","phrase","teamdate","ev_soc","ev_s911","ev_pap","ev_ecl","ev_pi","ev_moon","ev_trag","ev_hist","ev_hol"]},"pittsburgh-penguins-seattle-kraken-2026-12-18":{"home":["team","lib","sky","bday","teamdate","custom","ev_soc","ev_pap","ev_pi","ev_moon","ev_trag","ev_sport","club"],"away":["name","datec","phrase","num","doy","chain","ev_s911","ev_ecl","ev_hist","ev_hol","season"]},"buffalo-sabres-montreal-canadiens-2026-12-18":{"away":["team","name","lib","chain","ev_soc","ev_s911","ev_pap","ev_ecl","ev_pi","ev_trag","ev_hist"],"home":["datec","sky","num","doy","bday","teamdate","custom","echo","ev_moon","ev_sport","ev_hol","club"]},"minnesota-wild-anaheim-ducks-2026-12-18":{"home":["team","datec","num","bday","teamdate","chain","ev_soc","ev_s911","ev_ecl","ev_trag","ev_hol","season"],"away":["name","lib","sky","phrase","doy","age","custom","echo","ev_pap","ev_pi","ev_moon","ev_hist","ev_sport","club"]},"colorado-avalanche-carolina-hurricanes-2026-12-18":{"away":["team","name","sky","phrase","teamdate","chain","ev_soc","ev_s911","ev_pi","ev_hist","season","club"],"home":["lib","datec","num","doy","bday","age","echo","ev_pap","ev_ecl","ev_moon","ev_trag","ev_sport","ev_hol"]},"vegas-golden-knights-new-york-islanders-2026-12-18":{"home":["team","name","lib","sky","phrase","num","doy","bday","teamdate","chain","ev_s911","ev_pi","ev_moon","ev_sport","season"],"away":["datec","custom","echo","ev_soc","ev_pap","ev_ecl","ev_trag","ev_hist","club"]},"boston-bruins-st-louis-blues-2026-12-17":{"away":["team","name","datec","num","doy","teamdate","age","custom","echo","ev_soc","ev_s911","ev_pap","ev_ecl","ev_pi","ev_moon","ev_trag","season"],"home":["lib","sky","bday","chain","ev_hist","ev_sport","ev_hol","club"]},"tampa-bay-lightning-calgary-flames-2026-12-17":{"home":["team","name","lib","datec","doy","bday","age","chain","ev_soc","ev_ecl","ev_pi","ev_hist","ev_hol","season","club"],"away":["sky","phrase","num","teamdate","custom","ev_s911","ev_pap","ev_moon","ev_trag","ev_sport"]},"pittsburgh-penguins-los-angeles-kings-2026-12-17":{"away":["team","datec","sky","num","doy","bday","teamdate","age","custom","echo","ev_s911","ev_ecl","club"],"home":["name","lib","phrase","chain","ev_soc","ev_pap","ev_pi","ev_moon","ev_trag","ev_hist","ev_sport","ev_hol"]},"washington-capitals-detroit-red-wings-2026-12-17":{"away":["team","name","lib","datec","num","doy","teamdate","age","echo","ev_pap","ev_ecl","ev_moon","ev_trag","ev_hist","ev_sport","season","club"],"home":["sky","phrase","bday","custom","chain","ev_soc","ev_s911","ev_pi","ev_hol"]},"columbus-blue-jackets-seattle-kraken-2026-12-17":{"away":["name","datec","num","bday","teamdate","chain","ev_soc","ev_s911","ev_pap","ev_trag","ev_sport","club"],"home":["lib","sky","doy","custom","echo","ev_ecl","ev_pi","ev_moon","ev_hist","ev_hol","season"]},"new-jersey-devils-toronto-maple-leafs-2026-12-17":{"home":["team","datec","sky","num","bday","teamdate","age","chain","echo","ev_soc","ev_ecl","ev_moon","ev_hist","ev_sport","ev_hol","season","club"],"away":["name","lib","doy","custom","ev_s911","ev_pap","ev_pi","ev_trag"]},"edmonton-oilers-dallas-stars-2026-12-17":{"home":["team","lib","sky","phrase","num","bday","teamdate","custom","chain","ev_trag","ev_hol","season","club"],"away":["name","datec","doy","age","echo","ev_soc","ev_s911","ev_pap","ev_ecl","ev_pi","ev_moon","ev_hist","ev_sport"]},"utah-mammoth-carolina-hurricanes-2026-12-17":{"away":["team","lib","datec","sky","phrase","doy","age","ev_soc","ev_pap","ev_ecl","ev_pi","ev_moon","ev_trag","club"],"home":["name","num","bday","teamdate","custom","chain","echo","ev_s911","ev_hist","ev_sport","ev_hol","season"]},"colorado-avalanche-new-york-islanders-2026-12-16":{"home":["team","name","lib","doy","teamdate","age","custom","ev_soc","ev_s911","ev_pi","ev_hist","ev_hol"],"away":["datec","sky","num","chain","echo","ev_pap","ev_ecl","ev_moon","ev_trag","ev_sport","season","club"]},"philadelphia-flyers-new-york-rangers-2026-12-16":{"away":["team","lib","sky","phrase","doy","custom","ev_soc","ev_s911","ev_pap","ev_ecl","ev_pi","ev_moon","ev_trag","ev_hist","ev_hol","season","club"],"home":["name","datec","num","bday","teamdate","chain","ev_sport"]},"anaheim-ducks-vancouver-canucks-2026-12-16":{"home":["team","sky","phrase","bday","chain","ev_s911","ev_pap","ev_ecl","ev_pi","ev_hist","ev_hol"],"away":["name","lib","datec","doy","teamdate","custom","echo","ev_soc","ev_moon","ev_trag","ev_sport","season","club"]},"vegas-golden-knights-san-jose-sharks-2026-12-16":{"away":["team","lib","datec","sky","num","ev_s911","ev_pap","ev_ecl","ev_pi","ev_trag","ev_hol","club"],"home":["name","doy","bday","teamdate","custom","chain","ev_soc","ev_moon","ev_hist","ev_sport"]},"boston-bruins-florida-panthers-2026-12-15":{"away":["team","name","lib","phrase","teamdate","custom","ev_soc","ev_s911","ev_pap","ev_moon","ev_hist","ev_hol"],"home":["datec","sky","num","doy","bday","chain","echo","ev_ecl","ev_pi","ev_trag","ev_sport","season","club"]},"buffalo-sabres-calgary-flames-2026-12-15":{"home":["team","sky","phrase","chain","echo","ev_soc","ev_s911","ev_pap"],"away":["name","lib","datec","num","doy","teamdate","age","custom","ev_ecl","ev_pi","ev_moon","ev_trag","ev_hist","ev_sport","ev_hol","season","club"]},"new-jersey-devils-new-york-rangers-2026-12-15":{"away":["team","name","lib","phrase","bday","echo","ev_s911","ev_pap","ev_ecl","ev_hol"],"home":["datec","sky","num","doy","teamdate","custom","chain","ev_soc","ev_pi","ev_moon","ev_trag","ev_hist","ev_sport","season","club"]},"pittsburgh-penguins-tampa-bay-lightning-2026-12-15":{"home":["team","lib","datec","sky","phrase","num","bday","teamdate","age","custom","chain","ev_pap","ev_ecl","ev_trag","ev_hist","club"],"away":["name","doy","ev_soc","ev_s911","ev_pi","ev_moon","ev_sport","ev_hol","season"]},"columbus-blue-jackets-carolina-hurricanes-2026-12-15":{"home":["team","name","lib","datec","sky","num","doy","bday","teamdate","chain","echo","ev_pap","ev_pi","ev_moon","ev_hist","ev_sport","club"],"away":["custom","ev_s911","ev_ecl","ev_trag","ev_hol","season"]},"detroit-red-wings-los-angeles-kings-2026-12-15":{"away":["team","datec","bday","teamdate","custom","chain","ev_soc","ev_pap","ev_ecl","ev_hist","ev_sport","ev_hol"],"home":["name","lib","sky","num","doy","age","ev_s911","ev_moon","ev_trag","season","club"]},"st-louis-blues-winnipeg-jets-2026-12-15":{"away":["team","lib","datec","sky","num","doy","teamdate","age","custom","chain","ev_soc","ev_pap","ev_pi","ev_trag","ev_hist","ev_sport","club"],"home":["name","bday","ev_s911","ev_ecl","ev_moon","ev_hol"]},"nashville-predators-seattle-kraken-2026-12-15":{"home":["team","lib","sky","phrase","bday","custom","chain","ev_s911","ev_pap","ev_ecl","ev_pi","ev_moon","ev_hist"],"away":["name","datec","num","doy","teamdate","ev_soc","ev_trag","ev_sport","ev_hol","season","club"]},"minnesota-wild-toronto-maple-leafs-2026-12-15":{"home":["team","sky","doy","bday","teamdate","chain","ev_s911","ev_ecl","ev_pi","ev_moon","ev_trag","ev_hist"],"away":["name","lib","datec","phrase","num","age","custom","echo","ev_soc","ev_pap","ev_sport","ev_hol","season","club"]},"utah-mammoth-new-york-islanders-2026-12-15":{"home":["team","num","bday","chain","echo","ev_ecl","ev_hist","ev_hol"],"away":["name","lib","datec","sky","phrase","doy","teamdate","age","custom","ev_soc","ev_s911","ev_pap","ev_pi","ev_moon","ev_trag","ev_sport","season","club"]},"dallas-stars-washington-capitals-2026-12-15":{"away":["team","name","lib","sky","phrase","bday","teamdate","custom","ev_pap","ev_ecl","ev_pi","ev_hist","ev_sport","ev_hol"],"home":["datec","num","doy","chain","ev_soc","ev_s911","ev_moon","ev_trag","season","club"]},"hull-tottenham-2026-12-14":{"away":["team","datec","custom","echo","ev_s911","ev_moon","ev_trag","ev_hist","ev_hol","season","club"],"draw":["name","lib","phrase","num","teamdate","chain","ev_soc","ev_pi"],"home":["sky","doy","ann","ev_pap","ev_ecl"]},"philadelphia-flyers-florida-panthers-2026-12-14":{"home":["team","doy","age","echo","ev_soc","ev_hist","ev_hol"],"away":["name","lib","datec","sky","num","bday","teamdate","custom","chain","ev_s911","ev_pap","ev_ecl","ev_pi","ev_moon","ev_trag","ev_sport","season","club"]},"montreal-canadiens-edmonton-oilers-2026-12-14":{"home":["team","name","lib","datec","phrase","doy","teamdate","ev_pap","ev_moon","ev_trag","ev_hist","club"],"away":["sky","num","bday","custom","chain","ev_soc","ev_s911","ev_ecl","ev_pi","ev_sport","season"]},"colorado-avalanche-utah-mammoth-2026-12-14":{"away":["team","sky","num","chain","ev_soc","ev_pap","ev_ecl","ev_trag","ev_sport","club"],"home":["name","lib","phrase","doy","bday","teamdate","custom","echo","ev_s911","ev_pi","ev_moon","ev_hist","ev_hol","season"]},"san-jose-sharks-vancouver-canucks-2026-12-14":{"home":["team","lib","datec","sky","doy","ev_s911","ev_ecl","ev_moon","ev_hist","ev_sport","season","club"],"away":["name","bday","teamdate","age","custom","chain","echo","ev_soc","ev_pap","ev_pi","ev_trag","ev_hol"]},"coventry-aston-villa-2026-12-13":{"draw":["team","name","lib","phrase","num","ann","chain","ev_soc","ev_moon"],"home":["sky","doy","ev_s911","ev_ecl","ev_sport","season"],"away":["teamdate","custom","ev_pap","ev_trag","ev_hist","ev_hol","club"]},"carolina-hurricanes-boston-bruins-2026-12-13":{"home":["team","sky","num","doy","teamdate","ev_s911","ev_pap","ev_trag","ev_hol","season"],"away":["name","phrase","bday","age","custom","chain","ev_soc","ev_ecl","ev_pi","ev_moon","ev_hist","ev_sport","club"]},"new-york-rangers-columbus-blue-jackets-2026-12-13":{"home":["team","name","sky","bday","teamdate","custom","ev_soc","ev_ecl","ev_hist","ev_hol"],"away":["lib","datec","num","chain","echo","ev_s911","ev_pap","ev_pi","ev_trag","ev_sport","season","club"]},"toronto-maple-leafs-anaheim-ducks-2026-12-13":{"away":["team","name","chain","ev_soc","ev_s911","ev_pap","ev_ecl","ev_hist","ev_sport","ev_hol","season"],"home":["lib","datec","sky","num","doy","bday","teamdate","custom","echo","ev_pi","ev_moon","ev_trag","club"]},"st-louis-blues-tampa-bay-lightning-2026-12-13":{"home":["team","name","lib","sky","doy","bday","echo","ev_s911","ev_pi","ev_moon","ev_hist","season"],"away":["datec","num","teamdate","age","custom","chain","ev_soc","ev_pap","ev_ecl","ev_trag","ev_sport","ev_hol","club"]},"ottawa-senators-buffalo-sabres-2026-12-14":{"home":["team","name","num","doy","teamdate","ev_s911","ev_pap","ev_ecl","ev_moon","ev_hist","ev_hol","season"],"away":["lib","datec","sky","bday","chain","ev_soc","ev_pi","ev_trag","ev_sport","club"]},"buffalo-sabres-anaheim-ducks-2026-12-12":{"away":["team","phrase","num","custom","chain","ev_soc","ev_s911","ev_pap","ev_ecl","ev_pi","ev_sport","ev_hol"],"home":["name","lib","datec","sky","doy","bday","age","echo","ev_trag","ev_hist","season","club"]},"toronto-maple-leafs-vegas-golden-knights-2026-12-12":{"home":["team","name","datec","phrase","num","bday","age","custom","chain","echo","ev_soc","ev_s911","ev_pi","ev_moon","ev_trag","ev_hol"],"away":["lib","sky","teamdate","ev_pap","ev_ecl","ev_hist","ev_sport","season","club"]},"ottawa-senators-edmonton-oilers-2026-12-12":{"away":["team","lib","num","teamdate","ev_s911","ev_moon","ev_trag","ev_hist","ev_sport","ev_hol","season","club"],"home":["name","datec","sky","phrase","doy","bday","custom","chain","echo","ev_soc","ev_pap","ev_ecl","ev_pi"]},"detroit-red-wings-florida-panthers-2026-12-12":{"home":["team","lib","datec","sky","bday","teamdate","age","custom","ev_soc","ev_s911","ev_ecl","ev_pi","ev_trag","ev_sport","ev_hol","season","club"],"away":["name","num","chain","echo","ev_pap","ev_moon","ev_hist"]},"chicago-blackhawks-utah-mammoth-2026-12-12":{"home":["team","name","lib","datec","sky","echo","ev_soc","ev_pap","ev_ecl","ev_moon","ev_trag","ev_sport","season","club"],"away":["num","teamdate","custom","chain","ev_s911","ev_pi","ev_hist","ev_hol"]},"dallas-stars-st-louis-blues-2026-12-12":{"away":["team","name","phrase","age","custom","ev_s911","ev_moon","ev_trag","season"],"home":["lib","datec","sky","num","doy","bday","teamdate","chain","echo","ev_soc","ev_pap","ev_ecl","ev_pi","ev_hist","ev_sport","ev_hol","club"]},"colorado-avalanche-washington-capitals-2026-12-12":{"home":["team","lib","datec","phrase","num","doy","age","echo","ev_soc","ev_s911","ev_pap","ev_trag","season"],"away":["name","sky","teamdate","custom","chain","ev_ecl","ev_pi","ev_moon","ev_hist","ev_sport","ev_hol","club"]},"los-angeles-kings-vancouver-canucks-2026-12-12":{"home":["team","name","num","bday","custom","ev_soc","ev_pap","ev_moon","ev_trag","season"],"away":["lib","datec","sky","phrase","doy","teamdate","chain","echo","ev_ecl","ev_pi","ev_hist","ev_sport","ev_hol","club"]},"seattle-kraken-nashville-predators-2026-12-12":{"away":["team","lib","sky","phrase","num","bday","teamdate","chain","ev_soc","ev_ecl","ev_pi","ev_trag","ev_sport","ev_hol","season"],"home":["name","datec","doy","age","custom","echo","ev_s911","ev_pap","ev_moon","ev_hist","club"]},"minnesota-wild-winnipeg-jets-2026-12-12":{"home":["team","num","teamdate","custom","chain","ev_soc","ev_s911","ev_pi","ev_moon","ev_trag","ev_hist","ev_sport","club"],"away":["name","lib","datec","sky","phrase","bday","echo","ev_pap"]},"tampa-bay-lightning-pittsburgh-penguins-2026-12-12":{"away":["team","name","lib","datec","sky","bday","teamdate","age","chain","ev_pap","ev_moon","ev_sport","ev_hol","season","club"],"home":["num","doy","ev_soc","ev_s911","ev_ecl","ev_pi","ev_trag","ev_hist"]},"columbus-blue-jackets-montreal-canadiens-2026-12-12":{"away":["team","name","lib","datec","sky","doy","bday","custom","echo","ev_s911","ev_moon","ev_trag","ev_hist","ev_sport","season"],"home":["num","teamdate","age","chain","ev_soc","ev_pap","ev_ecl","ev_pi","ev_hol","club"]},"boston-bruins-new-jersey-devils-2026-12-12":{"away":["team","lib","phrase","doy","bday","teamdate","chain","echo","ev_pap","ev_moon","ev_trag","ev_sport","ev_hol"],"home":["name","datec","sky","num","age","custom","ev_soc","ev_s911","ev_ecl","ev_pi","club"]},"san-jose-sharks-los-angeles-kings-2026-12-11":{"away":["team","datec","num","doy","bday","teamdate","custom","chain","echo","ev_soc","ev_pap","ev_moon","ev_trag","ev_hist","ev_hol"],"home":["name","lib","sky","ev_s911","ev_ecl","ev_pi","ev_sport","season","club"]},"carolina-hurricanes-new-york-islanders-2026-12-11":{"home":["team","teamdate","custom","chain","ev_soc","ev_ecl","ev_trag","ev_hist","ev_sport","ev_hol","season"],"away":["name","lib","datec","sky","phrase","num","doy","bday","ev_s911","ev_pap","ev_pi","ev_moon","club"]},"philadelphia-flyers-calgary-flames-2026-12-11":{"home":["team","name","lib","sky","phrase","doy","ev_moon","ev_sport"],"away":["datec","num","bday","teamdate","custom","chain","echo","ev_soc","ev_s911","ev_pap","ev_ecl","ev_pi","ev_trag","ev_hist","ev_hol","season","club"]},"detroit-red-wings-new-york-rangers-2026-12-11":{"away":["team","name","lib","doy","age","ev_soc","ev_s911","ev_ecl","ev_pi","ev_moon","ev_hist","ev_hol"],"home":["datec","sky","phrase","num","bday","teamdate","custom","chain","ev_pap","ev_trag","ev_sport","season","club"]},"fulham-brentford-2026-12-12":{"home":["team","phrase","num","chain","ev_moon","ev_trag","ev_sport"],"away":["lib","teamdate","age","ev_hol"],"draw":["datec","sky","doy","bday","ev_soc","ev_s911","ev_pap","ev_ecl","ev_pi","ev_hist","season","club"]},"ipswich-newcastle-2026-12-12":{"away":["team","lib","doy","bday","teamdate","custom","ev_soc","ev_ecl","ev_pi","ev_hist","ev_hol"],"home":["name","datec","ev_s911","ev_pap","ev_moon","ev_trag"],"draw":["num","age","chain","ev_sport","season","club"]},"liverpool-leeds-2026-12-12":{"home":["team","name","lib","datec","doy","custom","ev_soc","ev_s911","ev_ecl","ev_sport","ev_hol","club"],"away":["sky","phrase","ev_pap","ev_moon","ev_trag","ev_hist"],"draw":["num","bday","teamdate","age","chain","ev_pi","season"]},"man-city-chelsea-2026-12-12":{"draw":["team","datec","phrase","ev_soc","ev_s911","ev_ecl","ev_pi"],"away":["name","num","doy","bday","teamdate","custom","echo","ev_trag","ev_hist","ev_hol","club"],"home":["lib","sky","age","chain","ev_pap","ev_moon","ev_sport","season"]},"bournemouth-hull-2026-12-05":{"away":["team","datec","sky","doy","ann","custom","chain","ev_soc","ev_hist","ev_sport","ev_hol"],"home":["name","lib","phrase","num","ev_pap","ev_ecl","ev_pi","season","club"],"draw":["teamdate","echo","ev_s911","ev_moon","ev_trag"]},"leeds-ipswich-2026-12-05":{"home":["team","lib","num","doy","age","custom","chain","ev_s911","ev_ecl","ev_trag","ev_sport","club"],"draw":["name","datec","sky","phrase","bday","ann","teamdate","echo","ev_soc","ev_pap","ev_hist"],"away":["ev_pi","ev_hol","season"]},"aston-villa-crystal-palace-2026-12-05":{"home":["team","lib","datec","sky","phrase","doy","ann","teamdate","age","custom","chain","ev_soc","ev_s911","ev_pap","ev_moon","ev_hist","ev_hol","club"],"away":["name","num","bday","ev_trag","ev_sport"],"draw":["echo","ev_ecl","season"]},"chelsea-crystal-palace-2026-12-02":{"draw":["team","name","lib","num","bday","teamdate","custom","ev_ecl","ev_pi","ev_trag","ev_hist","ev_hol"],"home":["datec","sky","phrase","ev_soc","ev_s911","ev_moon","ev_sport","season"],"away":["doy","ann","age","chain","echo","club"]},"hull-nottingham-forest-2026-12-02":{"away":["team","doy","chain","ev_pap","ev_ecl","ev_trag"],"home":["name","phrase","teamdate","ev_soc","ev_pi","ev_moon","ev_hist","season"],"draw":["lib","datec","sky","num","ann","age","custom","echo","ev_sport","ev_hol","club"]},"liverpool-sunderland-2026-12-02":{"draw":["name","datec","sky","num","bday","ann","teamdate","ev_trag"],"home":["lib","phrase","custom","chain","echo","ev_soc","ev_s911","ev_pap","ev_ecl","ev_pi","ev_moon","ev_sport"],"away":["age","ev_hist","ev_hol","club"]},"man-city-leeds-2026-12-02":{"draw":["team","lib","datec","sky","num","bday","teamdate","custom","chain","ev_s911","ev_sport","club"],"away":["name","ev_soc","ev_moon","ev_trag","ev_hist","ev_hol"],"home":["phrase","ann","ev_pap","ev_ecl","ev_pi","season"]},"bournemouth-brighton-2026-12-02":{"away":["team","phrase","bday","ann","teamdate","chain","ev_s911","ev_pap","season"],"home":["lib","sky","num","ev_soc","club"],"draw":["doy","age","ev_ecl","ev_pi","ev_trag","ev_hist","ev_sport","ev_hol"]},"aston-villa-everton-2026-12-02":{"away":["team","num","ev_soc","ev_sport","ev_hol","club"],"home":["name","lib","datec","sky","doy","bday","ann","teamdate","age","custom","chain","ev_s911","ev_pap"],"draw":["phrase","echo","ev_ecl","ev_pi","ev_moon","ev_hist","season"]},"brentford-arsenal-2026-12-02":{"home":["team","datec","phrase","num","bday","custom","ev_s911","ev_moon","ev_trag","ev_sport","ev_hol","season"],"draw":["name","lib","sky","ann","teamdate","club"],"away":["doy","chain","echo","ev_soc","ev_pap","ev_ecl","ev_hist"]},"newcastle-man-utd-2026-12-02":{"away":["team","lib","datec","phrase","num","echo","ev_s911","ev_pap","ev_trag","ev_sport","season"],"draw":["name","doy","bday"],"home":["ann","teamdate","age","custom","ev_soc","ev_ecl","ev_pi","ev_moon","ev_hist","club"]},"coventry-ipswich-2026-12-01":{"home":["team","lib","datec","count","age","echo","ev_pap","ev_ecl","ev_hist","season","club"],"draw":["name","sky","phrase","bday","teamdate","ev_pi","ev_moon","ev_trag","ev_hol"],"away":["num","doy","ann","chain","ev_soc","ev_s911"]},"everton-liverpool-2026-11-29":{"draw":["team","lib","ann","ev_s911","ahead"],"away":["name","datec","doy","bday","teamdate","age","custom","chain","ev_soc","ev_pap","ev_ecl","ev_pi","ev_moon","ev_trag","ev_sport","ev_hol","season"],"home":["sky","phrase","count","echo","ev_hist","club"]},"ipswich-aston-villa-2026-11-28":{"home":["team","sky","num","bday","count","chain","ev_ecl","ev_pi","club"],"draw":["name","lib","datec","doy","ann","custom","ev_soc","ev_s911","ev_pap","ev_moon","ev_sport","ev_hol","ahead"],"away":["teamdate","age","ev_trag","ev_hist","season"]},"leeds-coventry-2026-11-28":{"draw":["team","lib","datec","sky","doy","bday","ann","teamdate","chain","ev_ecl"],"home":["name","num","custom","ev_soc","ev_s911","ev_pap","ev_pi","ev_moon","ev_trag","ev_hist","ev_sport","ev_hol","season","ahead"],"away":["club"]},"man-utd-brentford-2026-11-28":{"draw":["team","datec","doy","bday","echo","ev_pap","ev_ecl","ev_moon","ev_sport","ev_hol","season"],"home":["name","lib","sky","num","teamdate","count","chain","ev_s911","ev_trag","ev_hist","club","ahead"],"away":["phrase","ann","age","custom","ev_soc","ev_pi"]},"forest-chelsea-2026-11-27":{"home":["team","lib","sky","num","custom","ev_s911","ev_pap","ev_hist","ev_sport","ev_hol","season"],"draw":["phrase","teamdate","chain"],"away":["doy","ann","echo","ev_soc","ev_ecl","ev_pi","ev_moon","ev_trag","club"]}};
;
/* js/data/events.js */
/* Event library: dates every decode spans to */
const EVENTS_DEFAULT = [
  ['Yale founded', '1701-10-09', 'soc'], null /* Skull and Bones, December 1832: the day is not known. The empty place keeps the other events' ids */, ['William Huntington Russell died', '1885-05-19', 'soc'],
  ['Jesuits approved by the Pope', '1540-09-27', 'soc'], ['Ignatius of Loyola wounded at Pamplona', '1521-05-20', 'soc', false, 'ig1'], ['Ignatius of Loyola died', '1556-07-31', 'soc', false, 'ig2'], ['Ignatius of Loyola beatified', '1609-07-27', 'soc', false, 'ig3'], ['Ignatius of Loyola canonised', '1622-03-12', 'soc', false, 'ig4'], ['Feast of Ignatius of Loyola', '2000-07-31', 'soc', true, 'ig5'], ['Jesuits first vows', '1534-08-15', 'soc'],
  ['9/11 attacks', '2001-09-11', 's911'], ['World Trade Center opened', '1973-04-04', 's911'], ['1993 WTC bombing', '1993-02-26', 's911'], ['One World Trade Center opened', '2014-11-03', 's911'],
  ['Pope Francis born', '1936-12-17', 'pap'], ['Pope Francis elected', '2013-03-13', 'pap'], ['Pope Francis White House visit', '2015-09-23', 'pap'], ['Pope Francis died', '2025-04-21', 'pap'],
  ['Pope Leo XIV born', '1955-09-14', 'pap'], ['Pope Leo XIV elected', '2025-05-08', 'pap'], ['Vatican City founded', '1929-02-11', 'pap'],
  ['Great American Eclipse', '2017-08-21', 'ecl'], ['Annular eclipse (Oct 2023)', '2023-10-14', 'ecl'], ['Total eclipse (Apr 2024)', '2024-04-08', 'ecl'], ['Total eclipse over Spain', '2026-08-12', 'ecl'], ['Eclipse of the Century', '2027-08-02', 'ecl'],
  ['Apollo 11 Moon landing', '1969-07-20', 'moon'], ['Neil Armstrong died', '2012-08-25', 'moon'],
  ['Oklahoma City bombing', '1995-04-19', 'trag'], ['Timothy McVeigh executed', '2001-06-11', 'trag'], ['Key Bridge collapse', '2024-03-26', 'trag'], ['DC mid-air collision', '2025-01-29', 'trag'],
  ['Philadelphia jet crash', '2025-01-31', 'trag'], ['Aurora theater shooting', '2012-07-20', 'trag'], ['Georgia Guidestones bombed', '2022-07-06', 'trag'], ['Great Chicago Fire', '1871-10-08', 'trag'],
  ['Gregorian calendar adopted', '1582-10-15', 'hist'], ['Golden Gate Bridge opened', '1937-05-27', 'hist'], ['Reagan took office', '1981-01-20', 'hist'], ['Reagan died', '2004-06-05', 'hist'],
  ['Queen Elizabeth II died', '2022-09-08', 'hist'], ['Back to the Future released', '1985-07-03', 'hist'],
  ['Premier League founded', '1992-02-20', 'sport'], ['First Premier League matchday', '1992-08-15', 'sport'], ['NFL founded', '1920-09-17', 'sport'], ['NHL founded', '1917-11-26', 'sport'], ['NBA founded', '1946-06-06', 'sport'], ['Super Bowl LI in Houston', '2017-02-05', 'sport'],
  ['Christmas', '2000-12-25', 'hol', true],
  ['Pi Day', '2000-03-14', 'pi', true, 'pi1'], ['Pi Approximation Day (22/7)', '2000-07-22', 'pi', true, 'pi2'],
  ['Pi Day recognised by the US House', '2009-03-12', 'pi', false, 'pi4']
].map((e, i) => { if (!e) return null; const [name, date, group, annual, id] = e; return { id: id || 'e' + i, name, date, group, on: true, annual: !!annual }; }).filter(Boolean);
;
/* js/data/famous.js */
/* Famous people (birthday twins) */
const FAMOUS_DEFAULT = [
  ['Albert Einstein', '1879-03-14'], ['Abraham Lincoln', '1809-02-12'], ['George Washington', '1732-02-22'], ['John F. Kennedy', '1917-05-29'], ['Martin Luther King', '1929-01-15'],
  ['Ronald Reagan', '1911-02-06'], ['Donald Trump', '1946-06-14'], ['Barack Obama', '1961-08-04'], ['Joe Biden', '1942-11-20'], ['Winston Churchill', '1874-11-30'], ['Napoleon Bonaparte', '1769-08-15'],
  ['Vladimir Putin', '1952-10-07'], ['Queen Elizabeth', '1926-04-21'], ['King Charles', '1948-11-14'], ['Princess Diana', '1961-07-01'], ['Pope Francis', '1936-12-17'], ['Pope Leo', '1955-09-14'],
  ['Elvis Presley', '1935-01-08'], ['Michael Jackson', '1958-08-29'], ['Marilyn Monroe', '1926-06-01'], ['John Lennon', '1940-10-09'], ['Paul McCartney', '1942-06-18'], ['Bob Marley', '1945-02-06'],
  ['Freddie Mercury', '1946-09-05'], ['Madonna', '1958-08-16'], ['Taylor Swift', '1989-12-13'], ['Kanye West', '1977-06-08'], ['Oprah Winfrey', '1954-01-29'], ['Arnold Schwarzenegger', '1947-07-30'],
  ['Sylvester Stallone', '1946-07-06'], ['Bruce Lee', '1940-11-27'], ['Wolfgang Amadeus Mozart', '1756-01-27'], ['Nikola Tesla', '1856-07-10'], ['Stephen Hawking', '1942-01-08'], ['Neil Armstrong', '1930-08-05'],
  ['Elon Musk', '1971-06-28'], ['Bill Gates', '1955-10-28'], ['Steve Jobs', '1955-02-24'], ['Mark Zuckerberg', '1984-05-14'], ['Jeffrey Epstein', '1953-01-20'], ['Charles Manson', '1934-11-12'],
  ['Michael Jordan', '1963-02-17'], ['LeBron James', '1984-12-30'], ['Kobe Bryant', '1978-08-23'], ['Tom Brady', '1977-08-03'], ['Babe Ruth', '1895-02-06'], ['Muhammad Ali', '1942-01-17'],
  ['Mike Tyson', '1966-06-30'], ['Tiger Woods', '1975-12-30'], ['Roger Federer', '1981-08-08'], ['Serena Williams', '1981-09-26'], ['Usain Bolt', '1986-08-21'], ['Hulk Hogan', '1953-08-11'],
  ['Pele', '1940-10-23'], ['Diego Maradona', '1960-10-30'], ['Cristiano Ronaldo', '1985-02-05'], ['Lionel Messi', '1987-06-24'], ['David Beckham', '1975-05-02'],
  ['Wayne Gretzky', '1961-01-26'], ['Mario Lemieux', '1965-10-05'], ['Sidney Crosby', '1987-08-07'], ['Gordie Howe', '1928-03-31'], ['Bobby Orr', '1948-03-20'], ['Jaromir Jagr', '1972-02-15']
].map(([name, born]) => ({ name, born }));
;
/* js/data/clubs.js */
/* Club history: founded, stadium, trophies */
// club history, keyed by team name; filled from Wikipedia (see CLAUDE.md)
const CLUBS_DEFAULT = {"Arsenal": {"founded": "1886-10-04", "stadium": "Emirates Stadium", "opened": "2006-07-22", "dates": [{"label": "Arsenal clinched the 2025-26 Premier League", "date": "2026-05-19"}]}, "Aston Villa": {"founded": "1874-11-21", "stadium": "Villa Park", "opened": "1897", "dates": []}, "Bournemouth": {"founded": "1899", "stadium": "Vitality Stadium", "opened": "1910", "dates": []}, "Brentford": {"founded": "1889-10-10", "stadium": "Gtech Community Stadium", "opened": "2020-09-01", "dates": []}, "Brighton & Hove Albion": {"founded": "1901-06-24", "stadium": "American Express Stadium", "opened": "2011-07-16", "dates": []}, "Chelsea": {"founded": "1905-03-10", "stadium": "Stamford Bridge", "opened": "1877-04-28", "dates": [{"label": "Chelsea won the Conference League", "date": "2025-05-28"}, {"label": "Chelsea won the Club World Cup", "date": "2025-07-13"}]}, "Coventry City": {"founded": "1883-08-13", "stadium": "Coventry Building Society Arena", "opened": "2005", "dates": [{"label": "Coventry clinched the 2025-26 Championship", "date": "2026-04-21"}]}, "Crystal Palace": {"founded": "1905-09-10", "stadium": "Selhurst Park", "opened": "1924-08-30", "dates": [{"label": "Crystal Palace won the Conference League", "date": "2026-05-27"}]}, "Everton": {"founded": "1878", "stadium": "Hill Dickinson Stadium", "opened": "2025-02-17", "dates": [{"label": "Everton won the 1995 FA Cup", "date": "1995-05-20"}]}, "Fulham": {"founded": "1879", "stadium": "Craven Cottage", "opened": "1896", "dates": []}, "Hull City": {"founded": "1904-06-28", "stadium": "MKM Stadium", "opened": "2002", "dates": []}, "Ipswich Town": {"founded": "1878-10-16", "stadium": "Portman Road", "opened": "1884", "dates": []}, "Leeds United": {"founded": "1919-10-17", "stadium": "Elland Road", "opened": "1897", "dates": []}, "Liverpool": {"founded": "1892-06-03", "stadium": "Anfield", "opened": "1884", "dates": [{"label": "Liverpool clinched the 2024-25 Premier League", "date": "2025-04-27"}]}, "Manchester City": {"founded": "1880", "stadium": "Etihad Stadium", "opened": "2002-07-25", "dates": [{"label": "Manchester City clinched the 2023-24 Premier League", "date": "2024-05-19"}]}, "Manchester United": {"founded": "1878-03-05", "stadium": "Old Trafford", "opened": "1910-02-19", "dates": [{"label": "Manchester United won the 2024 FA Cup", "date": "2024-05-25"}]}, "Newcastle United": {"founded": "1881-11-15", "stadium": "St James' Park", "opened": "1892", "dates": [{"label": "Newcastle won the 2025 League Cup", "date": "2025-03-16"}]}, "Nottingham Forest": {"founded": "1865", "stadium": "City Ground", "opened": "1898-09-03", "dates": [{"label": "Forest won the 1990 League Cup", "date": "1990-04-29"}]}, "Sunderland": {"founded": "1879", "stadium": "Stadium of Light", "opened": "1997-07-30", "dates": []}, "Tottenham Hotspur": {"founded": "1882-09-05", "stadium": "Tottenham Hotspur Stadium", "opened": "2019-04-03", "dates": [{"label": "Tottenham won the Europa League", "date": "2025-05-21"}]}};
;
/* js/data/clubs-europe.js */
/* Club history for La Liga, Bundesliga, Serie A, Ligue 1 and Eredivisie: founded, stadium and its opening
   (Wikipedia infoboxes, read 20 Dec 2026). A year alone means Wikipedia gives no exact day. */
Object.assign(CLUBS_DEFAULT, {"Alaves": {"founded": "1921-01-23", "stadium": "Mendizorrotza Stadium", "opened": "1924-04-27", "dates": []}, "Athletic Club": {"founded": "1898-07-18", "stadium": "San Mames Stadium", "opened": "2013-09-16", "dates": []}, "Atletico Madrid": {"founded": "1903-04-26", "stadium": "Metropolitano Stadium", "opened": "1994-09-06", "dates": []}, "Barcelona": {"founded": "1899-11-29", "stadium": "Camp Nou", "opened": "1957-09-24", "dates": []}, "Celta Vigo": {"founded": "1923-08-23", "stadium": "Balaidos Stadium", "opened": "1928-12-30", "dates": []}, "Deportivo": {"founded": "1906-12-08", "stadium": "Estadio Riazor", "opened": "1944-10-28", "dates": []}, "Elche": {"founded": "1923-01-10", "stadium": "Estadio Martinez Valero", "opened": "1976-09-08", "dates": []}, "Espanyol": {"founded": "1900-10-28", "stadium": "RCDE Stadium", "opened": "2009-08-02", "dates": []}, "Getafe": {"founded": "1983-07-08", "stadium": "Estadio Coliseum", "opened": "1998", "dates": []}, "Levante": {"founded": "1909-09-06", "stadium": "Estadi Ciutat de Valencia", "opened": "1969", "dates": []}, "Malaga": {"founded": "1948-05-25", "stadium": "La Rosaleda Stadium", "opened": "1941-09-15", "dates": []}, "Osasuna": {"founded": "1920-10-24", "stadium": "El Sadar Stadium", "opened": "1967-09-02", "dates": []}, "Racing Santander": {"founded": "1913-02-23", "stadium": "Campos de Sport de El Sardinero", "opened": "1988", "dates": []}, "Rayo Vallecano": {"founded": "1924-05-29", "stadium": "Vallecas Stadium", "opened": "1976-05-10", "dates": []}, "Real Betis": {"founded": "1907-09-12", "stadium": "Estadio La Cartuja", "opened": "1999-05-05", "dates": []}, "Real Madrid": {"founded": "1902-03-06", "stadium": "Bernabeu", "opened": "1947-12-14", "dates": []}, "Real Sociedad": {"founded": "1909-09-07", "stadium": "Anoeta Stadium", "opened": "1993", "dates": []}, "Sevilla": {"founded": "1890-01-25", "stadium": "Ramon Sanchez-Pizjuan Stadium", "opened": "1958-09-07", "dates": []}, "Valencia": {"founded": "1919-03-18", "stadium": "Mestalla", "opened": "1923-05-20", "dates": []}, "Villarreal": {"founded": "1923-03-10", "stadium": "Estadio de la Ceramica", "opened": "1923-06-17", "dates": []}, "1. FC Union Berlin": {"founded": "1966-01-20", "stadium": "Stadion An der Alten Forsterei", "opened": "1920-08-07", "dates": []}, "Bayer Leverkusen": {"founded": "1904-07-01", "stadium": "BayArena", "opened": "1958-08-02", "dates": []}, "Bayern Munich": {"founded": "1900-02-27", "stadium": "Allianz Arena", "opened": "2005-05-30", "dates": []}, "Borussia Dortmund": {"founded": "1909-12-19", "stadium": "Westfalenstadion", "opened": "1974-04-02", "dates": []}, "Borussia Monchengladbach": {"founded": "1900-08-01", "stadium": "Borussia-Park", "opened": "2004-07-30", "dates": []}, "Eintracht Frankfurt": {"founded": "1899-03-08", "stadium": "Waldstadion", "opened": "1925-05-21", "dates": []}, "FC Augsburg": {"founded": "1907-08-08", "stadium": "WWK Arena", "opened": "2009-07-26", "dates": []}, "FC Cologne": {"founded": "1948-02-13", "stadium": "RheinEnergieStadion", "opened": "1923-09-16", "dates": []}, "Hamburg SV": {"founded": "1887-09-29", "stadium": "Volksparkstadion", "opened": "1953-07-12", "dates": []}, "Mainz": {"founded": "1905-03-16", "stadium": "Mewa Arena", "opened": "2011-07-03", "dates": []}, "RB Leipzig": {"founded": "2009-05-19", "stadium": "Red Bull Arena", "opened": "2004-11-17", "dates": []}, "SC Freiburg": {"founded": "1904-05-30", "stadium": "Europa-Park Stadion", "opened": "2021-10-07", "dates": []}, "SC Paderborn 07": {"founded": "1907", "stadium": "Home Deluxe Arena", "opened": "2008-07-20", "dates": []}, "SV Elversberg": {"founded": "1907", "stadium": "Waldstadion an der Kaiserlinde", "opened": "1983", "dates": []}, "Schalke 04": {"founded": "1904-05-04", "stadium": "Arena AufSchalke", "opened": "2001-08-13", "dates": []}, "TSG Hoffenheim": {"founded": "1899-07-01", "stadium": "Rhein-Neckar-Arena", "opened": "2009-01-24", "dates": []}, "VfB Stuttgart": {"founded": "1893-09-09", "stadium": "MHPArena", "opened": "1933-07-23", "dates": []}, "Werder Bremen": {"founded": "1899-02-04", "stadium": "Weser-Stadion", "opened": "1947", "dates": []}, "AC Milan": {"founded": "1899-12-18", "stadium": "San Siro", "opened": "1926-09-19", "dates": []}, "AS Roma": {"founded": "1927-06-07", "stadium": "Stadio Olimpico", "opened": "1953-05-17", "dates": []}, "Atalanta": {"founded": "1907-10-17", "stadium": "Stadio di Bergamo", "opened": "1928-12-23", "dates": []}, "Bologna": {"founded": "1909-10-03", "stadium": "Stadio Renato Dall'Ara", "opened": "1927-05-29", "dates": []}, "Cagliari": {"founded": "1920-05-30", "stadium": "Unipol Domus", "opened": "2017-09-10", "dates": []}, "Como": {"founded": "1907-05-25", "stadium": "Stadio Giuseppe Sinigaglia", "opened": "1927", "dates": []}, "Fiorentina": {"founded": "1926-08-29", "stadium": "Stadio Artemio Franchi", "opened": "1931-09-13", "dates": []}, "Frosinone": {"founded": "1906", "stadium": "Stadio Benito Stirpe", "opened": "2017", "dates": []}, "Genoa": {"founded": "1893-09-07", "stadium": "Stadio Luigi Ferraris", "opened": "1911-01-22", "dates": []}, "Internazionale": {"founded": "1908-03-09", "stadium": "San Siro", "opened": "1926-09-19", "dates": []}, "Juventus": {"founded": "1897-11-01", "stadium": "Juventus Stadium", "opened": "2011-09-08", "dates": []}, "Lazio": {"founded": "1900-01-09", "stadium": "Stadio Olimpico", "opened": "1953-05-17", "dates": []}, "Lecce": {"founded": "1908-03-17", "stadium": "Stadio Via del mare", "opened": "1966-09-11", "dates": []}, "Monza": {"founded": "1912-09-01", "stadium": "Stadio Brianteo", "opened": "1988", "dates": []}, "Napoli": {"founded": "1926-08-25", "stadium": "Stadio Diego Armando Maradona", "opened": "1959-12-06", "dates": []}, "Parma": {"founded": "1913-07-27", "stadium": "Stadio Ennio Tardini", "opened": "1923-09-16", "dates": []}, "Sassuolo": {"founded": "1920", "stadium": "Mapei Stadium", "opened": "1995", "dates": []}, "Torino": {"founded": "1906-12-03", "stadium": "Stadio Olimpico Grande Torino", "opened": "1933-05-14", "dates": []}, "Udinese": {"founded": "1896-11-30", "stadium": "Stadio Friuli", "opened": "1976", "dates": []}, "Venezia": {"founded": "1907-12-14", "stadium": "Stadio Pier Luigi Penzo", "opened": "1913", "dates": []}, "AJ Auxerre": {"founded": "1905-12-29", "stadium": "Stade de l'Abbe-Deschamps", "opened": "1918-10-13", "dates": []}, "AS Monaco": {"founded": "1924-08-23", "stadium": "Stade Louis II", "opened": "1985-01-25", "dates": []}, "Angers": {"founded": "1919", "stadium": "Stade Raymond Kopa", "opened": "1912", "dates": []}, "Brest": {"founded": "1903", "stadium": "Stade Francis-Le Ble", "opened": "1922", "dates": []}, "Le Havre AC": {"founded": "1884", "stadium": "Stade Oceane", "opened": "2012-07-12", "dates": []}, "Le Mans": {"founded": "1985-06-12", "stadium": "Stade Marie-Marvingt", "opened": "2011-01-29", "dates": []}, "Lens": {"founded": "1906", "stadium": "Stade Bollaert-Delelis", "opened": "1933-06-18", "dates": []}, "Lille": {"founded": "1944-09-23", "stadium": "Stade Pierre-Mauroy", "opened": "2012-08-17", "dates": []}, "Lorient": {"founded": "1926-04-02", "stadium": "Stade du Moustoir", "opened": "1959", "dates": []}, "Lyon": {"founded": "1950-05-26", "stadium": "Parc Olympique Lyonnais", "opened": "2016-01-09", "dates": []}, "Marseille": {"founded": "1899-08-31", "stadium": "Stade Velodrome", "opened": "1937-06-13", "dates": []}, "Nice": {"founded": "1904-07-09", "stadium": "Allianz Riviera", "opened": "2013", "dates": []}, "Paris FC": {"founded": "1969-08-01", "stadium": "Stade Jean-Bouin", "opened": "1925", "dates": []}, "Paris Saint-Germain": {"founded": "1970-08-12", "stadium": "Parc des Princes", "opened": "1897-07-18", "dates": []}, "Stade Rennais": {"founded": "1901-03-10", "stadium": "Roazhon Park", "opened": "1912-09-15", "dates": []}, "Strasbourg": {"founded": "1906-01-01", "stadium": "Stade de la Meinau", "opened": "1914", "dates": []}, "Toulouse": {"founded": "1970", "stadium": "Stadium de Toulouse", "opened": "1937", "dates": []}, "Troyes": {"founded": "1986-01-01", "stadium": "Stade de l'Aube", "opened": "1924", "dates": []}, "ADO Den Haag": {"founded": "1905-02-01", "stadium": "ADO Den Haag Stadium", "opened": "2007-07-28", "dates": []}, "AZ Alkmaar": {"founded": "1967-05-10", "stadium": "AFAS Stadion", "opened": "2006-08-04", "dates": []}, "Ajax Amsterdam": {"founded": "1900-03-18", "stadium": "Johan Cruyff Arena", "opened": "1996-08-14", "dates": []}, "Excelsior": {"founded": "1902-07-23", "stadium": "Stadion Woudestein", "opened": "1902-07-23", "dates": []}, "FC Groningen": {"founded": "1971-06-16", "stadium": "Euroborg", "opened": "2006", "dates": []}, "FC Twente": {"founded": "1965-07-01", "stadium": "De Grolsch Veste", "opened": "1998-05-10", "dates": []}, "FC Utrecht": {"founded": "1970-07-01", "stadium": "Stadion Galgenwaard", "opened": "1936-05-21", "dates": []}, "Feyenoord Rotterdam": {"founded": "1908-07-19", "stadium": "De Kuip", "opened": "1937-03-27", "dates": []}, "Fortuna Sittard": {"founded": "1968-07-01", "stadium": "Fortuna Sittard Stadion", "opened": "1999-11-14", "dates": []}, "Go Ahead Eagles": {"founded": "1902-12-02", "stadium": "De Adelaarshorst", "opened": "1920", "dates": []}, "Heerenveen": {"founded": "1920-07-20", "stadium": "Abe Lenstra Stadion", "opened": "1994-08-20", "dates": []}, "NEC Nijmegen": {"founded": "1900-11-15", "stadium": "Goffertstadion", "opened": "1939-07-08", "dates": []}, "PEC Zwolle": {"founded": "1910-06-12", "stadium": "MAC3PARK Stadion", "opened": "2009-08-29", "dates": []}, "PSV Eindhoven": {"founded": "1913-08-31", "stadium": "Philips Stadion", "opened": "1910-12-12", "dates": []}, "SC Cambuur": {"founded": "1964-06-19", "stadium": "Kooi Stadion", "opened": "2024", "dates": []}, "Sparta Rotterdam": {"founded": "1888-04-01", "stadium": "Sparta Stadion Het Kasteel", "opened": "1916", "dates": []}, "Telstar": {"founded": "1963-07-17", "stadium": "Sportpark Schoonenberg", "opened": "", "dates": []}, "Willem II": {"founded": "1896-08-12", "stadium": "Koning Willem II Stadion", "opened": "1995-05-31", "dates": []}});
;
/* js/data/founded.js */
/* NHL franchise founding dates (exact day only; Wikipedia, checked 18 Dec 2026). Used only by the player decode (founding spans to match day).
   Teams whose founding has only a year on record are left out. */
const TEAM_FOUNDED = {
  "Anaheim Ducks": ["1992-12-10", "Anaheim Ducks awarded"],
  "Chicago Blackhawks": ["1926-05-15", "Chicago Blackhawks awarded"],
  "Columbus Blue Jackets": ["1997-06-25", "Columbus Blue Jackets awarded"],
  "Detroit Red Wings": ["1926-09-25", "Detroit Red Wings founded"],
  "Edmonton Oilers": ["1971-11-01", "Edmonton Oilers founded"],
  "Florida Panthers": ["1992-12-10", "Florida Panthers awarded"],
  "Los Angeles Kings": ["1967-06-05", "Los Angeles Kings founded"],
  "Minnesota Wild": ["1997-06-25", "Minnesota Wild founded"],
  "Montreal Canadiens": ["1909-12-04", "Montreal Canadiens founded"],
  "Nashville Predators": ["1997-06-25", "Nashville Predators awarded"],
  "New York Islanders": ["1971-11-08", "New York Islanders awarded"],
  "New York Rangers": ["1926-04-17", "New York Rangers founded"],
  "Ottawa Senators": ["1990-12-06", "Ottawa Senators awarded"],
  "Pittsburgh Penguins": ["1966-02-08", "Pittsburgh Penguins awarded"],
  "San Jose Sharks": ["1990-05-09", "San Jose Sharks founded"],
  "Seattle Kraken": ["2018-12-04", "Seattle Kraken approved"],
  "Tampa Bay Lightning": ["1990-12-06", "Tampa Bay Lightning founded"],
  "Utah Mammoth": ["2024-04-18", "Utah Mammoth founded"],
  "Vegas Golden Knights": ["2016-06-22", "Vegas Golden Knights approved"],
  "Washington Capitals": ["1972-06-08", "Washington Capitals awarded"],
  "Winnipeg Jets": ["1997-06-25", "Winnipeg Jets franchise (Atlanta) awarded"]
};
;
/* js/data/venues.js */
/* ===== Venues away from home (neutral sites): words and dates that count for both teams and their players =====
   Keyed by the arena name the match file carries as its first phrase. Only exact dates. */
const VENUES = {
  'PSD Bank Dome': {
    city: 'Dusseldorf', country: 'Germany',
    words: ['Deutschland', 'NHL Global Series', 'Global Series Germany'],
    dates: [
      { label: 'PSD Bank Dome opened', date: '2006-09-02' },
      { label: 'German reunification', date: '1990-10-03' },
      { label: 'the fall of the Berlin Wall', date: '1989-11-09' },
      { label: 'the first NHL regular-season game in Germany (Berlin)', date: '2011-10-08' }
    ]
  }
};
;
/* js/data/symbols.js */
// name symbols: when a player's name holds one of the triggers, the theme's words and dates are checked against the match
const SYMBOLS = [
  { name: 'Jesus and the Church', triggers: ['jesus', 'christ', 'cristian', 'cristo', 'messias', 'angel', 'santos', 'salvador', 'emmanuel'],
    words: ['Jesus', 'Christ', 'Jesus Christ', 'Messiah', 'Cross', 'Crucifixion', 'Resurrection', 'Son of God', 'Savior', 'Lamb of God', 'Holy Spirit', 'Darkness', 'Eclipse', 'Solar Eclipse', 'Total Eclipse', 'Easter', 'Christmas'],
    events: [
      ['Easter', '2022-04-17', 'Easter'], ['Easter', '2023-04-09', 'Easter'], ['Easter', '2024-03-31', 'Easter'], ['Easter', '2025-04-20', 'Easter'], ['Easter', '2026-04-05', 'Easter'], ['Easter', '2027-03-28', 'Easter'], ['Easter', '2028-04-16', 'Easter'],
      ['Christmas', '2000-12-25', 'Christmas', true],
      ['the Great American Eclipse', '2017-08-21'], ['the annular eclipse of Oct 2023', '2023-10-14'], ['the total solar eclipse of Apr 2024', '2024-04-08'], ['the total lunar eclipse of Mar 2025', '2025-03-14'],
      ['the total lunar eclipse of Sep 2025', '2025-09-07'], ['the annular eclipse of Feb 2026', '2026-02-17'], ['the total lunar eclipse of Mar 2026', '2026-03-03'], ['the total solar eclipse of Aug 2026', '2026-08-12'],
      ['the lunar eclipse of Aug 2026', '2026-08-28'], ['the annular eclipse of Feb 2027', '2027-02-06'], ['the Eclipse of the Century', '2027-08-02']
    ].map(([name, date, series, annual]) => ({ name, date, series: series || '', annual: !!annual })) },
  { name: 'Presidents (Trump)', triggers: ['*'],
    words: ['Donald Trump', 'Trump', 'Donald', 'Donald J Trump', 'President Trump', 'Forty Seven', 'Forty Five', 'President', 'White House', 'MAGA', 'Make America Great Again'],
    events: [
      ["Trump's birthday", '2000-06-14', '', true], ['Inauguration Day', '2000-01-20', '', true], ["Trump's 2024 election win", '2000-11-05', '', true], ['the 4th of July', '2000-07-04', '', true],
      ['Trump took office as the 45th President', '2017-01-20'], ['Trump took office as the 47th President', '2025-01-20'], ['Trump won the 2016 election', '2016-11-08'],
      ['Trump won the 2024 election', '2024-11-05'], ['the Butler assassination attempt', '2024-07-13']
    ].map(([name, date, series, annual]) => ({ name, date, series: series || '', annual: !!annual })) }
];
;
/* js/data/season-starts.js */
// opening day of each league season (the app uses the latest one before the match)
const SEASON_STARTS = {
  epl: ['2022-08-05', '2023-08-11', '2024-08-16', '2025-08-15', '2026-08-21'],
  laliga: ['2025-08-15', '2026-08-15'],
  bundesliga: ['2025-08-22', '2026-08-28'],
  seriea: ['2025-08-23', '2026-08-22'],
  ligue1: ['2025-08-15', '2026-08-21'],
  eredivisie: ['2025-08-08', '2026-08-07'],
  nhl: ['2022-10-07', '2023-10-10', '2024-10-04', '2025-10-07'],
  nba: ['2024-10-22', '2025-10-21'],
  nfl: ['2024-09-05', '2025-09-04', '2026-09-09'],
  mlb: ['2024-03-20', '2025-03-18'],
  other: []
};
;
/* js/data/leagues.js */
/* NHL and MLB: arenas, coaches/managers and key dates, read from Wikipedia on 2026-12-11 */
const LEAGUES = {"nhl": {"name": "National Hockey League", "short": "NHL", "coachWord": "Head coach", "venueWord": "Arena", "season": "2026–27 season", "start": "2026-09-29", "champ": "Carolina Hurricanes", "champWhat": "Stanley Cup", "champDate": "2026-06-14", "teams": {"Anaheim Ducks": {"founded": "1993", "venue": "Honda Center", "opened": "1993-06-17", "coach": "Joel Quenneville", "born": "1958-09-15", "hired": "2025-05-08"}, "Boston Bruins": {"founded": "1924", "venue": "TD Garden", "opened": "1995-09-30", "coach": "Marco Sturm", "born": "1978-09-08", "hired": "2025-06-05"}, "Buffalo Sabres": {"founded": "1970", "venue": "KeyBank Center", "opened": "1996-09-21", "coach": "Lindy Ruff", "born": "1960-02-17", "hired": "2024-04-22"}, "Calgary Flames": {"founded": "1972", "venue": "Scotiabank Saddledome", "opened": "1983-10-15", "coach": "Ryan Huska", "born": "1975-07-02", "hired": "2023-06-12"}, "Carolina Hurricanes": {"founded": "1972", "venue": "Lenovo Center", "opened": "1999-10-29", "coach": "Rod Brind'Amour", "born": "1970-08-09", "hired": "2018-05-08"}, "Chicago Blackhawks": {"founded": "1926", "venue": "United Center", "opened": "1994-08-18", "coach": "Jeff Blashill", "born": "1973-12-10", "hired": "2025-05-22"}, "Colorado Avalanche": {"founded": "1972", "venue": "Ball Arena", "opened": "1999-10-01", "coach": "Jared Bednar", "born": "1972-02-28", "hired": "2016-08-25"}, "Columbus Blue Jackets": {"founded": "2000", "venue": "Nationwide Arena", "opened": "2000-09-09", "coach": "Rick Bowness", "born": "1955-01-25", "hired": "2026-01-12"}, "Dallas Stars": {"founded": "1967", "venue": "American Airlines Center", "opened": "2001-07-17", "coach": "Glen Gulutzan", "born": "1971-08-12", "hired": "2025-07-01"}, "Detroit Red Wings": {"founded": "1926", "venue": "Little Caesars Arena", "opened": "2017-09-05", "coach": "Todd McLellan", "born": "1967-10-03", "hired": "2024-12-26"}, "Edmonton Oilers": {"founded": "1972", "venue": "Rogers Place", "opened": "2016-09-08", "coach": "Mike Babcock", "born": "1963-04-29", "hired": "2026-06-23"}, "Florida Panthers": {"founded": "1993", "venue": "Amerant Bank Arena", "opened": "1998-10-03", "coach": "Paul Maurice", "born": "1967-01-30", "hired": "2022-06-22"}, "Los Angeles Kings": {"founded": "1967", "venue": "Crypto.com Arena", "opened": "1999-10-17", "coach": "Peter Laviolette", "born": "1964-12-07", "hired": "2026-06-09"}, "Minnesota Wild": {"founded": "2000", "venue": "Grand Casino Arena", "opened": "2000-09-29", "coach": "John Hynes", "born": "1975-02-10", "hired": "2023-11-27"}, "Montreal Canadiens": {"founded": "1909", "venue": "Bell Centre", "opened": "1996-03-16", "coach": "Martin St. Louis", "born": "1975-06-18", "hired": "2022-02-09"}, "Nashville Predators": {"founded": "1998", "venue": "Bridgestone Arena", "opened": "1996-12-18", "coach": "Andrew Brunette", "born": "1973-08-24", "hired": "2023-05-31"}, "New Jersey Devils": {"founded": "1974", "venue": "Prudential Center", "opened": "2007-10-25", "coach": "Sheldon Keefe", "born": "1980-09-17", "hired": "2024-05-23"}, "New York Islanders": {"founded": "1972", "venue": "UBS Arena", "opened": "2021-11-20", "coach": "Peter DeBoer", "born": "1968-06-13", "hired": "2026-04-05"}, "New York Rangers": {"founded": "1926", "venue": "Madison Square Garden", "opened": "1968-02-11", "coach": "Mike Sullivan", "born": "1968-02-27", "hired": "2025-05-02"}, "Ottawa Senators": {"founded": "1992", "venue": "Canadian Tire Centre", "opened": "1996-01-15", "coach": "Travis Green", "born": "1970-12-20", "hired": "2024-05-07"}, "Philadelphia Flyers": {"founded": "1967", "venue": "Xfinity Mobile Arena", "opened": "1996-08-12", "coach": "Rick Tocchet", "born": "1964-04-09", "hired": "2025-05-14"}, "Pittsburgh Penguins": {"founded": "1967", "venue": "PPG Paints Arena", "opened": "2010-08-18", "coach": "Dan Muse", "born": "1982-07-21", "hired": "2025-06-04"}, "San Jose Sharks": {"founded": "1991", "venue": "SAP Center", "opened": "1993-09-07", "coach": "Ryan Warsofsky", "born": "1987-10-26", "hired": "2024-06-13"}, "Seattle Kraken": {"founded": "2021", "venue": "Climate Pledge Arena", "opened": "2021-10-19", "coach": "Lane Lambert", "born": "1964-11-18", "hired": "2025-05-29"}, "St. Louis Blues": {"founded": "1967", "venue": "Enterprise Center", "opened": "1994-10-08", "coach": "Jim Montgomery", "born": "1969-06-30", "hired": "2024-11-24"}, "Tampa Bay Lightning": {"founded": "1992", "venue": "Benchmark International Arena", "opened": "1996-10-20", "coach": "Jon Cooper", "born": "1967-08-23", "hired": "2013-03-25"}, "Toronto Maple Leafs": {"founded": "1917", "venue": "Scotiabank Arena", "opened": "1999-02-19", "coach": "Jim Hiller", "born": "1969-05-13", "hired": "2026-06-17"}, "Utah Mammoth": {"founded": "2024-04-18", "venue": "Delta Center", "opened": "1991-10-09", "coach": "André Tourigny", "born": "1974-05-31", "hired": "2024-04-18"}, "Vancouver Canucks": {"founded": "1970", "venue": "Rogers Arena", "opened": "1995-09-21", "coach": "Manny Malhotra", "born": "1980-05-18", "hired": "2026-06-01"}, "Vegas Golden Knights": {"founded": "2017", "venue": "T-Mobile Arena", "opened": "2016-04-06", "coach": "Ryan Craig", "born": "1982-01-06", "hired": "2026-06-17"}, "Washington Capitals": {"founded": "1974", "venue": "Capital One Arena", "opened": "1997-12-02", "coach": "Spencer Carbery", "born": "1981-11-09", "hired": "2023-05-30"}, "Winnipeg Jets": {"founded": "1972", "venue": "Canada Life Centre", "opened": "2004-11-16", "coach": "Scott Arniel", "born": "1962-09-17", "hired": "2024-05-24"}}}, "mlb": {"name": "Major League Baseball", "short": "MLB", "coachWord": "Manager", "venueWord": "Ballpark", "season": "2026 season", "start": "2026-03-26", "next": "2027-03-25", "nextNote": "planned; depends on a new labour deal (lockout since 2 Dec 2026)", "champ": "Milwaukee Brewers", "champWhat": "World Series", "champDate": "2026-10-28", "teams": {"Arizona Diamondbacks": {"founded": "1998", "venue": "Chase Field", "opened": "1998-03-31", "coach": "Torey Lovullo", "born": "1965-07-25", "hired": "2016-11-04"}, "Atlanta Braves": {"founded": "1871", "venue": "Truist Park", "opened": "2017-04-14", "coach": "Walt Weiss", "born": "1963-11-28", "hired": "2025-11-03"}, "Baltimore Orioles": {"founded": "1894", "venue": "Oriole Park at Camden Yards", "opened": "1992-04-06", "coach": "Craig Albernaz", "born": "1982-10-30", "hired": "2025-10-26"}, "Boston Red Sox": {"founded": "1901", "venue": "Fenway Park", "opened": "1912-04-20", "coach": "Chad Tracy", "born": "1985-07-04", "hired": "2026-09-22"}, "Chicago Cubs": {"founded": "1870", "venue": "Wrigley Field", "opened": "1914-04-23", "coach": "Craig Counsell", "born": "1970-08-21", "hired": "2023-11-06"}, "Chicago White Sox": {"founded": "1894", "venue": "Rate Field", "opened": "1991-04-18", "coach": "Will Venable", "born": "1982-10-29", "hired": ""}, "Cincinnati Reds": {"founded": "1881", "venue": "Great American Ball Park", "opened": "2003-03-31", "coach": "Terry Francona", "born": "1959-04-22", "hired": ""}, "Cleveland Guardians": {"founded": "1896", "venue": "Progressive Field", "opened": "1994-04-02", "coach": "Stephen Vogt", "born": "1984-11-01", "hired": ""}, "Colorado Rockies": {"founded": "1993", "venue": "Coors Field", "opened": "1995-04-26", "coach": "Warren Schaeffer", "born": "1985-01-28", "hired": "2025-05-11"}, "Detroit Tigers": {"founded": "1894", "venue": "Comerica Park", "opened": "2000-04-11", "coach": "A. J. Hinch", "born": "1974-05-15", "hired": ""}, "Houston Astros": {"founded": "1962", "venue": "Daikin Park", "opened": "2000-04-07", "coach": "Brad Ausmus", "born": "1969-04-14", "hired": "2026-11-11"}, "Kansas City Royals": {"founded": "1969", "venue": "Kauffman Stadium", "opened": "1973-04-10", "coach": "Matt Quatraro", "born": "1973-11-14", "hired": ""}, "Los Angeles Angels": {"founded": "1961", "venue": "Angel Stadium", "opened": "1966-04-19", "coach": "", "born": "", "hired": ""}, "Los Angeles Dodgers": {"founded": "1883", "venue": "Dodger Stadium", "opened": "1962-04-10", "coach": "Dave Roberts", "born": "1972-05-31", "hired": "2015-11-23"}, "Miami Marlins": {"founded": "1993", "venue": "loanDepot park", "opened": "2012-04-04", "coach": "Clayton McCullough", "born": "1979-12-27", "hired": "2024-11-10"}, "Milwaukee Brewers": {"founded": "1969", "venue": "American Family Field", "opened": "2001-04-06", "coach": "Pat Murphy", "born": "1958-11-28", "hired": "2023-11-15"}, "Minnesota Twins": {"founded": "1894", "venue": "Target Field", "opened": "2010-04-12", "coach": "Derek Shelton", "born": "1970-07-30", "hired": "2025-10-29"}, "New York Mets": {"founded": "1962", "venue": "Citi Field", "opened": "2009-04-13", "coach": "Andy Green", "born": "1977-07-07", "hired": "2026-09-22"}, "New York Yankees": {"founded": "1903", "venue": "Yankee Stadium", "opened": "2009-04-16", "coach": "Aaron Boone", "born": "1973-03-09", "hired": ""}, "Athletics": {"founded": "1901", "venue": "Sutter Health Park", "opened": "2000-05-15", "coach": "Mark Kotsay", "born": "1975-12-02", "hired": ""}, "Philadelphia Phillies": {"founded": "1883", "venue": "Citizens Bank Park", "opened": "2004-04-03", "coach": "Don Mattingly", "born": "1961-04-20", "hired": "2026-10-14"}, "Pittsburgh Pirates": {"founded": "1882", "venue": "PNC Park", "opened": "2001-03-31", "coach": "Don Kelly", "born": "1980-02-15", "hired": ""}, "San Diego Padres": {"founded": "1969", "venue": "Petco Park", "opened": "2004-04-08", "coach": "Craig Stammen", "born": "1984-03-09", "hired": "2025-11-06"}, "San Francisco Giants": {"founded": "1883", "venue": "Oracle Park", "opened": "2000-03-31", "coach": "Tony Vitello", "born": "1978-10-09", "hired": "2025-10-22"}, "Seattle Mariners": {"founded": "1977", "venue": "T-Mobile Park", "opened": "1999-07-15", "coach": "Jason Kanzler", "born": "1990-08-20", "hired": "2026-11-03"}, "St. Louis Cardinals": {"founded": "1882", "venue": "Busch Stadium", "opened": "2006-04-10", "coach": "Oliver Marmol", "born": "1986-07-02", "hired": "2021-10-25"}, "Tampa Bay Rays": {"founded": "1998", "venue": "Tropicana Field", "opened": "1990-03-03", "coach": "Kevin Cash", "born": "1977-12-06", "hired": "2014-12-05"}, "Texas Rangers": {"founded": "1961", "venue": "Globe Life Field", "opened": "2020-07-24", "coach": "Skip Schumaker", "born": "1980-02-03", "hired": "2025-10-03"}, "Toronto Blue Jays": {"founded": "1977", "venue": "Rogers Centre", "opened": "1989-06-03", "coach": "John Schneider", "born": "1980-02-14", "hired": "2022-07-13"}, "Washington Nationals": {"founded": "1969", "venue": "Nationals Park", "opened": "2008-03-22", "coach": "Blake Butera", "born": "1992-08-07", "hired": "2025-10-31"}}}, "nba": {"name": "National Basketball Association", "short": "NBA", "coachWord": "Head coach", "venueWord": "Arena", "season": "2026–27 season", "start": "2026-10-20", "champ": "New York Knicks", "champWhat": "NBA Finals", "champDate": "2026-06-13", "teams": {"Atlanta Hawks": {"founded": "1946", "venue": "State Farm Arena", "opened": "1999-09-18", "coach": "Quin Snyder", "born": "1966-10-30", "hired": "2023-02-26"}, "Boston Celtics": {"founded": "1946", "venue": "TD Garden", "opened": "1995-09-30", "coach": "Joe Mazzulla", "born": "1988-06-30", "hired": "2023-02-16"}, "Brooklyn Nets": {"founded": "1967", "venue": "Barclays Center", "opened": "2012-09-21", "coach": "Jordi Fernandez", "born": "1982-12-27", "hired": "2024-04-22"}, "Charlotte Hornets": {"founded": "1988", "venue": "Spectrum Center", "opened": "2005-10-21", "coach": "Charles Lee", "born": "1984-11-11", "hired": "2024-05-09"}, "Chicago Bulls": {"founded": "1966", "venue": "United Center", "opened": "1994-08-18", "coach": "Tiago Splitter", "born": "1985-01-01", "hired": "2026-06-16"}, "Cleveland Cavaliers": {"founded": "1970", "venue": "Rocket Arena", "opened": "1994-10-17", "coach": "Kenny Atkinson", "born": "1967-06-02", "hired": "2024-06-28"}, "Dallas Mavericks": {"founded": "1980", "venue": "American Airlines Center", "opened": "2001-07-17", "coach": "Dusty May", "born": "1976-12-30", "hired": "2026-06-23"}, "Denver Nuggets": {"founded": "1967", "venue": "Ball Arena", "opened": "1999-10-01", "coach": "David Adelman", "born": "1981-05-15", "hired": "2025-04-08"}, "Detroit Pistons": {"founded": "1937", "venue": "Little Caesars Arena", "opened": "2017-09-05", "coach": "J. B. Bickerstaff", "born": "1979-03-10", "hired": "2024-07-03"}, "Golden State Warriors": {"founded": "1946", "venue": "Chase Center", "opened": "2019-09-06", "coach": "Steve Kerr", "born": "1965-09-27", "hired": "2014-05-19"}, "Houston Rockets": {"founded": "1967", "venue": "Toyota Center", "opened": "2003-10-06", "coach": "Ime Udoka", "born": "1977-08-09", "hired": "2023-04-25"}, "Indiana Pacers": {"founded": "1967", "venue": "Gainbridge Fieldhouse", "opened": "1999-11-06", "coach": "Rick Carlisle", "born": "1959-10-27", "hired": "2021-06-24"}, "LA Clippers": {"founded": "1970", "venue": "Intuit Dome", "opened": "2024-08-15", "coach": "Tyronn Lue", "born": "1977-05-03", "hired": "2020-10-20"}, "Los Angeles Lakers": {"founded": "1946", "venue": "Crypto.com Arena", "opened": "1999-10-17", "coach": "JJ Redick", "born": "1984-06-24", "hired": "2024-06-24"}, "Memphis Grizzlies": {"founded": "1995", "venue": "FedExForum", "opened": "2004-09-06", "coach": "Tuomas Iisalo", "born": "1982-07-29", "hired": "2025-03-28"}, "Miami Heat": {"founded": "1988", "venue": "Kaseya Center", "opened": "1999-12-31", "coach": "Erik Spoelstra", "born": "1970-11-01", "hired": "2008-04-28"}, "Milwaukee Bucks": {"founded": "1968", "venue": "Fiserv Forum", "opened": "2018-08-26", "coach": "Taylor Jenkins", "born": "1984-09-12", "hired": "2026-04-30"}, "Minnesota Timberwolves": {"founded": "1989", "venue": "Target Center", "opened": "1990-10-13", "coach": "Chris Finch", "born": "1969-11-06", "hired": "2021-02-22"}, "New Orleans Pelicans": {"founded": "2002", "venue": "Smoothie King Center", "opened": "1999-10-29", "coach": "Jamahl Mosley", "born": "1978-10-06", "hired": "2026-05-18"}, "New York Knicks": {"founded": "1946", "venue": "Madison Square Garden", "opened": "1968-02-11", "coach": "Mike Brown", "born": "1970-03-05", "hired": "2025-07-07"}, "Oklahoma City Thunder": {"founded": "1967", "venue": "Paycom Center", "opened": "2002-06-08", "coach": "Mark Daigneault", "born": "1985-02-23", "hired": "2020-11-11"}, "Orlando Magic": {"founded": "1989", "venue": "Kia Center", "opened": "2010-10-01", "coach": "Sean Sweeney", "born": "1984-06-03", "hired": "2026-06-01"}, "Philadelphia 76ers": {"founded": "1946", "venue": "Xfinity Mobile Arena", "opened": "1996-08-12", "coach": "Nick Nurse", "born": "1967-07-24", "hired": "2023-06-01"}, "Phoenix Suns": {"founded": "1968", "venue": "Mortgage Matchup Center", "opened": "1992-06-06", "coach": "Jordan Ott", "born": "1985-03-01", "hired": "2025-06-04"}, "Portland Trail Blazers": {"founded": "1970", "venue": "Moda Center", "opened": "1995-10-12", "coach": "Micah Nori", "born": "1974-04-08", "hired": "2026-06-23"}, "Sacramento Kings": {"founded": "1923", "venue": "Golden 1 Center", "opened": "2016-09-30", "coach": "Mike Woodson", "born": "1958-03-24", "hired": "2026-12-03"}, "San Antonio Spurs": {"founded": "1967", "venue": "Frost Bank Center", "opened": "2002-10-18", "coach": "Mitch Johnson", "born": "1986-11-29", "hired": "2025-05-02"}, "Toronto Raptors": {"founded": "1995", "venue": "Scotiabank Arena", "opened": "1999-02-19", "coach": "Darko Rajakovic", "born": "1979-02-22", "hired": "2023-06-13"}, "Utah Jazz": {"founded": "1974", "venue": "Delta Center", "opened": "1991-10-09", "coach": "Will Hardy", "born": "1988-01-21", "hired": "2022-06-29"}, "Washington Wizards": {"founded": "1961", "venue": "Capital One Arena", "opened": "1997-12-02", "coach": "Adam Caporn", "born": "1982-03-16", "hired": "2026-11-28"}}}};
// club data for the decode: arena, founding, arena opening and the coach's hire date (NHL, NBA and MLB teams)
const leagueClub = (sp, n) => { const t = LEAGUES[sp]?.teams[n]; if (!t) return null; const w = sp === 'mlb' ? 'manager' : 'head coach';
  return { founded: t.founded, stadium: t.venue, opened: t.opened, dates: t.coach && t.hired ? [{ label: `${t.coach} became ${w} of the ${n}`, date: t.hired }] : [] }; };
for (const sp of ['nhl', 'nba', 'mlb']) {
  for (const n of Object.keys(LEAGUES[sp].teams)) if (!CLUBS_DEFAULT[n]) CLUBS_DEFAULT[n] = leagueClub(sp, n);
  const ss = SEASON_STARTS[sp]; if (!ss.includes(LEAGUES[sp].start)) ss.push(LEAGUES[sp].start);
}
// settings saved before these leagues existed get the new teams and season dates (clubs you edited are not touched)
function addLeagueDefaults(st) {
  if (st.clubs) for (const sp of ['nhl', 'nba', 'mlb']) for (const n of Object.keys(LEAGUES[sp].teams)) if (!st.clubs[n]) st.clubs[n] = leagueClub(sp, n);
  if (st.clubs) for (const n of Object.keys(CLUBS_DEFAULT)) if (!st.clubs[n]) st.clubs[n] = JSON.parse(JSON.stringify(CLUBS_DEFAULT[n])); // clubs added later (European leagues)
  if (st.seasonStarts) for (const sp of Object.keys(SEASON_STARTS)) { const a = st.seasonStarts[sp] = st.seasonStarts[sp] || []; for (const d of SEASON_STARTS[sp]) if (!a.includes(d)) a.push(d); }
}
// team logos (ESPN's public logo images); a card falls back to the monogram if one fails to load
const LOGO_CODES = {
  laliga: {"Alaves": 96, "Athletic Club": 93, "Atletico Madrid": 1068, "Barcelona": 83, "Celta Vigo": 85, "Deportivo": 90, "Elche": 3751, "Espanyol": 88, "Getafe": 2922, "Levante": 1538, "Malaga": 99, "Osasuna": 97, "Racing Santander": 87, "Rayo Vallecano": 101, "Real Betis": 244, "Real Madrid": 86, "Real Sociedad": 89, "Sevilla": 243, "Valencia": 94, "Villarreal": 102},
  bundesliga: {"1. FC Union Berlin": 598, "Bayer Leverkusen": 131, "Bayern Munich": 132, "Borussia Dortmund": 124, "Borussia Monchengladbach": 268, "Eintracht Frankfurt": 125, "FC Augsburg": 3841, "FC Cologne": 122, "Hamburg SV": 127, "Mainz": 2950, "RB Leipzig": 11420, "SC Freiburg": 126, "SC Paderborn 07": 3307, "SV Elversberg": 10388, "Schalke 04": 133, "TSG Hoffenheim": 7911, "VfB Stuttgart": 134, "Werder Bremen": 137},
  seriea: {"AC Milan": 103, "AS Roma": 104, "Atalanta": 105, "Bologna": 107, "Cagliari": 2925, "Como": 2572, "Fiorentina": 109, "Frosinone": 4057, "Genoa": 3263, "Internazionale": 110, "Juventus": 111, "Lazio": 112, "Lecce": 113, "Monza": 4007, "Napoli": 114, "Parma": 115, "Sassuolo": 3997, "Torino": 239, "Udinese": 118, "Venezia": 17530},
  ligue1: {"AJ Auxerre": 172, "AS Monaco": 174, "Angers": 7868, "Brest": 6997, "Le Havre AC": 3236, "Le Mans": 2697, "Lens": 175, "Lille": 166, "Lorient": 273, "Lyon": 167, "Marseille": 176, "Nice": 2502, "Paris FC": 6851, "Paris Saint-Germain": 160, "Stade Rennais": 169, "Strasbourg": 180, "Toulouse": 179, "Troyes": 170},
  eredivisie: {"ADO Den Haag": 2726, "AZ Alkmaar": 140, "Ajax Amsterdam": 139, "Excelsior": 2566, "FC Groningen": 145, "FC Twente": 152, "FC Utrecht": 153, "Feyenoord Rotterdam": 142, "Fortuna Sittard": 143, "Go Ahead Eagles": 3706, "Heerenveen": 146, "NEC Nijmegen": 147, "PEC Zwolle": 2565, "PSV Eindhoven": 148, "SC Cambuur": 3736, "Sparta Rotterdam": 151, "Telstar": 3735, "Willem II": 156},
  nhl: { 'Anaheim Ducks': 'ana', 'Boston Bruins': 'bos', 'Buffalo Sabres': 'buf', 'Calgary Flames': 'cgy', 'Carolina Hurricanes': 'car', 'Chicago Blackhawks': 'chi', 'Colorado Avalanche': 'col', 'Columbus Blue Jackets': 'cbj', 'Dallas Stars': 'dal', 'Detroit Red Wings': 'det', 'Edmonton Oilers': 'edm', 'Florida Panthers': 'fla', 'Los Angeles Kings': 'la', 'Minnesota Wild': 'min', 'Montreal Canadiens': 'mtl', 'Nashville Predators': 'nsh', 'New Jersey Devils': 'nj', 'New York Islanders': 'nyi', 'New York Rangers': 'nyr', 'Ottawa Senators': 'ott', 'Philadelphia Flyers': 'phi', 'Pittsburgh Penguins': 'pit', 'San Jose Sharks': 'sj', 'Seattle Kraken': 'sea', 'St. Louis Blues': 'stl', 'Tampa Bay Lightning': 'tb', 'Toronto Maple Leafs': 'tor', 'Utah Mammoth': 'utah', 'Vancouver Canucks': 'van', 'Vegas Golden Knights': 'vgk', 'Washington Capitals': 'wsh', 'Winnipeg Jets': 'wpg' },
  nba: { 'Atlanta Hawks': 'atl', 'Boston Celtics': 'bos', 'Brooklyn Nets': 'bkn', 'Charlotte Hornets': 'cha', 'Chicago Bulls': 'chi', 'Cleveland Cavaliers': 'cle', 'Dallas Mavericks': 'dal', 'Denver Nuggets': 'den', 'Detroit Pistons': 'det', 'Golden State Warriors': 'gs', 'Houston Rockets': 'hou', 'Indiana Pacers': 'ind', 'LA Clippers': 'lac', 'Los Angeles Lakers': 'lal', 'Memphis Grizzlies': 'mem', 'Miami Heat': 'mia', 'Milwaukee Bucks': 'mil', 'Minnesota Timberwolves': 'min', 'New Orleans Pelicans': 'no', 'New York Knicks': 'ny', 'Oklahoma City Thunder': 'okc', 'Orlando Magic': 'orl', 'Philadelphia 76ers': 'phi', 'Phoenix Suns': 'phx', 'Portland Trail Blazers': 'por', 'Sacramento Kings': 'sac', 'San Antonio Spurs': 'sa', 'Toronto Raptors': 'tor', 'Utah Jazz': 'utah', 'Washington Wizards': 'wsh' },
  mlb: { 'Arizona Diamondbacks': 'ari', 'Atlanta Braves': 'atl', 'Baltimore Orioles': 'bal', 'Boston Red Sox': 'bos', 'Chicago Cubs': 'chc', 'Chicago White Sox': 'chw', 'Cincinnati Reds': 'cin', 'Cleveland Guardians': 'cle', 'Colorado Rockies': 'col', 'Detroit Tigers': 'det', 'Houston Astros': 'hou', 'Kansas City Royals': 'kc', 'Los Angeles Angels': 'laa', 'Los Angeles Dodgers': 'lad', 'Miami Marlins': 'mia', 'Milwaukee Brewers': 'mil', 'Minnesota Twins': 'min', 'New York Mets': 'nym', 'New York Yankees': 'nyy', 'Athletics': 'ath', 'Philadelphia Phillies': 'phi', 'Pittsburgh Pirates': 'pit', 'San Diego Padres': 'sd', 'San Francisco Giants': 'sf', 'Seattle Mariners': 'sea', 'St. Louis Cardinals': 'stl', 'Tampa Bay Rays': 'tb', 'Texas Rangers': 'tex', 'Toronto Blue Jays': 'tor', 'Washington Nationals': 'wsh' },
  epl: { 'Arsenal': 359, 'Aston Villa': 362, 'Bournemouth': 349, 'Brentford': 337, 'Brighton & Hove Albion': 331, 'Chelsea': 363, 'Coventry City': 388, 'Crystal Palace': 384, 'Everton': 368, 'Fulham': 370, 'Hull City': 306, 'Ipswich Town': 373, 'Leeds United': 357, 'Liverpool': 364, 'Manchester City': 382, 'Manchester United': 360, 'Newcastle United': 361, 'Nottingham Forest': 393, 'Sunderland': 366, 'Tottenham Hotspur': 367 }
};
LOGO_CODES.nfl = {"Arizona Cardinals": "ari", "Atlanta Falcons": "atl", "Baltimore Ravens": "bal", "Buffalo Bills": "buf", "Carolina Panthers": "car", "Chicago Bears": "chi", "Cincinnati Bengals": "cin", "Cleveland Browns": "cle", "Dallas Cowboys": "dal", "Denver Broncos": "den", "Detroit Lions": "det", "Green Bay Packers": "gb", "Houston Texans": "hou", "Indianapolis Colts": "ind", "Jacksonville Jaguars": "jax", "Kansas City Chiefs": "kc", "Las Vegas Raiders": "lv", "Los Angeles Chargers": "lac", "Los Angeles Rams": "lar", "Miami Dolphins": "mia", "Minnesota Vikings": "min", "New England Patriots": "ne", "New Orleans Saints": "no", "New York Giants": "nyg", "New York Jets": "nyj", "Philadelphia Eagles": "phi", "Pittsburgh Steelers": "pit", "San Francisco 49ers": "sf", "Seattle Seahawks": "sea", "Tampa Bay Buccaneers": "tb", "Tennessee Titans": "ten", "Washington Commanders": "wsh"};
const teamLogo = (sp, n, tile) => { let c = LOGO_CODES[sp]?.[n]; if (c == null && n && !['nhl', 'nba', 'nfl', 'mlb'].includes(sp)) { const k = n.replace(/^AFC /, ''); c = Object.values(LOGO_CODES).map(o => o[k]).find(v => typeof v === 'number'); } // a club filed under another league, or with AFC in front
  return c == null ? '' : `https://a.espncdn.com/i/teamlogos/${typeof c === 'number' ? 'soccer' : sp}/500${typeof c !== 'number' && !tile && typeof document !== 'undefined' && document.documentElement.dataset.theme !== 'light' ? '-dark' : ''}/${c}.png`; }; // on dark: ESPN's logo drawn for dark backgrounds
;
/* js/data/event-ties.js */
/* Plot: which places and themes each library event belongs to. A Plot link is shown only when a team,
   its city, state, country, nickname or arena shares one of these words. The note says why it's tied. */
const EVENT_TIES = {
  '9/11 attacks': { tags: ['New York', 'New Jersey', 'Pennsylvania', 'Pittsburgh', 'Philadelphia', 'Washington', 'Virginia', 'Boston', 'Massachusetts', 'Newark'], notes: { Boston: 'two of the hijacked planes left Boston', Massachusetts: 'two of the hijacked planes left Boston', Pennsylvania: 'Flight 93 came down in Pennsylvania', Pittsburgh: 'Flight 93 came down in Pennsylvania', Philadelphia: 'Flight 93 came down in Pennsylvania', Newark: 'Flight 93 took off from Newark', 'New Jersey': 'Flight 93 took off from Newark', Washington: 'the Pentagon was hit', Virginia: 'the Pentagon was hit' } },
  'World Trade Center opened': { tags: ['New York', 'New Jersey', 'Pennsylvania', 'Pittsburgh', 'Philadelphia', 'Washington', 'Boston', 'Massachusetts', 'Newark'], notes: { Boston: 'the towers that two Boston planes hit on 9/11', Massachusetts: 'the towers that two Boston planes hit on 9/11', 'New Jersey': 'the towers hit on 9/11 (Flight 93 left Newark)', Newark: 'the towers hit on 9/11 (Flight 93 left Newark)', Pennsylvania: 'the towers hit on 9/11 (Flight 93 came down in Pennsylvania)', Pittsburgh: 'the towers hit on 9/11 (Flight 93 came down in Pennsylvania)', Philadelphia: 'the towers hit on 9/11 (Flight 93 came down in Pennsylvania)', Washington: 'the towers hit on 9/11, the same day as the Pentagon' } },
  'One World Trade Center opened': { tags: ['New York', 'New Jersey', 'Pennsylvania', 'Pittsburgh', 'Philadelphia', 'Washington', 'Boston', 'Massachusetts', 'Newark'], notes: { Boston: 'built after 9/11; two of the planes left Boston', Massachusetts: 'built after 9/11; two of the planes left Boston', 'New Jersey': 'built after 9/11; Flight 93 left Newark', Newark: 'built after 9/11; Flight 93 left Newark', Pennsylvania: 'built after 9/11; Flight 93 came down in Pennsylvania', Pittsburgh: 'built after 9/11; Flight 93 came down in Pennsylvania', Philadelphia: 'built after 9/11; Flight 93 came down in Pennsylvania', Washington: 'built after 9/11; the Pentagon was hit' } },
  '1993 WTC bombing': { tags: ['New York', 'New Jersey'], notes: { 'New Jersey': 'the bombers were based in Jersey City' } },
  'Oklahoma City bombing': { tags: ['Oklahoma'] },
  'Timothy McVeigh executed': { tags: ['Oklahoma', 'Indiana'], notes: { Indiana: 'executed in Terre Haute, Indiana' } },
  'Key Bridge collapse': { tags: ['Baltimore', 'Maryland'] },
  'DC mid-air collision': { tags: ['Washington', 'Virginia', 'Wichita', 'Kansas'], notes: { Kansas: 'the flight came from Wichita' } },
  'Philadelphia jet crash': { tags: ['Philadelphia', 'Pennsylvania', 'Mexico'] },
  'Aurora theater shooting': { tags: ['Colorado', 'Denver'] },
  'Georgia Guidestones bombed': { tags: ['Georgia', 'Atlanta'] },
  'Great Chicago Fire': { tags: ['Chicago', 'Illinois', 'Flames', 'Fire', 'Heat', 'Blaze'], notes: { Flames: 'fire, like the team name', Fire: 'fire, like the team name', Heat: 'fire, like the team name' } },
  'Golden Gate Bridge opened': { tags: ['San Francisco', 'California'] },
  'Reagan took office': { tags: ['California', 'Washington', 'Illinois'], notes: { California: 'Reagan was governor of California', Illinois: 'Reagan was born in Illinois' } },
  'Reagan died': { tags: ['California', 'Los Angeles', 'Illinois'], notes: { 'Los Angeles': 'he died in Los Angeles' } },
  'Queen Elizabeth II died': { tags: ['England', 'Scotland', 'Wales', 'Canada', 'Australia'], notes: { Canada: 'she was also Queen of Canada' } },
  'Gregorian calendar adopted': { tags: ['Italy', 'Spain', 'Portugal', 'Poland', 'Rome'] },
  'Apollo 11 Moon landing': { tags: ['Houston', 'Florida', 'Ohio', 'Rockets', 'Astros'], notes: { Ohio: 'Neil Armstrong was from Ohio', Houston: 'Mission Control is in Houston' } },
  'Neil Armstrong died': { tags: ['Ohio', 'Cincinnati', 'Houston', 'Astros', 'Rockets'], notes: { Ohio: 'Armstrong was from Ohio and died in Cincinnati' } },
  'Premier League founded': { tags: ['England', 'Premier League'] },
  'First Premier League matchday': { tags: ['England', 'Premier League'] },
  'NFL founded': { tags: ['NFL', 'Canton', 'Ohio'], notes: { Ohio: 'the NFL was founded in Canton, Ohio' } },
  'NHL founded': { tags: ['NHL', 'Montreal', 'Toronto', 'Ottawa'], notes: { Montreal: 'the NHL was founded in Montreal' } },
  'NBA founded': { tags: ['NBA', 'New York'] },
  'Super Bowl LI in Houston': { tags: ['Houston', 'Texas', 'Atlanta', 'Boston', 'Massachusetts', 'Patriots', 'Falcons'], notes: { Boston: 'the Patriots (Boston area) won it', Massachusetts: 'the Patriots won it', Atlanta: 'the Falcons lost it' } },
  'Yale founded': { tags: ['Connecticut', 'New Haven'] },
  'Jesuits approved by the Pope': { tags: ['Rome', 'Italy', 'Spain'] },
  'Ignatius of Loyola wounded at Pamplona': { tags: ['Spain', 'Pamplona'] },
  'Pope Francis born': { tags: ['Argentina', 'Buenos Aires'] },
  'Pope Francis elected': { tags: ['Rome', 'Italy', 'Argentina'] },
  'Pope Francis White House visit': { tags: ['Washington', 'Philadelphia', 'New York'], notes: { Philadelphia: 'the same US trip went to Philadelphia', 'New York': 'the same US trip went to New York' } },
  'Pope Francis died': { tags: ['Rome', 'Italy', 'Argentina'] },
  'Pope Leo XIV born': { tags: ['Chicago', 'Illinois'], notes: { Chicago: 'Pope Leo XIV was born in Chicago', Illinois: 'Pope Leo XIV was born in Chicago' } },
  'Pope Leo XIV elected': { tags: ['Chicago', 'Illinois', 'Peru', 'Rome'] },
  'Vatican City founded': { tags: ['Rome', 'Italy'] },
  'Total eclipse (Apr 2024)': { tags: ['Texas', 'Dallas', 'Ohio', 'Cleveland', 'Indiana', 'Buffalo', 'Vermont', 'Montreal', 'Quebec'], notes: { Montreal: 'the eclipse path crossed Montreal', Cleveland: 'the eclipse path crossed Cleveland', Buffalo: 'the eclipse path crossed Buffalo', Dallas: 'the eclipse path crossed Dallas' } },
  'Total eclipse over Spain': { tags: ['Spain'] },
  'Eclipse of the Century': { tags: ['Spain', 'Morocco', 'Egypt'] }
};
;
/* js/data/story-themes.js */
/* Story themes for Plot's "Player stories": each theme has key numbers, names/phrases and dates.
   A player's or coach's next milestone is checked against all of them (display only). */
const STORY_THEMES = [
  { id: 'pi', name: 'Pi (3.14)',
    keys: [[314, 'Pi, 3.14'], [224, '"Three point one four" (Ordinal)'], [223, '"Two hundred and twenty three" = 314'], [322, '"Circle" (Reverse Satanic)']],
    phrases: ['Pi', 'Pi Day', 'Three point one four', 'Circle', 'Eclipse'],
    dates: [['Pi Day', '2026-03-14'], ['Pi Day', '2027-03-14'], ['First Pi Day celebrated', '1988-03-14'], ['Albert Einstein born', '1879-03-14'], ['Stephen Hawking died', '2018-03-14']] },
  { id: 'bones', name: 'Skull and Bones / Yale',
    keys: [[322, 'Skull and Bones number']],
    phrases: ['Skull and Bones', 'The Order', 'Brotherhood of Death', 'The Brotherhood of Death', 'Order of Death', 'The Tomb', 'Bonesmen', 'Russell Trust Association', 'Yale', 'Yale University', 'New Haven', 'William Huntington Russell', 'Alphonso Taft'],
    dates: [['William Huntington Russell born', '1809-08-12'], ['William Huntington Russell died', '1885-05-19'], ['Alphonso Taft born', '1810-11-05'], ['Alphonso Taft died', '1891-05-21'], ['Walter Camp (Bonesman) born', '1859-04-07'], ['Walter Camp (Bonesman) died', '1925-03-14'], ['Yale founded', '1701-10-09'], ['George H. W. Bush (Bonesman) born', '1924-06-12'], ['George H. W. Bush (Bonesman) died', '2018-11-30'], ['George W. Bush (Bonesman) born', '1946-07-06'], ['John Kerry (Bonesman) born', '1943-12-11'], ['William Howard Taft (Bonesman) born', '1857-09-15'], ['William Howard Taft (Bonesman) died', '1930-03-08'], ['Prescott Bush (Bonesman) born', '1895-05-15'], ['Prescott Bush (Bonesman) died', '1972-10-08']] },
  { id: 'jesuit', name: 'Jesuits',
    keys: [[1540, 'year the Jesuits were approved']],
    phrases: ['Jesuit', 'Jesuits', 'The Jesuit Order', 'Society of Jesus', 'Ignatius of Loyola', 'Loyola', 'Ignatius', 'Black Pope'],
    dates: [['Jesuits approved by the Pope', '1540-09-27'], ['Jesuits first vows', '1534-08-15'], ['Ignatius of Loyola died', '1556-07-31'], ['Ignatius of Loyola canonised', '1622-03-12']] },
  { id: 's911', name: '9/11',
    keys: [[911, '9/11'], [19, '19 hijackers'], [93, 'Flight 93'], [77, 'Flight 77'], [175, 'United 175'], [102, '102 minutes'], [110, '110 floors'], [2977, '2,977 victims']],
    phrases: ['September Eleventh', 'Nine Eleven', 'World Trade Center', 'Twin Towers', 'Ground Zero', 'Pentagon', 'Osama bin Laden', 'Al Qaeda', 'Freedom Tower'],
    dates: [['9/11 attacks', '2001-09-11'], ['World Trade Center opened', '1973-04-04'], ['1993 WTC bombing', '1993-02-26'], ['One World Trade Center opened', '2014-11-03'], ['Osama bin Laden killed', '2011-05-02']] },
  { id: 'pope', name: 'Popes / Vatican',
    keys: [[266, 'Francis, the 266th pope'], [267, 'Leo XIV, the 267th pope'], [14, 'Leo XIV']],
    phrases: ['Pope', 'Vatican', 'Holy See', 'Pope Leo', 'Pope Leo XIV', 'Robert Prevost', 'Robert Francis Prevost', 'Pope Francis', 'Jorge Mario Bergoglio', 'Catholic Church'],
    dates: [['Pope Francis born', '1936-12-17'], ['Pope Francis elected', '2013-03-13'], ['Pope Francis died', '2025-04-21'], ['Pope Benedict XVI died', '2022-12-31'], ['Pope Leo XIV born', '1955-09-14'], ['Pope Leo XIV elected', '2025-05-08'], ['Vatican City founded', '1929-02-11']] },
  { id: 'mason', name: 'Freemasons',
    keys: [[33, '33rd degree']],
    phrases: ['Freemason', 'Freemasons', 'Freemasonry', 'Mason', 'Masonic', 'Scottish Rite', 'Thirty-third degree', 'Grand Lodge', 'Square and Compass', 'Hiram Abiff', "Solomon's Temple"],
    dates: [['United Grand Lodge of England founded', '1717-06-24'], ['Scottish Rite Supreme Council founded', '1801-05-31']] }
];

// Phrases for scoring the first goal of the game: checked against each player's name, numbers and the story themes
const FIRST_PHRASES = ['First goal', 'First goal of the game', 'First Goal Scorer', 'Score first', 'Scores first', 'First to score', 'Opening goal', 'Opener', 'Goal number one', 'First tally', 'Opening tally', 'Breaks the ice', 'Icebreaker', 'Strike first', 'First blood'];
;
/* js/app/state.js */
/* Default settings and app state */
const DEF_SET = { birthLinks: true, nameTrans: true, playerWide: true, playerSpans: true, mindMap: true, tune: false, strengthMix: true, composites: true, goalPhrases: true, primeChain: true, teamUsesPlayers: false, teamUsesCoaches: true, useEvents: true, events: EVENTS_DEFAULT.map(e => ({ ...e })), evGroups: {}, chains: true, scoresOn: true, figurate: false, perm: false, ciphers: { ord: true, red: true, rev: true, rred: true }, cats: {}, hops: 1, concat: true, dropZeros: true, digitSum: false, mirror: false, inclusive: false, minNum: 8, margin: 2, scorerMargin: 2, learn: true, useLib: true, affinity: true, leanGap: 10, drawGap: 10, minZ: 1, scorerZ: 1.5, library: LIB_DEFAULT.slice(), nameForms: true, nameDay: true, twins: true, stories: true, myThemes: [], linkWeight: 0.75, peakW: 1, formDays: 45, clubsOn: true, clubs: JSON.parse(JSON.stringify(CLUBS_DEFAULT)), famous: FAMOUS_DEFAULT.map(f => ({ ...f })), seasonStarts: JSON.parse(JSON.stringify(SEASON_STARTS)), satMin: 300,
  ruleConf: true, rarity: true, twoCiphers: true, tiredPass: true, lateCA: true, passMargin: 10, evDecay: true, spanTiers: true, skipGeneric: true, libKeep: [] };
const DEF_DC = { a: '', b: '', units: { d: true }, incl: false };

let S = { game: blank('epl'), set: clone(DEF_SET), picks: [], dc: clone(DEF_DC) };
let PRESETS = []; // filled by the files in js/matches/, newest first (see index.html)
let R = null, dirty = false, LW = {}, CAL = { T: 2.5, n: 0 };
// the pick from stored shares, by the same rule as the Decode page: the biggest share, except that a draw needs to lead
// the next result by the draw gap (settings, default 10 points); otherwise the next result is the pick
// "Mixed": the decode does not separate the results: top two within 10 points, or the leader no better than chance (z < 0).
// On our 128 decoded games with results (Nov-Dec 2026) these went 50% against 57% for the rest
const MIX_GAP = 10, MIX_Z = 0;
// decodes made since 22 Dec 2026 carry the engine's own answer (pass); older frozen ones keep the Mixed rule
const mixedOf = E => { if (typeof E?.pass === 'boolean') return E.pass; if (!E?.proj || !E.outs || E.outs.length < 2) return false; const r = E.outs.slice().sort((a, b) => E.proj[b] - E.proj[a]), z = E.z?.[r[0]];
  return (E.proj[r[0]] - E.proj[r[1]]) * 100 < MIX_GAP || (z != null && z < MIX_Z); };
const pickWord = E => mixedOf(E) ? 'Pass' : 'Pick';
// (picks made since 27 Dec 2026 say it themselves: the rested team can be the pick with the smaller share)
const pickTop = (E, gap) => { if (E.lean && E.pass === false) return E.lean; const r = E.outs.slice().sort((a, b) => E.proj[b] - E.proj[a]), gp = E.gap ?? gap ?? 10;
  return r[0] === 'draw' && r.length > 1 && (E.proj.draw - E.proj[r[1]]) * 100 < gp ? r[1] : r[0]; };
;
