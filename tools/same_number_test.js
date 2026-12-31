// node tools/same_number_test.js : the plot the feature was built after (Nazar, 29 Dec 2026: #91, 91 points, Blackhawks = 91, 91 days)
const fs = require('fs'), path = require('path'), assert = require('assert'), at = p => fs.readFileSync(path.join(__dirname, '..', p), 'utf8');
const order = [...at('index.html').matchAll(/js\/engine\/[\w-]+\.js/g)].map(m => m[0]);
const { sameNumbers, GE } = new Function(order.map(at).join('\n') + at('js/app/same-number.js') + '; return { sameNumbers, GE };')();
const g = { sport: 'nhl', date: '2026-12-29', seasonEnd: '2027-04-10', meet: [26, 10], home: { name: 'Chicago Blackhawks', aliases: 'Blackhawks' }, away: { name: 'Vegas Golden Knights', aliases: 'Golden Knights' } };
const p = { name: 'Frank Nazar', role: 'player', side: 'home', jersey: 91, born: '2004-01-14', gs: 15, ga: 43, gaVs: 0, gaHR: 26, gp: 35, cg: 157, lastGoal: '2026-12-27', careerDebut: '2024-04-14', careerFirstGoal: '2024-04-14', tot: { pts: 22, ptsC: 90, ptsT: 90, gT: 43, gpT: 157 } };
const r = sameNumbers(g, p, GE, '2026-09-29'), x = r.find(y => y.n === 91);
for (const t of ['91st career point', '91 days since the season started', 'he wears #91', 'Blackhawks = 91']) assert.ok(x.items.includes(t), t);
assert.ok(!x.items.some(t => /for the Blackhawks/.test(t)), 'one team only: no separate team total');
const q = sameNumbers(g, { ...p, tot: { ...p.tot, pts: 90, ptsT: 90 } }, GE, '2026-09-29').find(y => y.n === 91);
assert.strictEqual(q.items.filter(t => /point/.test(t)).length, 1, 'one point counts once');
assert.deepStrictEqual(sameNumbers({ ...g, sport: 'nba' }, p, GE, '2026-09-29'), []);
console.log('same number: ok');
