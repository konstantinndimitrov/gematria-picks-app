// node tools/x_card_test.js : the X card's wording, and links on one source sharing a card
const fs = require('fs'), path = require('path'), assert = require('assert');
const src = fs.readFileSync(path.join(__dirname, '..', 'js', 'app', 'x-card.js'), 'utf8').split('/* ---- drawing')[0];
const { xcResult, xcSource, xcStep, xcGroups } = new Function('cap', src + '; return { xcResult, xcSource, xcStep, xcGroups };')(s => s[0].toUpperCase() + s.slice(1));
const N = [['Ottawa Senators', 'Senators'], ['San Antonio Spurs', 'Spurs']], txt = L => L.map(p => p[0]).join('|'), res = t => txt(xcResult(t, N));
assert.equal(res('Ottawa Senators (at home) can improve to 14-4 (wins-losses)'), 'Senators can improve to |14-4 at home');
assert.equal(res('San Antonio Spurs (on the road) can drop to 12 losses'), 'Spurs can drop to |12 road losses');
assert.equal(res('Ottawa Senators (season) can move to 36 points with an OT loss'), 'Senators can move to |36 points with an OT loss');
assert.equal(res('Ottawa Senators (all-time) can stay on 211 OT losses'), 'Senators can stay on |211 all-time OT losses');
assert.equal(res('San Antonio Spurs can lose 12 in a row'), 'Spurs can lose |12 in a row');
assert.deepEqual(xcSource('"Sens" = 12 (Reduction)', N), { word: 'Sens', n: 12, ciph: 'Reduction' });
const s = xcSource("1 week, 6 days since San Antonio Spurs's last loss (Fri Dec 18 2026 → Thu Dec 31 2026)", N);
assert.equal(txt(s.top), "Spurs' last loss, |December 18, 2026"); // the user wants no "Since the"
assert.equal(txt(xcSource("70 days since San Antonio Spurs's last win vs Ottawa Senators (Thu Oct 22 2026 → Thu Dec 31 2026)", N).top), "Spurs' last win vs the Senators, |October 22, 2026");
assert.equal(txt(xcSource('93 days since the season started (Tue Sep 29 2026 → Thu Dec 31 2026)', N).top), 'Season started, |September 29, 2026'); assert.deepEqual(s.span, [['1', 'week'], ['6', 'days']]);
assert.equal(txt(xcSource("exactly 2 months before Al Roe's birthday (Fri Nov 27 2026 → Wed Jan 27 2027)", N).top), "Before Al Roe's birthday, |January 27, 2027");
assert.equal(txt(xcSource('15 date numerology: 1+2 + 3+1 + 2+6', N, 'December 31').line), 'December 31: |1+2 + 3+1 + 2+6 = |15');
assert.equal(txt(xcStep('31 is the 11th prime')), '31 is the |11th| prime'); assert.equal(txt(xcStep('the 13th composite is 22')), 'The 13th composite is |22|');
const hit = { t: '"Sens" = 12 (Reduction)', chain: [] }, G = xcGroups([{ e: { t: 'Ottawa Senators (season) can improve to 12 wins' }, sc: { hits: [hit] } }, { e: { t: 'San Antonio Spurs (season) can drop to 12 losses' }, sc: { hits: [{ t: 'x' }, hit] } }], N);
assert.ok(G.length === 1 && G[0].results.length === 2);
console.log('x card: ok');
