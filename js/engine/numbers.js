/* ===== Gematria engine · Primes and composites, and links between numbers ===== */
/* --- primes & composites --- */
const LIM = 300000;
const sieve = new Uint8Array(LIM + 1); sieve[0] = sieve[1] = 1;
for (let i = 2; i * i <= LIM; i++) if (!sieve[i]) for (let j = i * i; j <= LIM; j += i) sieve[j] = 1;
const primes = [], comps = [], pIdx = new Int32Array(LIM + 1), cIdx = new Int32Array(LIM + 1);
for (let n = 2; n <= LIM; n++) { if (!sieve[n]) { primes.push(n); pIdx[n] = primes.length; } else { comps.push(n); cIdx[n] = comps.length; } }
const ord = n => { const s = ['th','st','nd','rd'], v = n % 100; return n + (s[(v - 20) % 10] || s[v] || s[0]); };
const isPrime = n => n >= 2 && n <= LIM && !sieve[n];
function links(n) { // for the number lookup only; the decode uses exact numbers
  const out = [];
  if (n >= 2 && n <= LIM) {
    if (!sieve[n]) out.push({ n: pIdx[n], t: `${n} is the ${ord(pIdx[n])} prime` });
    else out.push({ n: cIdx[n], t: `${n} is the ${ord(cIdx[n])} composite` });
  }
  if (n >= 1 && n <= primes.length) out.push({ n: primes[n - 1], t: `the ${ord(n)} prime is ${primes[n - 1]}` });
  if (n >= 1 && n <= comps.length) out.push({ n: comps[n - 1], t: `the ${ord(n)} composite is ${comps[n - 1]}` });
  return out.filter(l => l.n > 0 && l.n <= 50000);
}
