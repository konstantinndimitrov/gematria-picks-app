// node tools/matchup_test.js : the matchup number reaches the player it fits (Joel Armia, #40, 30 Dec 2026) and never the team result
const fs = require('fs'), path = require('path'), assert = require('assert');
const dir = path.join(__dirname, '..', 'js', 'engine'), src = ['ciphers', 'numbers', 'dates', 'categories', 'names', 'helpers', 'analyze', 'players', 'text', 'index'].map(f => fs.readFileSync(path.join(dir, f + '.js'), 'utf8')).join('\n');
const GE = new Function(`${src}; return GE;`)();
const set = { ciphers: { ord: true, red: true, rev: true, rred: true }, cats: {}, hops: 1, minNum: 8, margin: 2, trials: 50, useLib: true, library: ['Scottish Rite'], stat: 'goals', composites: true };
const p = (name, side, jersey, gs, born) => ({ name, side, role: 'player', jersey, gs, born });
const game = { sport: 'nhl', date: '2026-12-30', home: { name: 'Los Angeles Kings', aliases: 'Kings' }, away: { name: 'Toronto Maple Leafs', aliases: 'Leafs' }, records: [{ side: 'home', who: 'Los Angeles Kings', split: 'season', w: 16, l: 17 }, { side: 'away', who: 'Toronto Maple Leafs', split: 'season', w: 13, l: 20 }],
  people: [p('Joel Armia', 'home', 40, 5, '1993-05-31'), p('John Tavares', 'away', 91, 39, '1990-09-20')] };
const off = GE.analyze(game, set), on = GE.analyze({ ...game, meet: [165, 40] }, set), who = n => on.scorers.find(x => x.name === n);
assert.match(who('Joel Armia').jersey.why[0], /#40 can score in their 40th matchup on a Wednesday/);
assert.match(who('Joel Armia').findings[0].text, /40th matchup/);
assert.ok(who('John Tavares').matches.some(m => m.e.n === 40 && m.sc.hits.some(h => h.cat === 'meet')), 'goal 40 does not meet the 40th matchup');
assert.ok(who('John Tavares').dayName.some(x => x.n === 40 && x.reads.some(r => r.t === 'Tavares Goal')), 'Tavares Goal = 40 not found');
for (const o of on.outs) { assert.deepStrictEqual([on.outcomes[o].raw, on.outcomes[o].proj], [off.outcomes[o].raw, off.outcomes[o].proj]); assert.ok(!JSON.stringify(on.outcomes[o].matches).includes('matchup')); }
console.log('matchup numbers: ok');
