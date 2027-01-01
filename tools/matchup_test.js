// node tools/matchup_test.js : the matchup number reaches the player it fits (#40 in the 40th), the count on this weekday reaches nobody, and the team result never moves
const fs = require('fs'), path = require('path'), assert = require('assert');
const dir = path.join(__dirname, '..', 'js', 'engine'), src = ['ciphers', 'numbers', 'dates', 'categories', 'names', 'helpers', 'analyze', 'players', 'text', 'index'].map(f => fs.readFileSync(path.join(dir, f + '.js'), 'utf8')).join('\n');
const GE = new Function(`${src}; return GE;`)();
const set = { ciphers: { ord: true, red: true, rev: true, rred: true }, cats: {}, minNum: 8, margin: 2, trials: 50, useLib: true, library: ['Scottish Rite'], stat: 'goals' };
const p = (name, side, jersey, gs, born) => ({ name, side, role: 'player', jersey, gs, born });
const game = { sport: 'nhl', date: '2026-12-30', home: { name: 'Los Angeles Kings', aliases: 'Kings' }, away: { name: 'Toronto Maple Leafs', aliases: 'Leafs' }, records: [{ side: 'home', who: 'Los Angeles Kings', split: 'season', w: 16, l: 17 }, { side: 'away', who: 'Toronto Maple Leafs', split: 'season', w: 13, l: 20 }],
  people: [p('Joel Armia', 'home', 40, 5, '1993-05-31'), p('John Tavares', 'away', 91, 39, '1990-09-20')] };
const off = GE.analyze(game, set), on = GE.analyze({ ...game, meet: [40, 91] }, set), who = n => on.scorers.find(x => x.name === n);
assert.match(who('Joel Armia').jersey.why[0], /#40 can score in the 40th matchup of these teams/);
assert.match(who('Joel Armia').findings[0].text, /40th matchup/);
assert.ok(who('John Tavares').matches.some(m => m.e.n === 40 && m.sc.hits.some(h => h.cat === 'meet')), 'goal 40 does not meet the 40th matchup');
assert.ok(!on.base.some(b => b.cat === 'meet' && b.n === 91) && !who('John Tavares').jersey?.why.some(w => /matchup/.test(w)), 'the weekday matchup still counts');
assert.ok(!on.scorers.some(x => x.forms.some(f => / Goal$/.test(f.t))), 'name + goal still counts');
assert.ok(!on.base.some(b => b.cat === 'num' || b.nw) && !JSON.stringify(on.outcomes).match(/ prime| composite/), 'digit sums or primes still count');
const odd = GE.analyze({ ...game, records: [...game.records, { side: 'home', who: 'Coach', split: 'on Wednesdays since 2010', w: 30, l: 9 }] }, set);
assert.deepStrictEqual(odd.outcomes.home.entries, GE.analyze(game, set).outcomes.home.entries);
for (const o of on.outs) { assert.deepStrictEqual([on.outcomes[o].raw, on.outcomes[o].proj], [off.outcomes[o].raw, off.outcomes[o].proj]); assert.ok(!JSON.stringify(on.outcomes[o].matches).includes('matchup')); }
console.log('matchup numbers: ok');
