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
