// node tools/player_links_test.js : the player sheet's rows are short, unique and free of cipher names and draft echoes
const fs = require('fs'), path = require('path'), assert = require('assert');
const playerLinks = new Function(fs.readFileSync(path.join(__dirname, '..', 'js', 'app', 'player-links.js'), 'utf8') + '; return playerLinks;')();
const hit = (t, hop = 0, cat = 'club', chain = []) => ({ t, hop, cat, chain }), draft = 'Al Roe was the 22nd pick in his draft';
const p = { name: 'Al Roe', jersey: { jersey: 8, why: ['#8 = 8 days after Al Roe\'s birthday'] }, levels: { list: [] },
  dayName: [{ n: 15, reads: [{ t: 'Al Roe Scores', v: 105 }], how: ', 105 without zeros is 15,', day: 'date numerology 15 (1+2 + 3+1 + 2+6)', rank: 2 }],
  matches: [{ e: { n: 22, t: draft }, sc: { hits: [hit(draft)] } },
    { e: { n: 2, t: 'Al Roe can score goal #2 vs Kings this season' }, sc: { hits: [hit("2 days since Al Roe's last goal"), hit("2 days since Al Roe's last goal at home"), hit('"Skull" = 5 (Ordinal)', 1, 'lib', ['5 is the 2nd odd'])] } }] };
const { top, more } = playerLinks(p), all = [...top, ...more];
assert.deepStrictEqual(top.map(l => [l.n, l.a, l.b]), [[2, 'Goal #2 vs Kings this season', "2 days since Roe's last goal"], [8, 'He wears #8', "8 days after Roe's birthday"]]);
assert.ok(all.every(l => !/draft|Ordinal|numerology/.test(l.a + l.b)) && all.length === 4);
console.log('player links: ok');
