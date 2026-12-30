// node tools/number_record_test.js : the counting rules of the Numbers page, checked against numStats in js/app/number-record.js
const fs = require('fs'), path = require('path'), assert = require('assert');
const src = fs.readFileSync(path.join(__dirname, '..', 'js', 'app', 'number-record.js'), 'utf8');
const numStats = new Function('document', `${src}; return numStats;`)({ addEventListener() {} });
const lrn = fs.readFileSync(path.join(__dirname, '..', 'js', 'app', 'learning.js'), 'utf8');
const weights = rows => new Function('document', 'NUMBER_LEARN', `${lrn}; ${src}; return numWeights;`)({ addEventListener() {} }, rows);
const rowsOf = new Function('document', `${src}; return numRowsOf;`)({ addEventListener() {} });
const g = { date: '2026-12-01', sport: 'epl', home: { name: 'A' }, away: { name: 'B' } };
const read = (result, nums, outs = ['home', 'away']) => ({ result, nums, g, score: '2-1', X: { outs } });
const L = (...ns) => ns.map((n, i) => [n, `link ${i}`, `why ${i}`]), three = ['home', 'draw', 'away'];
const of = (n, ...reads) => numStats(reads).find(s => s.n === n);
const same = (s, w, c, base) => { assert.ok(s, 'number not counted'); assert.strictEqual(s.w, w); assert.strictEqual(s.c, c); assert.ok(Math.abs(s.base - base) < 1e-9, `base ${s.base}, not ${base}`); };
const tests = {
  'a hit and a miss': () => { const x = read('home', { home: L(40), away: L(57) }); same(of(40, x), 1, 1, 1 / 2); same(of(57, x), 0, 1, 1 / 2); },
  'same number on two outcomes does not count': () => assert.deepStrictEqual(numStats([read('home', { home: L(40), away: L(40) })]), []),
  'a number on two of three outcomes does not count': () => assert.strictEqual(of(40, read('draw', { home: L(40), draw: L(40), away: L(57) }, three)), undefined),
  'twice on one outcome counts once, with its first link': () => { const s = of(40, read('home', { home: L(40, 40), away: [] })); same(s, 1, 1, 1 / 2); assert.strictEqual(s.L.length, 1); assert.strictEqual(s.L[0].t, 'link 0'); assert.strictEqual(s.L[0].why, 'why 0'); },
  'a draw in a game with three outcomes': () => { const x = read('draw', { home: L(40), draw: L(57), away: L(33) }, three); same(of(57, x), 1, 1, 1 / 3); same(of(40, x), 0, 1, 1 / 3); same(of(33, x), 0, 1, 1 / 3); },
  'no result or no nums: skipped': () => assert.deepStrictEqual(numStats([read(null, { home: L(40), away: [] }), read('home', undefined)]), []),
  'an outcome with no links': () => same(of(40, read('home', { home: L(40) })), 1, 1, 1 / 2),
  'matches add up, each with its own guess rate': () => {
    const s = of(40, read('home', { home: L(40), away: [] }), read('away', { home: L(40), draw: [], away: [] }, three));
    same(s, 1, 2, 1 / 2 + 1 / 3); assert.ok(Math.abs(s.edge - (1 - 5 / 6) / Math.sqrt(2)) < 1e-9); assert.deepStrictEqual(s.L.map(l => l.hit), [true, false]);
  },
  'learning: only matches two days older or more, from 10 of them, and never past x0.5 to x1.5': () => {
    const row = (d, h, m) => [d, 2, h, m], ten = d => Array.from({ length: 10 }, () => row(d, [40], [57]));
    const W = (date, rows) => weights(rows)(date);
    const a = W('2026-12-10', ten('2026-12-08')); assert.ok(a[40] > 1 && a[40] <= 1.5 && a[57] < 1 && a[57] >= 0.5);
    assert.deepStrictEqual(W('2026-12-09', ten('2026-12-08')), {}); assert.deepStrictEqual(W('2026-12-10', ten('2026-12-08').slice(1)), {});
    const even = Array.from({ length: 20 }, (_, i) => i % 2 ? row('2026-12-01', [40], []) : row('2026-12-01', [], [40])); assert.ok(Math.abs(W('2026-12-10', even)[40] - 1) < 1e-9);
  },
  'learning rows: hit and missed numbers of a match': () => assert.deepStrictEqual(rowsOf([read('home', { home: L(40, 12), away: L(57, 12) })]), [['2026-12-01', 2, [40], [57]]])
};
let bad = 0; for (const [t, f] of Object.entries(tests)) try { f(); } catch (e) { bad++; console.log('WRONG', t, e.message); }
const n = Object.keys(tests).length; console.log(`${n - bad} of ${n} counting rules hold`); process.exit(bad ? 1 : 0);
