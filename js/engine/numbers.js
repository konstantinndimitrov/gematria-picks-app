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
