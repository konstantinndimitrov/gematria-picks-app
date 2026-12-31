// node tools/link_order_test.js : the user's answers of 29 and 30 Dec 2026, checked against the weights in js/engine/analyze.js
const fs = require('fs'), path = require('path'), rd = f => fs.readFileSync(path.join(__dirname, '..', 'js', 'engine', f), 'utf8');
const tier = /const SPAN_TIER = .*?;/.exec(rd('dates.js'))[0], src = rd('analyze.js'), code = src.slice(src.indexOf('const ORDERED'), src.indexOf('function analyze('));
const { linkOrder, placeOf, SPAN_TIER } = new Function(`${tier}${code}; return { linkOrder, placeOf, SPAN_TIER };`)();
const w = (h, f, res = 'home', all = '') => [3, 2.25][h.hop || 0] * (h.fam != null ? SPAN_TIER[h.form] || 1 : 1) * linkOrder({ owner: 'home', ...h }, { key: `0|${f}|1`, side: 'home', t: all }, res);
const span = (t, form = 'wd', hop) => ({ cat: 'teamdate', span: {}, fam: 'x', t, form, hop });
const winVs = span("since A's last win vs B"), lossVs = span("since A's last loss vs B"), stepVs = span("since A's last win vs B", 'd', 1);
const name = { cat: 'team', ph: 'Canes', t: '"Canes" = 15' }, nameStep = { ...name, hop: 1 };
const season = { cat: 'season', fam: 'x', t: '', form: 'w' }, lib = { cat: 'lib', t: '' }, pi = { cat: 'ev_pi', fam: 'x', t: '', form: 'wd' }, date = { cat: 'num', t: '' };
const beats = [
  ['last meeting > season start', w(winVs, 'c2', 'away'), w(season, 'w')], ['last meeting > team name', w(winVs, 'c2', 'away'), w(name, 'w')],
  ['loss to loss > crossed record', w(lossVs, 'l', 'away'), w(winVs, 'c2', 'away')], ['last meeting with a step > team name', w(stepVs, 'w'), w(name, 'w')],
  ['team name > date', w(name, 'w'), w(date, 'p')], ['team name > Pi Day', w(name, 'w'), w(pi, 'c2')], ['season start > Pi Day', w(season, 'w'), w(pi, 'c2')],
  ['name step on a record > season start', w(nameStep, 'c2'), w(season, 'w')], ['season start > name step on points', w(season, 'w'), w(nameStep, 'p')],
  ['season start > theme phrase', w(season, 'w'), w(lib, 'w')],
  ['theme phrase on an all-time win > team name', w(lib, 'w', 'home', 'A (all-time)'), w(name, 'w')],
  ['team name > theme phrase on all-time overtime losses', w(name, 'w'), w(lib, 'o', 'home', 'A (all-time)')],
  ['team name on a record > last meeting on overtime losses', w(name, 'c2'), w(winVs, 'o')]];
const oppName = { ...name, owner: 'away' }, win = f => span("since A's last win", f), founded = { cat: 'teamdate', t: 'since A was founded', fam: 'x', form: 'w' };
beats.push(["opponent's name > own name", w(oppName, 'w'), w(name, 'w')], ['last win > founding date', w(win('d'), 'w'), w(founded, 'w')], ["last win vs them > opponent's name", w(winVs, 'c2', 'away'), w(oppName, 'w')]);
const near = (a, b) => Math.abs(a - b) < 0.15 * Math.max(a, b), level = [
  ["opponent's name = last win", w(oppName, 'w'), w(win('d'), 'w')], ['days = weeks and days', w(win('d'), 'w'), w(win('wd'), 'w')], ['months = days', w(win('m'), 'w'), w(win('d'), 'w')],
  ['two weaker links on one number = one strong link', w(name, 'l', 'away') + w(span("since A's last loss", 'd'), 'l', 'away'), w(winVs, 'c2', 'away')]];
for (const [t, a, b] of level) beats.push([t, near(a, b) ? 1 : 0, 0]);
for (const [name, aliases, want] of [['New York Knicks', 'Knicks, Knickerbockers', 'New York'], ['Columbus Blue Jackets', 'Blue Jackets, Jackets', 'Columbus'], ['LA Clippers', 'Clippers, Los Angeles Clippers', 'LA'], ['Knicks', '', '']])
  beats.push([`place in ${name}`, placeOf({ name, aliases }) === want ? 1 : 0, 0]);
const bad = beats.filter(([, a, b]) => !(a > b)); for (const [t, a, b] of bad) console.log('WRONG', t, a, b);
console.log(`${beats.length - bad.length} of ${beats.length} answers hold`); process.exit(bad.length ? 1 : 0);
