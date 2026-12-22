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
