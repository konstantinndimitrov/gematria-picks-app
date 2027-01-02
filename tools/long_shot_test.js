// node tools/long_shot_test.js : a result at 4.00 or higher is never the pick (js/engine/analyze.js, since 2 Jan 2027)
const fs = require('fs'), path = require('path'), vm = require('vm'), root = path.join(__dirname, '..'), ctx = vm.createContext({});
vm.runInContext(fs.readFileSync(path.join(root, 'js/build/code1.js'), 'utf8') + ';this.GE = GE;', ctx);
const g = { sport: 'epl', date: '2027-01-02', home: { name: 'Liverpool' }, away: { name: 'Coventry' }, people: [], records: [
  { side: 'home', split: 'season', w: 12, d: 4, l: 3 }, { side: 'away', split: 'season', w: 5, d: 6, l: 8 }] };
const run = (odds, more) => ctx.GE.analyze(JSON.parse(JSON.stringify(g)), { cats: {}, ciphers: { ord: true, red: true, rev: true, rred: true }, library: [], draws: true, trials: 30, ptsWin: 3, ptsDraw: 1, temp: 2.5, odds, ...more });
const bad = [], ok = (t, x) => { if (!x) bad.push(t); }, base = run(null), first = base.lean, all = ['home', 'draw', 'away'];
ok('a pick without odds', all.includes(first) && !base.long);
for (const fav of all.filter(o => o !== first && o !== 'draw')) {
  const R = run(Object.fromEntries(all.map(o => [o, o === fav ? 1.2 : 7])));
  ok(`${first} at 7.00 moves to ${fav}`, R.lean === fav && R.long === first && R.moved === first && R.doubts[0].includes('7.00') && !R.clear);
}
ok('4.00 is a long shot', run({ home: 1.5, draw: 1.5, away: 1.5, [first]: 4 }).long === first);
ok('3.99 is not', run({ home: 1.5, draw: 1.5, away: 1.5, [first]: 3.99 }).lean === first);
ok('switched off', run({ home: 9, draw: 9, away: 9, [all.find(o => o !== first)]: 1.1 }, { oddsCap: false }).lean === first);
ok('nothing under 4.00: no change', run({ home: 9, draw: 9, away: 9 }).lean === first);
if (bad.length) { console.error('FAILED', bad); process.exit(1); } console.log('long shot test ok');
