/* js/app/storage.js */
/* ---------- storage ---------- */
function migrate(p) {
  if (p.v === 2) return p;
  const m = { A: 'home', B: 'away' };
  return { v: 2, id: p.id, sport: 'mlb', date: p.date, home: p.a, away: p.b, outs: ['home', 'away'], labels: { home: `${p.a} win`, away: `${p.b} win` },
    scores: { home: p.sa, away: p.sb }, edges: { home: p.sa, away: p.sb }, lean: m[p.lean] || null, raw: { home: p.ca || {}, away: p.cb || {} }, scorer: null, result: m[p.result] || null, scored: null };
}
const loadGame = g => { const b = blank(g.sport || 'epl'); return { ...b, ...g, home: { ...b.home, ...g.home }, away: { ...b.away, ...g.away } }; };
let col = null, saveT = null, pickChain = Promise.resolve();
const LS = 'gematria-picks-v2';
try {
  const raw = localStorage.getItem(LS);
  const rawSet = localStorage.getItem(LS + '-set');
  if (raw) { const o = JSON.parse(raw); if (o.game?.sport) S.game = loadGame(o.game); if (o.set) S.set = { ...clone(DEF_SET), ...o.set }; if (o.dc) S.dc = { ...clone(DEF_DC), ...o.dc }; if (Array.isArray(o.picks)) S.picks = o.picks.map(migrate); }
  else { const old = JSON.parse(localStorage.getItem('gematria-picks-v1') || '{}'); if (Array.isArray(old.picks)) S.picks = old.picks.map(migrate); }
  // settings and library live in their own key too, so they survive even if the larger save fails
  if (rawSet) { const st = JSON.parse(rawSet); if (st && typeof st === 'object') S.set = { ...clone(DEF_SET), ...st }; }
} catch (e) {}
let saveWarned = false;
function persist(withPicks) {
  let ok = true;
  try { localStorage.setItem(LS + '-set', JSON.stringify(S.set)); } catch (e) { ok = false; }
  try { const { imported, ...rest } = S; localStorage.setItem(LS, JSON.stringify(rest)); } catch (e) { ok = false; }
  if (!ok && !saveWarned && typeof toast === 'function') { saveWarned = true; toast('Could not save in this browser. Download a backup in Settings.'); }
  if (!col) return;
  clearTimeout(saveT);
  saveT = setTimeout(() => { col.doc('state2').set({ game: S.game, set: S.set, dc: S.dc }).catch(() => {}); }, 1200);
  if (withPicks) pickChain = pickChain.then(() => col.doc('picks').set({ list: S.picks })).catch(e => { if (e && e.code === 'quota_exceeded') toast('Tracker storage is full'); });
}
// save whatever is pending when the page is closed or hidden
addEventListener('pagehide', () => { if (dirty) persist(); });
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden' && dirty) persist(); });
// claude.ai only: shared presets and this account's saved state
BOOT.push(async () => {
  try {
    if (!window.claude?.use) return;
    const [db, user] = await Promise.all([claude.use('db'), claude.use('user')]);
    if (db) {
      try {
        const ps = await db.collection('presets').get();
        PRESETS = ps.docs.map(d => ({ id: d.id, ...clone(d.data()) })).filter(p => p.game && p.title).sort((a, b) => String(b.game.date).localeCompare(String(a.game.date)));
      } catch (e) {}
    }
    const id = user && await user.id();
    if (!db || !id) { if (PRESETS.length && !S.game.home.name) { S.game = loadGame(clone(PRESETS[0].game)); whyTab = null; } renderAllViews(); return; }
    col = db.collection('data/users/' + id);
    const [st, pk] = await Promise.all([col.doc('state2').get(), col.doc('picks').get()]);
    if (st.exists && !dirty) { const d = clone(st.data()); if (d.game?.sport) S.game = loadGame(d.game); if (d.set) S.set = { ...clone(DEF_SET), ...d.set }; if (d.dc) S.dc = { ...clone(DEF_DC), ...d.dc }; }
    try { const im = await col.doc('imports').get(); if (im.exists) { const remote = clone(im.data().list || []); S.imported = [...(S.imported || []), ...remote.filter(r => !(S.imported || []).some(x => x.id === r.id))].slice(0, 30); } } catch (e) {}
    if (PRESETS.length && !S.game.home.name) { S.game = loadGame(clone(PRESETS[0].game)); whyTab = null; }
    if (pk.exists) { const remote = clone(pk.data().list || []).map(migrate); const ids = new Set(remote.map(p => p.id)); S.picks = remote.concat(S.picks.filter(p => !ids.has(p.id))); }
    seedTrack();
    $('storeNote').textContent = 'Saved to your account on every device. Save a pick before kickoff, then tap the result afterwards.';
    renderAllViews();
  } catch (e) {}
});
;
/* js/data/track-results.js */
/* Finished prepared matches: final score and every scorer (ESPN; NHL from the NHL score feed, shootout goals not counted). Added to each browser's Track record once */
const TRACK_RESULTS = [
  {"id": "forest-chelsea-2026-11-27", "h": 3, "a": 2, "scorers": ["Igor Jesus", "Morgan Gibbs-White", "Emmanuel Emegha"]},
  {"id": "ipswich-aston-villa-2026-11-28", "h": 2, "a": 2, "scorers": ["Alysson", "Emersonn", "Joao Gomes", "Leif Davis"]},
  {"id": "leeds-coventry-2026-11-28", "h": 3, "a": 0, "scorers": ["Dominic Calvert-Lewin", "Sean Longstaff"]},
  {"id": "man-utd-brentford-2026-11-28", "h": 0, "a": 4, "scorers": ["Callum Wilson", "Kristoffer Ajer", "Kevin Schade"]},
  {"id": "everton-liverpool-2026-11-29", "h": 1, "a": 1, "scorers": ["Dominik Szoboszlai", "Jeremie Frimpong (own goal)"]},
  {"id": "coventry-ipswich-2026-12-01", "h": 2, "a": 0, "scorers": ["Brandon Thomas-Asante"]},
  {"id": "chelsea-crystal-palace-2026-12-02", "h": 2, "a": 1, "scorers": ["Jean-Philippe Mateta", "Levi Colwill", "Estevao"]},
  {"id": "hull-nottingham-forest-2026-12-02", "h": 1, "a": 1, "scorers": ["Ryan Yates", "Oliver McBurnie"]},
  {"id": "liverpool-sunderland-2026-12-02", "h": 2, "a": 1, "scorers": ["Florian Wirtz", "Wilson Isidor", "Bradley Barcola"]},
  {"id": "man-city-leeds-2026-12-02", "h": 2, "a": 0, "scorers": ["Enzo Fernandez", "Erling Haaland"]},
  {"id": "bournemouth-brighton-2026-12-02", "h": 0, "a": 0, "scorers": []},
  {"id": "aston-villa-everton-2026-12-02", "h": 2, "a": 1, "scorers": ["Jake O'Brien", "Joao Gomes", "Brian Madjo"]},
  {"id": "brentford-arsenal-2026-12-02", "h": 1, "a": 1, "scorers": ["Eberechi Eze", "Dango Ouattara"]},
  {"id": "newcastle-man-utd-2026-12-02", "h": 2, "a": 1, "scorers": ["Harvey Barnes", "Luke Shaw"]},
  {"id": "bournemouth-hull-2026-12-05", "h": 0, "a": 2, "scorers": ["Lucas Gourna-Douath", "Mohamed Belloumi"]},
  {"id": "leeds-ipswich-2026-12-05", "h": 2, "a": 1, "scorers": ["Dominic Calvert-Lewin", "Florentino"]},
  {"id": "aston-villa-crystal-palace-2026-12-05", "h": 3, "a": 3, "scorers": ["Jean-Philippe Mateta", "Yeremy Pino", "Alysson", "Brian Madjo", "Ibrahim Mbaye"]},
  {"id": "hull-tottenham-2026-12-14", "h": 2, "a": 0, "scorers": ["Oliver McBurnie", "Antonin Kinsky (own goal)"]},
  {"id": "philadelphia-flyers-florida-panthers-2026-12-14", "h": 4, "a": 3, "scorers": ["Matvei Michkov", "Trevor Zegras", "Owen Tippett", "Lars Eller", "Sam Bennett", "Seth Jones"]},
  {"id": "montreal-canadiens-edmonton-oilers-2026-12-14", "h": 4, "a": 1, "scorers": ["Noah Dobson", "Connor McDavid", "Dylan Larkin", "Juraj Slafkovsky", "Oliver Kapanen"]},
  {"id": "colorado-avalanche-utah-mammoth-2026-12-14", "h": 2, "a": 3, "scorers": ["Dmitri Simashev", "Devon Toews", "Brock Nelson", "Dylan Guenther"]},
  {"id": "san-jose-sharks-vancouver-canucks-2026-12-14", "h": 5, "a": 2, "scorers": ["Luca Cagnoni", "Luke Schenn", "Will Smith", "Ivar Stenberg", "Elias Pettersson", "Kiefer Sherwood"]},
  {"id": "ottawa-senators-buffalo-sabres-2026-12-14", "h": 3, "a": 4, "scorers": ["Claude Giroux", "Tim Stutzle", "Rasmus Dahlin", "Zach Benson", "Jack Quinn", "Konsta Helenius"]},
  {"id": "carolina-hurricanes-new-york-islanders-2026-12-11", "h": 3, "a": 2, "scorers": ["Andrei Svechnikov", "Bo Horvat", "Ondrej Palat", "Seth Jarvis", "Sebastian Aho"]},
  {"id": "detroit-red-wings-new-york-rangers-2026-12-11", "h": 4, "a": 5, "scorers": ["Adam Fox", "Will Cuylle", "Vladislav Gavrikov", "Mika Zibanejad", "Lucas Raymond", "J.T. Compher", "Alex DeBrincat", "Justin Faulk"]},
  {"id": "philadelphia-flyers-calgary-flames-2026-12-11", "h": 4, "a": 0, "scorers": ["Owen Tippett", "Tyson Foerster"]},
  {"id": "san-jose-sharks-los-angeles-kings-2026-12-11", "h": 5, "a": 2, "scorers": ["Sam Dickinson", "Alex Laferriere", "Will Smith", "Artemi Panarin", "Michael Misa", "Jacob Trouba", "Ivar Stenberg"]},
  {"id": "boston-bruins-new-jersey-devils-2026-12-12", "h": 3, "a": 5, "scorers": ["Marc McLaughlin", "Charlie McAvoy", "Timo Meier", "Jack Hughes", "Luke Hughes", "Casey Mittelstadt", "Morgan Geekie"]},
  {"id": "buffalo-sabres-anaheim-ducks-2026-12-12", "h": 3, "a": 2, "scorers": ["Peyton Krebs", "Cutter Gauthier", "Ryan Poehling", "Tage Thompson", "Owen Power"]},
  {"id": "chicago-blackhawks-utah-mammoth-2026-12-12", "h": 1, "a": 7, "scorers": ["Teuvo Teravainen", "Dmitri Simashev", "Lawson Crouse", "Kevin Stenlund", "Dylan Guenther", "Barrett Hayton", "Vincent Trocheck"]},
  {"id": "colorado-avalanche-washington-capitals-2026-12-12", "h": 0, "a": 2, "scorers": ["Ilya Protas", "Tom Wilson"]},
  {"id": "columbus-blue-jackets-montreal-canadiens-2026-12-12", "h": 2, "a": 5, "scorers": ["Cole Caufield", "Matthew Knies", "Juraj Slafkovský", "Zachary Bolduc", "Dylan Larkin", "Phillip Danault", "Isac Lundeström"]},
  {"id": "dallas-stars-st-louis-blues-2026-12-12", "h": 8, "a": 4, "scorers": ["Justin Hryckowian", "Tyler Myers", "Mason McTavish", "Esa Lindell", "Jake Neighbours", "Dylan Holloway", "Wyatt Johnston", "Arttu Hyry", "Mikko Rantanen", "Jason Robertson", "Jimmy Snuggerud"]},
  {"id": "detroit-red-wings-florida-panthers-2026-12-12", "h": 4, "a": 5, "scorers": ["Michael Brandsegg-Nygård", "Sam Reinhart", "Seth Jones", "Anton Lundell", "Gustav Forsling", "Carter Mazur", "Alex DeBrincat", "Andrew Copp"]},
  {"id": "los-angeles-kings-vancouver-canucks-2026-12-12", "h": 2, "a": 3, "scorers": ["Drew O'Connor", "Alex Laferriere", "Elias Pettersson", "Adrian Kempe", "Marco Rossi"]},
  {"id": "minnesota-wild-winnipeg-jets-2026-12-12", "h": 3, "a": 1, "scorers": ["Mark Scheifele", "Maxim Shabanov", "Joel Eriksson Ek", "Michael McCarron"]},
  {"id": "ottawa-senators-edmonton-oilers-2026-12-12", "h": 0, "a": 1, "scorers": ["Ryan Nugent-Hopkins"]},
  {"id": "seattle-kraken-nashville-predators-2026-12-12", "h": 2, "a": 3, "scorers": ["Matthew Wood", "Mavrik Bourque", "Bobby McMann", "Shane Wright", "Alexander Kerfoot"]},
  {"id": "tampa-bay-lightning-pittsburgh-penguins-2026-12-12", "h": 1, "a": 2, "scorers": ["Sidney Crosby", "Jeffrey Viel"]},
  {"id": "toronto-maple-leafs-vegas-golden-knights-2026-12-12", "h": 4, "a": 3, "scorers": ["Colton Sissons", "William Nylander", "Nic Dowd", "Mark Stone", "Morgan Rielly", "Rasmus Andersson", "John Tavares"]},
  {"id": "carolina-hurricanes-boston-bruins-2026-12-13", "h": 4, "a": 1, "scorers": ["Jordan Staal", "Marat Khusnutdinov", "William Carrier", "Jackson Blake", "Logan Stankoven"]},
  {"id": "new-york-rangers-columbus-blue-jackets-2026-12-13", "h": 2, "a": 1, "scorers": ["Luca Del Bel Belluz", "Will Cuylle", "Vladimir Tarasenko"]},
  {"id": "st-louis-blues-tampa-bay-lightning-2026-12-13", "h": 2, "a": 7, "scorers": ["Jake Guentzel", "Jimmy Snuggerud", "Dylan Holloway", "Brayden Point", "John Carlson", "Jakob Pelletier", "Gage Goncalves", "Ryan McDonagh"]},
  {"id": "toronto-maple-leafs-anaheim-ducks-2026-12-13", "h": 3, "a": 4, "scorers": ["Auston Matthews", "Leo Carlsson", "Judd Caulfield", "Cutter Gauthier", "Gavin McKenna", "Jack Roslovic"]},
  {"id": "boston-bruins-florida-panthers-2026-12-15", "h": 4, "a": 3, "scorers": ["Sam Reinhart", "Matthew Poitras", "Sandis Vilmanis", "Brady Tkachuk", "Charlie McAvoy", "Jonathan Aspirot", "JJ Peterka"]},
  {"id": "buffalo-sabres-calgary-flames-2026-12-15", "h": 4, "a": 3, "scorers": ["Jason Zucker", "Josh Norris", "Yegor Sharangovich", "Joel Farabee", "Aydar Suniev", "Tage Thompson"]},
  {"id": "columbus-blue-jackets-carolina-hurricanes-2026-12-15", "h": 2, "a": 8, "scorers": ["Jackson Blake", "Nikolaj Ehlers", "Damon Severson", "Jaccob Slavin", "Logan Stankoven", "Luca Del Bel Belluz", "K'Andre Miller", "Seth Jarvis", "Sebastian Aho"]},
  {"id": "dallas-stars-washington-capitals-2026-12-15", "h": 1, "a": 3, "scorers": ["Mikko Rantanen", "Aliaksei Protas", "Alex Ovechkin", "Cole Hutson"]},
  {"id": "detroit-red-wings-los-angeles-kings-2026-12-15", "h": 3, "a": 0, "scorers": ["Viktor Arvidsson", "Emmitt Finnie", "Justin Faulk"]},
  {"id": "minnesota-wild-toronto-maple-leafs-2026-12-15", "h": 3, "a": 2, "scorers": ["Ryan Hartman", "John Tavares", "Easton Cowan", "Blake Coleman"]},
  {"id": "nashville-predators-seattle-kraken-2026-12-15", "h": 2, "a": 8, "scorers": ["Ryan O'Reilly", "Adam Larsson", "Vince Dunn", "Jordan Eberle", "Jonathan Marchessault", "Bobby McMann", "Matthew Wood", "Matty Beniers"]},
  {"id": "new-jersey-devils-new-york-rangers-2026-12-15", "h": 2, "a": 3, "scorers": ["Declan Chisholm", "Arseny Gritsyuk", "Alexis Lafrenière", "Tye Kartye", "Mika Zibanejad"]},
  {"id": "pittsburgh-penguins-tampa-bay-lightning-2026-12-15", "h": 6, "a": 2, "scorers": ["Samuel Girard", "Bryan Rust", "Charle-Edouard D'Astous", "Rickard Rakell", "Ben Kindel", "Erik Karlsson", "Gage Goncalves", "Tommy Novak"]},
  {"id": "st-louis-blues-winnipeg-jets-2026-12-15", "h": 1, "a": 2, "scorers": ["Alex Iafallo", "Jonatan Berggren"]},
  {"id": "utah-mammoth-new-york-islanders-2026-12-15", "h": 2, "a": 3, "scorers": ["Brayden Schenn", "Anders Lee", "Nick Schmaltz", "Bo Horvat"]},
  {"id": "anaheim-ducks-vancouver-canucks-2026-12-16", "h": 4, "a": 2, "scorers": ["Nikita Nesterenko", "Luke Schenn", "Beckett Sennecke", "Brendan Gallagher", "Cutter Gauthier", "Alex Killorn"]},
  {"id": "colorado-avalanche-new-york-islanders-2026-12-16", "h": 5, "a": 3, "scorers": ["Matias Maccelli", "Nicolas Roy", "Parker Kelly", "Jean-Gabriel Pageau", "Matthew Kessel", "Artturi Lehkonen"]},
  {"id": "philadelphia-flyers-new-york-rangers-2026-12-16", "h": 4, "a": 2, "scorers": ["Matvei Michkov", "Sean Couturier", "Denver Barkey", "Alexis Lafrenière", "Christian Dvorak"]},
  {"id": "vegas-golden-knights-san-jose-sharks-2026-12-16", "h": 3, "a": 4, "scorers": ["Jeremy Lauzon", "Will Smith", "Trevor Connelly", "Kiefer Sherwood", "Shea Theodore", "Tyler Toffoli"]},
  {"id": "boston-bruins-st-louis-blues-2026-12-17", "h": 3, "a": 5, "scorers": ["Jake Neighbours", "Mason McTavish", "Alexey Toropchenko", "Marat Khusnutdinov", "Ross Johnston", "Morgan Geekie", "Sean Kuraly"]},
  {"id": "columbus-blue-jackets-seattle-kraken-2026-12-17", "h": 4, "a": 3, "scorers": ["Luca Del Bel Belluz", "Ryan Winterton", "Cole Sillinger", "Zach Werenski", "Kaapo Kakko", "Matthew Knies"]},
  {"id": "edmonton-oilers-dallas-stars-2026-12-17", "h": 5, "a": 1, "scorers": ["Leon Draisaitl", "Owen Michaels", "Connor McDavid", "Jason Robertson"]},
  {"id": "new-jersey-devils-toronto-maple-leafs-2026-12-17", "h": 2, "a": 1, "scorers": ["Nico Hischier", "Connor Brown", "Kirill Marchenko"]},
  {"id": "pittsburgh-penguins-los-angeles-kings-2026-12-17", "h": 2, "a": 3, "scorers": ["Atley Calvert", "Adrian Kempe", "Sidney Crosby", "Kevin Fiala", "Erik Haula"]},
  {"id": "tampa-bay-lightning-calgary-flames-2026-12-17", "h": 4, "a": 3, "scorers": ["Jake Guentzel", "Mikael Backlund", "Martin Pospisil", "Joel Farabee", "Sam O'Reilly", "Anthony Cirelli", "Zemgus Girgensons"]},
  {"id": "utah-mammoth-carolina-hurricanes-2026-12-17", "h": 1, "a": 0, "scorers": ["Logan Cooley"]},
  {"id": "washington-capitals-detroit-red-wings-2026-12-17", "h": 1, "a": 4, "scorers": ["Alex DeBrincat", "Lucas Raymond", "Jordan Kyrou", "Michael Brandsegg-Nygård", "Marco Kasper"]},
  {"id": "buffalo-sabres-montreal-canadiens-2026-12-18", "h": 4, "a": 3, "scorers": ["Nick Suzuki", "Cole Caufield", "Jack Quinn", "Oliver Kapanen", "Zach Metsa", "Tage Thompson", "Zach Benson"]},
  {"id": "colorado-avalanche-carolina-hurricanes-2026-12-18", "h": 3, "a": 4, "scorers": ["Devon Toews", "Jordan Staal", "T.J. Hughes", "Sean Walker", "Sebastian Aho", "Cale Makar", "Shayne Gostisbehere"]},
  {"id": "minnesota-wild-anaheim-ducks-2026-12-18", "h": 3, "a": 2, "scorers": ["Leo Carlsson", "Ryan Hartman", "Nico Myatovic", "Matt Boldy", "Joel Eriksson Ek"]},
  {"id": "new-york-rangers-nashville-predators-2026-12-18", "h": 1, "a": 5, "scorers": ["Adam Wilsby", "Mika Zibanejad", "Filip Forsberg", "Jack Drury", "Mavrik Bourque", "Steven Stamkos"]},
  {"id": "ottawa-senators-chicago-blackhawks-2026-12-18", "h": 1, "a": 5, "scorers": ["Tyler Bertuzzi", "Oliver Moore", "Artyom Levshunov", "Andre Burakovsky", "Teuvo Teravainen"]},
  {"id": "philadelphia-flyers-detroit-red-wings-2026-12-18", "h": 5, "a": 2, "scorers": ["J.T. Compher", "Christian Dvorak", "Denver Barkey", "Keegan Kolesar", "Tyson Foerster", "Trevor Zegras"]},
  {"id": "pittsburgh-penguins-seattle-kraken-2026-12-18", "h": 5, "a": 4, "scorers": ["Hendrix Lapierre", "Jordan Eberle", "Tommy Novak", "Matty Beniers", "Rutger McGroarty", "Jacob Melanson", "Erik Karlsson"]},
  {"id": "vegas-golden-knights-new-york-islanders-2026-12-18", "h": 2, "a": 3, "scorers": ["Emil Heineman", "Tomas Hertl", "Quinn Finley", "Mitch Marner", "Mathew Barzal"]},
  {"id": "fulham-brentford-2026-12-12", "h": 0, "a": 2, "scorers": ["Jaidon Anthony", "Keane Lewis-Potter"]},
  {"id": "ipswich-newcastle-2026-12-12", "h": 0, "a": 3, "scorers": ["Matias Fernandez-Pardo"]},
  {"id": "liverpool-leeds-2026-12-12", "h": 0, "a": 0, "scorers": []},
  {"id": "man-city-chelsea-2026-12-12", "h": 3, "a": 3, "scorers": ["Levi Colwill", "Erling Haaland", "Iliman Ndiaye", "Morgan Rogers", "Cole Palmer"]},
  {"id": "coventry-aston-villa-2026-12-13", "h": 0, "a": 6, "scorers": ["Nicolas Jackson", "Johan Manzambi", "Alysson"]},
  {"id": "bayern-munich-werder-bremen-2026-12-18", "h": 2, "a": 0, "scorers": ["Luis Díaz", "Dayot Upamecano"]},
  {"id": "frosinone-lazio-2026-12-18", "h": 2, "a": 6, "scorers": ["Fisayo Dele-Bashiru", "Gustav Isaksen", "Nicolò Rovella", "Mattia Zaccagni", "Davide Frattesi", "Antonio Raimondo", "Romano Schmid"]},
  {"id": "lecce-internazionale-2026-12-18", "h": 1, "a": 5, "scorers": ["Pio Esposito", "Nicolò Barella", "Willem Geubbels", "Marcus Thuram", "Ange-Yoan Bonny"]},
  {"id": "bournemouth-coventry-2026-12-19", "h": 1, "a": 1, "scorers": ["António Silva", "Tatsuhiro Sakamoto"]},
  {"id": "brentford-newcastle-2026-12-19", "h": 1, "a": 4, "scorers": ["Dango Ouattara", "Harvey Barnes", "Joelinton", "Matias Fernandez-Pardo"]},
  {"id": "florida-panthers-calgary-flames-2026-12-19", "h": 4, "a": 1, "scorers": ["Matthew Tkachuk", "Carter Verhaeghe", "Sam Reinhart", "Matvei Gridin", "Seth Jones"]},
  {"id": "leeds-fulham-2026-12-19", "h": 3, "a": 0, "scorers": ["Dominic Calvert-Lewin", "Daniel James"]},
  {"id": "liverpool-tottenham-2026-12-19", "h": 2, "a": 1, "scorers": ["Cody Gakpo", "James Maddison"]},
  {"id": "manchester-city-hull-2026-12-19", "h": 2, "a": 1, "scorers": ["Erling Haaland", "Ilyas Ansah"]},
  {"id": "new-jersey-devils-boston-bruins-2026-12-19", "h": 5, "a": 2, "scorers": ["JJ Peterka", "Arseny Gritsyuk", "Nico Hischier", "Anthony Mantha", "Luke Hughes", "Jonathan Aspirot", "Jack Hughes"]},
  {"id": "edmonton-oilers-utah-mammoth-2026-12-19", "h": 3, "a": 2, "scorers": ["Mathieu Joseph", "Evan Bouchard", "John Marino", "Connor McDavid"]},
  {"id": "minnesota-wild-montreal-canadiens-2026-12-19", "h": 3, "a": 4, "scorers": ["Cole Caufield", "Nick Suzuki", "Kirill Kaprizov", "Bobby Brink", "Alex Newhook", "Dylan Larkin"]},
  {"id": "toronto-maple-leafs-tampa-bay-lightning-2026-12-19", "h": 1, "a": 5, "scorers": ["Victor Hedman", "Jake Guentzel", "Darren Raddysh", "Nikita Kucherov"]},
  {"id": "washington-capitals-st-louis-blues-2026-12-19", "h": 2, "a": 5, "scorers": ["Connor McMichael", "Dylan Strome", "Robert Thomas", "Ryan Leonard", "Dylan Holloway", "Aleksanteri Kaskimaki", "Alexey Toropchenko"]},
  {"id": "winnipeg-jets-dallas-stars-2026-12-19", "h": 4, "a": 2, "scorers": ["Wyatt Johnston", "Morgan Barron", "Kyle Connor", "Alex Iafallo", "Gabriel Vilardi"]},
  {"id": "columbus-blue-jackets-los-angeles-kings-2026-12-19", "h": 6, "a": 5, "scorers": ["Alex Laferriere", "Denton Mateychuk", "Adam Fantilli", "Alex Turcotte", "Damon Severson", "Charlie Coyle", "Mikey Anderson", "Cole Sillinger"]},
  {"id": "vancouver-canucks-san-jose-sharks-2026-12-19", "h": 1, "a": 2, "scorers": ["Ivar Stenberg", "Brendan Gallagher", "Cam Lund"]},
  {"id": "1-fc-union-berlin-tsg-hoffenheim-2026-12-20", "h": 1, "a": 5, "scorers": ["Adam Daghim", "Adam Hlozek", "Vladimír Coufal", "Leopold Querfeld", "Valentin Lässig"]},
  {"id": "alaves-elche-2026-12-20", "h": 2, "a": 0, "scorers": ["Toni Martínez", "Lucas Boyé"]},
  {"id": "arsenal-manchester-united-2026-12-20", "h": 3, "a": 2, "scorers": ["Christos Tzolis", "Piero Hincapié", "Bruno Fernandes", "Kai Havertz"]},
  {"id": "atalanta-napoli-2026-12-20", "h": 2, "a": 2, "scorers": ["Rasmus Højlund", "Franck Kessié", "Scott McTominay", "Nikola Krstovic"]},
  {"id": "boston-bruins-philadelphia-flyers-2026-12-20", "h": 1, "a": 4, "scorers": ["Noah Cates", "Charlie McAvoy", "Christian Dvorak", "Michael Bunting"]},
  {"id": "brighton-ipswich-2026-12-20", "h": 4, "a": 0, "scorers": ["Diego Gómez", "Pascal Gross", "Yankuba Minteh"]},
  {"id": "celta-vigo-atletico-madrid-2026-12-20", "h": 0, "a": 2, "scorers": ["Marcos Llorente", "Dávid Hancko"]},
  {"id": "chicago-blackhawks-ottawa-senators-2026-12-20", "h": 2, "a": 5, "scorers": ["Jordan Spence", "Drake Batherson", "Michael Amadio", "Sam Rinzel", "Oliver Moore", "Tim Stützle"]},
  {"id": "deportivo-real-madrid-2026-12-20", "h": 0, "a": 3, "scorers": ["Kylian Mbappé", "Jude Bellingham"]},
  {"id": "feyenoord-rotterdam-fc-twente-2026-12-20", "h": 1, "a": 4, "scorers": ["Gjivai Zechiël", "Daouda Weidmann", "Younes Taha", "Kristian Hlynsson"]},
  {"id": "fiorentina-bologna-2026-12-20", "h": 1, "a": 3, "scorers": ["Mateo Pellegrino", "Matteo Darmian", "Roberto Piccoli", "Jens Odgaard"]},
  {"id": "genoa-udinese-2026-12-20", "h": 0, "a": 2, "scorers": ["Oier Zarraga", "Idrissa Gueye"]},
  {"id": "getafe-levante-2026-12-20", "h": 1, "a": 0, "scorers": ["Enes Ünal"]},
  {"id": "go-ahead-eagles-ajax-amsterdam-2026-12-20", "h": 0, "a": 0, "scorers": []},
  {"id": "nec-nijmegen-ado-den-haag-2026-12-20", "h": 3, "a": 0, "scorers": ["Dusan Tadic", "Jamiro Monteiro", "Bryan Linssen"]},
  {"id": "nottingham-forest-everton-2026-12-20", "h": 2, "a": 1, "scorers": ["Dan Ndoye", "Liam Delap", "Harrison Armstrong"]},
  {"id": "psv-eindhoven-pec-zwolle-2026-12-20", "h": 1, "a": 0, "scorers": ["Ricardo Pepi"]},
  {"id": "rayo-vallecano-malaga-2026-12-20", "h": 3, "a": 2, "scorers": ["Adrián Niño", "Adrià Pedrosa", "Jorge de Frutos"]},
  {"id": "sc-cambuur-fc-groningen-2026-12-20", "h": 1, "a": 2, "scorers": ["Sami Bouhoudane", "Tika De Jonge", "Thom Van Bergen"]},
  {"id": "sc-freiburg-vfb-stuttgart-2026-12-20", "h": 2, "a": 1, "scorers": ["Yuito Suzuki", "Maximilian Mittelstädt", "Keisuke Goto"]},
  {"id": "schalke-04-borussia-monchengladbach-2026-12-20", "h": 2, "a": 1, "scorers": ["Hwang Hee-Chan", "Tim Kleindienst", "Mert Can Ayhan"]},
  {"id": "sunderland-crystal-palace-2026-12-20", "h": 2, "a": 2, "scorers": ["Darío Osorio", "Nordi Mukiele", "Kevin Danso"]},
  {"id": "torino-cagliari-2026-12-20", "h": 1, "a": 0, "scorers": ["Rolando Mandragora"]},
  {"id": "venezia-monza-2026-12-20", "h": 1, "a": 2, "scorers": ["Akor Adams", "Ebenezer Akinsanmiro", "Gustavo Varela"]},
  {"id": "detroit-red-wings-tampa-bay-lightning-2026-12-20", "h": 4, "a": 1, "scorers": ["Nikita Kucherov", "Justin Faulk", "Simon Edvinsson", "J.T. Compher", "Alex DeBrincat"]},
  {"id": "winnipeg-jets-dallas-stars-2026-12-20", "h": 3, "a": 5, "scorers": ["Jamie Benn", "Sam Steel", "Colin Blackwell", "Cole Perfetti", "Viggo Björck", "Wyatt Johnston", "Adam Lowry"]},
  {"id": "buffalo-sabres-los-angeles-kings-2026-12-20", "h": 5, "a": 2, "scorers": ["Josh Doan", "Mats Zuccarello", "Rasmus Dahlin", "Zach Benson", "Kevin Fiala"]},
  {"id": "edmonton-oilers-anaheim-ducks-2026-12-20", "h": 3, "a": 2, "scorers": ["Leon Draisaitl", "Mikael Granlund", "Connor McDavid", "Kasperi Kapanen", "Judd Caulfield"]},
  {"id": "new-jersey-devils-nashville-predators-2026-12-20", "h": 2, "a": 3, "scorers": ["Timo Meier", "Adam Wilsby", "Nils Hoglander", "Shane Wright"]},
  {"id": "new-york-islanders-new-york-rangers-2026-12-20", "h": 4, "a": 3, "scorers": ["Gabe Perreault", "Alexis Lafrenière", "Matthew Schaefer", "Quinn Finley", "Jean-Gabriel Pageau"]},
  {"id": "colorado-avalanche-seattle-kraken-2026-12-20", "h": 5, "a": 4, "scorers": ["Nathan MacKinnon", "Matthew Wood", "Brandon Montour", "Zachary L'Heureux", "Sam Malinski", "Jared McCann", "Matty Beniers", "Nazem Kadri"]},
  {"id": "chelsea-aston-villa-2026-12-21", "h": 0, "a": 2, "scorers": ["Alysson"]},
  {"id": "toronto-maple-leafs-washington-capitals-2026-12-21", "h": 0, "a": 3, "scorers": ["Ryan Leonard", "Justin Sourdif", "Ilya Protas"]},
  {"id": "athletic-club-real-betis-2026-12-21", "h": 2, "a": 1, "scorers": ["Nelson Deossa", "Robert Navarro", "Nico Williams"]},
  {"id": "florida-panthers-st-louis-blues-2026-12-21", "h": 5, "a": 7, "scorers": ["Pavel Buchnevich", "Matthew Tkachuk", "Gustav Forsling", "Dylan Holloway", "Jake Neighbours", "Jimmy Snuggerud", "Sam Reinhart", "Aleksander Barkov", "Carter Verhaeghe", "Robert Thomas", "Connor McMichael", "Colton Parayko"]},
  {"id": "philadelphia-flyers-columbus-blue-jackets-2026-12-21", "h": 3, "a": 4, "scorers": ["Christian Dvorak", "Cole Knuble", "Adam Fantilli", "Travis Konecny", "Kent Johnson", "Sean Monahan"]},
  {"id": "vancouver-canucks-utah-mammoth-2026-12-21", "h": 5, "a": 1, "scorers": ["Jacob Quillan", "Brock Boeser", "Linus Karlsson", "Jonathan Lekkerimäki", "Dylan Guenther", "Marco Rossi"]},
  {"id": "vegas-golden-knights-carolina-hurricanes-2026-12-21", "h": 4, "a": 1, "scorers": ["Mitch Marner", "Mark Stone", "Braeden Bowman", "Seth Jarvis"]},
  {"id": "columbus-blue-jackets-montreal-canadiens-2026-12-22", "h": 4, "a": 3, "scorers": ["Dylan Larkin", "Cole Sillinger", "Jake Evans", "Ivan Provorov", "Matthew Knies", "Zachary Bolduc", "Charlie Coyle"]},
  {"id": "detroit-red-wings-toronto-maple-leafs-2026-12-22", "h": 6, "a": 3, "scorers": ["Jack Roslovic", "Kirby Dach", "Albert Johansson", "Marco Kasper", "Andrew Copp", "Auston Matthews", "John Tavares", "Alex DeBrincat", "Lucas Raymond"]},
  {"id": "new-york-islanders-boston-bruins-2026-12-22", "h": 5, "a": 2, "scorers": ["Matthew Schaefer", "JJ Peterka", "Kyle MacLean", "Quinn Finley", "Pavel Zacha", "Simon Holmstrom"]},
  {"id": "new-york-rangers-new-jersey-devils-2026-12-22", "h": 3, "a": 2, "scorers": ["Vladimir Tarasenko", "Pavel Dorofeyev", "Jack Hughes", "Mika Zibanejad", "Anton Silaev"]},
  {"id": "pittsburgh-penguins-buffalo-sabres-2026-12-22", "h": 3, "a": 4, "scorers": ["Rutger McGroarty", "Olen Zellweger", "Jason Polin", "Elmer Soderblom", "Nick Blankenburg", "Josh Doan", "Zach Benson"]},
  {"id": "tampa-bay-lightning-st-louis-blues-2026-12-22", "h": 1, "a": 2, "scorers": ["Pius Suter", "Jake Guentzel"]},
  {"id": "dallas-stars-calgary-flames-2026-12-22", "h": 5, "a": 2, "scorers": ["Wyatt Johnston", "Jason Robertson", "Joel Kiviranta", "Jake Middleton", "Jamie Benn", "Oskar Bäck", "Matvei Gridin"]},
  {"id": "minnesota-wild-los-angeles-kings-2026-12-22", "h": 3, "a": 9, "scorers": ["Adrian Kempe", "Quinn Hughes", "Andre Lee", "Joel Armia", "Marcus Foligno", "Alex Laferriere", "Zach Bogosian", "Quinton Byfield", "Corey Perry", "Artemi Panarin"]},
  {"id": "nashville-predators-winnipeg-jets-2026-12-22", "h": 2, "a": 3, "scorers": ["Kyle Connor", "Morgan Barron", "Ryan O'Reilly", "Nino Niederreiter"]},
  {"id": "anaheim-ducks-vegas-golden-knights-2026-12-22", "h": 3, "a": 1, "scorers": ["Cutter Gauthier", "Tomas Hertl", "Leo Carlsson"]},
  {"id": "seattle-kraken-san-jose-sharks-2026-12-22", "h": 2, "a": 5, "scorers": ["Chandler Stephenson", "Jacob Trouba", "Jordan Eberle", "Macklin Celebrini", "Kiefer Sherwood", "Will Smith"]},
  {"id": "atlanta-hawks-detroit-pistons-2026-12-23", "h": 129, "a": 102, "scorers": ["Luguentz Dort"]},
  {"id": "washington-wizards-cleveland-cavaliers-2026-12-23", "h": 112, "a": 125, "scorers": ["Kyshawn George", "James Harden"]},
  {"id": "miami-heat-chicago-bulls-2026-12-23", "h": 110, "a": 143, "scorers": ["Giannis Antetokounmpo"]},
  {"id": "orlando-magic-charlotte-hornets-2026-12-23", "h": 114, "a": 129, "scorers": ["Brandon Miller"]},
  {"id": "brooklyn-nets-san-antonio-spurs-2026-12-23", "h": 90, "a": 94, "scorers": ["Victor Wembanyama"]},
  {"id": "new-york-knicks-utah-jazz-2026-12-23", "h": 114, "a": 127, "scorers": ["Lauri Markkanen"]},
  {"id": "boston-celtics-portland-trail-blazers-2026-12-23", "h": 107, "a": 104, "scorers": ["Deni Avdija"]},
  {"id": "new-orleans-pelicans-oklahoma-city-thunder-2026-12-23", "h": 98, "a": 108, "scorers": ["Aday Mara"]},
  {"id": "philadelphia-76ers-houston-rockets-2026-12-23", "h": 97, "a": 124, "scorers": ["Alperen Sengun"]},
  {"id": "memphis-grizzlies-toronto-raptors-2026-12-23", "h": 141, "a": 104, "scorers": ["Cedric Coward"]},
  {"id": "milwaukee-bucks-minnesota-timberwolves-2026-12-23", "h": 96, "a": 104, "scorers": ["Kyle Kuzma", "Rudy Gobert"]},
  {"id": "phoenix-suns-indiana-pacers-2026-12-23", "h": 82, "a": 111, "scorers": ["Devin Booker"]},
  {"id": "los-angeles-lakers-denver-nuggets-2026-12-23", "h": 110, "a": 132, "scorers": ["Jamal Murray"]},
  {"id": "sacramento-kings-dallas-mavericks-2026-12-23", "h": 111, "a": 117, "scorers": ["Cooper Flagg"]},
  {"id": "la-clippers-golden-state-warriors-2026-12-23", "h": 114, "a": 109, "scorers": ["Stephen Curry"]},
  {"id": "new-york-knicks-san-antonio-spurs-2026-12-25", "h": 91, "a": 93, "scorers": ["Victor Wembanyama"]},
  {"id": "boston-celtics-miami-heat-2026-12-25", "h": 131, "a": 85, "scorers": ["Jayson Tatum"]},
  {"id": "los-angeles-lakers-philadelphia-76ers-2026-12-25", "h": 104, "a": 126, "scorers": ["Tyrese Maxey"]},
  {"id": "minnesota-timberwolves-oklahoma-city-thunder-2026-12-25", "h": 107, "a": 114, "scorers": ["Shai Gilgeous-Alexander"]},
  {"id": "golden-state-warriors-denver-nuggets-2026-12-25", "h": 108, "a": 116, "scorers": ["Jamal Murray"]},
  {"id": "aston-villa-leeds-2026-12-26", "h": 2, "a": 0, "scorers": ["Nicolas Jackson"]},
  {"id": "everton-sunderland-2026-12-26", "h": 0, "a": 2, "scorers": ["Nilson Angulo", "Noah Sadiki"]},
  {"id": "fulham-brighton-2026-12-26", "h": 0, "a": 4, "scorers": ["Jack Hinshelwood", "Charalambos Kostoulas", "Yasin Ayari"]},
  {"id": "hull-liverpool-2026-12-26", "h": 1, "a": 1, "scorers": ["Alexis Mac Allister", "John Egan"]},
  {"id": "ipswich-brentford-2026-12-26", "h": 0, "a": 0, "scorers": []},
  {"id": "newcastle-manchester-city-2026-12-26", "h": 1, "a": 2, "scorers": ["Erling Haaland", "Jacob Murphy", "Jérémy Doku"]},
  {"id": "tottenham-bournemouth-2026-12-26", "h": 1, "a": 0, "scorers": ["James Maddison"]},
  {"id": "washington-wizards-portland-trail-blazers-2026-12-26", "h": 123, "a": 113, "scorers": ["Ja Morant"]},
  {"id": "atlanta-hawks-charlotte-hornets-2026-12-26", "h": 107, "a": 111, "scorers": ["Naz Reid"]},
  {"id": "utah-jazz-indiana-pacers-2026-12-26", "h": 114, "a": 118, "scorers": ["Pascal Siakam"]},
  {"id": "brooklyn-nets-new-orleans-pelicans-2026-12-26", "h": 113, "a": 110, "scorers": ["Julius Randle"]},
  {"id": "florida-panthers-tampa-bay-lightning-2026-12-26", "h": 4, "a": 1, "scorers": ["Sam Reinhart", "Brady Tkachuk", "Carter Verhaeghe", "John Carlson", "Brad Marchand"]},
  {"id": "buffalo-sabres-new-jersey-devils-2026-12-26", "h": 5, "a": 1, "scorers": ["Tage Thompson", "Josh Doan", "Arseny Gritsyuk", "Beck Malenstyn"]},
  {"id": "orlando-magic-toronto-raptors-2026-12-26", "h": 94, "a": 84, "scorers": ["Desmond Bane"]},
  {"id": "boston-bruins-new-york-islanders-2026-12-26", "h": 5, "a": 2, "scorers": ["Pavel Zacha", "Simon Holmstrom", "James Hagens", "Fraser Minten", "Adam Pelech", "Jonathan Aspirot"]},
  {"id": "carolina-hurricanes-pittsburgh-penguins-2026-12-26", "h": 8, "a": 2, "scorers": ["Elmer Soderblom", "Nikolaj Ehlers", "Andrei Svechnikov", "Rutger McGroarty", "Eric Robinson", "Logan Stankoven", "Jordan Martinook", "Seth Jarvis", "Shayne Gostisbehere", "Jackson Blake"]},
  {"id": "nashville-predators-detroit-red-wings-2026-12-26", "h": 3, "a": 1, "scorers": ["Mavrik Bourque", "Albert Johansson", "Filip Forsberg", "Ross Colton"]},
  {"id": "minnesota-wild-winnipeg-jets-2026-12-26", "h": 2, "a": 3, "scorers": ["Noah Gregor", "Dawson Mercer", "Quinn Hughes", "Matt Boldy", "Morgan Barron"]},
  {"id": "montreal-canadiens-toronto-maple-leafs-2026-12-26", "h": 3, "a": 2, "scorers": ["Oliver Kapanen", "Brandon Duhaime", "Nick Suzuki", "Auston Matthews", "Zachary Bolduc"]},
  {"id": "chicago-bulls-detroit-pistons-2026-12-26", "h": 106, "a": 115, "scorers": ["Isaiah Joe"]},
  {"id": "dallas-mavericks-phoenix-suns-2026-12-26", "h": 117, "a": 109, "scorers": ["Cooper Flagg"]},
  {"id": "washington-capitals-columbus-blue-jackets-2026-12-26", "h": 6, "a": 4, "scorers": ["Alex Tuch", "Damon Severson", "Kent Johnson", "Luca Del Bel Belluz", "Rasmus Sandin", "Aliaksei Protas"]},
  {"id": "calgary-flames-vancouver-canucks-2026-12-26", "h": 2, "a": 1, "scorers": ["Brock Boeser", "Simon Nemec", "Jake Middleton"]},
  {"id": "la-clippers-memphis-grizzlies-2026-12-26", "h": 100, "a": 122, "scorers": ["Taylor Hendricks"]},
  {"id": "los-angeles-kings-utah-mammoth-2026-12-26", "h": 4, "a": 0, "scorers": ["Kevin Fiala", "Adrian Kempe"]},
  {"id": "san-jose-sharks-vegas-golden-knights-2026-12-26", "h": 4, "a": 3, "scorers": ["William Karlsson", "Jack Eichel", "Jacob Trouba", "Will Smith", "Shea Theodore", "Tyler Toffoli"]},
  {"id": "coventry-chelsea-2026-12-27", "h": 1, "a": 3, "scorers": ["João Pedro", "Ephron Mason-Clark"]},
  {"id": "crystal-palace-arsenal-2026-12-27", "h": 1, "a": 1, "scorers": ["Kai Havertz", "Axel Disasi"]},
  {"id": "manchester-united-nottingham-forest-2026-12-27", "h": 2, "a": 0, "scorers": ["Youri Tielemans", "Marcus Rashford"]},
  {"id": "chicago-blackhawks-philadelphia-flyers-2026-12-27", "h": 3, "a": 1, "scorers": ["Tyler Bertuzzi", "Denver Barkey", "Frank Nazar"]},
  {"id": "houston-rockets-oklahoma-city-thunder-2026-12-27", "h": 102, "a": 119, "scorers": ["Alperen Sengun"]},
  {"id": "st-louis-blues-new-york-rangers-2026-12-27", "h": 2, "a": 4, "scorers": ["Scott Morrow", "Pavel Dorofeyev", "Aleksanteri Kaskimaki", "Alexis Lafrenière", "Pius Suter", "J.T. Miller"]},
  {"id": "cleveland-cavaliers-washington-wizards-2026-12-27", "h": 123, "a": 104, "scorers": ["Donovan Mitchell"]},
  {"id": "orlando-magic-milwaukee-bucks-2026-12-27", "h": 113, "a": 92, "scorers": ["Kevin Porter Jr."]},
  {"id": "sacramento-kings-utah-jazz-2026-12-27", "h": 117, "a": 122, "scorers": ["Darius Acuff Jr."]},
  {"id": "columbus-blue-jackets-edmonton-oilers-2026-12-27", "h": 3, "a": 4, "scorers": ["Vasily Podkolzin", "Matthew Knies", "Cole Sillinger", "Owen Michaels", "Connor McDavid"]},
  {"id": "miami-heat-charlotte-hornets-2026-12-27", "h": 123, "a": 129, "scorers": ["Brandon Miller"]},
  {"id": "new-york-knicks-brooklyn-nets-2026-12-27", "h": 115, "a": 106, "scorers": ["Jalen Brunson"]},
  {"id": "detroit-pistons-portland-trail-blazers-2026-12-27", "h": 104, "a": 97, "scorers": ["Toumani Camara"]},
  {"id": "san-antonio-spurs-atlanta-hawks-2026-12-27", "h": 132, "a": 96, "scorers": ["Dylan Harper"]},
  {"id": "montreal-canadiens-dallas-stars-2026-12-27", "h": 3, "a": 2, "scorers": ["Wyatt Johnston", "Mike Matheson", "Josh Anderson", "Zachary Bolduc"]},
  {"id": "new-jersey-devils-boston-bruins-2026-12-27", "h": 1, "a": 4, "scorers": ["Fraser Minten", "Dougie Hamilton", "Marat Khusnutdinov", "Matthew Poitras", "David Pastrnak"]},
  {"id": "new-york-islanders-ottawa-senators-2026-12-27", "h": 2, "a": 1, "scorers": ["Andre Burakovsky", "Quinn Finley", "Kyle MacLean"]},
  {"id": "denver-nuggets-indiana-pacers-2026-12-27", "h": 125, "a": 102, "scorers": ["Jamal Murray"]},
  {"id": "anaheim-ducks-colorado-avalanche-2026-12-27", "h": 4, "a": 3, "scorers": ["Mikael Granlund", "Nathan MacKinnon", "Tristan Luneau", "Brock Nelson", "Leo Carlsson", "Cutter Gauthier"]},
  {"id": "golden-state-warriors-minnesota-timberwolves-2026-12-27", "h": 105, "a": 104, "scorers": ["Yaxel Lendeborg"]},
  {"id": "la-clippers-philadelphia-76ers-2026-12-27", "h": 117, "a": 119, "scorers": ["Tyrese Maxey"]},
  {"id": "los-angeles-lakers-memphis-grizzlies-2026-12-27", "h": 110, "a": 98, "scorers": ["Austin Reaves"]},
  {"id": "minnesota-wild-vegas-golden-knights-2026-12-28", "h": 4, "a": 3, "scorers": ["Marcus Foligno", "Rieger Lorenz", "Mark Stone", "Maxim Shabanov", "William Karlsson", "Braeden Bowman", "Matt Boldy"]},
  {"id": "buffalo-sabres-detroit-red-wings-2026-12-28", "h": 2, "a": 6, "scorers": ["Tage Thompson", "Lucas Raymond", "Marco Kasper", "Emmitt Finnie", "Zach Benson", "Andrew Copp"]},
  {"id": "carolina-hurricanes-tampa-bay-lightning-2026-12-28", "h": 6, "a": 2, "scorers": ["Eric Robinson", "Sebastian Aho", "Taylor Hall", "K'Andre Miller", "Jalen Chatfield", "Anthony Cirelli", "Lucas Mercuri", "Seth Jarvis"]},
  {"id": "washington-capitals-edmonton-oilers-2026-12-28", "h": 4, "a": 2, "scorers": ["Connor McDavid", "Ilya Protas", "Evan Bouchard", "Anthony Beauvillier", "Jakob Chychrun", "Aliaksei Protas"]},
  {"id": "winnipeg-jets-san-jose-sharks-2026-12-28", "h": 0, "a": 5, "scorers": ["Mason Marchment", "Will Smith", "Dmitry Orlov", "Macklin Celebrini", "Tyler Toffoli"]},
  {"id": "florida-panthers-nashville-predators-2026-12-28", "h": 3, "a": 2, "scorers": ["Roman Josi", "Aleksander Barkov", "Niko Mikkola", "Jack Drury", "Anton Lundell"]},
  {"id": "toronto-raptors-new-orleans-pelicans-2026-12-28", "h": 108, "a": 95, "scorers": ["RJ Barrett"]},
  {"id": "boston-celtics-cleveland-cavaliers-2026-12-28", "h": 134, "a": 120, "scorers": ["Payton Pritchard"]},
  {"id": "phoenix-suns-golden-state-warriors-2026-12-28", "h": 110, "a": 107, "scorers": ["Brandon Williams"]},
  {"id": "vancouver-canucks-los-angeles-kings-2026-12-28", "h": 2, "a": 3, "scorers": ["Artemi Panarin", "Liam Ohgren", "Drew O'Connor", "Adrian Kempe", "Drew Doughty"]},
  {"id": "denver-nuggets-minnesota-timberwolves-2026-12-28", "h": 101, "a": 113, "scorers": ["Nikola Jokic"]},
  {"id": "hull-leeds-2026-12-29", "h": 0, "a": 5, "scorers": ["Dominic Calvert-Lewin", "James Justin", "Nico Elvedi", "Anton Stach"]},
  {"id": "tottenham-brighton-2026-12-29", "h": 1, "a": 1, "scorers": ["Omar Marmoush", "Charalambos Kostoulas"]},
  {"id": "everton-manchester-city-2026-12-29", "h": 0, "a": 0, "scorers": []},
  {"id": "charlotte-hornets-orlando-magic-2026-12-29", "h": 102, "a": 79, "scorers": ["Naz Reid"]},
  {"id": "atlanta-hawks-chicago-bulls-2026-12-29", "h": 112, "a": 111, "scorers": ["Nickeil Alexander-Walker"]},
  {"id": "indiana-pacers-la-clippers-2026-12-29", "h": 120, "a": 118, "scorers": ["Pascal Siakam"]},
  {"id": "montreal-canadiens-columbus-blue-jackets-2026-12-29", "h": 3, "a": 4, "scorers": ["Kent Johnson", "Charlie Coyle", "Cole Caufield", "Ivan Provorov", "Alexandre Carrier", "Jack Williams", "Lane Hutson"]},
  {"id": "new-york-rangers-detroit-red-wings-2026-12-29", "h": 5, "a": 4, "scorers": ["Vladimir Tarasenko", "Vladislav Gavrikov", "Ben Chiarot", "Pavel Dorofeyev", "Alexis Lafrenière", "Nate Danielson", "Alex DeBrincat", "Justin Faulk"]},
  {"id": "ottawa-senators-dallas-stars-2026-12-29", "h": 5, "a": 2, "scorers": ["Shane Pinto", "Andre Burakovsky", "Tim Stützle", "Wyatt Johnston", "Claude Giroux", "Hayden Hodgson"]},
  {"id": "pittsburgh-penguins-carolina-hurricanes-2026-12-29", "h": 4, "a": 7, "scorers": ["Ville Koivunen", "Alexander Nikishin", "William Carrier", "Seth Jarvis", "Sidney Crosby", "K'Andre Miller", "Tommy Novak", "Taylor Hall", "Andrei Svechnikov"]},
  {"id": "memphis-grizzlies-san-antonio-spurs-2026-12-29", "h": 104, "a": 123, "scorers": ["Victor Wembanyama"]},
  {"id": "oklahoma-city-thunder-milwaukee-bucks-2026-12-29", "h": 116, "a": 104, "scorers": ["Shai Gilgeous-Alexander"]},
  {"id": "tampa-bay-lightning-nashville-predators-2026-12-29", "h": 4, "a": 5, "scorers": ["Lucas Mercuri", "Alexander Kerfoot", "Scott Sabourin", "Brayden Point", "Jayden Struble", "Steven Stamkos", "Filip Forsberg"]},
  {"id": "calgary-flames-san-jose-sharks-2026-12-29", "h": 5, "a": 1, "scorers": ["Simon Nemec", "Jonathan Castagna", "Matt Coronato", "Matvei Gridin", "Will Smith"]},
  {"id": "chicago-blackhawks-vegas-golden-knights-2026-12-29", "h": 2, "a": 5, "scorers": ["Ryan Donato", "William Karlsson", "Brayden McNabb", "Mark Stone", "Jonas Rondbjerg"]},
  {"id": "dallas-mavericks-miami-heat-2026-12-29", "h": 115, "a": 99, "scorers": ["Cooper Flagg"]},
  {"id": "colorado-avalanche-st-louis-blues-2026-12-29", "h": 5, "a": 3, "scorers": ["Nicolas Roy", "Mason McTavish", "Nazem Kadri", "Alexey Toropchenko", "Nathan MacKinnon", "Robert Thomas", "Cale Makar", "Martin Necas"]},
  {"id": "utah-mammoth-new-jersey-devils-2026-12-29", "h": 5, "a": 2, "scorers": ["Nico Hischier", "Logan Cooley", "Luke Evangelista", "Nick Schmaltz", "Yegor Borikov", "Anders Lee", "Dylan Guenther"]},
  {"id": "portland-trail-blazers-brooklyn-nets-2026-12-29", "h": 132, "a": 118, "scorers": ["Deni Avdija"]},
  {"id": "sacramento-kings-philadelphia-76ers-2026-12-29", "h": 85, "a": 128, "scorers": ["Dominick Barlow"]},
  {"id": "seattle-kraken-philadelphia-flyers-2026-12-29", "h": 3, "a": 1, "scorers": ["Jordan Eberle", "Jared McCann", "Christian Dvorak", "Kaapo Kakko"]},
  {"id": "anaheim-ducks-toronto-maple-leafs-2026-12-29", "h": 2, "a": 5, "scorers": ["Easton Cowan", "Jackson LaCombe", "Brandon Duhaime", "Judd Caulfield", "Gavin McKenna", "Nick Paul"]},
  {"id": "los-angeles-lakers-houston-rockets-2026-12-29", "h": 131, "a": 113, "scorers": ["Luka Doncic"]},
  {"id": "coventry-brentford-2026-12-30", "h": 1, "a": 3, "scorers": ["Jaidon Anthony", "Jack Rudoni", "Igor Thiago", "Fábio Carvalho"]},
  {"id": "crystal-palace-bournemouth-2026-12-30", "h": 0, "a": 2, "scorers": ["David Brooks", "Justin Kluivert"]},
  {"id": "fulham-arsenal-2026-12-30", "h": 1, "a": 2, "scorers": ["Calvin Bassey", "Piero Hincapié", "Christos Tzolis"]},
  {"id": "manchester-united-sunderland-2026-12-30", "h": 2, "a": 0, "scorers": ["Marcus Rashford", "Bruno Fernandes"]},
  {"id": "newcastle-nottingham-forest-2026-12-30", "h": 2, "a": 2, "scorers": ["Harvey Barnes", "Liam Delap", "Morgan Gibbs-White"]},
  {"id": "aston-villa-liverpool-2026-12-30", "h": 2, "a": 5, "scorers": ["Pau Torres", "John McGinn", "Trey Nyoni", "Alexis Mac Allister", "Federico Chiesa", "Lewis Koumas", "Florian Wirtz"]},
  {"id": "ipswich-chelsea-2026-12-30", "h": 0, "a": 4, "scorers": ["Moisés Caicedo", "Morgan Rogers", "João Pedro"]},
  {"id": "new-york-islanders-washington-capitals-2026-12-30", "h": 2, "a": 4, "scorers": ["Emil Heineman", "Jean-Gabriel Pageau", "Pierre-Luc Dubois", "Alex Tuch", "Aliaksei Protas"]},
  {"id": "detroit-pistons-new-orleans-pelicans-2026-12-30", "h": 115, "a": 97, "scorers": ["Isaiah Joe", "Bennedict Mathurin"]},
  {"id": "florida-panthers-buffalo-sabres-2026-12-30", "h": 4, "a": 3, "scorers": ["Uvis Balinskis", "Jiri Kulich", "Jason Polin", "Zach Benson", "Sam Reinhart", "Matthew Tkachuk"]},
  {"id": "boston-bruins-edmonton-oilers-2026-12-30", "h": 1, "a": 4, "scorers": ["Evan Bouchard", "Tanner Jeannot", "Justin Brazeau", "Colton Dach", "Vasily Podkolzin"]},
  {"id": "chicago-bulls-boston-celtics-2026-12-30", "h": 100, "a": 115, "scorers": ["Payton Pritchard"]},
  {"id": "toronto-raptors-washington-wizards-2026-12-30", "h": 113, "a": 100, "scorers": ["RJ Barrett"]},
  {"id": "phoenix-suns-philadelphia-76ers-2026-12-30", "h": 123, "a": 117, "scorers": ["Devin Booker", "Jaylen Brown"]},
  {"id": "utah-jazz-new-york-knicks-2026-12-30", "h": 111, "a": 115, "scorers": ["OG Anunoby"]},
  {"id": "golden-state-warriors-houston-rockets-2026-12-30", "h": 106, "a": 105, "scorers": ["Jabari Smith Jr."]},
  {"id": "vancouver-canucks-seattle-kraken-2026-12-30", "h": 3, "a": 1, "scorers": ["Drew O'Connor", "Brendan Gallagher", "Matthew Wood", "Liam Ohgren"]},
  {"id": "los-angeles-kings-toronto-maple-leafs-2026-12-30", "h": 3, "a": 2, "scorers": ["Jack Roslovic", "John Tavares", "Alex Laferriere", "Joel Armia"]},
  {"id": "charlotte-hornets-san-antonio-spurs-2026-12-31", "h": 93, "a": 115, "scorers": ["Victor Wembanyama"]},
  {"id": "columbus-blue-jackets-washington-capitals-2026-12-31", "h": 3, "a": 8, "scorers": ["Pierre-Luc Dubois", "Cole Hutson", "Charlie Coyle", "Alex Ovechkin", "Aliaksei Protas", "Dylan Strome", "Cole Sillinger", "Alex Tuch"]},
  {"id": "detroit-red-wings-carolina-hurricanes-2026-12-31", "h": 3, "a": 5, "scorers": ["Jaccob Slavin", "Logan Stankoven", "Jordan Martinook", "Moritz Seider", "Anton Johansson", "Keegan Kolesar", "William Carrier", "Sebastian Aho"]},
  {"id": "ottawa-senators-pittsburgh-penguins-2026-12-31", "h": 6, "a": 3, "scorers": ["Claude Giroux", "Drake Batherson", "Shane Pinto", "Fabian Zetterlund", "Spencer Stastney", "Sidney Crosby", "Elmer Soderblom", "Michael Amadio"]},
  {"id": "tampa-bay-lightning-montreal-canadiens-2026-12-31", "h": 1, "a": 4, "scorers": ["Jake Guentzel", "David Reinbacher", "Lane Hutson", "Josh Anderson", "Cole Caufield"]},
  {"id": "atlanta-hawks-milwaukee-bucks-2026-12-31", "h": 128, "a": 111, "scorers": ["Nickeil Alexander-Walker"]},
  {"id": "cleveland-cavaliers-la-clippers-2026-12-31", "h": 135, "a": 123, "scorers": ["Donovan Mitchell"]},
  {"id": "indiana-pacers-orlando-magic-2026-12-31", "h": 110, "a": 135, "scorers": ["Desmond Bane"]},
  {"id": "vegas-golden-knights-st-louis-blues-2026-12-31", "h": 2, "a": 4, "scorers": ["Mitch Marner", "Connor McMichael", "Braeden Bowman", "Philip Broberg", "Dylan Holloway", "Aleksanteri Kaskimaki"]},
  {"id": "minnesota-timberwolves-denver-nuggets-2026-12-31", "h": 114, "a": 123, "scorers": ["Jamal Murray"]},
  {"id": "sacramento-kings-brooklyn-nets-2026-12-31", "h": 105, "a": 129, "scorers": ["Zach LaVine"]},
  {"id": "utah-mammoth-colorado-avalanche-2026-12-31", "h": 2, "a": 1, "scorers": ["Gabriel Landeskog", "MacKenzie Weegar", "Vincent Trocheck"]},
  {"id": "calgary-flames-winnipeg-jets-2026-12-31", "h": 5, "a": 2, "scorers": ["Yegor Sharangovich", "Mikael Backlund", "Martin Pospisil", "Morgan Barron", "Mark Scheifele"]},
  {"id": "new-orleans-pelicans-los-angeles-lakers-2026-12-31", "h": 111, "a": 116, "scorers": ["Luka Doncic"]},
  {"id": "oklahoma-city-thunder-miami-heat-2026-12-31", "h": 114, "a": 109, "scorers": ["Shai Gilgeous-Alexander"]},
  {"id": "dallas-stars-new-york-rangers-2026-12-31", "h": 4, "a": 5, "scorers": ["Wyatt Johnston", "Alexis Lafrenière", "Tye Kartye", "Gabe Perreault", "Roope Hintz", "Thomas Harley"]},
  {"id": "phoenix-suns-new-york-knicks-2026-12-31", "h": 121, "a": 102, "scorers": ["Devin Booker"]},
  {"id": "leeds-everton-2027-01-01", "h": 3, "a": 1, "scorers": ["Noah Okafor", "Sean Longstaff", "Dominic Calvert-Lewin", "Charly Alcaraz"]},
  {"id": "nashville-predators-florida-panthers-2027-01-01", "h": 4, "a": 3, "scorers": ["Vitali Pinchuk", "Carter Verhaeghe", "Nils Hoglander", "Anton Lundell", "Alexander Kerfoot", "Matthew Tkachuk"]},
  {"id": "chicago-blackhawks-boston-bruins-2027-01-01", "h": 3, "a": 2, "scorers": ["Patrick Kane", "Marat Khusnutdinov", "Oliver Moore", "Frederic Brunet"]},
  {"id": "anaheim-ducks-new-jersey-devils-2027-01-01", "h": 3, "a": 1, "scorers": ["Timo Meier", "Judd Caulfield", "Tristan Luneau", "Leo Carlsson"]},
  {"id": "san-jose-sharks-philadelphia-flyers-2027-01-01", "h": 1, "a": 2, "scorers": ["Noah Cates", "Tyson Foerster", "Kiefer Sherwood"]},
  {"id": "washington-wizards-san-antonio-spurs-2027-01-01", "h": 101, "a": 120, "scorers": ["Victor Wembanyama"]},
  {"id": "pittsburgh-penguins-minnesota-wild-2027-01-01", "h": 2, "a": 5, "scorers": ["Atley Calvert", "Jared Spurgeon", "Elmer Soderblom", "Bobby Brink", "Quinn Hughes", "Danila Yurov"]},
  {"id": "detroit-pistons-orlando-magic-2027-01-01", "h": 119, "a": 104, "scorers": ["Daniss Jenkins"]},
  {"id": "milwaukee-bucks-philadelphia-76ers-2027-01-01", "h": 101, "a": 113, "scorers": ["Tyler Herro"]},
  {"id": "toronto-raptors-la-clippers-2027-01-01", "h": 130, "a": 95, "scorers": ["Collin Murray-Boyles"]},
  {"id": "houston-rockets-dallas-mavericks-2027-01-01", "h": 104, "a": 114, "scorers": ["Santi Aldama"]},
  {"id": "utah-jazz-boston-celtics-2027-01-01", "h": 107, "a": 121, "scorers": ["Paul George"]}
];
;
/* js/data/strong.js */
/* Strong winner (NHL), written by tools/strong.py: p = the home team's share, at = when it was saved (null: worked out later). */
const SW_DATA = {
 "season": {
  "n": 85,
  "k": 66,
  "games": 654
 },
 "games": {
  "anaheim-ducks-colorado-avalanche-2026-12-27": {
   "p": 0.4151,
   "at": "2026-12-27T18:36:29Z"
  },
  "anaheim-ducks-new-jersey-devils-2027-01-01": {
   "p": 0.437,
   "at": "2027-01-01T05:00:46Z"
  },
  "anaheim-ducks-toronto-maple-leafs-2026-12-29": {
   "p": 0.6057,
   "at": "2026-12-29T05:30:38Z"
  },
  "anaheim-ducks-vancouver-canucks-2026-12-16": {
   "p": 0.6952,
   "at": null
  },
  "anaheim-ducks-vegas-golden-knights-2026-12-22": {
   "p": 0.5437,
   "at": "2026-12-22T14:49:49Z"
  },
  "boston-bruins-edmonton-oilers-2026-12-30": {
   "p": 0.4648,
   "at": "2026-12-30T06:00:50Z"
  },
  "boston-bruins-florida-panthers-2026-12-15": {
   "p": 0.6059,
   "at": null
  },
  "boston-bruins-new-jersey-devils-2026-12-12": {
   "p": 0.4829,
   "at": null
  },
  "boston-bruins-new-york-islanders-2026-12-26": {
   "p": 0.55,
   "at": "2026-12-26T00:01:38Z"
  },
  "boston-bruins-philadelphia-flyers-2026-12-20": {
   "p": 0.5162,
   "at": null
  },
  "boston-bruins-st-louis-blues-2026-12-17": {
   "p": 0.5749,
   "at": null
  },
  "buffalo-sabres-anaheim-ducks-2026-12-12": {
   "p": 0.5766,
   "at": null
  },
  "buffalo-sabres-calgary-flames-2026-12-15": {
   "p": 0.5675,
   "at": null
  },
  "buffalo-sabres-detroit-red-wings-2026-12-28": {
   "p": 0.6249,
   "at": "2026-12-28T04:00:47Z"
  },
  "buffalo-sabres-los-angeles-kings-2026-12-20": {
   "p": 0.6657,
   "at": null
  },
  "buffalo-sabres-montreal-canadiens-2026-12-18": {
   "p": 0.5373,
   "at": null
  },
  "buffalo-sabres-new-jersey-devils-2026-12-26": {
   "p": 0.4732,
   "at": "2026-12-26T00:01:38Z"
  },
  "calgary-flames-san-jose-sharks-2026-12-29": {
   "p": 0.5713,
   "at": "2026-12-29T05:30:38Z"
  },
  "calgary-flames-vancouver-canucks-2026-12-26": {
   "p": 0.6216,
   "at": "2026-12-26T00:01:38Z"
  },
  "calgary-flames-winnipeg-jets-2026-12-31": {
   "p": 0.4516,
   "at": "2026-12-31T06:00:59Z"
  },
  "carolina-hurricanes-boston-bruins-2026-12-13": {
   "p": 0.721,
   "at": null
  },
  "carolina-hurricanes-nashville-predators-2027-01-02": {
   "p": 0.7586,
   "at": "2027-01-02T02:00:43Z"
  },
  "carolina-hurricanes-new-york-islanders-2026-12-11": {
   "p": 0.7665,
   "at": null
  },
  "carolina-hurricanes-pittsburgh-penguins-2026-12-26": {
   "p": 0.7188,
   "at": "2026-12-26T00:01:38Z"
  },
  "carolina-hurricanes-tampa-bay-lightning-2026-12-28": {
   "p": 0.6703,
   "at": "2026-12-28T04:00:47Z"
  },
  "chicago-blackhawks-boston-bruins-2027-01-01": {
   "p": 0.3894,
   "at": "2027-01-01T05:00:46Z"
  },
  "chicago-blackhawks-ottawa-senators-2026-12-20": {
   "p": 0.3558,
   "at": null
  },
  "chicago-blackhawks-philadelphia-flyers-2026-12-27": {
   "p": 0.414,
   "at": "2026-12-27T18:36:29Z"
  },
  "chicago-blackhawks-utah-mammoth-2026-12-12": {
   "p": 0.4086,
   "at": null
  },
  "chicago-blackhawks-vegas-golden-knights-2026-12-29": {
   "p": 0.4628,
   "at": "2026-12-29T05:30:38Z"
  },
  "colorado-avalanche-carolina-hurricanes-2026-12-18": {
   "p": 0.5629,
   "at": null
  },
  "colorado-avalanche-new-york-islanders-2026-12-16": {
   "p": 0.734,
   "at": null
  },
  "colorado-avalanche-seattle-kraken-2026-12-20": {
   "p": 0.7039,
   "at": null
  },
  "colorado-avalanche-st-louis-blues-2026-12-29": {
   "p": 0.6347,
   "at": "2026-12-29T05:30:38Z"
  },
  "colorado-avalanche-utah-mammoth-2026-12-14": {
   "p": 0.6559,
   "at": null
  },
  "colorado-avalanche-washington-capitals-2026-12-12": {
   "p": 0.635,
   "at": null
  },
  "columbus-blue-jackets-boston-bruins-2027-01-02": {
   "p": 0.5667,
   "at": "2027-01-02T02:00:43Z"
  },
  "columbus-blue-jackets-carolina-hurricanes-2026-12-15": {
   "p": 0.3416,
   "at": null
  },
  "columbus-blue-jackets-edmonton-oilers-2026-12-27": {
   "p": 0.3361,
   "at": "2026-12-27T18:36:29Z"
  },
  "columbus-blue-jackets-los-angeles-kings-2026-12-19": {
   "p": 0.536,
   "at": null
  },
  "columbus-blue-jackets-montreal-canadiens-2026-12-12": {
   "p": 0.517,
   "at": null
  },
  "columbus-blue-jackets-montreal-canadiens-2026-12-22": {
   "p": 0.4173,
   "at": "2026-12-22T14:49:49Z"
  },
  "columbus-blue-jackets-seattle-kraken-2026-12-17": {
   "p": 0.5502,
   "at": null
  },
  "columbus-blue-jackets-washington-capitals-2026-12-31": {
   "p": 0.5327,
   "at": "2026-12-31T06:00:59Z"
  },
  "dallas-stars-calgary-flames-2026-12-22": {
   "p": 0.6944,
   "at": "2026-12-22T14:49:49Z"
  },
  "dallas-stars-chicago-blackhawks-2027-01-02": {
   "p": 0.7667,
   "at": "2027-01-02T02:00:43Z"
  },
  "dallas-stars-new-york-rangers-2026-12-31": {
   "p": 0.6141,
   "at": "2026-12-31T06:00:59Z"
  },
  "dallas-stars-st-louis-blues-2026-12-12": {
   "p": 0.5917,
   "at": null
  },
  "dallas-stars-washington-capitals-2026-12-15": {
   "p": 0.5802,
   "at": null
  },
  "detroit-red-wings-carolina-hurricanes-2026-12-31": {
   "p": 0.3192,
   "at": "2026-12-31T06:00:59Z"
  },
  "detroit-red-wings-edmonton-oilers-2027-01-02": {
   "p": 0.3945,
   "at": "2027-01-02T02:00:43Z"
  },
  "detroit-red-wings-florida-panthers-2026-12-12": {
   "p": 0.3594,
   "at": null
  },
  "detroit-red-wings-los-angeles-kings-2026-12-15": {
   "p": 0.495,
   "at": null
  },
  "detroit-red-wings-new-york-rangers-2026-12-11": {
   "p": 0.499,
   "at": null
  },
  "detroit-red-wings-tampa-bay-lightning-2026-12-20": {
   "p": 0.4979,
   "at": null
  },
  "detroit-red-wings-toronto-maple-leafs-2026-12-22": {
   "p": 0.6403,
   "at": "2026-12-22T14:49:49Z"
  },
  "edmonton-oilers-anaheim-ducks-2026-12-20": {
   "p": 0.5842,
   "at": null
  },
  "edmonton-oilers-dallas-stars-2026-12-17": {
   "p": 0.5395,
   "at": null
  },
  "edmonton-oilers-utah-mammoth-2026-12-19": {
   "p": 0.6174,
   "at": null
  },
  "florida-panthers-buffalo-sabres-2026-12-30": {
   "p": 0.5454,
   "at": "2026-12-30T06:00:50Z"
  },
  "florida-panthers-calgary-flames-2026-12-19": {
   "p": 0.6576,
   "at": null
  },
  "florida-panthers-montreal-canadiens-2027-01-02": {
   "p": 0.4763,
   "at": "2027-01-02T02:00:43Z"
  },
  "florida-panthers-nashville-predators-2026-12-28": {
   "p": 0.5645,
   "at": "2026-12-28T04:00:47Z"
  },
  "florida-panthers-st-louis-blues-2026-12-21": {
   "p": 0.562,
   "at": null
  },
  "florida-panthers-tampa-bay-lightning-2026-12-26": {
   "p": 0.5276,
   "at": "2026-12-26T00:01:38Z"
  },
  "los-angeles-kings-new-jersey-devils-2027-01-02": {
   "p": 0.5335,
   "at": "2027-01-02T02:00:43Z"
  },
  "los-angeles-kings-toronto-maple-leafs-2026-12-30": {
   "p": 0.6698,
   "at": "2026-12-30T06:00:50Z"
  },
  "los-angeles-kings-utah-mammoth-2026-12-26": {
   "p": 0.5117,
   "at": "2026-12-26T00:01:38Z"
  },
  "los-angeles-kings-vancouver-canucks-2026-12-12": {
   "p": 0.635,
   "at": null
  },
  "minnesota-wild-anaheim-ducks-2026-12-18": {
   "p": 0.65,
   "at": null
  },
  "minnesota-wild-los-angeles-kings-2026-12-22": {
   "p": 0.6623,
   "at": "2026-12-22T14:49:49Z"
  },
  "minnesota-wild-montreal-canadiens-2026-12-19": {
   "p": 0.6131,
   "at": null
  },
  "minnesota-wild-st-louis-blues-2027-01-02": {
   "p": 0.5234,
   "at": "2027-01-02T02:30:40Z"
  },
  "minnesota-wild-toronto-maple-leafs-2026-12-15": {
   "p": 0.6804,
   "at": null
  },
  "minnesota-wild-vegas-golden-knights-2026-12-28": {
   "p": 0.5821,
   "at": "2026-12-28T04:00:47Z"
  },
  "minnesota-wild-winnipeg-jets-2026-12-12": {
   "p": 0.6236,
   "at": null
  },
  "minnesota-wild-winnipeg-jets-2026-12-26": {
   "p": 0.6103,
   "at": "2026-12-26T00:01:38Z"
  },
  "montreal-canadiens-columbus-blue-jackets-2026-12-29": {
   "p": 0.5862,
   "at": "2026-12-29T05:30:38Z"
  },
  "montreal-canadiens-dallas-stars-2026-12-27": {
   "p": 0.3998,
   "at": "2026-12-27T18:36:29Z"
  },
  "montreal-canadiens-edmonton-oilers-2026-12-14": {
   "p": 0.4549,
   "at": null
  },
  "montreal-canadiens-toronto-maple-leafs-2026-12-26": {
   "p": 0.6372,
   "at": "2026-12-26T00:01:38Z"
  },
  "nashville-predators-detroit-red-wings-2026-12-26": {
   "p": 0.5833,
   "at": "2026-12-26T00:01:38Z"
  },
  "nashville-predators-florida-panthers-2027-01-01": {
   "p": 0.501,
   "at": "2027-01-01T05:00:46Z"
  },
  "nashville-predators-seattle-kraken-2026-12-15": {
   "p": 0.6069,
   "at": null
  },
  "nashville-predators-winnipeg-jets-2026-12-22": {
   "p": 0.5509,
   "at": "2026-12-22T14:49:49Z"
  },
  "new-jersey-devils-boston-bruins-2026-12-19": {
   "p": 0.6059,
   "at": null
  },
  "new-jersey-devils-boston-bruins-2026-12-27": {
   "p": 0.6392,
   "at": "2026-12-27T18:36:29Z"
  },
  "new-jersey-devils-nashville-predators-2026-12-20": {
   "p": 0.5619,
   "at": null
  },
  "new-jersey-devils-new-york-rangers-2026-12-15": {
   "p": 0.6537,
   "at": null
  },
  "new-jersey-devils-toronto-maple-leafs-2026-12-17": {
   "p": 0.6912,
   "at": null
  },
  "new-york-islanders-boston-bruins-2026-12-22": {
   "p": 0.5061,
   "at": "2026-12-22T14:49:49Z"
  },
  "new-york-islanders-new-york-rangers-2026-12-20": {
   "p": 0.5451,
   "at": null
  },
  "new-york-islanders-ottawa-senators-2026-12-27": {
   "p": 0.4034,
   "at": "2026-12-27T18:36:29Z"
  },
  "new-york-islanders-washington-capitals-2026-12-30": {
   "p": 0.4764,
   "at": "2026-12-30T06:00:50Z"
  },
  "new-york-rangers-columbus-blue-jackets-2026-12-13": {
   "p": 0.6122,
   "at": null
  },
  "new-york-rangers-detroit-red-wings-2026-12-29": {
   "p": 0.6227,
   "at": "2026-12-29T05:30:38Z"
  },
  "new-york-rangers-nashville-predators-2026-12-18": {
   "p": 0.5209,
   "at": null
  },
  "new-york-rangers-new-jersey-devils-2026-12-22": {
   "p": 0.4021,
   "at": "2026-12-22T14:49:49Z"
  },
  "ottawa-senators-buffalo-sabres-2026-12-14": {
   "p": 0.5941,
   "at": null
  },
  "ottawa-senators-chicago-blackhawks-2026-12-18": {
   "p": 0.7281,
   "at": null
  },
  "ottawa-senators-dallas-stars-2026-12-29": {
   "p": 0.523,
   "at": "2026-12-29T05:30:38Z"
  },
  "ottawa-senators-edmonton-oilers-2026-12-12": {
   "p": 0.5247,
   "at": null
  },
  "ottawa-senators-pittsburgh-penguins-2026-12-31": {
   "p": 0.641,
   "at": "2026-12-31T06:00:59Z"
  },
  "philadelphia-flyers-calgary-flames-2026-12-11": {
   "p": 0.628,
   "at": null
  },
  "philadelphia-flyers-columbus-blue-jackets-2026-12-21": {
   "p": 0.4666,
   "at": null
  },
  "philadelphia-flyers-detroit-red-wings-2026-12-18": {
   "p": 0.6202,
   "at": null
  },
  "philadelphia-flyers-florida-panthers-2026-12-14": {
   "p": 0.4435,
   "at": null
  },
  "philadelphia-flyers-new-york-rangers-2026-12-16": {
   "p": 0.5771,
   "at": null
  },
  "pittsburgh-penguins-buffalo-sabres-2026-12-22": {
   "p": 0.4767,
   "at": "2026-12-22T14:49:49Z"
  },
  "pittsburgh-penguins-carolina-hurricanes-2026-12-29": {
   "p": 0.3925,
   "at": "2026-12-29T05:30:38Z"
  },
  "pittsburgh-penguins-los-angeles-kings-2026-12-17": {
   "p": 0.546,
   "at": null
  },
  "pittsburgh-penguins-minnesota-wild-2027-01-01": {
   "p": 0.3421,
   "at": "2027-01-01T05:00:46Z"
  },
  "pittsburgh-penguins-seattle-kraken-2026-12-18": {
   "p": 0.5589,
   "at": null
  },
  "pittsburgh-penguins-tampa-bay-lightning-2026-12-15": {
   "p": 0.4446,
   "at": null
  },
  "san-jose-sharks-los-angeles-kings-2026-12-11": {
   "p": 0.4387,
   "at": null
  },
  "san-jose-sharks-philadelphia-flyers-2027-01-01": {
   "p": 0.5041,
   "at": "2027-01-01T05:00:46Z"
  },
  "san-jose-sharks-toronto-maple-leafs-2027-01-02": {
   "p": 0.4722,
   "at": "2027-01-02T02:00:43Z"
  },
  "san-jose-sharks-vancouver-canucks-2026-12-14": {
   "p": 0.625,
   "at": null
  },
  "san-jose-sharks-vegas-golden-knights-2026-12-26": {
   "p": 0.4284,
   "at": "2026-12-26T00:01:38Z"
  },
  "seattle-kraken-nashville-predators-2026-12-12": {
   "p": 0.471,
   "at": null
  },
  "seattle-kraken-new-york-islanders-2027-01-02": {
   "p": 0.4833,
   "at": "2027-01-02T02:00:43Z"
  },
  "seattle-kraken-philadelphia-flyers-2026-12-29": {
   "p": 0.5005,
   "at": "2026-12-29T05:30:38Z"
  },
  "seattle-kraken-san-jose-sharks-2026-12-22": {
   "p": 0.5619,
   "at": "2026-12-22T14:49:49Z"
  },
  "st-louis-blues-new-york-rangers-2026-12-27": {
   "p": 0.555,
   "at": "2026-12-27T18:36:29Z"
  },
  "st-louis-blues-tampa-bay-lightning-2026-12-13": {
   "p": 0.5056,
   "at": null
  },
  "st-louis-blues-winnipeg-jets-2026-12-15": {
   "p": 0.5471,
   "at": null
  },
  "tampa-bay-lightning-buffalo-sabres-2027-01-02": {
   "p": 0.5194,
   "at": "2027-01-02T02:00:43Z"
  },
  "tampa-bay-lightning-calgary-flames-2026-12-17": {
   "p": 0.6645,
   "at": null
  },
  "tampa-bay-lightning-montreal-canadiens-2026-12-31": {
   "p": 0.5384,
   "at": "2026-12-31T06:00:59Z"
  },
  "tampa-bay-lightning-nashville-predators-2026-12-29": {
   "p": 0.5541,
   "at": "2026-12-29T05:30:38Z"
  },
  "tampa-bay-lightning-pittsburgh-penguins-2026-12-12": {
   "p": 0.6247,
   "at": null
  },
  "tampa-bay-lightning-st-louis-blues-2026-12-22": {
   "p": 0.6343,
   "at": "2026-12-22T14:49:49Z"
  },
  "toronto-maple-leafs-anaheim-ducks-2026-12-13": {
   "p": 0.5118,
   "at": null
  },
  "toronto-maple-leafs-tampa-bay-lightning-2026-12-19": {
   "p": 0.4233,
   "at": null
  },
  "toronto-maple-leafs-vegas-golden-knights-2026-12-12": {
   "p": 0.43,
   "at": null
  },
  "toronto-maple-leafs-washington-capitals-2026-12-21": {
   "p": 0.4303,
   "at": null
  },
  "utah-mammoth-carolina-hurricanes-2026-12-17": {
   "p": 0.3633,
   "at": null
  },
  "utah-mammoth-colorado-avalanche-2026-12-31": {
   "p": 0.4073,
   "at": "2026-12-31T06:00:59Z"
  },
  "utah-mammoth-new-jersey-devils-2026-12-29": {
   "p": 0.4428,
   "at": "2026-12-29T05:30:38Z"
  },
  "utah-mammoth-new-york-islanders-2026-12-15": {
   "p": 0.4938,
   "at": null
  },
  "utah-mammoth-vancouver-canucks-2027-01-02": {
   "p": 0.7092,
   "at": "2027-01-02T02:00:43Z"
  },
  "vancouver-canucks-los-angeles-kings-2026-12-28": {
   "p": 0.3646,
   "at": "2026-12-28T04:00:47Z"
  },
  "vancouver-canucks-san-jose-sharks-2026-12-19": {
   "p": 0.4238,
   "at": null
  },
  "vancouver-canucks-seattle-kraken-2026-12-30": {
   "p": 0.4773,
   "at": "2026-12-30T06:00:50Z"
  },
  "vancouver-canucks-utah-mammoth-2026-12-21": {
   "p": 0.3315,
   "at": null
  },
  "vegas-golden-knights-carolina-hurricanes-2026-12-21": {
   "p": 0.3873,
   "at": null
  },
  "vegas-golden-knights-colorado-avalanche-2027-01-02": {
   "p": 0.4389,
   "at": "2027-01-02T02:00:43Z"
  },
  "vegas-golden-knights-new-york-islanders-2026-12-18": {
   "p": 0.5909,
   "at": null
  },
  "vegas-golden-knights-san-jose-sharks-2026-12-16": {
   "p": 0.6641,
   "at": null
  },
  "vegas-golden-knights-st-louis-blues-2026-12-31": {
   "p": 0.5509,
   "at": "2026-12-31T06:00:59Z"
  },
  "washington-capitals-columbus-blue-jackets-2026-12-26": {
   "p": 0.5929,
   "at": "2026-12-26T00:01:38Z"
  },
  "washington-capitals-detroit-red-wings-2026-12-17": {
   "p": 0.6423,
   "at": null
  },
  "washington-capitals-edmonton-oilers-2026-12-28": {
   "p": 0.5536,
   "at": "2026-12-28T04:00:47Z"
  },
  "washington-capitals-ottawa-senators-2027-01-02": {
   "p": 0.5291,
   "at": "2027-01-02T02:00:43Z"
  },
  "washington-capitals-st-louis-blues-2026-12-19": {
   "p": 0.5706,
   "at": null
  },
  "winnipeg-jets-calgary-flames-2027-01-02": {
   "p": 0.6026,
   "at": "2027-01-02T02:00:43Z"
  },
  "winnipeg-jets-dallas-stars-2026-12-19": {
   "p": 0.4611,
   "at": null
  },
  "winnipeg-jets-dallas-stars-2026-12-20": {
   "p": 0.474,
   "at": null
  },
  "winnipeg-jets-san-jose-sharks-2026-12-28": {
   "p": 0.6124,
   "at": "2026-12-28T04:00:47Z"
  }
 }
};
;
/* js/data/strong-football.js */
/* Strong winner (football), written by tools/strong_football.py: p = home, draw and away shares, at = when it was saved (null: worked out later). */
const SWF_DATA = {
 "season": {
  "n": 120,
  "k": 95,
  "games": 916
 },
 "games": {
  "1-fc-union-berlin-tsg-hoffenheim-2026-12-20": {
   "p": [
    0.2875,
    0.2764,
    0.4361
   ],
   "at": null
  },
  "alaves-elche-2026-12-20": {
   "p": [
    0.5074,
    0.266,
    0.2266
   ],
   "at": null
  },
  "arsenal-ipswich-2027-01-02": {
   "p": [
    0.8287,
    0.1345,
    0.0369
   ],
   "at": "2027-01-02T00:02:09Z"
  },
  "arsenal-manchester-united-2026-12-20": {
   "p": [
    0.6866,
    0.2089,
    0.1045
   ],
   "at": null
  },
  "as-monaco-nice-2027-01-02": {
   "p": [
    0.5379,
    0.2564,
    0.2057
   ],
   "at": "2027-01-02T00:02:09Z"
  },
  "as-roma-frosinone-2027-01-02": {
   "p": [
    0.6894,
    0.2071,
    0.1035
   ],
   "at": "2027-01-02T00:02:09Z"
  },
  "aston-villa-crystal-palace-2026-12-05": {
   "p": [
    0.6259,
    0.2324,
    0.1417
   ],
   "at": null
  },
  "aston-villa-everton-2026-12-02": {
   "p": [
    0.521,
    0.2609,
    0.218
   ],
   "at": null
  },
  "aston-villa-leeds-2026-12-26": {
   "p": [
    0.5098,
    0.2619,
    0.2283
   ],
   "at": "2026-12-26T00:01:38Z"
  },
  "aston-villa-liverpool-2026-12-30": {
   "p": [
    0.4166,
    0.2792,
    0.3043
   ],
   "at": "2026-12-30T00:01:22Z"
  },
  "atalanta-napoli-2026-12-20": {
   "p": [
    0.3694,
    0.2807,
    0.3498
   ],
   "at": null
  },
  "athletic-club-real-betis-2026-12-21": {
   "p": [
    0.3811,
    0.2833,
    0.3356
   ],
   "at": null
  },
  "bournemouth-aston-villa-2027-01-02": {
   "p": [
    0.4044,
    0.28,
    0.3156
   ],
   "at": "2027-01-02T00:02:09Z"
  },
  "bournemouth-brighton-2026-12-02": {
   "p": [
    0.4315,
    0.2752,
    0.2933
   ],
   "at": null
  },
  "bournemouth-coventry-2026-12-19": {
   "p": [
    0.6766,
    0.2124,
    0.111
   ],
   "at": null
  },
  "bournemouth-hull-2026-12-05": {
   "p": [
    0.6116,
    0.2352,
    0.1531
   ],
   "at": null
  },
  "brentford-arsenal-2026-12-02": {
   "p": [
    0.2895,
    0.2827,
    0.4278
   ],
   "at": null
  },
  "brentford-crystal-palace-2027-01-02": {
   "p": [
    0.6472,
    0.2263,
    0.1264
   ],
   "at": "2027-01-02T00:02:09Z"
  },
  "brentford-newcastle-2026-12-19": {
   "p": [
    0.5392,
    0.2598,
    0.201
   ],
   "at": null
  },
  "brest-marseille-2027-01-02": {
   "p": [
    0.3072,
    0.2806,
    0.4121
   ],
   "at": "2027-01-02T00:02:09Z"
  },
  "brighton-ipswich-2026-12-20": {
   "p": [
    0.71,
    0.1992,
    0.0908
   ],
   "at": null
  },
  "brighton-manchester-united-2027-01-02": {
   "p": [
    0.558,
    0.2563,
    0.1857
   ],
   "at": "2027-01-02T00:02:09Z"
  },
  "cagliari-genoa-2027-01-02": {
   "p": [
    0.4142,
    0.2795,
    0.3063
   ],
   "at": "2027-01-02T00:02:09Z"
  },
  "celta-vigo-atletico-madrid-2026-12-20": {
   "p": [
    0.2444,
    0.2692,
    0.4864
   ],
   "at": null
  },
  "chelsea-aston-villa-2026-12-21": {
   "p": [
    0.3716,
    0.282,
    0.3464
   ],
   "at": null
  },
  "chelsea-crystal-palace-2026-12-02": {
   "p": [
    0.5552,
    0.255,
    0.1898
   ],
   "at": null
  },
  "coventry-aston-villa-2026-12-13": {
   "p": [
    0.2122,
    0.264,
    0.5238
   ],
   "at": null
  },
  "coventry-brentford-2026-12-30": {
   "p": [
    0.1747,
    0.2474,
    0.5779
   ],
   "at": "2026-12-30T00:01:22Z"
  },
  "coventry-chelsea-2026-12-27": {
   "p": [
    0.2422,
    0.27,
    0.4879
   ],
   "at": "2026-12-27T00:01:00Z"
  },
  "coventry-ipswich-2026-12-01": {
   "p": [
    0.4141,
    0.2782,
    0.3077
   ],
   "at": null
  },
  "crystal-palace-arsenal-2026-12-27": {
   "p": [
    0.121,
    0.2223,
    0.6567
   ],
   "at": "2026-12-27T00:01:00Z"
  },
  "crystal-palace-bournemouth-2026-12-30": {
   "p": [
    0.2767,
    0.2752,
    0.4481
   ],
   "at": "2026-12-30T00:01:22Z"
  },
  "deportivo-real-madrid-2026-12-20": {
   "p": [
    0.1011,
    0.2084,
    0.6905
   ],
   "at": null
  },
  "espanyol-barcelona-2027-01-02": {
   "p": [
    0.0901,
    0.1985,
    0.7114
   ],
   "at": "2027-01-02T00:02:09Z"
  },
  "everton-liverpool-2026-11-29": {
   "p": [
    0.2648,
    0.2744,
    0.4608
   ],
   "at": null
  },
  "everton-manchester-city-2026-12-29": {
   "p": [
    0.1737,
    0.2502,
    0.5761
   ],
   "at": "2026-12-29T00:01:24Z"
  },
  "everton-sunderland-2026-12-26": {
   "p": [
    0.4932,
    0.2687,
    0.2381
   ],
   "at": "2026-12-26T00:01:38Z"
  },
  "feyenoord-rotterdam-fc-twente-2026-12-20": {
   "p": [
    0.4435,
    0.2752,
    0.2813
   ],
   "at": null
  },
  "fiorentina-bologna-2026-12-20": {
   "p": [
    0.3102,
    0.2787,
    0.4111
   ],
   "at": null
  },
  "fiorentina-lazio-2027-01-02": {
   "p": [
    0.1963,
    0.2535,
    0.5502
   ],
   "at": "2027-01-02T00:02:09Z"
  },
  "forest-chelsea-2026-11-27": {
   "p": [
    0.3999,
    0.2796,
    0.3206
   ],
   "at": null
  },
  "fulham-arsenal-2026-12-30": {
   "p": [
    0.1413,
    0.2348,
    0.6239
   ],
   "at": "2026-12-30T00:01:22Z"
  },
  "fulham-brentford-2026-12-12": {
   "p": [
    0.3121,
    0.2776,
    0.4104
   ],
   "at": null
  },
  "fulham-brighton-2026-12-26": {
   "p": [
    0.2669,
    0.2714,
    0.4617
   ],
   "at": "2026-12-26T00:01:38Z"
  },
  "genoa-udinese-2026-12-20": {
   "p": [
    0.4737,
    0.272,
    0.2543
   ],
   "at": null
  },
  "getafe-levante-2026-12-20": {
   "p": [
    0.4077,
    0.2765,
    0.3158
   ],
   "at": null
  },
  "go-ahead-eagles-ajax-amsterdam-2026-12-20": {
   "p": [
    0.1658,
    0.2425,
    0.5918
   ],
   "at": null
  },
  "hull-leeds-2026-12-29": {
   "p": [
    0.3658,
    0.282,
    0.3522
   ],
   "at": "2026-12-29T00:01:24Z"
  },
  "hull-liverpool-2026-12-26": {
   "p": [
    0.2595,
    0.2774,
    0.4631
   ],
   "at": "2026-12-26T00:01:38Z"
  },
  "hull-nottingham-forest-2026-12-02": {
   "p": [
    0.3725,
    0.2848,
    0.3427
   ],
   "at": null
  },
  "hull-tottenham-2026-12-14": {
   "p": [
    0.4064,
    0.2805,
    0.3131
   ],
   "at": null
  },
  "ipswich-aston-villa-2026-11-28": {
   "p": [
    0.2244,
    0.2679,
    0.5077
   ],
   "at": null
  },
  "ipswich-brentford-2026-12-26": {
   "p": [
    0.1722,
    0.2458,
    0.582
   ],
   "at": "2026-12-26T00:01:38Z"
  },
  "ipswich-chelsea-2026-12-30": {
   "p": [
    0.2206,
    0.2641,
    0.5152
   ],
   "at": "2026-12-30T00:01:22Z"
  },
  "ipswich-newcastle-2026-12-12": {
   "p": [
    0.2728,
    0.2763,
    0.451
   ],
   "at": null
  },
  "leeds-coventry-2026-11-28": {
   "p": [
    0.5955,
    0.2431,
    0.1614
   ],
   "at": null
  },
  "leeds-everton-2027-01-01": {
   "p": [
    0.5367,
    0.2605,
    0.2028
   ],
   "at": "2027-01-01T00:00:58Z"
  },
  "leeds-fulham-2026-12-19": {
   "p": [
    0.4854,
    0.271,
    0.2435
   ],
   "at": null
  },
  "leeds-ipswich-2026-12-05": {
   "p": [
    0.6088,
    0.2391,
    0.152
   ],
   "at": null
  },
  "levante-valencia-2027-01-02": {
   "p": [
    0.3649,
    0.2827,
    0.3524
   ],
   "at": "2027-01-02T00:02:09Z"
  },
  "liverpool-coventry-2027-01-02": {
   "p": [
    0.7609,
    0.1732,
    0.0659
   ],
   "at": "2027-01-02T00:02:09Z"
  },
  "liverpool-leeds-2026-12-12": {
   "p": [
    0.5514,
    0.2523,
    0.1962
   ],
   "at": null
  },
  "liverpool-sunderland-2026-12-02": {
   "p": [
    0.6776,
    0.2129,
    0.1095
   ],
   "at": null
  },
  "liverpool-tottenham-2026-12-19": {
   "p": [
    0.6079,
    0.2365,
    0.1556
   ],
   "at": null
  },
  "lorient-aj-auxerre-2027-01-02": {
   "p": [
    0.5428,
    0.2591,
    0.1981
   ],
   "at": "2027-01-02T00:02:09Z"
  },
  "man-city-chelsea-2026-12-12": {
   "p": [
    0.6297,
    0.23,
    0.1403
   ],
   "at": null
  },
  "man-city-leeds-2026-12-02": {
   "p": [
    0.6267,
    0.2292,
    0.1441
   ],
   "at": null
  },
  "man-utd-brentford-2026-11-28": {
   "p": [
    0.3939,
    0.2752,
    0.3309
   ],
   "at": null
  },
  "manchester-city-hull-2026-12-19": {
   "p": [
    0.6891,
    0.2053,
    0.1057
   ],
   "at": null
  },
  "manchester-united-nottingham-forest-2026-12-27": {
   "p": [
    0.4389,
    0.2745,
    0.2866
   ],
   "at": "2026-12-27T00:01:00Z"
  },
  "manchester-united-sunderland-2026-12-30": {
   "p": [
    0.5155,
    0.2623,
    0.2221
   ],
   "at": "2026-12-30T00:01:22Z"
  },
  "monza-ac-milan-2027-01-02": {
   "p": [
    0.1789,
    0.2512,
    0.5699
   ],
   "at": "2027-01-02T00:02:09Z"
  },
  "nec-nijmegen-ado-den-haag-2026-12-20": {
   "p": [
    0.6689,
    0.2152,
    0.1158
   ],
   "at": null
  },
  "newcastle-man-utd-2026-12-02": {
   "p": [
    0.4276,
    0.28,
    0.2924
   ],
   "at": null
  },
  "newcastle-manchester-city-2026-12-26": {
   "p": [
    0.2544,
    0.274,
    0.4716
   ],
   "at": "2026-12-26T00:01:38Z"
  },
  "newcastle-nottingham-forest-2026-12-30": {
   "p": [
    0.493,
    0.2689,
    0.2381
   ],
   "at": "2026-12-30T00:01:22Z"
  },
  "nottingham-forest-everton-2026-12-20": {
   "p": [
    0.4448,
    0.2752,
    0.2801
   ],
   "at": null
  },
  "nottingham-forest-fulham-2027-01-02": {
   "p": [
    0.4918,
    0.2683,
    0.2399
   ],
   "at": "2027-01-02T00:02:09Z"
  },
  "psv-eindhoven-pec-zwolle-2026-12-20": {
   "p": [
    0.8222,
    0.1391,
    0.0388
   ],
   "at": null
  },
  "rayo-vallecano-atletico-madrid-2027-01-02": {
   "p": [
    0.2032,
    0.2575,
    0.5393
   ],
   "at": "2027-01-02T00:02:09Z"
  },
  "rayo-vallecano-malaga-2026-12-20": {
   "p": [
    0.5957,
    0.2415,
    0.1628
   ],
   "at": null
  },
  "real-sociedad-osasuna-2027-01-02": {
   "p": [
    0.4812,
    0.2701,
    0.2487
   ],
   "at": "2027-01-02T00:02:09Z"
  },
  "sc-cambuur-fc-groningen-2026-12-20": {
   "p": [
    0.3312,
    0.2808,
    0.388
   ],
   "at": null
  },
  "sc-freiburg-vfb-stuttgart-2026-12-20": {
   "p": [
    0.4316,
    0.2806,
    0.2878
   ],
   "at": null
  },
  "schalke-04-borussia-monchengladbach-2026-12-20": {
   "p": [
    0.3968,
    0.2825,
    0.3207
   ],
   "at": null
  },
  "sunderland-crystal-palace-2026-12-20": {
   "p": [
    0.4539,
    0.2748,
    0.2713
   ],
   "at": null
  },
  "sunderland-hull-2027-01-02": {
   "p": [
    0.4191,
    0.2752,
    0.3058
   ],
   "at": "2027-01-02T00:02:09Z"
  },
  "torino-cagliari-2026-12-20": {
   "p": [
    0.4927,
    0.269,
    0.2383
   ],
   "at": null
  },
  "torino-venezia-2027-01-02": {
   "p": [
    0.5772,
    0.2485,
    0.1743
   ],
   "at": "2027-01-02T00:02:09Z"
  },
  "tottenham-bournemouth-2026-12-26": {
   "p": [
    0.3214,
    0.2825,
    0.3961
   ],
   "at": "2026-12-26T00:01:38Z"
  },
  "tottenham-brighton-2026-12-29": {
   "p": [
    0.2579,
    0.2715,
    0.4706
   ],
   "at": "2026-12-29T00:01:24Z"
  },
  "toulouse-angers-2027-01-02": {
   "p": [
    0.6238,
    0.2338,
    0.1424
   ],
   "at": "2027-01-02T00:02:09Z"
  },
  "troyes-stade-rennais-2027-01-02": {
   "p": [
    0.2165,
    0.2639,
    0.5196
   ],
   "at": "2027-01-02T00:02:09Z"
  },
  "venezia-monza-2026-12-20": {
   "p": [
    0.3557,
    0.2799,
    0.3644
   ],
   "at": null
  }
 }
};
;
/* js/data/officials.js */
/* Referees and linesmen by match, written by tools/officials.py: [name, role, shirt number] */
const OFFICIALS = {
"anaheim-ducks-colorado-avalanche-2026-12-27": [["Tom Chmielewski", "Referee", 18], ["Liam Maaskant", "Referee", 45], ["Ryan Jackson", "Linesman", 84], ["Joe Mahon", "Linesman", 89]],
"anaheim-ducks-new-jersey-devils-2027-01-01": [["Kyle Rehman", "Referee", 10], ["Corey Syvret", "Referee", 23], ["Brandon Gawryletz", "Linesman", 64], ["CJ Murray", "Linesman", 68]],
"anaheim-ducks-toronto-maple-leafs-2026-12-29": [["Trevor Hanson", "Referee", 14], ["Brandon Schrader", "Referee", 34], ["Caleb Apperson", "Linesman", 77], ["Travis Toomey", "Linesman", 90]],
"anaheim-ducks-vancouver-canucks-2026-12-16": [["Jordan Samuels Thomas", "Referee", 37], ["Peter MacDougall", "Referee", 38], ["Ryan Gibbons", "Linesman", 58], ["Tommy Hughes", "Linesman", 65]],
"anaheim-ducks-vegas-golden-knights-2026-12-22": [["Trevor Hanson", "Referee", 14], ["Ben Betker", "Referee", 42], ["Ryan Gibbons", "Linesman", 58], ["Brandon Gawryletz", "Linesman", 64]],
"boston-bruins-edmonton-oilers-2026-12-30": [["Francois St-Laurent", "Referee", 8], ["Beau Halkidis", "Referee", 22], ["Andrew Smith", "Linesman", 51], ["Matt MacPherson", "Linesman", 83]],
"boston-bruins-florida-panthers-2026-12-15": [["Frederick L'Ecuyer", "Referee", 17], ["Jake Brenk", "Referee", 26], ["Jonathan Deschamps", "Linesman", 80], ["Mark Shewchyk", "Linesman", 92]],
"boston-bruins-new-jersey-devils-2026-12-12": [["Jean Hebert", "Referee", 15], ["Riley Brace", "Referee", 49], ["Scott Cherrey", "Linesman", 50], ["Shawn Oliver", "Linesman", 66]],
"boston-bruins-new-york-islanders-2026-12-26": [["Chris Rooney", "Referee", 5], ["Jake Brenk", "Referee", 26], ["Matt MacPherson", "Linesman", 83], ["Dan Kelly", "Linesman", 98]],
"boston-bruins-philadelphia-flyers-2026-12-20": [["Garrett Rank", "Referee", 7], ["Jordan Samuels Thomas", "Referee", 37], ["Bevan Mills", "Linesman", 53], ["Shawn Oliver", "Linesman", 66]],
"boston-bruins-st-louis-blues-2026-12-17": [["Garrett Rank", "Referee", 7], ["Justin Kea", "Referee", 36], ["Scott Cherrey", "Linesman", 50], ["Chris Martenet", "Linesman", 78]],
"buffalo-sabres-anaheim-ducks-2026-12-12": [["Thomas John Luxmore", "Referee", 21], ["Stephen Hiff", "Referee", 33], ["Brandon Grillo", "Linesman", 75], ["Mark Shewchyk", "Linesman", 92]],
"buffalo-sabres-calgary-flames-2026-12-15": [["Kyle Rehman", "Referee", 10], ["Liam Maaskant", "Referee", 45], ["Kilian McNamara", "Linesman", 93], ["David Brisebois", "Linesman", 96]],
"buffalo-sabres-detroit-red-wings-2026-12-28": [["Carter Sandlak", "Referee", 29], ["Kendrick Nicholson", "Referee", 30], ["Anthony Lapointe", "Linesman", 63], ["Devin Berg", "Linesman", 87]],
"buffalo-sabres-los-angeles-kings-2026-12-20": [["Jon McIsaac", "Referee", 2], ["Morgan MacPhee", "Referee", 43], ["CJ Murray", "Linesman", 68], ["Jeremy Faucher", "Linesman", 97]],
"buffalo-sabres-montreal-canadiens-2026-12-18": [["Frederick L'Ecuyer", "Referee", 17], ["Brandon Blandina", "Referee", 39], ["CJ Murray", "Linesman", 68], ["Jeremy Faucher", "Linesman", 97]],
"buffalo-sabres-new-jersey-devils-2026-12-26": [["Peter MacDougall", "Referee", 38], ["Alex Lepkowski", "Referee", 44], ["Dylan Blujus", "Linesman", 57], ["James Tobias", "Linesman", 61]],
"calgary-flames-san-jose-sharks-2026-12-29": [["Garrett Rank", "Referee", 7], ["Justin Kea", "Referee", 36], ["James Tobias", "Linesman", 61], ["Brandon Gawryletz", "Linesman", 64]],
"calgary-flames-vancouver-canucks-2026-12-26": [["Chris Schlenker", "Referee", 3], ["Cody Beach", "Referee", 12], ["Caleb Apperson", "Linesman", 77], ["Travis Toomey", "Linesman", 90]],
"calgary-flames-winnipeg-jets-2026-12-31": [["Garrett Rank", "Referee", 7], ["Justin Kea", "Referee", 36], ["James Tobias", "Linesman", 61], ["Trent Knorr", "Linesman", 74]],
"carolina-hurricanes-boston-bruins-2026-12-13": [["Jon McIsaac", "Referee", 2], ["Michael Markovic", "Referee", 31], ["Shandor Alphonso", "Linesman", 52], ["Ryan Jackson", "Linesman", 84]],
"carolina-hurricanes-new-york-islanders-2026-12-11": [["Tom Chmielewski", "Referee", 18], ["Ben Betker", "Referee", 42], ["Andrew Smith", "Linesman", 51], ["Julien Fournier", "Linesman", 56]],
"carolina-hurricanes-pittsburgh-penguins-2026-12-26": [["Frederick L'Ecuyer", "Referee", 17], ["Beau Halkidis", "Referee", 22], ["Onni Hautamaeki", "Linesman", 62], ["Tommy Hughes", "Linesman", 65]],
"carolina-hurricanes-tampa-bay-lightning-2026-12-28": [["Chris Rooney", "Referee", 5], ["Furman South", "Referee", 13], ["Tommy Hughes", "Linesman", 65], ["Chris Martenet", "Linesman", 78]],
"chicago-blackhawks-boston-bruins-2027-01-01": [["Thomas John Luxmore", "Referee", 21], ["Stephen Hiff", "Referee", 33], ["Kyle Flemington", "Linesman", 55], ["Chris Martenet", "Linesman", 78]],
"chicago-blackhawks-ottawa-senators-2026-12-20": [["Chris Schlenker", "Referee", 3], ["Kelly Sutherland", "Referee", 11], ["Andrew Smith", "Linesman", 51], ["Jesse Marquis", "Linesman", 86]],
"chicago-blackhawks-philadelphia-flyers-2026-12-27": [["Brandon Blandina", "Referee", 39], ["Mike Sullivan", "Referee", 47], ["Shandor Alphonso", "Linesman", 52], ["Travis Gawryletz", "Linesman", 67]],
"chicago-blackhawks-utah-mammoth-2026-12-12": [["Furman South", "Referee", 13], ["Brandon Blandina", "Referee", 39], ["CJ Murray", "Linesman", 68], ["Chris Martenet", "Linesman", 78]],
"chicago-blackhawks-vegas-golden-knights-2026-12-29": [["Francis Charron", "Referee", 6], ["Mitch Dunning", "Referee", 20], ["Bevan Mills", "Linesman", 53], ["Anthony Lapointe", "Linesman", 63]],
"colorado-avalanche-carolina-hurricanes-2026-12-18": [["Peter MacDougall", "Referee", 38], ["Ben Betker", "Referee", 42], ["Brandon Gawryletz", "Linesman", 64], ["Caleb Apperson", "Linesman", 77]],
"colorado-avalanche-new-york-islanders-2026-12-16": [["Trevor Hanson", "Referee", 14], ["Corey Syvret", "Referee", 23], ["Travis Gawryletz", "Linesman", 67], ["Caleb Apperson", "Linesman", 77]],
"colorado-avalanche-seattle-kraken-2026-12-20": [["Tom Chmielewski", "Referee", 18], ["Peter MacDougall", "Referee", 38], ["Kiel Murchison", "Linesman", 79], ["Ryan Jackson", "Linesman", 84]],
"colorado-avalanche-st-louis-blues-2026-12-29": [["Cody Beach", "Referee", 12], ["Jean Hebert", "Referee", 15], ["Scott Cherrey", "Linesman", 50], ["Dylan Blujus", "Linesman", 57]],
"colorado-avalanche-utah-mammoth-2026-12-14": [["Francis Charron", "Referee", 6], ["Mike Sullivan", "Referee", 47], ["Trent Knorr", "Linesman", 74], ["Jeremy Faucher", "Linesman", 97]],
"colorado-avalanche-washington-capitals-2026-12-12": [["Graham Skilliter", "Referee", 24], ["Jordan Samuels Thomas", "Referee", 37], ["Bevan Mills", "Linesman", 53], ["Ryan Gibbons", "Linesman", 58]],
"columbus-blue-jackets-carolina-hurricanes-2026-12-15": [["Furman South", "Referee", 13], ["Brandon Schrader", "Referee", 34], ["Bevan Mills", "Linesman", 53], ["Onni Hautamaeki", "Linesman", 62]],
"columbus-blue-jackets-edmonton-oilers-2026-12-27": [["Gord Dwyer", "Referee", 19], ["Riley Brace", "Referee", 49], ["Kyle Flemington", "Linesman", 55], ["David Brisebois", "Linesman", 96]],
"columbus-blue-jackets-los-angeles-kings-2026-12-19": [["Kendrick Nicholson", "Referee", 30], ["Mike Sullivan", "Referee", 47], ["Shandor Alphonso", "Linesman", 52], ["Dylan Blujus", "Linesman", 57]],
"columbus-blue-jackets-montreal-canadiens-2026-12-12": [["Carter Sandlak", "Referee", 29], ["Corey Syvret", "Referee", 35], ["James Tobias", "Linesman", 61], ["Tyson Baker", "Linesman", 88]],
"columbus-blue-jackets-montreal-canadiens-2026-12-22": [["Kyle Rehman", "Referee", 10], ["Brandon Blandina", "Referee", 39], ["CJ Murray", "Linesman", 68], ["Chris Martenet", "Linesman", 78]],
"columbus-blue-jackets-seattle-kraken-2026-12-17": [["Jean Hebert", "Referee", 15], ["Brandon Schrader", "Referee", 34], ["Dylan Blujus", "Linesman", 57], ["Kilian McNamara", "Linesman", 93]],
"columbus-blue-jackets-washington-capitals-2026-12-31": [["Gord Dwyer", "Referee", 19], ["Carter Sandlak", "Referee", 29], ["Bevan Mills", "Linesman", 53], ["Shawn Oliver", "Linesman", 66]],
"dallas-stars-calgary-flames-2026-12-22": [["Wes McCauley", "Referee", 4], ["Riley Brace", "Referee", 49], ["Ryan Jackson", "Linesman", 84], ["Ben O'Quinn", "Linesman", 91]],
"dallas-stars-new-york-rangers-2026-12-31": [["Francis Charron", "Referee", 6], ["Brandon Schrader", "Referee", 34], ["Scott Cherrey", "Linesman", 50], ["Dylan Blujus", "Linesman", 57]],
"dallas-stars-st-louis-blues-2026-12-12": [["Kendrick Nicholson", "Referee", 30], ["Liam Maaskant", "Referee", 45], ["Travis Toomey", "Linesman", 90], ["Jeremy Faucher", "Linesman", 97]],
"dallas-stars-washington-capitals-2026-12-15": [["Michael Markovic", "Referee", 31], ["Brandon Blandina", "Referee", 39], ["Kyle Flemington", "Linesman", 55], ["Jeremy Faucher", "Linesman", 97]],
"detroit-red-wings-carolina-hurricanes-2026-12-31": [["Jon McIsaac", "Referee", 2], ["Riley Brace", "Referee", 49], ["Anthony Lapointe", "Linesman", 63], ["Tyson Baker", "Linesman", 88]],
"detroit-red-wings-florida-panthers-2026-12-12": [["Chris Rooney", "Referee", 5], ["Frederick L'Ecuyer", "Referee", 17], ["Dylan Blujus", "Linesman", 57], ["David Brisebois", "Linesman", 96]],
"detroit-red-wings-los-angeles-kings-2026-12-15": [["Garrett Rank", "Referee", 7], ["Justin Kea", "Referee", 36], ["Matt MacPherson", "Linesman", 83], ["Devin Berg", "Linesman", 87]],
"detroit-red-wings-new-york-rangers-2026-12-11": [["Frederick L'Ecuyer", "Referee", 17], ["Stephen Hiff", "Referee", 33], ["Dylan Blujus", "Linesman", 57], ["David Brisebois", "Linesman", 96]],
"detroit-red-wings-tampa-bay-lightning-2026-12-20": [["Kyle Rehman", "Referee", 10], ["Brandon Schrader", "Referee", 34], ["Scott Cherrey", "Linesman", 50], ["Jonathan Deschamps", "Linesman", 80]],
"detroit-red-wings-toronto-maple-leafs-2026-12-22": [["Jon McIsaac", "Referee", 2], ["Justin Kea", "Referee", 36], ["Kyle Flemington", "Linesman", 55], ["Tyson Baker", "Linesman", 88]],
"edmonton-oilers-anaheim-ducks-2026-12-20": [["Eric Furlatt", "Referee", 27], ["Stephen Hiff", "Referee", 33], ["Caleb Apperson", "Linesman", 77], ["Mark Shewchyk", "Linesman", 92]],
"edmonton-oilers-dallas-stars-2026-12-17": [["Cody Beach", "Referee", 12], ["Graham Skilliter", "Referee", 24], ["Trent Knorr", "Linesman", 74], ["Travis Toomey", "Linesman", 90]],
"edmonton-oilers-utah-mammoth-2026-12-19": [["Corey Syvret", "Referee", 23], ["Stephen Hiff", "Referee", 33], ["Trent Knorr", "Linesman", 74], ["Mark Shewchyk", "Linesman", 92]],
"florida-panthers-buffalo-sabres-2026-12-30": [["Furman South", "Referee", 13], ["Frederick L'Ecuyer", "Referee", 17], ["Kyle Flemington", "Linesman", 55], ["Jeremy Faucher", "Linesman", 97]],
"florida-panthers-calgary-flames-2026-12-19": [["Gord Dwyer", "Referee", 19], ["Michael Markovic", "Referee", 31], ["Kyle Flemington", "Linesman", 55], ["Tyson Baker", "Linesman", 88]],
"florida-panthers-montreal-canadiens-2027-01-02": [["Francis Charron", "Referee", 6], ["Jordan Samuels Thomas", "Referee", 37], ["Scott Cherrey", "Linesman", 50], ["Libor Suchanek", "Linesman", 60]],
"florida-panthers-nashville-predators-2026-12-28": [["Frederick L'Ecuyer", "Referee", 17], ["Jake Brenk", "Referee", 26], ["Ben O'Quinn", "Linesman", 91], ["Jeremy Faucher", "Linesman", 97]],
"florida-panthers-st-louis-blues-2026-12-21": [["Francois St-Laurent", "Referee", 8], ["Gord Dwyer", "Referee", 19], ["Julien Fournier", "Linesman", 56], ["Kilian McNamara", "Linesman", 93]],
"florida-panthers-tampa-bay-lightning-2026-12-26": [["Jean Hebert", "Referee", 15], ["Thomas John Luxmore", "Referee", 21], ["Julien Fournier", "Linesman", 56], ["Kilian McNamara", "Linesman", 93]],
"los-angeles-kings-toronto-maple-leafs-2026-12-30": [["Cody Beach", "Referee", 12], ["Tom Chmielewski", "Referee", 18], ["Caleb Apperson", "Linesman", 77], ["Travis Toomey", "Linesman", 90]],
"los-angeles-kings-utah-mammoth-2026-12-26": [["Trevor Hanson", "Referee", 14], ["Brandon Schrader", "Referee", 34], ["Ryan Gibbons", "Linesman", 58], ["Brandon Gawryletz", "Linesman", 64]],
"los-angeles-kings-vancouver-canucks-2026-12-12": [["Wes McCauley", "Referee", 4], ["Brandon Schrader", "Referee", 34], ["Travis Gawryletz", "Linesman", 67], ["Joe Mahon", "Linesman", 89]],
"minnesota-wild-anaheim-ducks-2026-12-18": [["Furman South", "Referee", 13], ["Jake Brenk", "Referee", 26], ["Devin Berg", "Linesman", 87], ["Dan Kelly", "Linesman", 98]],
"minnesota-wild-los-angeles-kings-2026-12-22": [["Corey Syvret", "Referee", 23], ["Stephen Hiff", "Referee", 33], ["Jonathan Deschamps", "Linesman", 80], ["Joe Mahon", "Linesman", 89]],
"minnesota-wild-montreal-canadiens-2026-12-19": [["Cody Beach", "Referee", 12], ["Furman South", "Referee", 13], ["Devin Berg", "Linesman", 87], ["Dan Kelly", "Linesman", 98]],
"minnesota-wild-toronto-maple-leafs-2026-12-15": [["Jean Hebert", "Referee", 15], ["Graedy Hamilton", "Referee", 41], ["Kiel Murchison", "Linesman", 79], ["Travis Toomey", "Linesman", 90]],
"minnesota-wild-vegas-golden-knights-2026-12-28": [["Francis Charron", "Referee", 6], ["Brandon Blandina", "Referee", 39], ["Shandor Alphonso", "Linesman", 52], ["Travis Gawryletz", "Linesman", 67]],
"minnesota-wild-winnipeg-jets-2026-12-12": [["Gord Dwyer", "Referee", 19], ["Mike Sullivan", "Referee", 47], ["Onni Hautamaeki", "Linesman", 62], ["Jesse Marquis", "Linesman", 86]],
"minnesota-wild-winnipeg-jets-2026-12-26": [["Carter Sandlak", "Referee", 29], ["Morgan MacPhee", "Referee", 43], ["Brandon Grillo", "Linesman", 75], ["Tyson Baker", "Linesman", 88]],
"montreal-canadiens-columbus-blue-jackets-2026-12-29": [["Kelly Sutherland", "Referee", 11], ["Morgan MacPhee", "Referee", 43], ["Andrew Smith", "Linesman", 51], ["Julien Fournier", "Linesman", 56]],
"montreal-canadiens-dallas-stars-2026-12-27": [["Eric Furlatt", "Referee", 27], ["Graedy Hamilton", "Referee", 41], ["Andrew Smith", "Linesman", 51], ["Devin Berg", "Linesman", 87]],
"montreal-canadiens-edmonton-oilers-2026-12-14": [["Frederick L'Ecuyer", "Referee", 17], ["Thomas John Luxmore", "Referee", 21], ["Scott Cherrey", "Linesman", 50], ["Dan Kelly", "Linesman", 98]],
"montreal-canadiens-toronto-maple-leafs-2026-12-26": [["Garrett Rank", "Referee", 7], ["Pierre Lambert", "Referee", 25], ["Anthony Lapointe", "Linesman", 63], ["Jonathan Deschamps", "Linesman", 80]],
"nashville-predators-detroit-red-wings-2026-12-26": [["Wes McCauley", "Referee", 4], ["Stephen Hiff", "Referee", 33], ["Chris Martenet", "Linesman", 78], ["Ben O'Quinn", "Linesman", 91]],
"nashville-predators-florida-panthers-2027-01-01": [["Furman South", "Referee", 13], ["Brandon Blandina", "Referee", 39], ["Shandor Alphonso", "Linesman", 52], ["Kiel Murchison", "Linesman", 79]],
"nashville-predators-seattle-kraken-2026-12-15": [["Jon McIsaac", "Referee", 2], ["Stephen Hiff", "Referee", 33], ["Shandor Alphonso", "Linesman", 52], ["Tyson Baker", "Linesman", 88]],
"nashville-predators-winnipeg-jets-2026-12-22": [["Jean Hebert", "Referee", 15], ["Mike Sullivan", "Referee", 47], ["Scott Cherrey", "Linesman", 50], ["Travis Gawryletz", "Linesman", 67]],
"new-jersey-devils-boston-bruins-2026-12-19": [["Francois St-Laurent", "Referee", 8], ["Thomas John Luxmore", "Referee", 21], ["Bevan Mills", "Linesman", 53], ["Travis Gawryletz", "Linesman", 67]],
"new-jersey-devils-boston-bruins-2026-12-27": [["Kelly Sutherland", "Referee", 11], ["Michael Markovic", "Referee", 31], ["Libor Suchanek", "Linesman", 60], ["Onni Hautamaeki", "Linesman", 62]],
"new-jersey-devils-nashville-predators-2026-12-20": [["Frederick L'Ecuyer", "Referee", 17], ["Mitch Dunning", "Referee", 20], ["Travis Gawryletz", "Linesman", 67], ["Chris Martenet", "Linesman", 78]],
"new-jersey-devils-new-york-rangers-2026-12-15": [["Tom Chmielewski", "Referee", 18], ["Morgan MacPhee", "Referee", 43], ["Julien Fournier", "Linesman", 56], ["James Tobias", "Linesman", 61]],
"new-jersey-devils-toronto-maple-leafs-2026-12-17": [["Chris Rooney", "Referee", 5], ["Mike Sullivan", "Referee", 47], ["Bevan Mills", "Linesman", 53], ["Anthony Lapointe", "Linesman", 63]],
"new-york-islanders-boston-bruins-2026-12-22": [["Frederick L'Ecuyer", "Referee", 17], ["Alex Lepkowski", "Referee", 44], ["Anthony Lapointe", "Linesman", 63], ["Dan Kelly", "Linesman", 98]],
"new-york-islanders-new-york-rangers-2026-12-20": [["Thomas John Luxmore", "Referee", 21], ["Mike Sullivan", "Referee", 47], ["Anthony Lapointe", "Linesman", 63], ["Matt MacPherson", "Linesman", 83]],
"new-york-islanders-ottawa-senators-2026-12-27": [["Francois St-Laurent", "Referee", 8], ["Mitch Dunning", "Referee", 20], ["Shawn Oliver", "Linesman", 66], ["Mark Shewchyk", "Linesman", 92]],
"new-york-islanders-washington-capitals-2026-12-30": [["Thomas John Luxmore", "Referee", 21], ["Stephen Hiff", "Referee", 33], ["Tommy Hughes", "Linesman", 65], ["Kilian McNamara", "Linesman", 93]],
"new-york-rangers-columbus-blue-jackets-2026-12-13": [["Jean Hebert", "Referee", 15], ["Tom Chmielewski", "Referee", 18], ["Julien Fournier", "Linesman", 56], ["Ben O'Quinn", "Linesman", 91]],
"new-york-rangers-detroit-red-wings-2026-12-29": [["Thomas John Luxmore", "Referee", 21], ["Beau Halkidis", "Referee", 22], ["Chris Martenet", "Linesman", 78], ["Mark Shewchyk", "Linesman", 92]],
"new-york-rangers-nashville-predators-2026-12-18": [["Garrett Rank", "Referee", 7], ["Carter Sandlak", "Referee", 29], ["Scott Cherrey", "Linesman", 50], ["Shawn Oliver", "Linesman", 66]],
"new-york-rangers-new-jersey-devils-2026-12-22": [["Jake Brenk", "Referee", 26], ["Morgan MacPhee", "Referee", 43], ["Shawn Oliver", "Linesman", 66], ["Matt MacPherson", "Linesman", 83]],
"ottawa-senators-buffalo-sabres-2026-12-14": [["Kyle Rehman", "Referee", 10], ["Pierre Lambert", "Referee", 25], ["Jonathan Deschamps", "Linesman", 80], ["Jonny Murray", "Linesman", 95]],
"ottawa-senators-chicago-blackhawks-2026-12-18": [["Chris Schlenker", "Referee", 3], ["Kelly Sutherland", "Referee", 11], ["Andrew Smith", "Linesman", 51], ["Jesse Marquis", "Linesman", 86]],
"ottawa-senators-dallas-stars-2026-12-29": [["Eric Furlatt", "Referee", 27], ["Michael Markovic", "Referee", 31], ["Onni Hautamaeki", "Linesman", 62], ["Jonathan Deschamps", "Linesman", 80]],
"ottawa-senators-edmonton-oilers-2026-12-12": [["Eric Furlatt", "Referee", 27], ["Justin Kea", "Referee", 36], ["Jonny Murray", "Linesman", 95], ["Dan Kelly", "Linesman", 98]],
"ottawa-senators-pittsburgh-penguins-2026-12-31": [["Graham Skilliter", "Referee", 24], ["Morgan MacPhee", "Referee", 43], ["Julien Fournier", "Linesman", 56], ["Onni Hautamaeki", "Linesman", 62]],
"philadelphia-flyers-calgary-flames-2026-12-11": [["Jon McIsaac", "Referee", 2], ["Morgan MacPhee", "Referee", 43], ["Ryan Jackson", "Linesman", 84], ["Ben O'Quinn", "Linesman", 91]],
"philadelphia-flyers-columbus-blue-jackets-2026-12-21": [["Francis Charron", "Referee", 6], ["Jordan Samuels Thomas", "Referee", 37], ["Libor Suchanek", "Linesman", 60], ["Shawn Oliver", "Linesman", 66]],
"philadelphia-flyers-detroit-red-wings-2026-12-18": [["Chris Rooney", "Referee", 5], ["Brandon Schrader", "Referee", 34], ["James Tobias", "Linesman", 61], ["Anthony Lapointe", "Linesman", 63]],
"philadelphia-flyers-florida-panthers-2026-12-14": [["Tom Chmielewski", "Referee", 18], ["Riley Brace", "Referee", 49], ["Julien Fournier", "Linesman", 56], ["Mark Shewchyk", "Linesman", 92]],
"philadelphia-flyers-new-york-rangers-2026-12-16": [["Jake Brenk", "Referee", 26], ["Kendrick Nicholson", "Referee", 30], ["Bevan Mills", "Linesman", 53], ["James Tobias", "Linesman", 61]],
"pittsburgh-penguins-buffalo-sabres-2026-12-22": [["Francis Charron", "Referee", 6], ["Furman South", "Referee", 13], ["Dylan Blujus", "Linesman", 57], ["Tommy Hughes", "Linesman", 65]],
"pittsburgh-penguins-carolina-hurricanes-2026-12-29": [["Gord Dwyer", "Referee", 19], ["Carter Sandlak", "Referee", 29], ["Shawn Oliver", "Linesman", 66], ["David Brisebois", "Linesman", 96]],
"pittsburgh-penguins-los-angeles-kings-2026-12-17": [["Kendrick Nicholson", "Referee", 30], ["Brandon Blandina", "Referee", 39], ["Shandor Alphonso", "Linesman", 52], ["Onni Hautamaeki", "Linesman", 62]],
"pittsburgh-penguins-minnesota-wild-2027-01-01": [["Gord Dwyer", "Referee", 19], ["Mike Sullivan", "Referee", 47], ["Matt MacPherson", "Linesman", 83], ["Ben O'Quinn", "Linesman", 91]],
"pittsburgh-penguins-seattle-kraken-2026-12-18": [["Jean Hebert", "Referee", 15], ["Jordan Samuels Thomas", "Referee", 37], ["Shandor Alphonso", "Linesman", 52], ["Onni Hautamaeki", "Linesman", 62]],
"pittsburgh-penguins-tampa-bay-lightning-2026-12-15": [["Gord Dwyer", "Referee", 19], ["Alex Lepkowski", "Referee", 44], ["Dylan Blujus", "Linesman", 57], ["CJ Murray", "Linesman", 68]],
"san-jose-sharks-los-angeles-kings-2026-12-11": [["Francis Charron", "Referee", 6], ["Francois St-Laurent", "Referee", 8], ["Travis Gawryletz", "Linesman", 67], ["Kiel Murchison", "Linesman", 79]],
"san-jose-sharks-philadelphia-flyers-2027-01-01": [["Cody Beach", "Referee", 12], ["Pierre Lambert", "Referee", 25], ["Caleb Apperson", "Linesman", 77], ["Travis Toomey", "Linesman", 90]],
"san-jose-sharks-vancouver-canucks-2026-12-14": [["Wes McCauley", "Referee", 4], ["Ben Betker", "Referee", 42], ["Brandon Gawryletz", "Linesman", 64], ["Joe Mahon", "Linesman", 89]],
"san-jose-sharks-vegas-golden-knights-2026-12-26": [["Kyle Rehman", "Referee", 10], ["Jordan Samuels Thomas", "Referee", 37], ["Ryan Jackson", "Linesman", 84], ["Joe Mahon", "Linesman", 89]],
"seattle-kraken-nashville-predators-2026-12-12": [["Francis Charron", "Referee", 6], ["Francois St-Laurent", "Referee", 8], ["Brandon Gawryletz", "Linesman", 64], ["Kiel Murchison", "Linesman", 79]],
"seattle-kraken-philadelphia-flyers-2026-12-29": [["Corey Syvret", "Referee", 23], ["Pierre Lambert", "Referee", 25], ["CJ Murray", "Linesman", 68], ["Trent Knorr", "Linesman", 74]],
"seattle-kraken-san-jose-sharks-2026-12-22": [["Graham Skilliter", "Referee", 24], ["Graedy Hamilton", "Referee", 41], ["Trent Knorr", "Linesman", 74], ["Kiel Murchison", "Linesman", 79]],
"st-louis-blues-new-york-rangers-2026-12-27": [["Wes McCauley", "Referee", 4], ["Ben Betker", "Referee", 42], ["Bevan Mills", "Linesman", 53], ["Jesse Marquis", "Linesman", 86]],
"st-louis-blues-tampa-bay-lightning-2026-12-13": [["Gord Dwyer", "Referee", 19], ["Brandon Blandina", "Referee", 39], ["Onni Hautamaeki", "Linesman", 62], ["Travis Toomey", "Linesman", 90]],
"st-louis-blues-winnipeg-jets-2026-12-15": [["Chris Rooney", "Referee", 5], ["Carter Sandlak", "Referee", 29], ["Anthony Lapointe", "Linesman", 63], ["Ben O'Quinn", "Linesman", 91]],
"tampa-bay-lightning-calgary-flames-2026-12-17": [["Thomas John Luxmore", "Referee", 21], ["Michael Markovic", "Referee", 31], ["Kyle Flemington", "Linesman", 55], ["Tyson Baker", "Linesman", 88]],
"tampa-bay-lightning-montreal-canadiens-2026-12-31": [["Jake Brenk", "Referee", 26], ["Jordan Samuels Thomas", "Referee", 37], ["David Brisebois", "Linesman", 96], ["Dan Kelly", "Linesman", 98]],
"tampa-bay-lightning-nashville-predators-2026-12-29": [["Furman South", "Referee", 13], ["Jake Brenk", "Referee", 26], ["Kyle Flemington", "Linesman", 55], ["Jeremy Faucher", "Linesman", 97]],
"tampa-bay-lightning-pittsburgh-penguins-2026-12-12": [["Garrett Rank", "Referee", 7], ["Pierre Lambert", "Referee", 25], ["Tommy Hughes", "Linesman", 65], ["Trent Knorr", "Linesman", 74]],
"tampa-bay-lightning-st-louis-blues-2026-12-22": [["Francois St-Laurent", "Referee", 8], ["Liam Maaskant", "Referee", 45], ["Julien Fournier", "Linesman", 56], ["Kilian McNamara", "Linesman", 93]],
"toronto-maple-leafs-anaheim-ducks-2026-12-13": [["Thomas John Luxmore", "Referee", 21], ["Justin Kea", "Referee", 36], ["Matt MacPherson", "Linesman", 83], ["Kilian McNamara", "Linesman", 93]],
"toronto-maple-leafs-tampa-bay-lightning-2026-12-19": [["Jon McIsaac", "Referee", 2], ["Brandon Blandina", "Referee", 39], ["CJ Murray", "Linesman", 68], ["Jeremy Faucher", "Linesman", 97]],
"toronto-maple-leafs-vegas-golden-knights-2026-12-12": [["Kyle Rehman", "Referee", 10], ["Kelly Sutherland", "Referee", 11], ["Matt MacPherson", "Linesman", 83], ["Kilian McNamara", "Linesman", 93]],
"toronto-maple-leafs-washington-capitals-2026-12-21": [["Kendrick Nicholson", "Referee", 30], ["Michael Markovic", "Referee", 31], ["Shandor Alphonso", "Linesman", 52], ["Devin Berg", "Linesman", 87]],
"utah-mammoth-carolina-hurricanes-2026-12-17": [["Trevor Hanson", "Referee", 14], ["Eric Furlatt", "Referee", 27], ["Tommy Hughes", "Linesman", 65], ["Kiel Murchison", "Linesman", 79]],
"utah-mammoth-colorado-avalanche-2026-12-31": [["Wes McCauley", "Referee", 4], ["Kendrick Nicholson", "Referee", 30], ["Travis Gawryletz", "Linesman", 67], ["Devin Berg", "Linesman", 87]],
"utah-mammoth-new-jersey-devils-2026-12-29": [["Tom Chmielewski", "Referee", 18], ["Liam Maaskant", "Referee", 45], ["Ryan Jackson", "Linesman", 84], ["Jesse Marquis", "Linesman", 86]],
"utah-mammoth-new-york-islanders-2026-12-15": [["Francis Charron", "Referee", 6], ["Peter MacDougall", "Referee", 38], ["Libor Suchanek", "Linesman", 60], ["Caleb Apperson", "Linesman", 77]],
"vancouver-canucks-los-angeles-kings-2026-12-28": [["Chris Schlenker", "Referee", 3], ["Graham Skilliter", "Referee", 24], ["Ryan Gibbons", "Linesman", 58], ["Kiel Murchison", "Linesman", 79]],
"vancouver-canucks-san-jose-sharks-2026-12-19": [["Eric Furlatt", "Referee", 27], ["Graedy Hamilton", "Referee", 41], ["Brandon Grillo", "Linesman", 75], ["Travis Toomey", "Linesman", 90]],
"vancouver-canucks-seattle-kraken-2026-12-30": [["Kyle Rehman", "Referee", 10], ["Corey Syvret", "Referee", 23], ["Ryan Gibbons", "Linesman", 58], ["Brandon Gawryletz", "Linesman", 64]],
"vancouver-canucks-utah-mammoth-2026-12-21": [["Cody Beach", "Referee", 12], ["Eric Furlatt", "Referee", 27], ["Brandon Grillo", "Linesman", 75], ["Mark Shewchyk", "Linesman", 92]],
"vegas-golden-knights-carolina-hurricanes-2026-12-21": [["Tom Chmielewski", "Referee", 18], ["Graham Skilliter", "Referee", 24], ["Brandon Gawryletz", "Linesman", 64], ["Kiel Murchison", "Linesman", 79]],
"vegas-golden-knights-new-york-islanders-2026-12-18": [["Trevor Hanson", "Referee", 14], ["Riley Brace", "Referee", 49], ["Libor Suchanek", "Linesman", 60], ["Ryan Jackson", "Linesman", 84]],
"vegas-golden-knights-san-jose-sharks-2026-12-16": [["Wes McCauley", "Referee", 4], ["Eric Furlatt", "Referee", 27], ["Libor Suchanek", "Linesman", 60], ["Brandon Gawryletz", "Linesman", 64]],
"vegas-golden-knights-st-louis-blues-2026-12-31": [["Jean Hebert", "Referee", 15], ["Pierre Lambert", "Referee", 25], ["CJ Murray", "Linesman", 68], ["Jesse Marquis", "Linesman", 86]],
"washington-capitals-columbus-blue-jackets-2026-12-26": [["Jon McIsaac", "Referee", 2], ["Kelly Sutherland", "Referee", 11], ["Libor Suchanek", "Linesman", 60], ["Jeremy Faucher", "Linesman", 97]],
"washington-capitals-detroit-red-wings-2026-12-17": [["Tom Chmielewski", "Referee", 18], ["Carter Sandlak", "Referee", 29], ["Julien Fournier", "Linesman", 56], ["Shawn Oliver", "Linesman", 66]],
"washington-capitals-edmonton-oilers-2026-12-28": [["Francois St-Laurent", "Referee", 8], ["Alex Lepkowski", "Referee", 44], ["Kilian McNamara", "Linesman", 93], ["Dan Kelly", "Linesman", 98]],
"washington-capitals-st-louis-blues-2026-12-19": [["Chris Rooney", "Referee", 5], ["Justin Kea", "Referee", 36], ["James Tobias", "Linesman", 61], ["Matt MacPherson", "Linesman", 83]],
"winnipeg-jets-dallas-stars-2026-12-19": [["Pierre Lambert", "Referee", 25], ["Alex Lepkowski", "Referee", 44], ["Joe Mahon", "Linesman", 89], ["David Brisebois", "Linesman", 96]],
"winnipeg-jets-dallas-stars-2026-12-20": [["Corey Syvret", "Referee", 23], ["Pierre Lambert", "Referee", 25], ["Joe Mahon", "Linesman", 89], ["David Brisebois", "Linesman", 96]],
"winnipeg-jets-san-jose-sharks-2026-12-28": [["Garrett Rank", "Referee", 7], ["Justin Kea", "Referee", 36], ["Brandon Grillo", "Linesman", 75], ["Tyson Baker", "Linesman", 88]]
};
;
/* js/data/match-facts.js */
/* Written by tools/match_facts.py (what each field means is explained there) */
const MATCH_FACTS = {
"1-fc-union-berlin-tsg-hoffenheim-2026-12-20": {"goals": [["6", "away", "Adam Daghim", 14, null], ["14", "away", "Adam Hlozek", 10, null], ["43", "away", "Adam Daghim", 14, null], ["64", "away", "Vladimir Coufal", 34, null], ["79", "home", "Leopold Querfeld", 14, null], ["90", "away", "Valentin Lassig", 47, null]]},
"alaves-elche-2026-12-20": {"goals": [["59", "home", "Toni Martinez", 11, null], ["71", "home", "Lucas Boye", 15, null]]},
"anaheim-ducks-colorado-avalanche-2026-12-27": {"no": 618, "goals": [["1 02:55", "home", "Mikael Granlund", 64, 11], ["2 00:24", "away", "Nathan MacKinnon", 29, 13], ["2 01:17", "home", "Tristan Luneau", 67, 6], ["2 17:33", "away", "Brock Nelson", 11, 14], ["3 01:13", "home", "Leo Carlsson", 91, 12], ["3 16:19", "home", "Cutter Gauthier", 61, 32], ["3 19:34", "away", "Nathan MacKinnon", 29, 14]]},
"anaheim-ducks-new-jersey-devils-2027-01-01": {"no": 652, "goals": [["2 12:29", "away", "Timo Meier", 28, 17], ["3 08:04", "home", "Judd Caulfield", 28, 10], ["3 11:17", "home", "Tristan Luneau", 67, 7], ["3 19:27", "home", "Leo Carlsson", 91, 13]]},
"anaheim-ducks-toronto-maple-leafs-2026-12-29": {"no": 636, "goals": [["1 03:59", "away", "Easton Cowan", 53, 11], ["1 09:23", "home", "Jackson LaCombe", 2, 3], ["1 10:38", "away", "Easton Cowan", 53, 12], ["2 09:01", "away", "Brandon Duhaime", 24, 4], ["2 15:12", "home", "Judd Caulfield", 28, 9], ["2 16:11", "away", "Gavin McKenna", 92, 10], ["3 16:47", "away", "Nick Paul", 20, 5]]},
"anaheim-ducks-vancouver-canucks-2026-12-16": {"no": 549, "goals": [["1 05:43", "home", "Nikita Nesterenko", 13, 7], ["1 09:42", "away", "Luke Schenn", 2, 2], ["2 01:41", "home", "Beckett Sennecke", 45, 18], ["2 07:22", "away", "Brendan Gallagher", 7, 1], ["3 02:54", "home", "Cutter Gauthier", 61, 29], ["3 18:24", "home", "Alex Killorn", 17, 7]]},
"anaheim-ducks-vegas-golden-knights-2026-12-22": {"no": 600, "goals": [["1 08:11", "home", "Cutter Gauthier", 61, 30], ["1 15:54", "home", "Cutter Gauthier", 61, 31], ["1 16:54", "away", "Tomas Hertl", 48, 14], ["3 18:12", "home", "Leo Carlsson", 91, 11]]},
"arsenal-ipswich-2027-01-02": {"goals": [["54", "home", "Martin degaard", 8, null], ["83", "home", "Martin degaard", 8, null]]},
"arsenal-manchester-united-2026-12-20": {"goals": [["7", "home", "Christos Tzolis", 17, null], ["32", "home", "Piero Hincapie", 5, null], ["45'+4", "away", "Bruno Fernandes", 8, null], ["49", "home", "Kai Havertz", 29, null], ["52", "away", "Bruno Fernandes", 8, null]]},
"as-roma-frosinone-2027-01-02": {"goals": [["23", "away", "Antonio Raimondo", 9, null], ["48", "home", "Matias Soule", 18, null], ["52", "home", "Daniele Ghilardi", 87, null]]},
"aston-villa-crystal-palace-2026-12-05": {"goals": [["13", "away", "Jean-Philippe Mateta", 14, null], ["35", "away", "Yeremy Pino", 10, null], ["42", "away", "Jean-Philippe Mateta", 14, null], ["79", "home", "Alysson", 47, null], ["84", "home", "Brian Madjo", 39, null], ["90'+5", "home", "Ibrahim Mbaye", 19, null]]},
"aston-villa-everton-2026-12-02": {"goals": [["7", "away", "Jake O'Brien", 15, null], ["60", "home", "Joao Gomes", 35, null], ["75", "home", "Brian Madjo", 39, null]]},
"aston-villa-leeds-2026-12-26": {"goals": [["16", "home", "Nicolas Jackson", 11, null], ["28", "home", "Ilia Gruev (own goal)", 44, null]]},
"aston-villa-liverpool-2026-12-30": {"goals": [["21", "home", "Pau Torres", 14, null], ["26", "home", "John McGinn", 7, null], ["45'+8", "away", "Trey Nyoni", 42, null], ["62", "away", "Alexis Mac Allister", 10, null], ["71", "away", "Federico Chiesa", 14, null], ["87", "away", "Lewis Koumas", 67, null], ["89", "away", "Florian Wirtz", 7, null]]},
"atalanta-napoli-2026-12-20": {"goals": [["15", "away", "Rasmus Hjlund", 19, null], ["40", "home", "Franck Kessie", 19, null], ["45'+1", "away", "Scott McTominay", 8, null], ["65", "home", "Nikola Krstovic", 90, null]]},
"athletic-club-real-betis-2026-12-21": {"goals": [["10", "away", "Nelson Deossa", 18, null], ["49", "home", "Robert Navarro", 23, null], ["66", "home", "Nico Williams", 10, null]]},
"boston-bruins-edmonton-oilers-2026-12-30": {"no": 639, "goals": [["1 03:24", "away", "Evan Bouchard", 2, 16], ["1 08:05", "home", "Tanner Jeannot", 84, 3], ["1 08:59", "away", "Justin Brazeau", 15, 2], ["3 08:29", "away", "Colton Dach", 34, 8], ["3 17:23", "away", "Vasily Podkolzin", 92, 20]]},
"boston-bruins-florida-panthers-2026-12-15": {"no": 536, "goals": [["1 02:02", "away", "Sam Reinhart", 13, 15], ["1 10:20", "home", "Matthew Poitras", 51, 7], ["1 18:58", "away", "Sandis Vilmanis", 95, 5], ["3 01:16", "away", "Brady Tkachuk", 8, 17], ["3 06:44", "home", "Charlie McAvoy", 73, 3], ["3 13:48", "home", "Jonathan Aspirot", 45, 1], ["4 04:57", "home", "JJ Peterka", 10, 10]]},
"boston-bruins-new-jersey-devils-2026-12-12": {"no": 514, "goals": [["1 02:56", "away", "Marc McLaughlin", 21, 1], ["1 07:19", "home", "Charlie McAvoy", 73, 2], ["1 18:46", "away", "Timo Meier", 28, 13], ["2 04:59", "away", "Jack Hughes", 86, 16], ["2 05:35", "away", "Luke Hughes", 43, 13], ["2 12:46", "home", "Casey Mittelstadt", 11, 12], ["2 16:41", "away", "Timo Meier", 28, 14], ["3 03:34", "home", "Morgan Geekie", 39, 11]]},
"boston-bruins-new-york-islanders-2026-12-26": {"no": 602, "goals": [["1 01:35", "home", "Pavel Zacha", 18, 9], ["1 11:30", "away", "Simon Holmstrom", 92, 13], ["1 13:17", "home", "James Hagens", 44, 9], ["2 08:27", "home", "Pavel Zacha", 18, 10], ["3 03:07", "home", "Fraser Minten", 93, 12], ["3 16:27", "away", "Adam Pelech", 3, 3], ["3 16:49", "home", "Jonathan Aspirot", 45, 3]]},
"boston-bruins-philadelphia-flyers-2026-12-20": {"no": 576, "goals": [["1 07:57", "away", "Noah Cates", 27, 6], ["1 12:36", "away", "Noah Cates", 27, 7], ["1 16:44", "home", "Charlie McAvoy", 73, 4], ["2 14:37", "away", "Christian Dvorak", 22, 8], ["3 15:54", "away", "Michael Bunting", 58, 3]]},
"boston-bruins-st-louis-blues-2026-12-17": {"no": 551, "goals": [["1 02:56", "away", "Jake Neighbours", 63, 9], ["1 04:11", "away", "Mason McTavish", 83, 11], ["1 08:20", "away", "Alexey Toropchenko", 13, 1], ["2 04:22", "home", "Marat Khusnutdinov", 92, 6], ["2 10:30", "away", "Ross Johnston", 49, 1], ["2 12:28", "away", "Mason McTavish", 83, 12], ["2 16:47", "home", "Morgan Geekie", 39, 12], ["3 14:44", "home", "Sean Kuraly", 52, 2]]},
"bournemouth-aston-villa-2027-01-02": {"goals": [["17", "home", "Rayan", 37, null], ["59", "away", "John McGinn", 7, null]]},
"bournemouth-brighton-2026-12-02": {"goals": []},
"bournemouth-coventry-2026-12-19": {"goals": [["45'+1", "home", "Antonio Silva", 14, null], ["89", "away", "Tatsuhiro Sakamoto", 7, null]]},
"bournemouth-hull-2026-12-05": {"goals": [["29", "away", "Lucas Gourna-Douath", 29, null], ["67", "away", "Mohamed Belloumi", 10, null]]},
"brentford-arsenal-2026-12-02": {"goals": [["29", "away", "Eberechi Eze", 10, null], ["88", "home", "Dango Ouattara", 11, null]]},
"brentford-crystal-palace-2027-01-02": {"goals": [["7", "away", "Dario Osorio", 24, null], ["31", "home", "Igor Thiago", 9, null], ["38", "away", "Yeremy Pino", 10, null], ["58", "home", "Vitaly Janelt", 27, null], ["67", "home", "Jaidon Anthony", 19, null], ["78", "home", "Igor Thiago", 9, null], ["87", "away", "Dwight McNeil", 11, null], ["90'+9", "away", "Axel Disasi", 5, null]]},
"brentford-newcastle-2026-12-19": {"goals": [["4", "home", "Dango Ouattara", 11, null], ["34", "away", "Harvey Barnes", 11, null], ["47", "away", "Joelinton", 7, null], ["51", "away", "Harvey Barnes", 11, null], ["57", "away", "Matias Fernandez-Pardo", 20, null]]},
"brest-marseille-2027-01-02": {"goals": [["65", "home", "Ludovic Ajorque", 19, null], ["77", "home", "Ludovic Ajorque", 19, null], ["79", "away", "Amine Gouiri", 9, null]]},
"brighton-ipswich-2026-12-20": {"goals": [["36", "home", "Diego Gomez", 25, null], ["59", "home", "Diego Gomez", 25, null], ["68", "home", "Pascal Gross", 13, null], ["82", "home", "Yankuba Minteh", 11, null]]},
"brighton-manchester-united-2027-01-02": {"goals": [["9", "home", "Maxim De Cuyper", 29, null], ["47", "away", "Pascal Struijk (own goal)", 4, null], ["49", "home", "Jack Hinshelwood", 8, null], ["51", "away", "Bryan Mbeumo", 19, null], ["69", "home", "Diego Gomez", 25, null], ["82", "home", "Pascal Gross", 13, null]]},
"buffalo-sabres-anaheim-ducks-2026-12-12": {"no": 518, "goals": [["1 12:54", "home", "Peyton Krebs", 19, 2], ["1 14:14", "away", "Cutter Gauthier", 61, 27], ["3 03:21", "away", "Ryan Poehling", 25, 5], ["3 05:53", "home", "Tage Thompson", 72, 19], ["4 00:48", "home", "Owen Power", 25, 5]]},
"buffalo-sabres-calgary-flames-2026-12-15": {"no": 537, "goals": [["1 07:08", "home", "Jason Zucker", 17, 3], ["2 16:51", "home", "Josh Norris", 9, 9], ["3 09:23", "away", "Yegor Sharangovich", 17, 8], ["3 13:36", "home", "Jason Zucker", 17, 4], ["3 16:04", "away", "Joel Farabee", 86, 12], ["3 19:56", "away", "Aydar Suniev", 61, 5], ["4 03:04", "home", "Tage Thompson", 72, 20]]},
"buffalo-sabres-detroit-red-wings-2026-12-28": {"no": 620, "goals": [["2 09:04", "home", "Tage Thompson", 72, 24], ["2 16:25", "away", "Lucas Raymond", 23, 15], ["2 17:17", "away", "Marco Kasper", 92, 4], ["2 18:11", "away", "Emmitt Finnie", 58, 13], ["3 09:34", "away", "Lucas Raymond", 23, 16], ["3 13:53", "home", "Zach Benson", 6, 14], ["3 18:02", "away", "Andrew Copp", 18, 9], ["3 19:14", "away", "Marco Kasper", 92, 5]]},
"buffalo-sabres-los-angeles-kings-2026-12-20": {"no": 579, "goals": [["1 03:43", "home", "Josh Doan", 91, 6], ["1 08:17", "away", "Mats Zuccarello", 36, 6], ["2 12:45", "home", "Rasmus Dahlin", 26, 9], ["3 05:17", "home", "Zach Benson", 6, 11], ["3 05:34", "away", "Kevin Fiala", 22, 4], ["3 18:55", "home", "Zach Benson", 6, 12], ["3 19:44", "home", "Josh Doan", 91, 7]]},
"buffalo-sabres-montreal-canadiens-2026-12-18": {"no": 559, "goals": [["2 01:08", "away", "Nick Suzuki", 14, 13], ["2 04:24", "away", "Cole Caufield", 13, 14], ["2 17:40", "home", "Jack Quinn", 22, 18], ["3 08:01", "away", "Oliver Kapanen", 91, 7], ["3 10:29", "home", "Zach Metsa", 73, 1], ["3 19:00", "home", "Tage Thompson", 72, 21], ["4 00:13", "home", "Zach Benson", 6, 10]]},
"buffalo-sabres-new-jersey-devils-2026-12-26": {"no": 603, "goals": [["1 15:19", "home", "Tage Thompson", 72, 22], ["1 15:30", "home", "Josh Doan", 91, 9], ["2 05:19", "away", "Arseny Gritsyuk", 81, 16], ["3 02:57", "home", "Josh Doan", 91, 10], ["3 12:41", "home", "Beck Malenstyn", 29, 3], ["3 14:53", "home", "Tage Thompson", 72, 23]]},
"cagliari-genoa-2027-01-02": {"goals": [["24", "away", "Djibril Sow", 97, null], ["28", "home", "Alessandro Sugamele", 35, null], ["47", "home", "Alessandro Sugamele", 35, null]]},
"calgary-flames-san-jose-sharks-2026-12-29": {"no": 632, "goals": [["1 01:12", "home", "Simon Nemec", 71, 5], ["1 13:31", "home", "Jonathan Castagna", 38, 5], ["2 06:57", "home", "Matt Coronato", 27, 9], ["2 08:40", "home", "Matvei Gridin", 92, 9], ["2 10:16", "away", "Will Smith", 2, 19], ["2 17:42", "home", "Matt Coronato", 27, 10]]},
"calgary-flames-vancouver-canucks-2026-12-26": {"no": 609, "goals": [["2 11:19", "away", "Brock Boeser", 6, 10], ["2 16:22", "home", "Simon Nemec", 71, 4], ["3 13:35", "home", "Jake Middleton", 55, 5]]},
"calgary-flames-winnipeg-jets-2026-12-31": {"no": 648, "goals": [["1 00:49", "home", "Yegor Sharangovich", 17, 9], ["1 02:55", "home", "Mikael Backlund", 11, 6], ["2 02:19", "home", "Martin Pospisil", 76, 8], ["3 02:13", "away", "Morgan Barron", 36, 13], ["3 11:52", "home", "Mikael Backlund", 11, 7], ["3 16:31", "away", "Mark Scheifele", 55, 14], ["3 18:07", "home", "Yegor Sharangovich", 17, 10]]},
"carolina-hurricanes-boston-bruins-2026-12-13": {"no": 527, "goals": [["1 01:45", "home", "Jordan Staal", 11, 2], ["1 15:49", "away", "Marat Khusnutdinov", 92, 5], ["2 06:03", "home", "William Carrier", 28, 3], ["2 18:17", "home", "Jackson Blake", 53, 12], ["3 11:13", "home", "Logan Stankoven", 22, 12]]},
"carolina-hurricanes-nashville-predators-2027-01-02": {"no": 659},
"carolina-hurricanes-new-york-islanders-2026-12-11": {"no": 512, "goals": [["1 01:31", "home", "Andrei Svechnikov", 37, 15], ["1 08:01", "away", "Bo Horvat", 14, 11], ["2 19:17", "away", "Ondrej Palat", 81, 5], ["3 01:28", "home", "Seth Jarvis", 24, 4], ["4 00:56", "home", "Sebastian Aho", 20, 17]]},
"carolina-hurricanes-pittsburgh-penguins-2026-12-26": {"no": 606, "goals": [["1 13:38", "away", "Elmer Soderblom", 25, 2], ["1 17:54", "home", "Nikolaj Ehlers", 27, 8], ["2 10:58", "home", "Andrei Svechnikov", 37, 16], ["2 12:59", "away", "Rutger McGroarty", 2, 6], ["2 16:38", "home", "Eric Robinson", 50, 6], ["3 07:16", "home", "Logan Stankoven", 22, 14], ["3 07:36", "home", "Jordan Martinook", 48, 8], ["3 12:38", "home", "Seth Jarvis", 24, 7], ["3 15:48", "home", "Shayne Gostisbehere", 4, 6], ["3 18:29", "home", "Jackson Blake", 53, 15]]},
"carolina-hurricanes-tampa-bay-lightning-2026-12-28": {"no": 623, "goals": [["1 06:02", "home", "Eric Robinson", 50, 7], ["1 13:14", "home", "Sebastian Aho", 20, 20], ["2 00:10", "home", "Taylor Hall", 71, 6], ["2 02:01", "home", "K'Andre Miller", 19, 3], ["2 04:33", "home", "Jalen Chatfield", 5, 4], ["2 16:08", "away", "Anthony Cirelli", 71, 9], ["3 02:02", "away", "Lucas Mercuri", 11, 2], ["3 19:13", "home", "Seth Jarvis", 24, 8]]},
"celta-vigo-atletico-madrid-2026-12-20": {"goals": [["45'+2", "away", "Marcos Llorente", 14, null], ["84", "away", "David Hancko", 17, null]]},
"chelsea-aston-villa-2026-12-21": {"goals": [["9", "away", "Alysson", 47, null], ["37", "away", "Alysson", 47, null]]},
"chelsea-crystal-palace-2026-12-02": {"goals": [["49", "away", "Jean-Philippe Mateta", 14, null], ["90'+4", "home", "Levi Colwill", 6, null], ["90'+6", "home", "Estevao", 41, null]]},
"chicago-blackhawks-boston-bruins-2027-01-01": {"no": 651, "goals": [["2 00:42", "home", "Patrick Kane", 88, 3], ["2 03:47", "away", "Marat Khusnutdinov", 92, 8], ["2 06:08", "home", "Oliver Moore", 11, 7], ["2 11:57", "home", "Oliver Moore", 11, 8], ["3 04:51", "away", "Frederic Brunet", 42, 2]]},
"chicago-blackhawks-ottawa-senators-2026-12-20": {"no": 577, "goals": [["1 05:18", "away", "Jordan Spence", 10, 2], ["1 07:14", "away", "Drake Batherson", 19, 14], ["2 18:15", "away", "Michael Amadio", 22, 13], ["3 05:39", "away", "Drake Batherson", 19, 15], ["3 07:57", "home", "Sam Rinzel", 6, 4], ["3 17:55", "home", "Oliver Moore", 11, 6], ["3 18:53", "away", "Tim Stutzle", 18, 20]]},
"chicago-blackhawks-philadelphia-flyers-2026-12-27": {"no": 612, "goals": [["3 06:12", "home", "Tyler Bertuzzi", 59, 9], ["3 16:45", "away", "Denver Barkey", 86, 9], ["3 17:21", "home", "Frank Nazar", 91, 14], ["3 19:12", "home", "Frank Nazar", 91, 15]]},
"chicago-blackhawks-utah-mammoth-2026-12-12": {"no": 522, "goals": [["1 06:10", "home", "Teuvo Teravainen", 86, 5], ["1 10:20", "away", "Dmitri Simashev", 26, 7], ["1 18:40", "away", "Lawson Crouse", 67, 6], ["2 07:45", "away", "Lawson Crouse", 67, 7], ["2 08:44", "away", "Kevin Stenlund", 82, 3], ["3 03:34", "away", "Dylan Guenther", 11, 9], ["3 07:44", "away", "Barrett Hayton", 27, 5], ["3 12:40", "away", "Vincent Trocheck", 16, 10]]},
"chicago-blackhawks-vegas-golden-knights-2026-12-29": {"no": 631, "goals": [["1 12:42", "home", "Ryan Donato", 8, 5], ["2 14:12", "away", "William Karlsson", 71, 15], ["2 18:36", "away", "Brayden McNabb", 3, 2], ["3 03:17", "home", "Ryan Donato", 8, 6], ["3 14:59", "away", "Mark Stone", 61, 16], ["3 15:53", "away", "Jonas Rondbjerg", 46, 1], ["3 17:11", "away", "Jonas Rondbjerg", 46, 2]]},
"colorado-avalanche-carolina-hurricanes-2026-12-18": {"no": 565, "goals": [["2 01:19", "home", "Devon Toews", 7, 12], ["2 10:34", "away", "Jordan Staal", 11, 3], ["2 16:13", "home", "T.J. Hughes", 13, 6], ["3 00:52", "away", "Sean Walker", 26, 8], ["3 03:15", "away", "Sebastian Aho", 20, 19], ["3 19:43", "home", "Cale Makar", 8, 8], ["4 04:47", "away", "Shayne Gostisbehere", 4, 5]]},
"colorado-avalanche-new-york-islanders-2026-12-16": {"no": 548, "goals": [["1 10:29", "away", "Matias Maccelli", 63, 4], ["1 16:19", "home", "Nicolas Roy", 10, 5], ["2 09:14", "home", "Nicolas Roy", 10, 6], ["2 13:47", "home", "Parker Kelly", 17, 7], ["3 02:30", "away", "Jean-Gabriel Pageau", 44, 3], ["3 10:01", "home", "Nicolas Roy", 10, 7], ["3 13:59", "away", "Matthew Kessel", 4, 1], ["3 19:28", "home", "Artturi Lehkonen", 62, 21]]},
"colorado-avalanche-seattle-kraken-2026-12-20": {"no": 584, "goals": [["1 10:16", "home", "Nathan MacKinnon", 29, 11], ["1 13:43", "away", "Matthew Wood", 71, 7], ["1 15:06", "away", "Brandon Montour", 62, 9], ["2 08:03", "home", "Zachary L'Heureux", 68, 1], ["2 10:42", "home", "Sam Malinski", 70, 1], ["3 00:23", "away", "Jared McCann", 19, 4], ["3 06:27", "away", "Matty Beniers", 10, 13], ["3 19:36", "home", "Nathan MacKinnon", 29, 12], ["4 02:03", "home", "Nazem Kadri", 91, 10]]},
"colorado-avalanche-st-louis-blues-2026-12-29": {"no": 633, "goals": [["1 13:16", "home", "Nicolas Roy", 10, 8], ["1 17:54", "away", "Mason McTavish", 83, 13], ["1 19:57", "home", "Nazem Kadri", 91, 11], ["2 05:16", "away", "Alexey Toropchenko", 13, 3], ["3 01:11", "home", "Nathan MacKinnon", 29, 15], ["3 07:58", "away", "Robert Thomas", 18, 9], ["3 13:42", "home", "Cale Makar", 8, 9], ["3 18:18", "home", "Martin Necas", 88, 13]]},
"colorado-avalanche-utah-mammoth-2026-12-14": {"no": 534, "goals": [["1 06:27", "away", "Dmitri Simashev", 26, 8], ["2 13:21", "away", "Dmitri Simashev", 26, 9], ["2 15:54", "home", "Devon Toews", 7, 11], ["3 14:10", "home", "Brock Nelson", 11, 13], ["4 01:39", "away", "Dylan Guenther", 11, 10]]},
"colorado-avalanche-washington-capitals-2026-12-12": {"no": 524, "goals": [["2 03:58", "away", "Ilya Protas", 62, 5], ["3 11:35", "away", "Tom Wilson", 43, 5]]},
"columbus-blue-jackets-boston-bruins-2027-01-02": {"no": 660},
"columbus-blue-jackets-carolina-hurricanes-2026-12-15": {"no": 541, "goals": [["1 03:11", "away", "Jackson Blake", 53, 13], ["1 07:02", "away", "Nikolaj Ehlers", 27, 7], ["1 08:31", "home", "Damon Severson", 78, 4], ["1 08:53", "away", "Jaccob Slavin", 74, 3], ["1 16:04", "away", "Logan Stankoven", 22, 13], ["1 17:57", "home", "Luca Del Bel Belluz", 93, 5], ["2 02:53", "away", "K'Andre Miller", 19, 2], ["2 11:53", "away", "Seth Jarvis", 24, 5], ["3 00:58", "away", "Sebastian Aho", 20, 18], ["3 19:03", "away", "Jackson Blake", 53, 14]]},
"columbus-blue-jackets-edmonton-oilers-2026-12-27": {"no": 613, "goals": [["1 00:26", "away", "Vasily Podkolzin", 92, 18], ["1 18:01", "home", "Matthew Knies", 89, 12], ["3 03:17", "away", "Vasily Podkolzin", 92, 19], ["3 03:51", "home", "Cole Sillinger", 4, 9], ["3 11:31", "away", "Owen Michaels", 43, 5], ["3 19:21", "home", "Matthew Knies", 89, 13], ["4 01:21", "away", "Connor McDavid", 97, 27]]},
"columbus-blue-jackets-los-angeles-kings-2026-12-19": {"no": 572, "goals": [["1 03:28", "away", "Alex Laferriere", 14, 12], ["1 10:03", "away", "Alex Laferriere", 14, 13], ["1 19:57", "home", "Denton Mateychuk", 5, 5], ["2 16:14", "away", "Alex Laferriere", 14, 14], ["3 01:46", "home", "Adam Fantilli", 19, 10], ["3 03:05", "away", "Alex Turcotte", 15, 3], ["3 03:46", "home", "Damon Severson", 78, 5], ["3 09:08", "home", "Charlie Coyle", 3, 10], ["3 13:01", "away", "Mikey Anderson", 44, 3], ["3 15:01", "home", "Cole Sillinger", 4, 7]]},
"columbus-blue-jackets-montreal-canadiens-2026-12-12": {"no": 515, "goals": [["1 05:37", "away", "Cole Caufield", 13, 13], ["1 09:06", "home", "Matthew Knies", 89, 9], ["1 11:01", "away", "Juraj Slafkovsky", 20, 6], ["3 04:50", "away", "Zachary Bolduc", 76, 8], ["3 09:22", "away", "Dylan Larkin", 89, 5], ["3 17:16", "away", "Phillip Danault", 24, 4], ["3 19:23", "home", "Isac Lundestrom", 21, 2]]},
"columbus-blue-jackets-montreal-canadiens-2026-12-22": {"no": 594, "goals": [["1 19:35", "away", "Dylan Larkin", 89, 8], ["2 01:04", "home", "Cole Sillinger", 4, 8], ["2 02:25", "away", "Jake Evans", 71, 5], ["2 08:39", "home", "Ivan Provorov", 9, 3], ["2 12:52", "home", "Matthew Knies", 89, 11], ["3 02:20", "away", "Zachary Bolduc", 76, 9], ["4 02:11", "home", "Charlie Coyle", 3, 11]]},
"columbus-blue-jackets-seattle-kraken-2026-12-17": {"no": 556, "goals": [["1 05:29", "home", "Luca Del Bel Belluz", 93, 6], ["1 15:11", "away", "Ryan Winterton", 26, 7], ["2 05:54", "away", "Ryan Winterton", 26, 8], ["2 09:07", "home", "Cole Sillinger", 4, 6], ["2 11:04", "home", "Zach Werenski", 8, 9], ["3 18:12", "away", "Kaapo Kakko", 84, 7], ["4 03:55", "home", "Matthew Knies", 89, 10]]},
"columbus-blue-jackets-washington-capitals-2026-12-31": {"no": 645, "goals": [["1 00:26", "away", "Pierre-Luc Dubois", 80, 11], ["1 04:38", "away", "Cole Hutson", 44, 15], ["1 10:13", "home", "Charlie Coyle", 3, 13], ["1 14:03", "home", "Charlie Coyle", 3, 14], ["2 02:18", "away", "Alex Ovechkin", 8, 4], ["2 03:47", "away", "Aliaksei Protas", 21, 8], ["2 06:41", "away", "Dylan Strome", 17, 9], ["2 12:45", "home", "Cole Sillinger", 4, 10], ["2 17:17", "away", "Aliaksei Protas", 21, 9], ["3 01:10", "away", "Alex Tuch", 89, 21], ["3 09:20", "away", "Dylan Strome", 17, 10]]},
"coventry-aston-villa-2026-12-13": {"goals": [["13", "away", "Nicolas Jackson", 11, null], ["18", "away", "Johan Manzambi", 44, null], ["49", "away", "Nicolas Jackson", 11, null], ["78", "away", "Alysson", 47, null], ["80", "away", "Alysson", 47, null], ["89", "away", "Nicolas Jackson", 11, null]]},
"coventry-brentford-2026-12-30": {"goals": [["5", "away", "Jaidon Anthony", 19, null], ["27", "home", "Jack Rudoni", 5, null], ["45", "away", "Igor Thiago", 9, null], ["87", "away", "Fabio Carvalho", 14, null]]},
"coventry-chelsea-2026-12-27": {"goals": [["7", "away", "Joao Pedro", 9, null], ["56", "away", "Joao Pedro", 9, null], ["62", "away", "Joao Pedro", 9, null], ["76", "home", "Ephron Mason-Clark", 10, null]]},
"coventry-ipswich-2026-12-01": {"goals": [["42", "home", "Brandon Thomas-Asante", 23, null], ["88", "home", "Brandon Thomas-Asante", 23, null]]},
"crystal-palace-arsenal-2026-12-27": {"goals": [["71", "away", "Kai Havertz", 29, null], ["80", "home", "Axel Disasi", 5, null]]},
"crystal-palace-bournemouth-2026-12-30": {"goals": [["72", "away", "David Brooks", 7, null], ["90'+2", "away", "Justin Kluivert", 19, null]]},
"dallas-stars-calgary-flames-2026-12-22": {"no": 597, "goals": [["1 07:47", "home", "Wyatt Johnston", 53, 17], ["1 14:36", "home", "Jason Robertson", 21, 19], ["2 09:51", "home", "Joel Kiviranta", 22, 4], ["2 13:59", "away", "Jake Middleton", 55, 4], ["2 19:07", "home", "Jamie Benn", 14, 9], ["3 02:12", "home", "Oskar Back", 10, 1], ["3 08:51", "away", "Matvei Gridin", 92, 8]]},
"dallas-stars-chicago-blackhawks-2027-01-02": {"no": 664},
"dallas-stars-new-york-rangers-2026-12-31": {"no": 649, "goals": [["1 03:15", "home", "Wyatt Johnston", 53, 22], ["1 06:43", "away", "Alexis Lafreniere", 13, 19], ["1 09:15", "away", "Tye Kartye", 24, 11], ["2 02:18", "away", "Gabe Perreault", 94, 9], ["2 06:04", "home", "Wyatt Johnston", 53, 23], ["2 15:18", "home", "Roope Hintz", 24, 11], ["2 18:47", "home", "Thomas Harley", 55, 4], ["3 00:36", "away", "Tye Kartye", 24, 12], ["3 03:11", "away", "Alexis Lafreniere", 13, 20]]},
"dallas-stars-st-louis-blues-2026-12-12": {"no": 523, "goals": [["1 04:48", "home", "Justin Hryckowian", 49, 4], ["1 05:55", "home", "Tyler Myers", 57, 1], ["1 09:38", "away", "Mason McTavish", 83, 10], ["2 05:29", "home", "Esa Lindell", 23, 1], ["2 11:16", "away", "Jake Neighbours", 63, 8], ["2 12:06", "away", "Dylan Holloway", 81, 10], ["2 13:51", "home", "Wyatt Johnston", 53, 12], ["3 06:18", "home", "Arttu Hyry", 25, 7], ["3 07:58", "home", "Mikko Rantanen", 96, 16], ["3 10:22", "home", "Jason Robertson", 21, 17], ["3 10:57", "away", "Jimmy Snuggerud", 21, 19], ["3 12:31", "home", "Wyatt Johnston", 53, 13]]},
"dallas-stars-washington-capitals-2026-12-15": {"no": 546, "goals": [["1 12:07", "home", "Mikko Rantanen", 96, 17], ["2 02:04", "away", "Aliaksei Protas", 21, 4], ["2 09:40", "away", "Alex Ovechkin", 8, 3], ["3 08:31", "away", "Cole Hutson", 44, 14]]},
"deportivo-real-madrid-2026-12-20": {"goals": [["20", "away", "Kylian Mbappe", 10, null], ["65", "away", "Kylian Mbappe", 10, null], ["78", "away", "Jude Bellingham", 5, null]]},
"detroit-red-wings-carolina-hurricanes-2026-12-31": {"no": 643, "goals": [["1 06:51", "away", "Jaccob Slavin", 74, 4], ["1 12:05", "away", "Logan Stankoven", 22, 15], ["1 13:24", "away", "Jordan Martinook", 48, 9], ["1 16:57", "home", "Moritz Seider", 53, 2], ["2 04:40", "home", "Anton Johansson", 42, 3], ["3 02:28", "home", "Keegan Kolesar", 55, 4], ["3 10:03", "away", "William Carrier", 28, 5], ["3 18:50", "away", "Sebastian Aho", 20, 21]]},
"detroit-red-wings-edmonton-oilers-2027-01-02": {"no": 655},
"detroit-red-wings-florida-panthers-2026-12-12": {"no": 521, "goals": [["1 00:32", "home", "Michael Brandsegg-Nygard", 28, 5], ["1 10:12", "away", "Sam Reinhart", 13, 14], ["2 10:45", "away", "Seth Jones", 3, 5], ["2 13:25", "away", "Anton Lundell", 15, 10], ["3 04:05", "away", "Gustav Forsling", 42, 3], ["3 04:20", "home", "Carter Mazur", 34, 2], ["3 08:16", "home", "Alex DeBrincat", 93, 11], ["3 18:11", "home", "Andrew Copp", 18, 7]]},
"detroit-red-wings-los-angeles-kings-2026-12-15": {"no": 538, "goals": [["2 06:41", "home", "Viktor Arvidsson", 33, 10], ["2 10:19", "home", "Emmitt Finnie", 58, 12], ["2 13:06", "home", "Justin Faulk", 72, 5]]},
"detroit-red-wings-new-york-rangers-2026-12-11": {"no": 510, "goals": [["1 03:10", "away", "Adam Fox", 23, 3], ["1 12:45", "away", "Will Cuylle", 50, 11], ["1 17:49", "away", "Vladislav Gavrikov", 44, 3], ["2 08:15", "away", "Mika Zibanejad", 93, 10], ["2 08:48", "home", "Lucas Raymond", 23, 12], ["2 09:34", "home", "J.T. Compher", 37, 6], ["2 13:35", "home", "Alex DeBrincat", 93, 10], ["3 19:21", "home", "Justin Faulk", 72, 4], ["4 01:25", "away", "Will Cuylle", 50, 12]]},
"detroit-red-wings-tampa-bay-lightning-2026-12-20": {"no": 578, "goals": [["2 09:41", "away", "Nikita Kucherov", 86, 13], ["2 11:42", "home", "Justin Faulk", 72, 6], ["2 16:37", "home", "Simon Edvinsson", 77, 1], ["3 13:46", "home", "J.T. Compher", 37, 8], ["3 18:13", "home", "Alex DeBrincat", 93, 13]]},
"detroit-red-wings-toronto-maple-leafs-2026-12-22": {"no": 595, "goals": [["1 00:35", "away", "Jack Roslovic", 96, 12], ["1 01:49", "home", "Kirby Dach", 17, 3], ["1 13:15", "home", "Albert Johansson", 20, 1], ["2 15:43", "home", "Marco Kasper", 92, 3], ["3 11:00", "home", "Andrew Copp", 18, 8], ["3 15:03", "away", "Auston Matthews", 34, 17], ["3 17:30", "away", "John Tavares", 91, 8], ["3 19:08", "home", "Alex DeBrincat", 93, 14], ["3 19:48", "home", "Lucas Raymond", 23, 14]]},
"edmonton-oilers-anaheim-ducks-2026-12-20": {"no": 583, "goals": [["2 09:52", "home", "Leon Draisaitl", 29, 32], ["2 14:10", "away", "Mikael Granlund", 64, 10], ["3 03:50", "home", "Connor McDavid", 97, 26], ["3 11:34", "home", "Kasperi Kapanen", 42, 8], ["3 19:18", "away", "Judd Caulfield", 28, 8]]},
"edmonton-oilers-dallas-stars-2026-12-17": {"no": 557, "goals": [["1 06:41", "home", "Leon Draisaitl", 29, 30], ["1 16:25", "home", "Owen Michaels", 43, 4], ["2 00:49", "home", "Leon Draisaitl", 29, 31], ["3 02:05", "home", "Connor McDavid", 97, 23], ["3 03:54", "away", "Jason Robertson", 21, 18], ["3 16:20", "home", "Connor McDavid", 97, 24]]},
"edmonton-oilers-utah-mammoth-2026-12-19": {"no": 569, "goals": [["1 08:25", "home", "Mathieu Joseph", 21, 7], ["2 17:16", "home", "Evan Bouchard", 2, 14], ["3 04:20", "away", "John Marino", 6, 3], ["3 12:36", "away", "John Marino", 6, 4], ["4 00:47", "home", "Connor McDavid", 97, 25]]},
"everton-liverpool-2026-11-29": {"goals": [["5", "away", "Dominik Szoboszlai", 8, null], ["25", "home", "Jeremie Frimpong (own goal)", 30, null]]},
"everton-manchester-city-2026-12-29": {"goals": []},
"everton-sunderland-2026-12-26": {"goals": [["41", "away", "Nilson Angulo", 10, null], ["70", "away", "Noah Sadiki", 27, null]]},
"feyenoord-rotterdam-fc-twente-2026-12-20": {"goals": [["9", "home", "Gjivai Zechiel", 8, null], ["55", "away", "Daouda Weidmann", 8, null], ["65", "away", "Daouda Weidmann", 8, null], ["71", "away", "Younes Taha", 10, null], ["77", "away", "Kristian Hlynsson", 14, null]]},
"fiorentina-bologna-2026-12-20": {"goals": [["12", "home", "Mateo Pellegrino", 32, null], ["51", "away", "Matteo Darmian", 36, null], ["66", "away", "Roberto Piccoli", 91, null], ["87", "away", "Jens Odgaard", 21, null]]},
"fiorentina-lazio-2027-01-02": {"goals": [["5", "home", "Mateo Pellegrino", 32, null], ["12", "home", "Wilfried Gnonto", 29, null], ["24", "away", "Davide Frattesi", 16, null], ["49", "home", "Mateo Pellegrino", 32, null], ["53", "home", "Mateo Pellegrino", 32, null], ["64", "home", "Cher Ndour", 27, null], ["84", "away", "Kenneth Taylor", 24, null]]},
"florida-panthers-buffalo-sabres-2026-12-30": {"no": 638, "goals": [["1 00:23", "home", "Uvis Balinskis", 26, 1], ["1 08:23", "away", "Jiri Kulich", 20, 7], ["1 09:23", "away", "Jason Polin", 41, 2], ["1 15:17", "away", "Zach Benson", 6, 15], ["2 04:44", "home", "Sam Reinhart", 13, 19], ["2 16:55", "home", "Matthew Tkachuk", 19, 11]]},
"florida-panthers-calgary-flames-2026-12-19": {"no": 568, "goals": [["1 04:18", "home", "Matthew Tkachuk", 19, 9], ["1 15:21", "home", "Carter Verhaeghe", 23, 14], ["1 17:13", "home", "Sam Reinhart", 13, 16], ["2 01:59", "away", "Matvei Gridin", 92, 7], ["2 13:17", "home", "Seth Jones", 3, 7]]},
"florida-panthers-montreal-canadiens-2027-01-02": {"no": 656},
"florida-panthers-nashville-predators-2026-12-28": {"no": 621, "goals": [["2 11:35", "away", "Roman Josi", 59, 9], ["2 16:11", "home", "Aleksander Barkov", 16, 5], ["3 01:17", "home", "Niko Mikkola", 77, 4], ["3 11:04", "away", "Jack Drury", 18, 5], ["4 02:44", "home", "Anton Lundell", 15, 11]]},
"florida-panthers-st-louis-blues-2026-12-21": {"no": 586, "goals": [["1 06:07", "away", "Pavel Buchnevich", 89, 8], ["1 08:13", "home", "Matthew Tkachuk", 19, 10], ["1 16:37", "home", "Gustav Forsling", 42, 4], ["1 18:05", "away", "Dylan Holloway", 81, 13], ["1 19:14", "away", "Jake Neighbours", 63, 10], ["2 08:09", "away", "Jimmy Snuggerud", 21, 21], ["2 13:13", "home", "Sam Reinhart", 13, 17], ["2 19:18", "home", "Aleksander Barkov", 16, 4], ["3 02:06", "home", "Carter Verhaeghe", 23, 15], ["3 05:01", "away", "Robert Thomas", 18, 8], ["3 15:52", "away", "Connor McMichael", 77, 5], ["3 17:56", "away", "Colton Parayko", 55, 5]]},
"florida-panthers-tampa-bay-lightning-2026-12-26": {"no": 601, "goals": [["1 18:18", "home", "Sam Reinhart", 13, 18], ["2 00:37", "home", "Brady Tkachuk", 8, 18], ["2 11:40", "home", "Carter Verhaeghe", 23, 16], ["2 17:52", "away", "John Carlson", 74, 9], ["3 05:41", "home", "Brad Marchand", 63, 3]]},
"forest-chelsea-2026-11-27": {"goals": [["5", "home", "Igor Jesus", 11, null], ["51", "home", "Morgan Gibbs-White", 10, null], ["54", "away", "Emmanuel Emegha", 22, null], ["72", "home", "Morgan Gibbs-White", 10, null], ["89", "away", "Emmanuel Emegha", 22, null]]},
"fulham-arsenal-2026-12-30": {"goals": [["12", "home", "Calvin Bassey", 3, null], ["20", "away", "Piero Hincapie", 5, null], ["41", "away", "Christos Tzolis", 17, null]]},
"fulham-brentford-2026-12-12": {"goals": [["5", "away", "Jaidon Anthony", 19, null], ["12", "away", "Keane Lewis-Potter", 23, null]]},
"fulham-brighton-2026-12-26": {"goals": [["6", "away", "Jack Hinshelwood", 8, null], ["50", "away", "Jack Hinshelwood", 8, null], ["57", "away", "Charalambos Kostoulas", 19, null], ["90", "away", "Yasin Ayari", 26, null]]},
"genoa-udinese-2026-12-20": {"goals": [["68", "away", "Oier Zarraga", 6, null], ["77", "away", "Idrissa Gueye", 7, null]]},
"getafe-levante-2026-12-20": {"goals": [["90'+1", "home", "Enes Unal", 19, null]]},
"go-ahead-eagles-ajax-amsterdam-2026-12-20": {"goals": []},
"hull-leeds-2026-12-29": {"goals": [["5", "away", "Dominic Calvert-Lewin", 9, null], ["37", "away", "James Justin", 24, null], ["40", "away", "Nico Elvedi", 30, null], ["80", "away", "Anton Stach", 18, null], ["87", "away", "Anton Stach", 18, null]]},
"hull-liverpool-2026-12-26": {"goals": [["45'+1", "away", "Alexis Mac Allister", 10, null], ["60", "home", "John Egan", 15, null]]},
"hull-nottingham-forest-2026-12-02": {"goals": [["43", "away", "Ryan Yates", 22, null], ["45'+10", "home", "Oliver McBurnie", 9, null]]},
"hull-tottenham-2026-12-14": {"goals": [["10", "home", "Antonin Kinsky (own goal)", 31, null], ["21", "home", "Oliver McBurnie", 9, null]]},
"ipswich-aston-villa-2026-11-28": {"goals": [["16", "away", "Alysson", 47, null], ["18", "home", "Emersonn", 19, null], ["26", "away", "Joao Gomes", 35, null], ["56", "home", "Leif Davis", 3, null]]},
"ipswich-brentford-2026-12-26": {"goals": []},
"ipswich-chelsea-2026-12-30": {"goals": [["37", "away", "Moises Caicedo", 25, null], ["50", "away", "Moises Caicedo", 25, null], ["78", "away", "Morgan Rogers", 17, null], ["83", "away", "Joao Pedro", 9, null]]},
"ipswich-newcastle-2026-12-12": {"goals": [["1", "away", "Matias Fernandez-Pardo", 20, null], ["7", "away", "Matias Fernandez-Pardo", 20, null], ["9", "away", "Dara O'Shea (own goal)", 26, null]]},
"leeds-coventry-2026-11-28": {"goals": [["40", "home", "Dominic Calvert-Lewin", 9, null], ["45", "home", "Sean Longstaff", 8, null], ["66", "home", "Sean Longstaff", 8, null]]},
"leeds-everton-2027-01-01": {"goals": [["9", "home", "Noah Okafor", 19, null], ["24", "home", "Sean Longstaff", 8, null], ["45", "home", "Dominic Calvert-Lewin", 9, null], ["80", "away", "Charly Alcaraz", 24, null]]},
"leeds-fulham-2026-12-19": {"goals": [["78", "home", "Dominic Calvert-Lewin", 9, null], ["86", "home", "Daniel James", 7, null], ["90'+2", "home", "Dominic Calvert-Lewin", 9, null]]},
"leeds-ipswich-2026-12-05": {"goals": [["4", "home", "Dominic Calvert-Lewin", 9, null], ["68", "away", "Florentino", 12, null], ["90'+1", "home", "Dominic Calvert-Lewin", 9, null]]},
"levante-valencia-2027-01-02": {"goals": []},
"liverpool-coventry-2027-01-02": {"goals": [["42", "away", "Victor Torp", 29, null], ["69", "home", "Trey Nyoni", 42, null], ["90'+1", "home", "Alexis Mac Allister", 10, null]]},
"liverpool-leeds-2026-12-12": {"goals": []},
"liverpool-sunderland-2026-12-02": {"goals": [["9", "home", "Florian Wirtz", 7, null], ["33", "away", "Wilson Isidor", 18, null], ["90'+5", "home", "Bradley Barcola", 29, null]]},
"liverpool-tottenham-2026-12-19": {"goals": [["37", "home", "Cody Gakpo", 18, null], ["55", "away", "James Maddison", 10, null], ["83", "home", "Cody Gakpo", 18, null]]},
"los-angeles-kings-new-jersey-devils-2027-01-02": {"no": 665},
"los-angeles-kings-toronto-maple-leafs-2026-12-30": {"no": 641, "goals": [["1 12:20", "away", "Jack Roslovic", 96, 13], ["1 18:30", "away", "John Tavares", 91, 9], ["2 14:50", "home", "Alex Laferriere", 14, 16], ["3 04:23", "home", "Alex Laferriere", 14, 17], ["3 14:11", "home", "Joel Armia", 40, 6]]},
"los-angeles-kings-utah-mammoth-2026-12-26": {"no": 610, "goals": [["1 19:04", "home", "Kevin Fiala", 22, 5], ["2 15:56", "home", "Kevin Fiala", 22, 6], ["3 07:54", "home", "Adrian Kempe", 9, 14], ["3 16:28", "home", "Adrian Kempe", 9, 15]]},
"los-angeles-kings-vancouver-canucks-2026-12-12": {"no": 525, "goals": [["1 05:28", "away", "Drew O'Connor", 18, 5], ["2 00:42", "home", "Alex Laferriere", 14, 11], ["2 06:28", "away", "Elias Pettersson", 25, 4], ["2 16:59", "home", "Adrian Kempe", 9, 9], ["3 14:22", "away", "Marco Rossi", 23, 8]]},
"man-city-chelsea-2026-12-12": {"goals": [["20", "away", "Levi Colwill", 6, null], ["52", "home", "Erling Haaland", 9, null], ["62", "home", "Iliman Ndiaye", 7, null], ["74", "away", "Morgan Rogers", 17, null], ["78", "away", "Cole Palmer", 10, null], ["84", "home", "Levi Colwill (own goal)", 6, null]]},
"man-city-leeds-2026-12-02": {"goals": [["28", "home", "Enzo Fernandez", 17, null], ["40", "home", "Erling Haaland", 9, null]]},
"man-utd-brentford-2026-11-28": {"goals": [["19", "away", "Callum Wilson", 13, null], ["32", "away", "Callum Wilson", 13, null], ["82", "away", "Kristoffer Ajer", 20, null], ["90'+1", "away", "Kevin Schade", 7, null]]},
"manchester-city-hull-2026-12-19": {"goals": [["42", "home", "Erling Haaland", 9, null], ["76", "home", "Erling Haaland", 9, null], ["86", "away", "Ilyas Ansah", 28, null]]},
"manchester-united-nottingham-forest-2026-12-27": {"goals": [["47", "home", "Youri Tielemans", 18, null], ["51", "home", "Marcus Rashford", 9, null]]},
"manchester-united-sunderland-2026-12-30": {"goals": [["2", "home", "Marcus Rashford", 9, null], ["67", "home", "Bruno Fernandes", 8, null]]},
"minnesota-wild-anaheim-ducks-2026-12-18": {"no": 564, "goals": [["1 09:16", "away", "Leo Carlsson", 91, 10], ["1 16:36", "home", "Ryan Hartman", 38, 7], ["1 19:22", "away", "Nico Myatovic", 48, 1], ["2 10:32", "home", "Matt Boldy", 12, 17], ["3 02:56", "home", "Joel Eriksson Ek", 14, 14]]},
"minnesota-wild-los-angeles-kings-2026-12-22": {"no": 598, "goals": [["1 04:21", "away", "Adrian Kempe", 9, 11], ["1 07:19", "home", "Quinn Hughes", 43, 9], ["1 09:12", "away", "Andre Lee", 47, 5], ["1 13:00", "away", "Joel Armia", 40, 5], ["1 13:20", "home", "Marcus Foligno", 17, 2], ["1 17:14", "away", "Alex Laferriere", 14, 15], ["1 17:24", "home", "Zach Bogosian", 24, 3], ["2 00:34", "away", "Adrian Kempe", 9, 12], ["2 06:11", "away", "Quinton Byfield", 55, 10], ["2 14:51", "away", "Corey Perry", 90, 3], ["2 19:15", "away", "Artemi Panarin", 10, 14], ["3 03:34", "away", "Adrian Kempe", 9, 13]]},
"minnesota-wild-montreal-canadiens-2026-12-19": {"no": 573, "goals": [["1 05:24", "away", "Cole Caufield", 13, 15], ["1 13:06", "away", "Nick Suzuki", 14, 14], ["2 16:40", "home", "Kirill Kaprizov", 97, 22], ["3 05:11", "home", "Bobby Brink", 10, 8], ["3 06:33", "away", "Alex Newhook", 15, 8], ["3 08:25", "home", "Kirill Kaprizov", 97, 23], ["4 00:36", "away", "Dylan Larkin", 89, 7]]},
"minnesota-wild-st-louis-blues-2027-01-02": {"no": 661},
"minnesota-wild-toronto-maple-leafs-2026-12-15": {"no": 544, "goals": [["1 01:23", "home", "Ryan Hartman", 38, 5], ["1 09:05", "away", "John Tavares", 91, 7], ["1 17:20", "away", "Easton Cowan", 53, 10], ["3 18:33", "home", "Ryan Hartman", 38, 6], ["4 04:18", "home", "Blake Coleman", 20, 14]]},
"minnesota-wild-vegas-golden-knights-2026-12-28": {"no": 619, "goals": [["1 12:53", "home", "Marcus Foligno", 17, 3], ["2 07:05", "home", "Rieger Lorenz", 61, 1], ["2 13:29", "away", "Mark Stone", 61, 15], ["2 18:04", "home", "Maxim Shabanov", 49, 13], ["3 06:55", "away", "William Karlsson", 71, 14], ["3 16:20", "away", "Braeden Bowman", 42, 7], ["4 00:32", "home", "Matt Boldy", 12, 19]]},
"minnesota-wild-winnipeg-jets-2026-12-12": {"no": 517, "goals": [["1 02:36", "away", "Mark Scheifele", 55, 13], ["1 11:44", "home", "Maxim Shabanov", 49, 12], ["1 12:23", "home", "Joel Eriksson Ek", 14, 13], ["3 14:48", "home", "Michael McCarron", 47, 7]]},
"minnesota-wild-winnipeg-jets-2026-12-26": {"no": 608, "goals": [["1 02:23", "away", "Noah Gregor", 73, 1], ["1 03:43", "away", "Dawson Mercer", 19, 7], ["2 15:30", "home", "Quinn Hughes", 43, 10], ["2 19:44", "home", "Matt Boldy", 12, 18], ["3 15:41", "away", "Morgan Barron", 36, 12]]},
"montreal-canadiens-columbus-blue-jackets-2026-12-29": {"no": 626, "goals": [["1 17:13", "away", "Kent Johnson", 91, 14], ["1 18:44", "away", "Charlie Coyle", 3, 12], ["2 00:55", "home", "Cole Caufield", 13, 16], ["2 08:57", "away", "Ivan Provorov", 9, 4], ["3 13:21", "home", "Alexandre Carrier", 45, 2], ["3 15:11", "away", "Jack Williams", 92, 1], ["3 18:12", "home", "Lane Hutson", 48, 7]]},
"montreal-canadiens-dallas-stars-2026-12-27": {"no": 615, "goals": [["1 05:28", "away", "Wyatt Johnston", 53, 18], ["1 07:23", "home", "Mike Matheson", 8, 2], ["2 09:16", "away", "Wyatt Johnston", 53, 19], ["3 06:02", "home", "Josh Anderson", 17, 9], ["4 04:51", "home", "Zachary Bolduc", 76, 11]]},
"montreal-canadiens-edmonton-oilers-2026-12-14": {"no": 533, "goals": [["1 10:42", "home", "Noah Dobson", 53, 2], ["1 12:43", "away", "Connor McDavid", 97, 22], ["1 14:26", "home", "Dylan Larkin", 89, 6], ["1 16:43", "home", "Juraj Slafkovsky", 20, 7], ["2 08:18", "home", "Oliver Kapanen", 91, 6]]},
"montreal-canadiens-toronto-maple-leafs-2026-12-26": {"no": 604, "goals": [["1 08:06", "home", "Oliver Kapanen", 91, 8], ["1 08:38", "away", "Brandon Duhaime", 24, 3], ["2 13:36", "home", "Nick Suzuki", 14, 15], ["3 18:00", "away", "Auston Matthews", 34, 18], ["4 02:44", "home", "Zachary Bolduc", 76, 10]]},
"nashville-predators-detroit-red-wings-2026-12-26": {"no": 607, "goals": [["3 10:38", "home", "Mavrik Bourque", 22, 5], ["3 11:31", "away", "Albert Johansson", 20, 2], ["3 12:26", "home", "Filip Forsberg", 9, 14], ["3 18:52", "home", "Ross Colton", 79, 10]]},
"nashville-predators-florida-panthers-2027-01-01": {"no": 650, "goals": [["1 03:27", "home", "Vitali Pinchuk", 51, 2], ["1 03:44", "away", "Carter Verhaeghe", 23, 17], ["1 05:01", "home", "Nils Hoglander", 21, 8], ["1 12:10", "away", "Anton Lundell", 15, 12], ["1 19:53", "home", "Alexander Kerfoot", 14, 6], ["3 02:59", "away", "Matthew Tkachuk", 19, 12]]},
"nashville-predators-seattle-kraken-2026-12-15": {"no": 543, "goals": [["1 01:08", "home", "Ryan O'Reilly", 90, 12], ["1 02:30", "away", "Adam Larsson", 6, 1], ["1 14:51", "away", "Vince Dunn", 29, 8], ["2 01:20", "away", "Jordan Eberle", 7, 11], ["2 13:48", "away", "Jordan Eberle", 7, 12], ["2 16:21", "home", "Jonathan Marchessault", 81, 10], ["3 06:35", "away", "Bobby McMann", 74, 5], ["3 07:16", "away", "Matthew Wood", 71, 6], ["3 09:50", "away", "Matty Beniers", 10, 10], ["3 14:24", "away", "Matty Beniers", 10, 11]]},
"nashville-predators-winnipeg-jets-2026-12-22": {"no": 596, "goals": [["1 03:55", "away", "Kyle Connor", 81, 27], ["2 18:32", "away", "Morgan Barron", 36, 11], ["2 19:31", "home", "Ryan O'Reilly", 90, 13], ["3 03:35", "home", "Nino Niederreiter", 28, 1]]},
"nec-nijmegen-ado-den-haag-2026-12-20": {"goals": [["18", "home", "Dusan Tadic", 10, null], ["73", "home", "Jamiro Monteiro", 35, null], ["76", "home", "Bryan Linssen", 30, null]]},
"new-jersey-devils-boston-bruins-2026-12-19": {"no": 567, "goals": [["1 04:24", "away", "JJ Peterka", 10, 11], ["1 09:20", "home", "Arseny Gritsyuk", 81, 15], ["1 12:35", "home", "Nico Hischier", 13, 19], ["2 07:24", "home", "Anthony Mantha", 39, 6], ["2 16:42", "home", "Luke Hughes", 43, 14], ["3 16:39", "away", "Jonathan Aspirot", 45, 2], ["3 19:51", "home", "Jack Hughes", 86, 17]]},
"new-jersey-devils-boston-bruins-2026-12-27": {"no": 616, "goals": [["1 03:50", "away", "Fraser Minten", 93, 13], ["1 16:14", "home", "Dougie Hamilton", 7, 3], ["2 06:38", "away", "Marat Khusnutdinov", 92, 7], ["2 11:27", "away", "Matthew Poitras", 51, 8], ["2 19:31", "away", "David Pastrnak", 88, 12]]},
"new-jersey-devils-nashville-predators-2026-12-20": {"no": 581, "goals": [["1 04:10", "home", "Timo Meier", 28, 15], ["2 07:23", "away", "Adam Wilsby", 2, 3], ["2 11:06", "home", "Timo Meier", 28, 16], ["3 09:17", "away", "Nils Hoglander", 21, 7], ["3 12:09", "away", "Shane Wright", 15, 6]]},
"new-jersey-devils-new-york-rangers-2026-12-15": {"no": 539, "goals": [["1 05:11", "home", "Declan Chisholm", 47, 4], ["1 06:12", "home", "Arseny Gritsyuk", 81, 14], ["3 04:26", "away", "Alexis Lafreniere", 13, 12], ["3 12:14", "away", "Tye Kartye", 24, 10], ["3 19:47", "away", "Mika Zibanejad", 93, 11]]},
"new-jersey-devils-toronto-maple-leafs-2026-12-17": {"no": 553, "goals": [["1 03:22", "home", "Nico Hischier", 13, 18], ["2 08:57", "home", "Connor Brown", 16, 14], ["3 19:56", "away", "Kirill Marchenko", 86, 7]]},
"new-york-islanders-boston-bruins-2026-12-22": {"no": 591, "goals": [["1 00:54", "home", "Matthew Schaefer", 48, 12], ["1 02:32", "home", "Matthew Schaefer", 48, 13], ["2 00:07", "away", "JJ Peterka", 10, 12], ["2 13:14", "home", "Kyle MacLean", 32, 1], ["2 15:44", "home", "Quinn Finley", 12, 3], ["3 06:13", "away", "Pavel Zacha", 18, 8], ["3 16:52", "home", "Simon Holmstrom", 92, 12]]},
"new-york-islanders-new-york-rangers-2026-12-20": {"no": 582, "goals": [["1 04:11", "away", "Gabe Perreault", 94, 8], ["2 03:53", "away", "Alexis Lafreniere", 13, 15], ["2 06:06", "home", "Matthew Schaefer", 48, 10], ["2 09:24", "home", "Quinn Finley", 12, 2], ["3 00:36", "home", "Jean-Gabriel Pageau", 44, 4], ["3 18:15", "away", "Alexis Lafreniere", 13, 16], ["4 01:47", "home", "Matthew Schaefer", 48, 11]]},
"new-york-islanders-ottawa-senators-2026-12-27": {"no": 617, "goals": [["1 06:35", "away", "Andre Burakovsky", 95, 3], ["2 01:25", "home", "Quinn Finley", 12, 4], ["2 08:57", "home", "Kyle MacLean", 32, 2]]},
"new-york-islanders-washington-capitals-2026-12-30": {"no": 637, "goals": [["2 04:03", "home", "Emil Heineman", 51, 6], ["2 13:13", "home", "Jean-Gabriel Pageau", 44, 5], ["2 15:49", "away", "Pierre-Luc Dubois", 80, 9], ["3 09:45", "away", "Alex Tuch", 89, 20], ["3 12:18", "away", "Pierre-Luc Dubois", 80, 10], ["3 18:19", "away", "Aliaksei Protas", 21, 7]]},
"new-york-rangers-columbus-blue-jackets-2026-12-13": {"no": 528, "goals": [["1 04:36", "away", "Luca Del Bel Belluz", 93, 4], ["2 17:13", "home", "Will Cuylle", 50, 13], ["3 13:18", "home", "Vladimir Tarasenko", 91, 1]]},
"new-york-rangers-detroit-red-wings-2026-12-29": {"no": 629, "goals": [["1 01:27", "home", "Vladimir Tarasenko", 91, 3], ["1 04:39", "home", "Vladislav Gavrikov", 44, 4], ["1 09:37", "away", "Ben Chiarot", 8, 2], ["1 16:03", "home", "Pavel Dorofeyev", 16, 9], ["2 06:13", "home", "Alexis Lafreniere", 13, 18], ["2 06:32", "away", "Nate Danielson", 29, 1], ["2 07:21", "home", "Vladimir Tarasenko", 91, 4], ["2 08:07", "away", "Alex DeBrincat", 93, 15], ["3 17:46", "away", "Justin Faulk", 72, 7]]},
"new-york-rangers-nashville-predators-2026-12-18": {"no": 561, "goals": [["2 06:02", "away", "Adam Wilsby", 2, 2], ["2 11:16", "home", "Mika Zibanejad", 93, 12], ["2 18:10", "away", "Filip Forsberg", 9, 13], ["3 00:27", "away", "Jack Drury", 18, 4], ["3 10:05", "away", "Mavrik Bourque", 22, 4], ["3 17:10", "away", "Steven Stamkos", 91, 19]]},
"new-york-rangers-new-jersey-devils-2026-12-22": {"no": 592, "goals": [["2 04:41", "home", "Vladimir Tarasenko", 91, 2], ["2 10:28", "home", "Pavel Dorofeyev", 16, 7], ["2 10:58", "away", "Jack Hughes", 86, 18], ["2 15:19", "home", "Mika Zibanejad", 93, 13], ["3 06:42", "away", "Anton Silaev", 52, 1]]},
"newcastle-man-utd-2026-12-02": {"goals": [["30", "home", "Harvey Barnes", 11, null], ["85", "home", "Harvey Barnes", 11, null], ["88", "away", "Luke Shaw", 23, null]]},
"newcastle-manchester-city-2026-12-26": {"goals": [["17", "away", "Erling Haaland", 9, null], ["41", "home", "Jacob Murphy", 23, null], ["44", "away", "Jeremy Doku", 11, null]]},
"newcastle-nottingham-forest-2026-12-30": {"goals": [["10", "home", "Harvey Barnes", 11, null], ["20", "home", "Harvey Barnes", 11, null], ["49", "away", "Liam Delap", 19, null], ["62", "away", "Morgan Gibbs-White", 10, null]]},
"nottingham-forest-everton-2026-12-20": {"goals": [["42", "home", "Dan Ndoye", 14, null], ["60", "home", "Liam Delap", 19, null], ["75", "away", "Harrison Armstrong", 45, null]]},
"nottingham-forest-fulham-2027-01-02": {"goals": [["73", "home", "Neco Williams", 3, null]]},
"ottawa-senators-buffalo-sabres-2026-12-14": {"no": 531, "goals": [["1 06:31", "home", "Claude Giroux", 28, 7], ["1 06:46", "home", "Tim Stutzle", 18, 18], ["2 03:22", "away", "Rasmus Dahlin", 26, 8], ["2 15:46", "home", "Tim Stutzle", 18, 19], ["2 18:34", "away", "Zach Benson", 6, 9], ["3 13:02", "away", "Jack Quinn", 22, 17], ["4 02:02", "away", "Konsta Helenius", 94, 4]]},
"ottawa-senators-chicago-blackhawks-2026-12-18": {"no": 560, "goals": [["1 15:56", "away", "Tyler Bertuzzi", 59, 8], ["3 01:30", "away", "Oliver Moore", 11, 4], ["3 11:33", "away", "Artyom Levshunov", 55, 2], ["3 12:43", "home", "Andre Burakovsky", 95, 2], ["3 17:16", "away", "Oliver Moore", 11, 5], ["3 19:59", "away", "Teuvo Teravainen", 86, 6]]},
"ottawa-senators-dallas-stars-2026-12-29": {"no": 627, "goals": [["1 02:25", "home", "Shane Pinto", 12, 15], ["1 04:43", "home", "Andre Burakovsky", 95, 4], ["1 07:50", "home", "Tim Stutzle", 18, 21], ["1 11:36", "away", "Wyatt Johnston", 53, 20], ["1 13:34", "home", "Claude Giroux", 28, 8], ["3 05:56", "away", "Wyatt Johnston", 53, 21], ["3 08:37", "home", "Hayden Hodgson", 42, 2]]},
"ottawa-senators-edmonton-oilers-2026-12-12": {"no": 520, "goals": [["4 01:07", "away", "Ryan Nugent-Hopkins", 93, 5]]},
"ottawa-senators-pittsburgh-penguins-2026-12-31": {"no": 642, "goals": [["1 12:13", "home", "Claude Giroux", 28, 9], ["1 16:06", "home", "Drake Batherson", 19, 16], ["1 18:16", "home", "Claude Giroux", 28, 10], ["2 01:51", "home", "Shane Pinto", 12, 16], ["2 14:59", "home", "Fabian Zetterlund", 20, 4], ["3 02:23", "away", "Spencer Stastney", 24, 2], ["3 09:24", "away", "Sidney Crosby", 87, 14], ["3 17:53", "away", "Elmer Soderblom", 25, 3], ["3 19:01", "home", "Michael Amadio", 22, 14]]},
"philadelphia-flyers-calgary-flames-2026-12-11": {"no": 511, "goals": [["1 05:00", "home", "Owen Tippett", 74, 6], ["1 09:19", "home", "Tyson Foerster", 71, 7], ["2 14:45", "home", "Tyson Foerster", 71, 8], ["3 07:25", "home", "Tyson Foerster", 71, 9]]},
"philadelphia-flyers-columbus-blue-jackets-2026-12-21": {"no": 587, "goals": [["1 03:53", "home", "Christian Dvorak", 22, 9], ["2 06:09", "home", "Cole Knuble", 54, 7], ["2 08:33", "away", "Adam Fantilli", 19, 11], ["2 18:12", "home", "Travis Konecny", 11, 8], ["3 08:38", "away", "Kent Johnson", 91, 11], ["3 19:23", "away", "Sean Monahan", 23, 2], ["4 02:18", "away", "Adam Fantilli", 19, 12]]},
"philadelphia-flyers-detroit-red-wings-2026-12-18": {"no": 562, "goals": [["1 01:57", "away", "J.T. Compher", 37, 7], ["1 17:14", "home", "Christian Dvorak", 22, 7], ["2 03:22", "home", "Denver Barkey", 86, 7], ["2 11:52", "home", "Denver Barkey", 86, 8], ["2 14:58", "away", "Keegan Kolesar", 55, 3], ["3 00:25", "home", "Tyson Foerster", 71, 10], ["3 15:55", "home", "Trevor Zegras", 46, 7]]},
"philadelphia-flyers-florida-panthers-2026-12-14": {"no": 532, "goals": [["1 15:24", "home", "Matvei Michkov", 39, 15], ["2 03:19", "home", "Trevor Zegras", 46, 6], ["2 09:28", "home", "Owen Tippett", 74, 7], ["2 10:21", "away", "Lars Eller", 20, 5], ["3 07:51", "away", "Sam Bennett", 9, 14], ["3 10:04", "away", "Seth Jones", 3, 6]]},
"philadelphia-flyers-new-york-rangers-2026-12-16": {"no": 547, "goals": [["1 02:22", "home", "Matvei Michkov", 39, 16], ["1 19:49", "home", "Sean Couturier", 14, 3], ["2 02:19", "home", "Denver Barkey", 86, 6], ["3 11:23", "away", "Alexis Lafreniere", 13, 13], ["3 13:06", "away", "Alexis Lafreniere", 13, 14], ["3 19:43", "home", "Christian Dvorak", 22, 6]]},
"pittsburgh-penguins-buffalo-sabres-2026-12-22": {"no": 593, "goals": [["1 01:29", "home", "Rutger McGroarty", 2, 5], ["1 05:24", "away", "Olen Zellweger", 8, 4], ["2 03:02", "away", "Jason Polin", 41, 1], ["2 04:31", "home", "Elmer Soderblom", 25, 1], ["2 14:39", "home", "Nick Blankenburg", 77, 2], ["2 19:50", "away", "Josh Doan", 91, 8], ["3 12:59", "away", "Zach Benson", 6, 13]]},
"pittsburgh-penguins-carolina-hurricanes-2026-12-29": {"no": 630, "goals": [["1 04:55", "home", "Ville Koivunen", 41, 4], ["1 08:02", "away", "Alexander Nikishin", 21, 4], ["1 12:47", "away", "William Carrier", 28, 4], ["1 13:58", "away", "Seth Jarvis", 24, 9], ["1 15:11", "home", "Sidney Crosby", 87, 12], ["1 19:34", "away", "K'Andre Miller", 19, 4], ["2 01:23", "home", "Tommy Novak", 18, 14], ["2 10:04", "home", "Sidney Crosby", 87, 13], ["3 07:35", "away", "Taylor Hall", 71, 7], ["3 14:47", "away", "Andrei Svechnikov", 37, 17], ["3 16:28", "away", "Seth Jarvis", 24, 10]]},
"pittsburgh-penguins-los-angeles-kings-2026-12-17": {"no": 554, "goals": [["1 05:04", "home", "Atley Calvert", 84, 3], ["1 12:08", "away", "Adrian Kempe", 9, 10], ["1 14:13", "home", "Sidney Crosby", 87, 11], ["3 12:59", "away", "Kevin Fiala", 22, 3], ["4 04:45", "away", "Erik Haula", 56, 6]]},
"pittsburgh-penguins-minnesota-wild-2027-01-01": {"no": 654, "goals": [["1 07:48", "home", "Atley Calvert", 84, 4], ["1 11:22", "away", "Jared Spurgeon", 46, 3], ["1 14:21", "home", "Elmer Soderblom", 25, 4], ["2 16:28", "away", "Bobby Brink", 10, 9], ["2 19:23", "away", "Quinn Hughes", 43, 11], ["3 02:26", "away", "Danila Yurov", 22, 10], ["3 16:32", "away", "Quinn Hughes", 43, 12]]},
"pittsburgh-penguins-seattle-kraken-2026-12-18": {"no": 563, "goals": [["1 02:41", "home", "Hendrix Lapierre", 22, 6], ["1 11:03", "away", "Jordan Eberle", 7, 13], ["1 14:00", "home", "Tommy Novak", 18, 13], ["2 07:23", "away", "Jordan Eberle", 7, 14], ["2 16:46", "away", "Matty Beniers", 10, 12], ["2 18:36", "home", "Rutger McGroarty", 2, 4], ["3 02:57", "away", "Jacob Melanson", 63, 3], ["3 05:07", "home", "Erik Karlsson", 65, 5], ["4 01:52", "home", "Erik Karlsson", 65, 6]]},
"pittsburgh-penguins-tampa-bay-lightning-2026-12-15": {"no": 540, "goals": [["1 09:41", "home", "Samuel Girard", 49, 5], ["1 17:02", "home", "Bryan Rust", 17, 4], ["2 08:42", "away", "Charle-Edouard D'Astous", 51, 5], ["2 11:28", "home", "Rickard Rakell", 67, 11], ["2 17:26", "home", "Ben Kindel", 81, 7], ["3 00:52", "home", "Erik Karlsson", 65, 4], ["3 01:30", "away", "Gage Goncalves", 93, 4], ["3 16:31", "home", "Tommy Novak", 18, 12]]},
"psv-eindhoven-pec-zwolle-2026-12-20": {"goals": [["52", "home", "Ricardo Pepi", 9, null]]},
"rayo-vallecano-atletico-madrid-2027-01-02": {"goals": [["21", "away", "Julian Alvarez", 19, null], ["45", "home", "Alvaro Garcia", 18, null], ["68", "away", "Giuliano Simeone", 20, null]]},
"rayo-vallecano-malaga-2026-12-20": {"goals": [["3", "away", "Adrian Nino", 21, null], ["23", "home", "Alfonso Herrero (own goal)", 1, null], ["50", "home", "Adria Pedrosa", 17, null], ["52", "home", "Jorge de Frutos", 19, null], ["82", "away", "Adrian Nino", 21, null]]},
"real-sociedad-osasuna-2027-01-02": {"goals": [["11", "away", "Raul Moro", 18, null], ["59", "home", "Jon Martin", 6, null]]},
"san-jose-sharks-los-angeles-kings-2026-12-11": {"no": 513, "goals": [["1 03:49", "home", "Sam Dickinson", 6, 2], ["1 11:06", "away", "Alex Laferriere", 14, 10], ["2 07:57", "home", "Will Smith", 2, 12], ["2 08:08", "away", "Artemi Panarin", 10, 13], ["2 19:09", "home", "Michael Misa", 77, 7], ["3 11:00", "home", "Jacob Trouba", 65, 3], ["3 18:08", "home", "Ivar Stenberg", 41, 13]]},
"san-jose-sharks-philadelphia-flyers-2027-01-01": {"no": 653, "goals": [["1 12:43", "away", "Noah Cates", 27, 8], ["2 12:12", "away", "Tyson Foerster", 71, 11], ["3 04:38", "home", "Kiefer Sherwood", 44, 8]]},
"san-jose-sharks-toronto-maple-leafs-2027-01-02": {"no": 663},
"san-jose-sharks-vancouver-canucks-2026-12-14": {"no": 535, "goals": [["1 01:50", "home", "Luca Cagnoni", 42, 2], ["1 15:20", "away", "Luke Schenn", 2, 1], ["1 19:13", "home", "Will Smith", 2, 13], ["2 03:57", "home", "Ivar Stenberg", 41, 14], ["3 04:23", "home", "Will Smith", 2, 14], ["3 17:09", "away", "Elias Pettersson", 40, 7], ["3 19:20", "home", "Kiefer Sherwood", 44, 4]]},
"san-jose-sharks-vegas-golden-knights-2026-12-26": {"no": 611, "goals": [["1 00:32", "away", "William Karlsson", 71, 13], ["1 17:55", "away", "Jack Eichel", 9, 14], ["2 01:42", "home", "Jacob Trouba", 65, 5], ["2 08:00", "home", "Will Smith", 2, 17], ["2 10:28", "away", "Shea Theodore", 27, 6], ["3 13:07", "home", "Tyler Toffoli", 73, 11]]},
"sc-cambuur-fc-groningen-2026-12-20": {"goals": [["51", "home", "Sami Bouhoudane", 7, null], ["59", "away", "Tika De Jonge", 8, null], ["81", "away", "Thom Van Bergen", 26, null]]},
"sc-freiburg-vfb-stuttgart-2026-12-20": {"goals": [["16", "home", "Yuito Suzuki", 14, null], ["48", "away", "Maximilian Mittelstadt", 7, null], ["90'+4", "home", "Keisuke Goto", 42, null]]},
"schalke-04-borussia-monchengladbach-2026-12-20": {"goals": [["30", "home", "Hwang Hee-Chan", 7, null], ["50", "away", "Tim Kleindienst", 11, null], ["90'+4", "home", "Mert Can Ayhan", 43, null]]},
"seattle-kraken-nashville-predators-2026-12-12": {"no": 526, "goals": [["1 02:53", "home", "Matthew Wood", 71, 5], ["1 06:46", "away", "Mavrik Bourque", 22, 3], ["1 14:58", "home", "Bobby McMann", 74, 4], ["3 16:38", "away", "Shane Wright", 15, 5], ["4 01:10", "away", "Alexander Kerfoot", 14, 4]]},
"seattle-kraken-new-york-islanders-2027-01-02": {"no": 668},
"seattle-kraken-philadelphia-flyers-2026-12-29": {"no": 635, "goals": [["2 10:28", "home", "Jordan Eberle", 7, 16], ["2 17:32", "home", "Jared McCann", 19, 5], ["3 16:52", "away", "Christian Dvorak", 22, 10], ["3 19:12", "home", "Kaapo Kakko", 84, 8]]},
"seattle-kraken-san-jose-sharks-2026-12-22": {"no": 599, "goals": [["1 07:12", "home", "Chandler Stephenson", 9, 4], ["1 08:24", "away", "Jacob Trouba", 65, 4], ["2 04:28", "home", "Jordan Eberle", 7, 15], ["2 07:58", "away", "Macklin Celebrini", 71, 16], ["2 18:45", "away", "Kiefer Sherwood", 44, 6], ["3 16:57", "away", "Will Smith", 2, 16], ["3 19:30", "away", "Kiefer Sherwood", 44, 7]]},
"st-louis-blues-new-york-rangers-2026-12-27": {"no": 614, "goals": [["1 10:08", "away", "Scott Morrow", 60, 2], ["1 14:57", "away", "Pavel Dorofeyev", 16, 8], ["2 04:04", "home", "Aleksanteri Kaskimaki", 41, 4], ["2 10:52", "away", "Alexis Lafreniere", 13, 17], ["3 08:56", "home", "Pius Suter", 22, 9], ["3 19:50", "away", "J.T. Miller", 10, 10]]},
"st-louis-blues-tampa-bay-lightning-2026-12-13": {"no": 530, "goals": [["1 00:58", "away", "Jake Guentzel", 59, 16], ["1 02:25", "home", "Jimmy Snuggerud", 21, 20], ["1 08:17", "home", "Dylan Holloway", 81, 11], ["2 01:03", "away", "Brayden Point", 21, 6], ["2 01:53", "away", "John Carlson", 74, 8], ["2 07:24", "away", "Jakob Pelletier", 22, 1], ["2 19:59", "away", "Gage Goncalves", 93, 3], ["3 04:07", "away", "Brayden Point", 21, 7], ["3 09:57", "away", "Ryan McDonagh", 27, 3]]},
"st-louis-blues-winnipeg-jets-2026-12-15": {"no": 542, "goals": [["2 08:14", "away", "Alex Iafallo", 9, 6], ["2 13:15", "home", "Jonatan Berggren", 29, 6]]},
"sunderland-crystal-palace-2026-12-20": {"goals": [["18", "away", "Dario Osorio", 24, null], ["45'+3", "away", "Dario Osorio", 24, null], ["54", "home", "Nordi Mukiele", 20, null], ["90'+5", "home", "Kevin Danso", 4, null]]},
"sunderland-hull-2027-01-02": {"goals": [["50", "away", "Semi Ajayi", 6, null]]},
"tampa-bay-lightning-buffalo-sabres-2027-01-02": {"no": 657},
"tampa-bay-lightning-calgary-flames-2026-12-17": {"no": 552, "goals": [["1 17:52", "home", "Jake Guentzel", 59, 17], ["2 03:29", "away", "Mikael Backlund", 11, 5], ["2 08:17", "away", "Martin Pospisil", 76, 7], ["2 18:46", "away", "Joel Farabee", 86, 13], ["3 11:53", "home", "Sam O'Reilly", 23, 4], ["3 19:04", "home", "Anthony Cirelli", 71, 8], ["4 03:38", "home", "Zemgus Girgensons", 28, 2]]},
"tampa-bay-lightning-montreal-canadiens-2026-12-31": {"no": 644, "goals": [["1 15:58", "home", "Jake Guentzel", 59, 20], ["1 17:59", "away", "David Reinbacher", 64, 1], ["2 00:41", "away", "Lane Hutson", 48, 8], ["2 18:51", "away", "Josh Anderson", 17, 10], ["3 02:26", "away", "Cole Caufield", 13, 17]]},
"tampa-bay-lightning-nashville-predators-2026-12-29": {"no": 628, "goals": [["1 01:50", "home", "Lucas Mercuri", 11, 3], ["1 02:30", "away", "Alexander Kerfoot", 14, 5], ["1 15:27", "home", "Lucas Mercuri", 11, 4], ["2 05:24", "home", "Scott Sabourin", 49, 2], ["2 06:15", "home", "Brayden Point", 21, 8], ["2 10:57", "away", "Jayden Struble", 3, 6], ["3 17:00", "away", "Steven Stamkos", 91, 20], ["3 19:58", "away", "Filip Forsberg", 9, 15]]},
"tampa-bay-lightning-pittsburgh-penguins-2026-12-12": {"no": 516, "goals": [["2 14:23", "away", "Sidney Crosby", 87, 10], ["3 10:18", "home", "Jeffrey Viel", 25, 1]]},
"tampa-bay-lightning-st-louis-blues-2026-12-22": {"no": 590, "goals": [["1 07:04", "away", "Pius Suter", 22, 8], ["3 19:09", "home", "Jake Guentzel", 59, 19]]},
"torino-cagliari-2026-12-20": {"goals": [["31", "home", "Rolando Mandragora", 8, null]]},
"torino-venezia-2027-01-02": {"goals": [["7", "home", "Cesare Casadei", 22, null], ["29", "away", "Enrique Perez", 71, null], ["86", "home", "Che Adams", 19, null]]},
"toronto-maple-leafs-anaheim-ducks-2026-12-13": {"no": 529, "goals": [["1 19:11", "home", "Auston Matthews", 34, 16], ["1 19:34", "away", "Leo Carlsson", 91, 8], ["2 00:35", "away", "Judd Caulfield", 28, 7], ["2 18:26", "away", "Cutter Gauthier", 61, 28], ["3 07:43", "home", "Gavin McKenna", 92, 9], ["3 09:35", "home", "Jack Roslovic", 96, 11], ["3 13:51", "away", "Leo Carlsson", 91, 9]]},
"toronto-maple-leafs-tampa-bay-lightning-2026-12-19": {"no": 570, "goals": [["1 14:07", "away", "Victor Hedman", 77, 5], ["1 18:53", "away", "Jake Guentzel", 59, 18], ["2 08:10", "home", "Darren Raddysh", 43, 3], ["2 18:32", "away", "Nikita Kucherov", 86, 11], ["3 17:12", "away", "Victor Hedman", 77, 6], ["3 17:57", "away", "Nikita Kucherov", 86, 12]]},
"toronto-maple-leafs-vegas-golden-knights-2026-12-12": {"no": 519, "goals": [["2 00:29", "home", "Colton Sissons", 15, 5], ["2 06:46", "home", "William Nylander", 88, 12], ["2 16:14", "away", "Nic Dowd", 26, 2], ["2 17:28", "away", "Mark Stone", 61, 13], ["3 06:58", "home", "Morgan Rielly", 44, 3], ["3 18:56", "away", "Rasmus Andersson", 4, 4], ["4 03:51", "home", "John Tavares", 91, 6]]},
"toronto-maple-leafs-washington-capitals-2026-12-21": {"no": 585, "goals": [["2 07:31", "away", "Ryan Leonard", 9, 14], ["2 11:37", "away", "Justin Sourdif", 34, 5], ["3 14:01", "away", "Ilya Protas", 62, 6]]},
"tottenham-bournemouth-2026-12-26": {"goals": [["12", "home", "James Maddison", 10, null]]},
"tottenham-brighton-2026-12-29": {"goals": [["4", "home", "Omar Marmoush", 22, null], ["33", "away", "Charalambos Kostoulas", 19, null]]},
"utah-mammoth-carolina-hurricanes-2026-12-17": {"no": 558, "goals": [["2 05:25", "home", "Logan Cooley", 92, 18]]},
"utah-mammoth-colorado-avalanche-2026-12-31": {"no": 647, "goals": [["2 04:07", "away", "Gabriel Landeskog", 92, 11], ["3 14:55", "home", "MacKenzie Weegar", 52, 3], ["3 19:16", "home", "Vincent Trocheck", 16, 11]]},
"utah-mammoth-new-jersey-devils-2026-12-29": {"no": 634, "goals": [["1 11:37", "away", "Nico Hischier", 13, 20], ["1 18:22", "home", "Logan Cooley", 92, 19], ["2 04:39", "away", "Luke Evangelista", 77, 9], ["3 08:07", "home", "Nick Schmaltz", 8, 12], ["3 10:21", "home", "Yegor Borikov", 65, 2], ["3 12:58", "home", "Anders Lee", 72, 8], ["3 16:49", "home", "Dylan Guenther", 11, 12]]},
"utah-mammoth-new-york-islanders-2026-12-15": {"no": 545, "goals": [["1 01:24", "away", "Brayden Schenn", 10, 8], ["2 02:25", "home", "Anders Lee", 72, 7], ["2 16:50", "home", "Nick Schmaltz", 8, 11], ["3 08:56", "away", "Bo Horvat", 14, 12], ["4 03:05", "away", "Bo Horvat", 14, 13]]},
"utah-mammoth-vancouver-canucks-2027-01-02": {"no": 666},
"vancouver-canucks-los-angeles-kings-2026-12-28": {"no": 625, "goals": [["1 02:55", "away", "Artemi Panarin", 10, 15], ["1 07:32", "home", "Liam Ohgren", 92, 10], ["1 16:59", "home", "Drew O'Connor", 18, 6], ["3 03:19", "away", "Adrian Kempe", 9, 16], ["3 11:11", "away", "Drew Doughty", 8, 2]]},
"vancouver-canucks-san-jose-sharks-2026-12-19": {"no": 575, "goals": [["1 09:59", "away", "Ivar Stenberg", 41, 15], ["2 06:01", "home", "Brendan Gallagher", 7, 2], ["2 19:03", "away", "Cam Lund", 46, 1]]},
"vancouver-canucks-seattle-kraken-2026-12-30": {"no": 640, "goals": [["1 00:08", "home", "Drew O'Connor", 18, 7], ["1 06:17", "home", "Brendan Gallagher", 7, 3], ["2 15:47", "away", "Matthew Wood", 71, 8], ["3 17:02", "home", "Liam Ohgren", 92, 11]]},
"vancouver-canucks-utah-mammoth-2026-12-21": {"no": 588, "goals": [["1 07:52", "home", "Jacob Quillan", 62, 1], ["2 05:46", "home", "Brock Boeser", 6, 9], ["2 18:52", "home", "Linus Karlsson", 94, 7], ["3 04:25", "home", "Jonathan Lekkerimaki", 88, 11], ["3 06:05", "away", "Dylan Guenther", 11, 11], ["3 17:51", "home", "Marco Rossi", 23, 9]]},
"vegas-golden-knights-carolina-hurricanes-2026-12-21": {"no": 589, "goals": [["1 02:06", "home", "Mitch Marner", 93, 8], ["1 07:59", "home", "Mark Stone", 61, 14], ["1 09:53", "home", "Braeden Bowman", 42, 6], ["3 11:06", "away", "Seth Jarvis", 24, 6], ["3 19:47", "home", "Mitch Marner", 93, 9]]},
"vegas-golden-knights-colorado-avalanche-2027-01-02": {"no": 667},
"vegas-golden-knights-new-york-islanders-2026-12-18": {"no": 566, "goals": [["1 11:03", "away", "Emil Heineman", 51, 5], ["3 00:22", "home", "Tomas Hertl", 48, 13], ["3 10:51", "away", "Quinn Finley", 12, 1], ["3 14:19", "home", "Mitch Marner", 93, 7], ["4 02:41", "away", "Mathew Barzal", 13, 4]]},
"vegas-golden-knights-san-jose-sharks-2026-12-16": {"no": 550, "goals": [["1 02:08", "home", "Jeremy Lauzon", 5, 3], ["1 07:13", "away", "Will Smith", 2, 15], ["1 10:25", "home", "Trevor Connelly", 24, 11], ["2 02:56", "away", "Kiefer Sherwood", 44, 5], ["2 10:01", "home", "Shea Theodore", 27, 5], ["3 00:18", "away", "Tyler Toffoli", 73, 10]]},
"vegas-golden-knights-st-louis-blues-2026-12-31": {"no": 646, "goals": [["1 01:06", "home", "Mitch Marner", 93, 10], ["1 11:49", "away", "Connor McMichael", 77, 6], ["1 17:17", "home", "Braeden Bowman", 42, 8], ["2 04:09", "away", "Philip Broberg", 6, 9], ["2 12:39", "away", "Dylan Holloway", 81, 14], ["3 16:52", "away", "Aleksanteri Kaskimaki", 41, 5]]},
"venezia-monza-2026-12-20": {"goals": [["21", "home", "Akor Adams", 45, null], ["28", "away", "Ebenezer Akinsanmiro", 14, null], ["63", "away", "Gustavo Varela", 9, null]]},
"washington-capitals-columbus-blue-jackets-2026-12-26": {"no": 605, "goals": [["1 01:41", "home", "Alex Tuch", 89, 17], ["1 02:39", "away", "Damon Severson", 78, 6], ["1 06:28", "away", "Kent Johnson", 91, 12], ["1 11:23", "away", "Luca Del Bel Belluz", 93, 7], ["2 06:04", "home", "Rasmus Sandin", 38, 1], ["2 08:59", "home", "Alex Tuch", 89, 18], ["2 12:17", "home", "Alex Tuch", 89, 19], ["2 14:53", "home", "Aliaksei Protas", 21, 5], ["3 13:09", "away", "Kent Johnson", 91, 13], ["3 18:26", "home", "Rasmus Sandin", 38, 2]]},
"washington-capitals-detroit-red-wings-2026-12-17": {"no": 555, "goals": [["1 01:18", "away", "Alex DeBrincat", 93, 12], ["1 03:25", "away", "Lucas Raymond", 23, 13], ["2 07:26", "home", "Jordan Kyrou", 25, 6], ["3 07:03", "away", "Michael Brandsegg-Nygard", 28, 6], ["3 16:21", "away", "Marco Kasper", 92, 2]]},
"washington-capitals-edmonton-oilers-2026-12-28": {"no": 622, "goals": [["1 00:37", "away", "Connor McDavid", 97, 28], ["1 03:35", "home", "Ilya Protas", 62, 7], ["1 08:02", "away", "Evan Bouchard", 2, 15], ["1 16:41", "home", "Anthony Beauvillier", 72, 4], ["3 01:15", "home", "Jakob Chychrun", 6, 4], ["3 19:23", "home", "Aliaksei Protas", 21, 6]]},
"washington-capitals-ottawa-senators-2027-01-02": {"no": 658},
"washington-capitals-st-louis-blues-2026-12-19": {"no": 571, "goals": [["2 02:29", "away", "Connor McMichael", 77, 4], ["2 06:59", "home", "Dylan Strome", 17, 8], ["3 00:49", "away", "Robert Thomas", 18, 7], ["3 13:08", "home", "Ryan Leonard", 9, 13], ["3 16:50", "away", "Dylan Holloway", 81, 12], ["3 18:24", "away", "Aleksanteri Kaskimaki", 41, 3], ["3 18:58", "away", "Alexey Toropchenko", 13, 2]]},
"winnipeg-jets-calgary-flames-2027-01-02": {"no": 662},
"winnipeg-jets-dallas-stars-2026-12-19": {"no": 574, "goals": [["1 06:04", "away", "Wyatt Johnston", 53, 14], ["1 12:17", "home", "Morgan Barron", 36, 10], ["2 09:20", "home", "Kyle Connor", 81, 26], ["2 10:11", "home", "Alex Iafallo", 9, 7], ["3 06:41", "away", "Wyatt Johnston", 53, 15], ["3 18:26", "home", "Gabriel Vilardi", 13, 8]]},
"winnipeg-jets-dallas-stars-2026-12-20": {"no": 580, "goals": [["1 09:54", "away", "Jamie Benn", 14, 7], ["1 14:15", "away", "Sam Steel", 18, 2], ["2 13:25", "away", "Colin Blackwell", 15, 1], ["2 17:31", "home", "Cole Perfetti", 91, 12], ["3 04:46", "away", "Jamie Benn", 14, 8], ["3 05:47", "home", "Viggo Bjorck", 61, 3], ["3 18:08", "away", "Wyatt Johnston", 53, 16], ["3 19:09", "home", "Adam Lowry", 17, 8]]},
"winnipeg-jets-san-jose-sharks-2026-12-28": {"no": 624, "goals": [["1 01:56", "away", "Mason Marchment", 27, 10], ["1 07:09", "away", "Will Smith", 2, 18], ["1 08:33", "away", "Dmitry Orlov", 9, 4], ["2 05:31", "away", "Macklin Celebrini", 71, 17], ["2 05:56", "away", "Tyler Toffoli", 73, 12]]}
};
const CLUB_PEOPLE = {
"Anaheim Ducks": {"captain": ["Mikael Granlund", "2026-10-02"], "gm": ["Pat Verbeek", "2022-02-03"], "retired": [[8, "Teemu Selanne"], [9, "Paul Kariya"], [27, "Scott Niedermayer"]]},
"Boston Bruins": {"captain": ["David Pastrnak", "2026-09-29"], "gm": ["Don Sweeney", "2015-05-20"], "retired": [[2, "Eddie Shore"], [3, "Lionel Hitchman"], [4, "Bobby Orr"], [5, "Dit Clapper"], [7, "Phil Esposito"], [8, "Cam Neely"], [9, "Johnny Bucyk"], [15, "Milt Schmidt"], [16, "Rick Middleton"], [22, "Willie O’Ree"], [24, "Terry O’Reilly"], [33, "Zdeno Chara"], [37, "Patrice Bergeron"], [77, "Ray Bourque"]]},
"Buffalo Sabres": {"captain": ["Rasmus Dahlin", "2024-12-20"], "gm": ["Jarmo Kekalainen", "2025-12-15"], "retired": [[2, "Tim Horton"], [7, "Rick Martin"], [11, "Gilbert Perreault"], [14, "Rene Robert"], [16, "Pat LaFontaine"], [18, "Danny Gare"], [30, "Ryan Miller"], [39, "Dominik Hasek"]]},
"Calgary Flames": {"captain": ["Mikael Backlund", "2023-10-11"], "gm": ["Craig Conroy", "2023-05-23"], "retired": [[9, "Lanny McDonald"], [12, "Jarome Iginla"], [30, "Mike Vernon"], [34, "Miikka Kiprusoff"], [2, "Al MacInnis"], [25, "Joe Nieuwendyk"]]},
"Carolina Hurricanes": {"captain": ["Jordan Staal", "2019-10-03"], "gm": ["Eric Tulsky", "2024-05-24"], "retired": [[2, "Glen Wesley"], [10, "Ron Francis"], [12, "Eric Staal"], [17, "Rod Brind’Amour"], [2, "Rick Ley"], [9, "Gordie Howe"], [19, "John McKenzie"]]},
"Chicago Blackhawks": {"captain": ["Connor Bedard", "2026-09-29"], "gm": ["Kyle Davidson", "2021-10-26"], "retired": [[1, "Glenn Hall"], [3, "Pierre Pilote"], [3, "Keith Magnuson"], [7, "Chris Chelios"], [9, "Bobby Hull"], [18, "Denis Savard"], [21, "Stan Mikita"], [35, "Tony Esposito"], [81, "Marian Hossa"]]},
"Colorado Avalanche": {"captain": ["Gabriel Landeskog", "2013-01-19"], "gm": ["Joe Sakic", "2026-06-02"], "retired": [[3, "J.C. Tremblay"], [8, "Marc Tardif"], [16, "Michel Goulet"], [19, "Joe Sakic"], [21, "Peter Forsberg"], [23, "Milan Hejduk"], [26, "Peter Stastny"], [33, "Patrick Roy"], [52, "Adam Foote"], [77, "Ray Bourque"]]},
"Columbus Blue Jackets": {"captain": null, "gm": ["Don Waddell", "2024-05-28"], "retired": [[61, "Rick Nash"]]},
"Dallas Stars": {"captain": ["Jamie Benn", "2013-10-03"], "gm": ["Jim Nill", "2013-04-29"], "retired": [[7, "Neal Broten"], [8, "Bill Goldsworthy"], [9, "Mike Modano"], [19, "Bill Masterton"], [26, "Jere Lehtinen"], [56, "Sergei Zubov"]]},
"Detroit Red Wings": {"captain": null, "gm": ["Shawn Horcoff", "2026-09-15"], "retired": [[1, "Terry Sawchuk"], [4, "Red Kelly"], [5, "Nicklas Lidstrom"], [7, "Ted Lindsay"], [9, "Gordie Howe"], [10, "Alex Delvecchio"], [12, "Sid Abel"], [19, "Steve Yzerman"], [91, "Sergei Fedorov"]]},
"Edmonton Oilers": {"captain": ["Connor McDavid", "2016-10-12"], "gm": ["Stan Bowman", "2024-07-24"], "retired": [[3, "Al Hamilton"], [4, "Kevin Lowe"], [7, "Paul Coffey"], [9, "Glenn Anderson"], [11, "Mark Messier"], [17, "Jari Kurri"], [31, "Grant Fuhr"], [99, "Wayne Gretzky"]]},
"Florida Panthers": {"captain": ["Aleksander Barkov", "2018-10-06"], "gm": ["Bill Zito", "2020-09-02"], "retired": [[1, "Roberto Luongo"], [37, "H. Wayne Huizenga"], [93, "William A. Torrey"]]},
"Los Angeles Kings": {"captain": ["Drew Doughty", "2026-09-30"], "gm": ["Ken Holland", "2025-05-14"], "retired": [[4, "Rob Blake"], [16, "Marcel Dionne"], [18, "Dave Taylor"], [20, "Luc Robitaille"], [23, "Dustin Brown"], [30, "Rogie Vachon"], [99, "Wayne Gretzky"]]},
"Minnesota Wild": {"captain": ["Jared Spurgeon", "2021-01-14"], "gm": ["Bill Guerin", "2019-08-21"], "retired": [[9, "Mikko Koivu"]]},
"Montreal Canadiens": {"captain": ["Nick Suzuki", "2022-10-12"], "gm": ["Kent Hughes", "2022-01-18"], "retired": [[1, "Jacques Plante"], [2, "Doug Harvey"], [3, "Butch Bouchard"], [4, "Jean Beliveau"], [5, "Bernie Geoffrion"], [5, "Guy Lapointe"], [7, "Howie Morenz"], [9, "Maurice Richard"], [10, "Guy Lafleur"], [12, "Dickie Moore"], [12, "Yvan Cournoyer"], [16, "Elmer Lach"], [16, "Henri Richard"], [18, "Serge Savard"], [19, "Larry Robinson"], [23, "Bob Gainey"], [29, "Ken Dryden"], [33, "Patrick Roy"]]},
"Nashville Predators": {"captain": ["Roman Josi", "2017-10-05"], "gm": ["Chris MacFarland", "2026-06-02"], "retired": [[35, "Pekka Rinne"]]},
"New Jersey Devils": {"captain": ["Nico Hischier", "2021-02-20"], "gm": ["Sunny Mehta", "2026-04-16"], "retired": [[3, "Ken Daneyko"], [4, "Scott Stevens"], [26, "Patrik Elias"], [27, "Scott Niedermayer"], [30, "Martin Brodeur"]]},
"New York Islanders": {"captain": ["Bo Horvat", "2026-09-30"], "gm": ["Mathieu Darche", "2025-05-23"], "retired": [[5, "Denis Potvin"], [9, "Clark Gillies"], [19, "Bryan Trottier"], [22, "Mike Bossy"], [23, "Bobby Nystrom"], [27, "John Tonelli"], [31, "Billy Smith"], [91, "Butch Goring"]]},
"New York Rangers": {"captain": ["J.T. Miller", "2025-10-07"], "gm": ["Chris Drury", "2021-05-05"], "retired": [[1, "Ed Giacomin"], [2, "Brian Leetch"], [3, "Harry Howell"], [7, "Rod Gilbert"], [9, "Andy Bathgate"], [9, "Adam Graves"], [11, "Vic Hadfield"], [11, "Mark Messier"], [19, "Jean Ratelle"], [30, "Henrik Lundqvist"], [35, "Mike Richter"]]},
"Ottawa Senators": {"captain": ["Thomas Chabot", "2026-10-03"], "gm": ["Steve Staios", "2023-11-01"], "retired": [[4, "Chris Phillips"], [8, "Frank Finnigan"], [11, "Daniel Alfredsson"], [25, "Chris Neil"]]},
"Philadelphia Flyers": {"captain": ["Sean Couturier", "2024-02-15"], "gm": ["Daniel Briere", "2023-03-10"], "retired": [[1, "Bernie Parent"], [2, "Mark Howe"], [4, "Barry Ashbee"], [7, "Bill Barber"], [16, "Bobby Clarke"], [88, "Eric Lindros"]]},
"Pittsburgh Penguins": {"captain": ["Sidney Crosby", "2007-10-05"], "gm": ["Kyle Dubas", "2023-06-01"], "retired": [[21, "Michel Briere"], [66, "Mario Lemieux"], [68, "Jaromir Jagr"]]},
"San Jose Sharks": {"captain": ["Macklin Celebrini", "2026-10-01"], "gm": ["Mike Grier", "2022-07-05"], "retired": [[12, "Patrick Marleau"], [19, "Joe Thornton"]]},
"Seattle Kraken": {"captain": ["Jordan Eberle", "2024-10-08"], "gm": ["Jason Botterill", "2025-04-22"], "retired": []},
"St. Louis Blues": {"captain": ["Robert Thomas", "2026-10-02"], "gm": ["Alexander Steen", "2026-06-30"], "retired": [[2, "Al MacInnis"], [3, "Bob Gassoff"], [5, "Bob Plager"], [8, "Barclay Plager"], [11, "Brian Sutter"], [16, "Brett Hull"], [24, "Bernie Federko"], [44, "Chris Pronger"]]},
"Tampa Bay Lightning": {"captain": ["Victor Hedman", "2024-10-11"], "gm": ["Julien BriseBois", "2018-09-11"], "retired": [[4, "Vincent Lecavalier"], [26, "Martin St. Louis"]]},
"Toronto Maple Leafs": {"captain": ["Auston Matthews", "2024-10-09"], "gm": ["John Chayka", "2026-05-03"], "retired": [[1, "Turk Broda"], [1, "Johnny Bower"], [4, "Hap Day"], [4, "Red Kelly"], [5, "Bill Barilko"], [6, "Ace Bailey"], [7, "King Clancy"], [7, "Tim Horton"], [9, "Charlie Conacher"], [9, "Ted Kennedy"], [10, "Syl Apps"], [10, "George Armstrong"], [13, "Mats Sundin"], [14, "Dave Keon"], [17, "Wendel Clark"], [21, "Borje Salming"], [27, "Frank Mahovlich"], [27, "Darryl Sittler"], [93, "Doug Gilmour"]]},
"Utah Mammoth": {"captain": ["Clayton Keller", "2024-10-08"], "gm": ["Bill Armstrong", "2024-06-13"], "retired": []},
"Vancouver Canucks": {"captain": null, "gm": ["Ryan Johnson", "2026-05-14"], "retired": [[10, "Pavel Bure"], [12, "Stan Smyl"], [16, "Trevor Linden"], [19, "Markus Naslund"], [22, "Daniel Sedin"], [33, "Henrik Sedin"]]},
"Vegas Golden Knights": {"captain": ["Mark Stone", "2021-01-14"], "gm": ["Kelly McCrimmon", "2019-09-01"], "retired": []},
"Washington Capitals": {"captain": ["Alex Ovechkin", "2010-01-05"], "gm": ["Chris Patrick", "2024-07-08"], "retired": [[5, "Rod Langway"], [7, "Yvon Labre"], [11, "Mike Gartner"], [32, "Dale Hunter"]]},
"Winnipeg Jets": {"captain": ["Adam Lowry", "2023-10-11"], "gm": ["Kevin Cheveldayoff", "2011-06-08"], "retired": []}
};
;
/* js/data/coach-counts.js */
/* Coaches: regular-season games and wins with other teams (g0, w0) and playoff games and wins (pg, pw), up to the 2025-26 season.
   With today's career totals from the match file these give the count with the current team and the count including playoffs.
   Source: the coaching tables on Wikipedia, read 23 Dec 2026, each checked against our own career totals. Used by js/app/signs.js. */
const COACH_COUNTS = {
 "Rod Brind'Amour": {"t": "Carolina Hurricanes", "g0": 0, "w0": 0, "pg": 108, "pw": 63},
 "Peter DeBoer": {"t": "New York Islanders", "g0": 1261, "w0": 662, "pg": 179, "pw": 97},
 "Todd McLellan": {"t": "Detroit Red Wings", "g0": 1144, "w0": 598, "pg": 88, "pw": 42},
 "Mike Sullivan": {"t": "New York Rangers", "g0": 917, "w0": 479, "pg": 89, "pw": 47},
 "Rick Tocchet": {"t": "Philadelphia Flyers", "g0": 638, "w0": 286, "pg": 32, "pw": 15},
 "Ryan Warsofsky": {"t": "San Jose Sharks", "g0": 0, "w0": 0, "pg": 0, "pw": 0},
 "Peter Laviolette": {"t": "Los Angeles Kings", "g0": 1594, "w0": 846, "pg": 170, "pw": 88},
 "Marco Sturm": {"t": "Boston Bruins", "g0": 0, "w0": 0, "pg": 6, "pw": 2},
 "Sheldon Keefe": {"t": "New Jersey Devils", "g0": 349, "w0": 212, "pg": 42, "pw": 17},
 "Lindy Ruff": {"t": "Buffalo Sabres", "g0": 609, "w0": 293, "pg": 145, "pw": 78},
 "Joel Quenneville": {"t": "Anaheim Ducks", "g0": 1768, "w0": 969, "pg": 237, "pw": 127},
 "André Tourigny": {"t": "Utah Mammoth", "g0": 246, "w0": 89, "pg": 6, "pw": 2},
 "Jared Bednar": {"t": "Colorado Avalanche", "g0": 0, "w0": 0, "pg": 101, "pw": 60},
 "Spencer Carbery": {"t": "Washington Capitals", "g0": 0, "w0": 0, "pg": 14, "pw": 5},
 "Rick Bowness": {"t": "Columbus Blue Jackets", "g0": 803, "w0": 310, "pg": 59, "pw": 28},
 "Martin St. Louis": {"t": "Montreal Canadiens", "g0": 0, "w0": 0, "pg": 24, "pw": 10},
 "Glen Gulutzan": {"t": "Dallas Stars", "g0": 164, "w0": 82, "pg": 10, "pw": 2},
 "Jim Montgomery": {"t": "St. Louis Blues", "g0": 298, "w0": 180, "pg": 40, "pw": 19},
 "Paul Maurice": {"t": "Florida Panthers", "g0": 1685, "w0": 775, "pg": 160, "pw": 86},
 "Manny Malhotra": {"t": "Vancouver Canucks", "g0": 0, "w0": 0, "pg": 0, "pw": 0},
 "John Hynes": {"t": "Minnesota Wild", "g0": 602, "w0": 284, "pg": 36, "pw": 11},
 "Scott Arniel": {"t": "Winnipeg Jets", "g0": 123, "w0": 45, "pg": 13, "pw": 6},
 "Mike Babcock": {"t": "Edmonton Oilers", "g0": 1301, "w0": 700, "pg": 164, "pw": 90},
 "Lane Lambert": {"t": "Seattle Kraken", "g0": 127, "w0": 61, "pg": 6, "pw": 2},
 "Andrew Brunette": {"t": "Nashville Predators", "g0": 75, "w0": 51, "pg": 16, "pw": 6},
 "Dan Muse": {"t": "Pittsburgh Penguins", "g0": 0, "w0": 0, "pg": 6, "pw": 2},
 "Jim Hiller": {"t": "Toronto Maple Leafs", "g0": 175, "w0": 93, "pg": 11, "pw": 3},
 "Ryan Craig": {"t": "Vegas Golden Knights", "g0": 0, "w0": 0, "pg": 0, "pw": 0},
 "Quin Snyder": {"t": "Atlanta Hawks", "g0": 636, "w0": 372, "pg": 63, "pw": 25},
 "J. B. Bickerstaff": {"t": "Detroit Pistons", "g0": 545, "w0": 255, "pg": 42, "pw": 16},
 "Joe Mazzulla": {"t": "Boston Celtics", "g0": 0, "w0": 0, "pg": 57, "pw": 36},
 "Micah Nori": {"t": "Portland Trail Blazers", "g0": 0, "w0": 0, "pg": 0, "pw": 0},
 "Jordi Fernandez": {"t": "Brooklyn Nets", "g0": 0, "w0": 0, "pg": 0, "pw": 0},
 "Mitch Johnson": {"t": "San Antonio Spurs", "g0": 0, "w0": 0, "pg": 23, "pw": 13},
 "Tyronn Lue": {"t": "LA Clippers", "g0": 211, "w0": 128, "pg": 98, "pw": 57},
 "Steve Kerr": {"t": "Golden State Warriors", "g0": 0, "w0": 0, "pg": 152, "pw": 104},
 "JJ Redick": {"t": "Los Angeles Lakers", "g0": 0, "w0": 0, "pg": 15, "pw": 5},
 "David Adelman": {"t": "Denver Nuggets", "g0": 0, "w0": 0},
 "Tuomas Iisalo": {"t": "Memphis Grizzlies", "g0": 0, "w0": 0, "pg": 4, "pw": 0},
 "Darko Rajakovic": {"t": "Toronto Raptors", "g0": 0, "w0": 0, "pg": 7, "pw": 3},
 "Erik Spoelstra": {"t": "Miami Heat", "g0": 0, "w0": 0, "pg": 193, "pw": 110},
 "Tiago Splitter": {"t": "Chicago Bulls", "g0": 81, "w0": 42, "pg": 5, "pw": 1},
 "Taylor Jenkins": {"t": "Milwaukee Bucks", "g0": 464, "w0": 250, "pg": 23, "pw": 9},
 "Chris Finch": {"t": "Minnesota Timberwolves", "g0": 0, "w0": 0, "pg": 54, "pw": 27},
 "Jamahl Mosley": {"t": "New Orleans Pelicans", "g0": 410, "w0": 189, "pg": 19, "pw": 7},
 "Mark Daigneault": {"t": "Oklahoma City Thunder", "g0": 0, "w0": 0, "pg": 48, "pw": 33},
 "Mike Brown": {"t": "New York Knicks", "g0": 758, "w0": 454, "pg": 109, "pw": 66},
 "Will Hardy": {"t": "Utah Jazz", "g0": 0, "w0": 0, "pg": 0, "pw": 0},
 "Sean Sweeney": {"t": "Orlando Magic", "g0": 0, "w0": 0, "pg": 0, "pw": 0},
 "Charles Lee": {"t": "Charlotte Hornets", "g0": 0, "w0": 0, "pg": 0, "pw": 0},
 "Nick Nurse": {"t": "Philadelphia 76ers", "g0": 390, "w0": 227, "pg": 58, "pw": 31},
 "Ime Udoka": {"t": "Houston Rockets", "g0": 82, "w0": 51, "pg": 37, "pw": 19},
 "Jordan Ott": {"t": "Phoenix Suns", "g0": 0, "w0": 0, "pg": 4, "pw": 0},
 "Rick Carlisle": {"t": "Indiana Pacers", "g0": 1197, "w0": 655, "pg": 173, "pw": 86},
 "Mike Woodson": {"t": "Sacramento Kings", "g0": 680, "w0": 315, "pg": 46, "pw": 18},
 "Dusty May": {"t": "Dallas Mavericks", "g0": 0, "w0": 0, "pg": 0, "pw": 0},
 "Adam Caporn": {"t": "Washington Wizards", "g0": 0, "w0": 0, "pg": 0, "pw": 0},
 "Kenny Atkinson": {"t": "Cleveland Cavaliers", "g0": 308, "w0": 118, "pg": 32, "pw": 14},
 "Jon Cooper": {"t": "Tampa Bay Lightning", "g0": 0, "w0": 0, "pg": 162, "pw": 91}
};
;
/* js/data/rules.js */
/* The rules version every official pick is stamped with (o.v in js/data/official.js). Written by tools/rules.py: a change
   to the decode that moves picks needs a new version, and a new version needs a test on past seasons (tools/rule_test.py). */
const RULES = {
 "v": 16,
 "log": [
  {
   "v": 1,
   "date": "2026-12-24",
   "what": "First numbered version: the rules as they stood on 24 Dec 2026"
  },
  {
   "v": 2,
   "date": "2026-12-25",
   "what": "The guessed day of Skull and Bones' founding (1 December 1832) no longer counts",
   "test": "NO PROOF",
   "won": 27,
   "lost": 27,
   "why": "The user asked for it: only the month is known. The test is neutral, 27 games won back and 27 lost"
  },
  {
   "v": 3,
   "date": "2026-12-27",
   "what": "Every match gets a pick: the leading result is the pick, and the checks it fails make it a close call instead of a Pass",
   "test": "NO PROOF",
   "won": 0,
   "lost": 0,
   "why": "The user asked for it. No pick changes side; in three NHL seasons the old Passes were right 48.6% of the time against 49.4% for the rest, so Pass filtered out nothing"
  },
  {
   "v": 4,
   "date": "2026-12-27",
   "what": "NHL: when only the leader played yesterday, the pick goes to the rested team",
   "test": "BETTER",
   "won": 236,
   "lost": 174,
   "why": "The user asked for it. In three NHL seasons it changes 410 picks: the old ones were right 174 times, the new ones 236, better in each season"
  },
  {
   "v": 5,
   "date": "2026-12-29",
   "what": "NHL and NBA: links weighed in the user's order: last meetings, then team names, then the start of the season; dates, theme phrases and events count little; records and all-time wins above points",
   "test": "NO PROOF",
   "won": 530,
   "lost": 495,
   "why": "The user chose the order pair by pair and asked for the picks to follow it. In three NHL seasons 530 games won back and 495 lost, slightly ahead in each season but not proof; there is no NBA season to test on"
  },
  {
   "v": 6,
   "date": "2026-12-30",
   "what": "The Sun and Moon no longer count: signs, phases, lunations, lunar and sidereal months, and the Sun and Moon as rulers of Sunday and Monday",
   "test": "NOT RUN",
   "why": "The user asked for it, without a test on past seasons"
  },
  {
   "v": 7,
   "date": "2026-12-30",
   "what": "NHL: the side most of the match's patterns point to is the pick, ahead of the links; only the rested team comes first",
   "test": "NO PROOF",
   "won": 203,
   "lost": 196,
   "why": "The user asked for it. Tested with patterns learnt only from earlier seasons: 399 picks changed in 2024-25 and 2025-26, 203 won back and 196 lost. The past-season rule test cannot judge it, because those seasons taught the patterns, so ptLead skips them"
  },
  {
   "v": 8,
   "date": "2026-12-30",
   "what": "NHL and NBA: the opponent's name counts more than the team's own and as much as its last win or loss; days, weeks and months count the same; links on one number add up without a bonus",
   "test": "NOT RUN",
   "why": "The user chose it in rounds of one link against another and asked for the engine to follow it, without a test on past seasons"
  },
  {
   "v": 9,
   "date": "2026-12-30",
   "what": "The decode learns from the numbers: from 10 finished games, links on numbers that beat guessing count more and the rest less (x0.5 to x1.5)",
   "test": "NO PROOF",
   "won": 6,
   "lost": 4,
   "why": "The user asked for it. Tested on 231 finished games of the site, each learning only from games at least two days older: 12 picks changed, 6 won back and 4 lost"
  },
  {
   "v": 10,
   "date": "2026-12-30",
   "what": "World events (popes, Jesuits, Pi Day, eclipses, tragedies, holidays, famous sports dates), the Pi, Jesuit and Pope phrases and the league position no longer count",
   "test": "NOT RUN",
   "why": "The user marked these links on a match page and asked for them to be gone from every game"
  },
  {
   "v": 11,
   "date": "2026-12-31",
   "what": "NHL and NBA: arenas, cities and states no longer count; the place in the team's name (\"New York\" in New York Knicks) counts as a team name",
   "test": "NOT RUN",
   "why": "The user asked for it, on the advice of the sports decoder they follow, without a test on past seasons"
  },
  {
   "v": 12,
   "date": "2026-12-31",
   "what": "Event dates, name themes and birthday twins of famous people no longer count in any decode",
   "test": "NOT RUN",
   "why": "The user asked for these Library sections to be removed. They fed only the player decodes, so results do not move; scorer picks can"
  },
  {
   "v": 13,
   "date": "2026-12-31",
   "what": "NHL players: the number of this matchup of the two teams, and of it on this weekday, count in the player decodes (shirt, name, goal number). The team result does not use them",
   "test": "NOT RUN",
   "why": "The user asked for it, after a post that called Joel Armia, #40, in the 40th Wednesday matchup. Scorer picks can move, results do not"
  },
  {
   "v": 14,
   "date": "2026-12-31",
   "what": "Players: \"First Goalscorer\", \"First Goal Scorer\" and \"Scores First\" no longer count with a player's name",
   "test": "NOT RUN",
   "why": "The user asked for these words to be removed. Scorer picks can move, results do not"
  },
  {
   "v": 15,
   "date": "2027-01-01",
   "what": "Exact links only: no prime or composite steps, no adding up of the date, no numbers spelled out. No \"name + goal\" phrases, no secret society phrases, no weekday matchup numbers and no odd records (a weekday, a coach at one ground). Patterns that used the date's digits are gone",
   "test": "NOT RUN",
   "why": "The user asked for it after a post by another sports decoder, without a test on past seasons"
  },
  {
   "v": 16,
   "date": "2027-01-02",
   "what": "The odds count: a result at 4.00 or higher is never the pick. The pick goes to the strongest result below that price, whatever the links, the patterns or the rested team say",
   "test": "NOT RUN",
   "why": "The user asked for it: a team at 4, 5 or 6 against a clear favourite should not be the pick"
  }
 ]
};
;
/* js/data/official.js */
/* The official decode of each prepared match: default settings, frozen before kickoff by tools/check.py.
   The Track record and the Misses page use these, so every browser shows the same picks. */
const OFFICIAL = {
 "1-fc-union-berlin-tsg-hoffenheim-2026-12-20": {
  "outs": [
   "home",
   "draw",
   "away"
  ],
  "labels": {
   "home": "1. FC Union Berlin win",
   "draw": "Draw",
   "away": "TSG Hoffenheim win"
  },
  "proj": {
   "home": 0.231,
   "draw": 0.51,
   "away": 0.259
  },
  "gap": 10,
  "z": {
   "home": -0.651,
   "draw": 1.332,
   "away": -0.363
  },
  "lean": "draw",
  "scorePick": "1-1",
  "scorer": null,
  "solid": [],
  "at": "2026-12-20T16:18:30Z",
  "kick": "2026-12-20T16:30:00.000Z"
 },
 "alaves-elche-2026-12-20": {
  "outs": [
   "home",
   "draw",
   "away"
  ],
  "labels": {
   "home": "Alaves win",
   "draw": "Draw",
   "away": "Elche win"
  },
  "proj": {
   "home": 0.171,
   "draw": 0.466,
   "away": 0.364
  },
  "gap": 10,
  "z": {
   "home": -0.81,
   "draw": 1.7,
   "away": 1.083
  },
  "lean": "draw",
  "scorePick": "1-1",
  "scorer": null,
  "solid": [],
  "at": "2026-12-20T16:18:30Z",
  "kick": "2026-12-20T17:30:00.000Z"
 },
 "anaheim-ducks-colorado-avalanche-2026-12-27": {
  "v": 3,
  "outs": [
   "home",
   "away"
  ],
  "labels": {
   "home": "Anaheim Ducks win",
   "away": "Colorado Avalanche win"
  },
  "proj": {
   "home": 0.634,
   "away": 0.366
  },
  "gap": 10,
  "z": {
   "home": 1.356,
   "away": -0.016
  },
  "lean": "home",
  "pass": false,
  "fav": {
   "home": [
    "team",
    "lib",
    "phrase",
    "num",
    "teamdate",
    "ev_soc",
    "ev_s911",
    "ev_pap",
    "ev_ecl",
    "ev_moon",
    "ev_trag",
    "club"
   ],
   "away": [
    "name",
    "datec",
    "sky",
    "doy",
    "bday",
    "chain",
    "ev_pi",
    "ev_hist",
    "ev_sport"
   ]
  },
  "scorePick": "2-1",
  "scorer": "Cutter Gauthier",
  "solid": [],
  "at": "2026-12-27T17:32:29Z",
  "kick": "2026-12-28T01:00:00.000Z"
 },
 "anaheim-ducks-new-jersey-devils-2027-01-01": {
  "v": 15,
  "outs": [
   "home",
   "away"
  ],
  "labels": {
   "home": "Anaheim Ducks win",
   "away": "New Jersey Devils win"
  },
  "proj": {
   "home": 0.561,
   "away": 0.439
  },
  "gap": 10,
  "z": {
   "home": -0.691,
   "away": -1.301
  },
  "lean": "away",
  "pass": false,
  "fav": {
   "home": [
    "team",
    "datec",
    "echo",
    "season",
    "club"
   ]
  },
  "scorePick": "1-3",
  "scorer": "Jack Hughes",
  "solid": [
   "Luke Evangelista",
   "Jesper Boqvist"
  ],
  "at": "2027-01-01T19:30:10Z",
  "kick": "2027-01-01T21:00:00.000Z"
 },
 "anaheim-ducks-toronto-maple-leafs-2026-12-29": {
  "v": 5,
  "outs": [
   "home",
   "away"
  ],
  "labels": {
   "home": "Anaheim Ducks win",
   "away": "Toronto Maple Leafs win"
  },
  "proj": {
   "home": 0.457,
   "away": 0.543
  },
  "gap": 10,
  "z": {
   "home": -0.13,
   "away": 0.297
  },
  "lean": "away",
  "pass": false,
  "fav": {
   "away": [
    "team",
    "name",
    "datec",
    "phrase",
    "num",
    "doy",
    "teamdate",
    "chain",
    "ev_soc",
    "ev_s911",
    "ev_pi",
    "ev_moon",
    "ev_sport",
    "season",
    "club"
   ],
   "home": [
    "lib",
    "sky",
    "bday",
    "age",
    "echo",
    "ev_pap",
    "ev_ecl",
    "ev_trag",
    "ev_hist"
   ]
  },
  "scorePick": "2-7",
  "scorer": "Auston Matthews",
  "solid": [
   "Leo Carlsson",
   "William Nylander"
  ],
  "at": "2026-12-29T15:01:16Z",
  "kick": "2026-12-30T03:00:00.000Z"
 },
 "anaheim-ducks-vancouver-canucks-2026-12-16": {
  "outs": [
   "home",
   "away"
  ],
  "labels": {
   "home": "Anaheim Ducks win",
   "away": "Vancouver Canucks win"
  },
  "proj": {
   "home": 0.535,
   "away": 0.465
  },
  "z": {
   "home": 0.946,
   "away": 0.591
  },
  "lean": null,
  "scorePick": "7-1",
  "scorer": "Mikael Granlund",
  "solid": [
   "Leo Carlsson",
   "Cutter Gauthier"
  ],
  "at": "2026-12-16T14:57:13Z",
  "kick": "2026-12-17T02:00:00.000Z"
 },
 "anaheim-ducks-vegas-golden-knights-2026-12-22": {
  "outs": [
   "home",
   "away"
  ],
  "labels": {
   "home": "Anaheim Ducks win",
   "away": "Vegas Golden Knights win"
  },
  "proj": {
   "home": 0.458,
   "away": 0.542
  },
  "gap": 10,
  "z": {
   "home": -0.995,
   "away": -0.572
  },
  "lean": null,
  "pass": true,
  "fav": {
   "away": [
    "team",
    "lib",
    "datec",
    "phrase",
    "num",
    "bday",
    "custom",
    "chain",
    "ev_soc",
    "ev_s911",
    "ev_pap",
    "ev_moon",
    "ev_trag",
    "ev_hist",
    "ev_hol",
    "season"
   ],
   "home": [
    "name",
    "sky",
    "doy",
    "ev_ecl",
    "ev_pi",
    "ev_sport",
    "club"
   ]
  },
  "scorePick": "1-2",
  "scorer": "Tomas Hertl",
  "solid": [
   "Mark Stone",
   "William Karlsson"
  ],
  "at": "2026-12-22T07:57:01Z",
  "kick": "2026-12-23T02:30:00.000Z"
 },
 "arsenal-ipswich-2027-01-02": {
  "v": 15,
  "outs": [
   "home",
   "draw",
   "away"
  ],
  "labels": {
   "home": "Arsenal win",
   "draw": "Draw",
   "away": "Ipswich Town win"
  },
  "proj": {
   "home": 0.395,
   "draw": 0.24,
   "away": 0.365
  },
  "gap": 10,
  "z": {
   "home": 1.197,
   "draw": -0.048,
   "away": 0.996
  },
  "lean": "home",
  "pass": false,
  "fav": {
   "draw": [
    "team",
    "datec"
   ],
   "away": [
    "teamdate",
    "season",
    "club"
   ],
   "home": [
    "age",
    "custom"
   ]
  },
  "scorePick": "4-1",
  "scorer": null,
  "solid": [],
  "at": "2027-01-02T00:02:15Z",
  "kick": "2027-01-02T15:00:00.000Z"
 },
 "arsenal-manchester-united-2026-12-20": {
  "outs": [
   "home",
   "draw",
   "away"
  ],
  "labels": {
   "home": "Arsenal win",
   "draw": "Draw",
   "away": "Manchester United win"
  },
  "proj": {
   "home": 0.549,
   "draw": 0.241,
   "away": 0.21
  },
  "gap": 10,
  "z": {
   "home": 2.168,
   "draw": 0.11,
   "away": -0.242
  },
  "lean": "home",
  "scorePick": "3-2",
  "scorer": null,
  "solid": [],
  "at": "2026-12-20T16:18:30Z",
  "kick": "2026-12-20T16:30:00.000Z"
 },
 "as-monaco-nice-2027-01-02": {
  "v": 16,
  "outs": [
   "home",
   "draw",
   "away"
  ],
  "labels": {
   "home": "AS Monaco win",
   "draw": "Draw",
   "away": "Nice win"
  },
  "proj": {
   "home": 0.215,
   "draw": 0.188,
   "away": 0.597
  },
  "gap": 10,
  "z": {
   "home": -0.5,
   "draw": -0.847,
   "away": 2.048
  },
  "lean": "away",
  "pass": false,
  "fav": {
   "away": [
    "team",
    "custom",
    "club"
   ],
   "draw": [
    "datec",
    "teamdate"
   ]
  },
  "scorePick": "0-2",
  "scorer": null,
  "solid": [],
  "odds": {
   "home": 2.05,
   "draw": 3.6,
   "away": 3.45
  },
  "at": "2027-01-02T15:43:14Z",
  "kick": "2027-01-02T20:00:00.000Z"
 },
 "as-roma-frosinone-2027-01-02": {
  "v": 16,
  "outs": [
   "home",
   "draw",
   "away"
  ],
  "labels": {
   "home": "AS Roma win",
   "draw": "Draw",
   "away": "Frosinone win"
  },
  "proj": {
   "home": 0.305,
   "draw": 0.467,
   "away": 0.228
  },
  "gap": 10,
  "z": {
   "home": -0.315,
   "draw": 0.748,
   "away": -1.046
  },
  "lean": "home",
  "pass": false,
  "fav": {
   "draw": [
    "team",
    "datec",
    "teamdate",
    "club"
   ],
   "away": [
    "custom",
    "season"
   ]
  },
  "scorePick": "2-1",
  "scorer": null,
  "solid": [],
  "odds": {
   "home": 1.38,
   "draw": 5.25,
   "away": 5.75
  },
  "at": "2027-01-02T15:43:14Z",
  "kick": "2027-01-02T17:00:00.000Z"
 },
 "aston-villa-leeds-2026-12-26": {
  "v": 2,
  "outs": [
   "home",
   "draw",
   "away"
  ],
  "labels": {
   "home": "Aston Villa win",
   "draw": "Draw",
   "away": "Leeds United win"
  },
  "proj": {
   "home": 0.231,
   "draw": 0.438,
   "away": 0.331
  },
  "gap": 10,
  "z": {
   "home": 0.319,
   "draw": 1.92,
   "away": 1.221
  },
  "lean": null,
  "pass": true,
  "fav": {
   "away": [
    "team",
    "name",
    "phrase",
    "num",
    "teamdate",
    "chain",
    "ev_soc",
    "ev_pap",
    "ev_hist",
    "ev_sport"
   ],
   "draw": [
    "lib",
    "datec",
    "doy",
    "bday",
    "ev_s911",
    "ev_trag",
    "season",
    "club"
   ],
   "home": [
    "sky",
    "ann",
    "custom",
    "ev_ecl",
    "ev_pi",
    "ev_moon",
    "ev_hol"
   ]
  },
  "scorePick": "1-1",
  "scorer": null,
  "solid": [],
  "at": "2026-12-26T00:01:50Z",
  "kick": "2026-12-26T12:30:00.000Z"
 },
 "aston-villa-liverpool-2026-12-30": {
  "v": 10,
  "outs": [
   "home",
   "draw",
   "away"
  ],
  "labels": {
   "home": "Aston Villa win",
   "draw": "Draw",
   "away": "Liverpool win"
  },
  "proj": {
   "home": 0.464,
   "draw": 0.32,
   "away": 0.215
  },
  "gap": 10,
  "z": {
   "home": 1.004,
   "draw": 0.075,
   "away": -0.918
  },
  "lean": "home",
  "pass": false,
  "fav": {
   "home": [
    "team",
    "name",
    "phrase",
    "doy",
    "teamdate"
   ],
   "away": [
    "lib",
    "datec",
    "num"
   ],
   "draw": [
    "bday",
    "ann",
    "age",
    "chain",
    "echo",
    "club"
   ]
  },
  "scorePick": "3-0",
  "scorer": null,
  "solid": [],
  "at": "2026-12-30T20:04:47Z",
  "kick": "2026-12-30T20:15:00.000Z"
 },
 "atalanta-napoli-2026-12-20": {
  "outs": [
   "home",
   "draw",
   "away"
  ],
  "labels": {
   "home": "Atalanta win",
   "draw": "Draw",
   "away": "Napoli win"
  },
  "proj": {
   "home": 0.468,
   "draw": 0.183,
   "away": 0.35
  },
  "gap": 10,
  "z": {
   "home": 1.695,
   "draw": -0.656,
   "away": 0.968
  },
  "lean": "home",
  "scorePick": "2-1",
  "scorer": null,
  "solid": [],
  "at": "2026-12-20T16:18:30Z",
  "kick": "2026-12-20T19:45:00.000Z"
 },
 "athletic-club-real-betis-2026-12-21": {
  "outs": [
   "home",
   "draw",
   "away"
  ],
  "labels": {
   "home": "Athletic Club win",
   "draw": "Draw",
   "away": "Real Betis win"
  },
  "proj": {
   "home": 0.263,
   "draw": 0.218,
   "away": 0.519
  },
  "gap": 10,
  "z": {
   "home": -0.212,
   "draw": -0.674,
   "away": 1.49
  },
  "lean": "away",
  "scorePick": "1-2",
  "scorer": null,
  "solid": [],
  "at": "2026-12-20T19:37:55Z",
  "kick": "2026-12-21T20:00:00.000Z"
 },
 "atlanta-hawks-charlotte-hornets-2026-12-26": {
  "v": 2,
  "outs": [
   "home",
   "away"
  ],
  "labels": {
   "home": "Atlanta Hawks win",
   "away": "Charlotte Hornets win"
  },
  "proj": {
   "home": 0.437,
   "away": 0.563
  },
  "gap": 10,
  "z": {
   "home": -0.162,
   "away": 0.476
  },
  "lean": null,
  "pass": true,
  "fav": {
   "away": [
    "team",
    "lib",
    "datec",
    "sky",
    "num",
    "bday",
    "teamdate",
    "chain",
    "ev_s911",
    "ev_pap",
    "ev_pi",
    "ev_hist",
    "ev_hol",
    "club"
   ],
   "home": [
    "name",
    "doy",
    "ev_soc",
    "ev_ecl",
    "ev_moon",
    "ev_trag",
    "ev_sport",
    "season"
   ]
  },
  "scorePick": null,
  "scorer": null,
  "solid": [],
  "at": "2026-12-26T00:01:50Z",
  "kick": "2026-12-26T20:30:00.000Z"
 },
 "atlanta-hawks-chicago-bulls-2026-12-29": {
  "v": 5,
  "outs": [
   "home",
   "away"
  ],
  "labels": {
   "home": "Atlanta Hawks win",
   "away": "Chicago Bulls win"
  },
  "proj": {
   "home": 0.465,
   "away": 0.535
  },
  "gap": 10,
  "z": {
   "home": -0.069,
   "away": 0.279
  },
  "lean": "away",
  "pass": false,
  "fav": {
   "away": [
    "team",
    "name",
    "lib",
    "bday",
    "chain",
    "echo",
    "ev_pap",
    "ev_moon",
    "ev_trag",
    "season",
    "club"
   ],
   "home": [
    "sky",
    "num",
    "teamdate",
    "age",
    "ev_soc",
    "ev_s911",
    "ev_ecl",
    "ev_pi",
    "ev_hist",
    "ev_sport",
    "ev_hol"
   ]
  },
  "scorePick": null,
  "scorer": "Onyeka Okongwu",
  "solid": [],
  "at": "2026-12-29T15:01:16Z",
  "kick": "2026-12-30T00:00:00.000Z"
 },
 "atlanta-hawks-dallas-mavericks-2027-01-02": {
  "v": 16,
  "outs": [
   "home",
   "away"
  ],
  "labels": {
   "home": "Atlanta Hawks win",
   "away": "Dallas Mavericks win"
  },
  "proj": {
   "home": 0.699,
   "away": 0.301
  },
  "gap": 10,
  "z": {
   "home": 1.543,
   "away": -0.562
  },
  "lean": "home",
  "pass": false,
  "fav": {
   "away": [
    "team"
   ],
   "home": [
    "name",
    "datec",
    "teamdate"
   ]
  },
  "scorePick": null,
  "scorer": "Daniel Gafford",
  "solid": [
   "Cooper Flagg"
  ],
  "odds": {
   "home": 1.42,
   "away": 2.96
  },
  "at": "2027-01-02T15:46:23Z",
  "kick": "2027-01-03T00:30:00.000Z"
 },
 "atlanta-hawks-detroit-pistons-2026-12-23": {
  "outs": [
   "home",
   "away"
  ],
  "labels": {
   "home": "Atlanta Hawks win",
   "away": "Detroit Pistons win"
  },
  "proj": {
   "home": 0.594,
   "away": 0.406
  },
  "gap": 10,
  "z": {
   "home": 2.218,
   "away": 1.27
  },
  "lean": "home",
  "pass": false,
  "fav": {
   "home": [
    "team",
    "datec",
    "num",
    "doy",
    "bday",
    "teamdate",
    "ev_soc",
    "ev_ecl",
    "ev_pi",
    "ev_trag",
    "ev_sport",
    "season"
   ],
   "away": [
    "lib",
    "sky",
    "chain",
    "echo",
    "ev_s911",
    "ev_moon",
    "ev_hist",
    "ev_hol",
    "club"
   ]
  },
  "scorePick": null,
  "scorer": "John Collins",
  "solid": [],
  "at": "2026-12-23T16:48:59Z",
  "kick": "2026-12-24T00:00:00.000Z"
 },
 "atlanta-hawks-milwaukee-bucks-2026-12-31": {
  "v": 14,
  "outs": [
   "home",
   "away"
  ],
  "labels": {
   "home": "Atlanta Hawks win",
   "away": "Milwaukee Bucks win"
  },
  "proj": {
   "home": 0.628,
   "away": 0.372
  },
  "gap": 10,
  "z": {
   "home": -0.001,
   "away": -1.314
  },
  "lean": "home",
  "pass": false,
  "fav": {
   "home": [
    "team",
    "name",
    "lib",
    "datec",
    "bday"
   ],
   "away": [
    "num",
    "doy",
    "teamdate",
    "club"
   ]
  },
  "scorePick": null,
  "scorer": "Tyler Herro",
  "solid": [
   "Nickeil Alexander-Walker"
  ],
  "at": "2026-12-31T15:47:33Z",
  "kick": "2026-12-31T20:00:00.000Z"
 },
 "bayern-munich-werder-bremen-2026-12-18": {
  "outs": [
   "home",
   "draw",
   "away"
  ],
  "labels": {
   "home": "Bayern Munich win",
   "draw": "Draw",
   "away": "Werder Bremen win"
  },
  "proj": {
   "home": 0.313,
   "draw": 0.251,
   "away": 0.436
  },
  "z": {
   "home": 0.564,
   "draw": 0.016,
   "away": 1.392
  },
  "lean": "away",
  "scorePick": "1-4",
  "scorer": "Niclas Fullkrug",
  "solid": [
   "Joshua Kimmich",
   "Lennart Karl"
  ],
  "at": "2026-12-18T15:56:44Z",
  "kick": "2026-12-18T19:30:00.000Z"
 },
 "boston-bruins-edmonton-oilers-2026-12-30": {
  "v": 10,
  "outs": [
   "home",
   "away"
  ],
  "labels": {
   "home": "Boston Bruins win",
   "away": "Edmonton Oilers win"
  },
  "proj": {
   "home": 0.347,
   "away": 0.653
  },
  "gap": 10,
  "z": {
   "home": -1.803,
   "away": -0.226
  },
  "lean": "away",
  "pass": false,
  "fav": {
   "away": [
    "team",
    "name",
    "datec",
    "phrase",
    "bday",
    "teamdate",
    "age",
    "chain",
    "season",
    "club"
   ],
   "home": [
    "lib",
    "num",
    "doy",
    "echo"
   ]
  },
  "scorePick": "2-5",
  "scorer": "Fraser Minten",
  "solid": [
   "Morgan Geekie"
  ],
  "at": "2026-12-30T20:04:47Z",
  "kick": "2026-12-31T00:30:00.000Z"
 },
 "boston-bruins-florida-panthers-2026-12-15": {
  "outs": [
   "home",
   "away"
  ],
  "labels": {
   "home": "Boston Bruins win",
   "away": "Florida Panthers win"
  },
  "proj": {
   "home": 0.412,
   "away": 0.588
  },
  "z": {
   "home": 0.489,
   "away": 1.379
  },
  "lean": "away",
  "scorePick": "1-2",
  "scorer": "Sam Reinhart",
  "solid": [
   "Sam Bennett",
   "Pavel Zacha"
  ],
  "at": "2026-12-15T20:17:48Z",
  "kick": "2026-12-16T00:00:00.000Z"
 },
 "boston-bruins-new-york-islanders-2026-12-26": {
  "v": 2,
  "outs": [
   "home",
   "away"
  ],
  "labels": {
   "home": "Boston Bruins win",
   "away": "New York Islanders win"
  },
  "proj": {
   "home": 0.327,
   "away": 0.673
  },
  "gap": 10,
  "z": {
   "home": 1.197,
   "away": 2.998
  },
  "lean": "away",
  "pass": false,
  "fav": {
   "away": [
    "team",
    "name",
    "lib",
    "datec",
    "phrase",
    "num",
    "doy",
    "bday",
    "echo",
    "ev_soc",
    "ev_pap",
    "ev_ecl",
    "ev_trag",
    "ev_hist",
    "ev_sport",
    "club"
   ],
   "home": [
    "sky",
    "teamdate",
    "age",
    "chain",
    "ev_s911",
    "ev_pi",
    "ev_moon",
    "season"
   ]
  },
  "scorePick": "1-2",
  "scorer": "David Pastrnak",
  "solid": [
   "Casey Mittelstadt"
  ],
  "at": "2026-12-26T00:01:50Z",
  "kick": "2026-12-27T00:00:00.000Z"
 },
 "boston-bruins-philadelphia-flyers-2026-12-20": {
  "outs": [
   "home",
   "away"
  ],
  "labels": {
   "home": "Boston Bruins win",
   "away": "Philadelphia Flyers win"
  },
  "proj": {
   "home": 0.469,
   "away": 0.531
  },
  "gap": 10,
  "z": {
   "home": -0.387,
   "away": -0.076
  },
  "lean": null,
  "scorePick": "1-2",
  "scorer": "Casey Mittelstadt",
  "solid": [
   "Pavel Zacha",
   "Christian Dvorak"
  ],
  "at": "2026-12-20T16:18:30Z",
  "kick": "2026-12-20T18:00:00.000Z"
 },
 "boston-bruins-st-louis-blues-2026-12-17": {
  "outs": [
   "home",
   "away"
  ],
  "labels": {
   "home": "Boston Bruins win",
   "away": "St. Louis Blues win"
  },
  "proj": {
   "home": 0.288,
   "away": 0.712
  },
  "z": {
   "home": -0.443,
   "away": 1.821
  },
  "lean": "away",
  "scorePick": "1-2",
  "scorer": "Jimmy Snuggerud",
  "solid": [
   "Pavel Buchnevich",
   "Philip Broberg"
  ],
  "at": "2026-12-17T06:04:44Z",
  "kick": "2026-12-18T00:00:00.000Z"
 },
 "boston-celtics-cleveland-cavaliers-2026-12-28": {
  "v": 4,
  "outs": [
   "home",
   "away"
  ],
  "labels": {
   "home": "Boston Celtics win",
   "away": "Cleveland Cavaliers win"
  },
  "proj": {
   "home": 0.4,
   "away": 0.6
  },
  "gap": 10,
  "z": {
   "home": 0.342,
   "away": 1.357
  },
  "lean": "away",
  "pass": false,
  "fav": {
   "away": [
    "team",
    "name",
    "sky",
    "num",
    "bday",
    "teamdate",
    "age",
    "chain",
    "echo",
    "ev_moon",
    "ev_trag",
    "season"
   ],
   "home": [
    "lib",
    "datec",
    "phrase",
    "doy",
    "ev_soc",
    "ev_s911",
    "ev_pap",
    "ev_ecl",
    "ev_pi",
    "ev_hist",
    "ev_sport",
    "ev_hol",
    "club"
   ]
  },
  "scorePick": null,
  "scorer": "Jarrett Allen",
  "solid": [
   "Paul George"
  ],
  "at": "2026-12-28T01:30:45Z",
  "kick": "2026-12-29T01:00:00.000Z"
 },
 "boston-celtics-miami-heat-2026-12-25": {
  "v": 2,
  "outs": [
   "home",
   "away"
  ],
  "labels": {
   "home": "Boston Celtics win",
   "away": "Miami Heat win"
  },
  "proj": {
   "home": 0.608,
   "away": 0.392
  },
  "gap": 10,
  "z": {
   "home": 0.665,
   "away": -0.436
  },
  "lean": null,
  "pass": true,
  "fav": {
   "home": [
    "team",
    "name",
    "lib",
    "num",
    "ev_soc",
    "ev_pap",
    "ev_pi",
    "ev_moon",
    "ev_hist",
    "ev_sport",
    "club"
   ],
   "away": [
    "datec",
    "sky",
    "phrase",
    "chain",
    "ev_s911",
    "ev_ecl",
    "ev_trag",
    "ev_hol",
    "season"
   ]
  },
  "scorePick": null,
  "scorer": null,
  "solid": [],
  "at": "2026-12-25T06:49:24Z",
  "kick": "2026-12-25T19:30:00.000Z"
 },
 "boston-celtics-portland-trail-blazers-2026-12-23": {
  "outs": [
   "home",
   "away"
  ],
  "labels": {
   "home": "Boston Celtics win",
   "away": "Portland Trail Blazers win"
  },
  "proj": {
   "home": 0.4,
   "away": 0.6
  },
  "gap": 10,
  "z": {
   "home": 0.215,
   "away": 1.229
  },
  "lean": null,
  "pass": true,
  "fav": {
   "away": [
    "team",
    "lib",
    "sky",
    "phrase",
    "num",
    "doy",
    "chain",
    "echo",
    "ev_soc",
    "ev_s911",
    "ev_moon",
    "ev_hist",
    "season"
   ],
   "home": [
    "name",
    "datec",
    "bday",
    "teamdate",
    "ev_pap",
    "ev_ecl",
    "ev_pi",
    "ev_trag",
    "ev_sport",
    "ev_hol",
    "club"
   ]
  },
  "scorePick": null,
  "scorer": "Paul George",
  "solid": [],
  "at": "2026-12-23T16:48:59Z",
  "kick": "2026-12-24T00:30:00.000Z"
 },
 "bournemouth-aston-villa-2027-01-02": {
  "v": 16,
  "outs": [
   "home",
   "draw",
   "away"
  ],
  "labels": {
   "home": "AFC Bournemouth win",
   "draw": "Draw",
   "away": "Aston Villa win"
  },
  "proj": {
   "home": 0.582,
   "draw": 0.21,
   "away": 0.208
  },
  "gap": 10,
  "z": {
   "home": 1.843,
   "draw": -0.698,
   "away": -0.728
  },
  "lean": "home",
  "pass": false,
  "fav": {
   "away": [
    "team",
    "name",
    "bday"
   ],
   "home": [
    "datec",
    "teamdate",
    "echo",
    "club"
   ],
   "draw": [
    "chain"
   ]
  },
  "scorePick": "2-1",
  "scorer": null,
  "solid": [],
  "odds": {
   "home": 2.2,
   "draw": 3.65,
   "away": 3.2
  },
  "at": "2027-01-02T15:43:14Z",
  "kick": "2027-01-02T17:30:00.000Z"
 },
 "bournemouth-coventry-2026-12-19": {
  "outs": [
   "home",
   "draw",
   "away"
  ],
  "labels": {
   "home": "AFC Bournemouth win",
   "draw": "Draw",
   "away": "Coventry City win"
  },
  "proj": {
   "home": 0.294,
   "draw": 0.3,
   "away": 0.406
  },
  "z": {
   "home": 0.572,
   "draw": 0.621,
   "away": 1.383
  },
  "lean": "away",
  "scorePick": "1-2",
  "scorer": "Brandon Thomas-Asante",
  "solid": [
   "Jack Rudoni",
   "Justin Kluivert"
  ],
  "at": "2026-12-19T14:57:03Z",
  "kick": "2026-12-19T15:00:00.000Z"
 },
 "brentford-crystal-palace-2027-01-02": {
  "v": 15,
  "outs": [
   "home",
   "draw",
   "away"
  ],
  "labels": {
   "home": "Brentford win",
   "draw": "Draw",
   "away": "Crystal Palace win"
  },
  "proj": {
   "home": 0.336,
   "draw": 0.417,
   "away": 0.247
  },
  "gap": 10,
  "z": {
   "home": -0.451,
   "draw": 0.09,
   "away": -1.214
  },
  "lean": "home",
  "pass": false,
  "fav": {
   "home": [
    "team",
    "club"
   ],
   "draw": [
    "name",
    "datec",
    "teamdate",
    "chain"
   ],
   "away": [
    "season"
   ]
  },
  "scorePick": "2-0",
  "scorer": null,
  "solid": [],
  "at": "2027-01-02T00:02:15Z",
  "kick": "2027-01-02T15:00:00.000Z"
 },
 "brentford-newcastle-2026-12-19": {
  "outs": [
   "home",
   "draw",
   "away"
  ],
  "labels": {
   "home": "Brentford win",
   "draw": "Draw",
   "away": "Newcastle United win"
  },
  "proj": {
   "home": 0.341,
   "draw": 0.148,
   "away": 0.511
  },
  "z": {
   "home": 0.963,
   "draw": -1.12,
   "away": 1.972
  },
  "lean": "away",
  "scorePick": "1-2",
  "scorer": "Igor Thiago",
  "solid": [],
  "at": "2026-12-19T09:12:47Z",
  "kick": "2026-12-19T12:30:00.000Z"
 },
 "brest-marseille-2027-01-02": {
  "v": 16,
  "outs": [
   "home",
   "draw",
   "away"
  ],
  "labels": {
   "home": "Brest win",
   "draw": "Draw",
   "away": "Marseille win"
  },
  "proj": {
   "home": 0.25,
   "draw": 0.376,
   "away": 0.374
  },
  "gap": 10,
  "z": {
   "home": -1.062,
   "draw": -0.043,
   "away": -0.051
  },
  "lean": "away",
  "pass": false,
  "fav": {
   "away": [
    "datec",
    "echo",
    "club"
   ],
   "draw": [
    "phrase",
    "teamdate"
   ]
  },
  "scorePick": "1-2",
  "scorer": null,
  "solid": [],
  "odds": {
   "home": 2.9,
   "draw": 3.65,
   "away": 2.35
  },
  "at": "2027-01-02T15:43:14Z",
  "kick": "2027-01-02T16:00:00.000Z"
 },
 "brighton-ipswich-2026-12-20": {
  "outs": [
   "home",
   "draw",
   "away"
  ],
  "labels": {
   "home": "Brighton & Hove Albion win",
   "draw": "Draw",
   "away": "Ipswich Town win"
  },
  "proj": {
   "home": 0.232,
   "draw": 0.43,
   "away": 0.338
  },
  "z": {
   "home": -0.377,
   "draw": 1.174,
   "away": 0.569
  },
  "lean": null,
  "scorePick": "1-2",
  "scorer": null,
  "solid": [],
  "at": "2026-12-20T13:34:25Z",
  "kick": "2026-12-20T14:00:00.000Z"
 },
 "brighton-manchester-united-2027-01-02": {
  "v": 15,
  "outs": [
   "home",
   "draw",
   "away"
  ],
  "labels": {
   "home": "Brighton & Hove Albion win",
   "draw": "Draw",
   "away": "Manchester United win"
  },
  "proj": {
   "home": 0.261,
   "draw": 0.232,
   "away": 0.508
  },
  "gap": 10,
  "z": {
   "home": -0.818,
   "draw": -1.113,
   "away": 0.848
  },
  "lean": "away",
  "pass": false,
  "fav": {
   "draw": [
    "name"
   ],
   "away": [
    "bday",
    "teamdate",
    "chain"
   ],
   "home": [
    "ann",
    "echo"
   ]
  },
  "scorePick": "0-2",
  "scorer": null,
  "solid": [],
  "at": "2027-01-02T00:02:15Z",
  "kick": "2027-01-02T12:30:00.000Z"
 },
 "brooklyn-nets-new-orleans-pelicans-2026-12-26": {
  "v": 2,
  "outs": [
   "home",
   "away"
  ],
  "labels": {
   "home": "Brooklyn Nets win",
   "away": "New Orleans Pelicans win"
  },
  "proj": {
   "home": 0.506,
   "away": 0.494
  },
  "gap": 10,
  "z": {
   "home": 0.452,
   "away": 0.395
  },
  "lean": null,
  "pass": true,
  "fav": {
   "away": [
    "team",
    "lib",
    "sky",
    "bday",
    "teamdate",
    "echo",
    "ev_soc",
    "ev_pap",
    "ev_pi",
    "ev_hist",
    "club"
   ],
   "home": [
    "datec",
    "num",
    "doy",
    "chain",
    "ev_s911",
    "ev_ecl",
    "ev_moon",
    "ev_trag",
    "ev_sport",
    "season"
   ]
  },
  "scorePick": null,
  "scorer": null,
  "solid": [],
  "at": "2026-12-26T00:01:50Z",
  "kick": "2026-12-26T23:00:00.000Z"
 },
 "brooklyn-nets-san-antonio-spurs-2026-12-23": {
  "outs": [
   "home",
   "away"
  ],
  "labels": {
   "home": "Brooklyn Nets win",
   "away": "San Antonio Spurs win"
  },
  "proj": {
   "home": 0.642,
   "away": 0.358
  },
  "gap": 10,
  "z": {
   "home": 0.627,
   "away": -0.833
  },
  "lean": null,
  "pass": true,
  "fav": {
   "home": [
    "team",
    "datec",
    "sky",
    "num",
    "teamdate",
    "ev_s911",
    "ev_pap",
    "ev_ecl",
    "ev_pi",
    "ev_trag",
    "ev_hist",
    "ev_sport",
    "ev_hol",
    "season",
    "club"
   ],
   "away": [
    "name",
    "lib",
    "doy",
    "bday",
    "age",
    "echo",
    "ev_soc"
   ]
  },
  "scorePick": null,
  "scorer": "Dylan Harper",
  "solid": [],
  "at": "2026-12-23T16:48:59Z",
  "kick": "2026-12-24T00:30:00.000Z"
 },
 "buffalo-sabres-calgary-flames-2026-12-15": {
  "outs": [
   "home",
   "away"
  ],
  "labels": {
   "home": "Buffalo Sabres win",
   "away": "Calgary Flames win"
  },
  "proj": {
   "home": 0.534,
   "away": 0.466
  },
  "z": {
   "home": 2.073,
   "away": 1.735
  },
  "lean": null,
  "scorePick": "7-2",
  "scorer": "Josh Doan",
  "solid": [
   "Zach Benson",
   "Joel Farabee"
  ],
  "at": "2026-12-15T20:17:48Z",
  "kick": "2026-12-16T00:00:00.000Z"
 },
 "buffalo-sabres-detroit-red-wings-2026-12-28": {
  "v": 4,
  "outs": [
   "home",
   "away"
  ],
  "labels": {
   "home": "Buffalo Sabres win",
   "away": "Detroit Red Wings win"
  },
  "proj": {
   "home": 0.625,
   "away": 0.375
  },
  "gap": 10,
  "z": {
   "home": 0.297,
   "away": -0.98
  },
  "lean": "home",
  "pass": false,
  "fav": {
   "away": [
    "team",
    "sky",
    "phrase",
    "chain",
    "ev_soc",
    "ev_s911",
    "ev_trag",
    "ev_hist",
    "ev_sport",
    "club"
   ],
   "home": [
    "name",
    "lib",
    "datec",
    "num",
    "doy",
    "teamdate",
    "age",
    "ev_pap",
    "ev_ecl",
    "ev_pi",
    "ev_moon",
    "ev_hol",
    "season"
   ]
  },
  "scorePick": "7-2",
  "scorer": "Lucas Raymond",
  "solid": [
   "Emmitt Finnie",
   "Alex DeBrincat"
  ],
  "at": "2026-12-28T00:01:20Z",
  "kick": "2026-12-29T00:00:00.000Z"
 },
 "buffalo-sabres-los-angeles-kings-2026-12-20": {
  "outs": [
   "home",
   "away"
  ],
  "labels": {
   "home": "Buffalo Sabres win",
   "away": "Los Angeles Kings win"
  },
  "proj": {
   "home": 0.677,
   "away": 0.323
  },
  "gap": 10,
  "z": {
   "home": 1.199,
   "away": -0.655
  },
  "lean": "home",
  "scorePick": "7-2",
  "scorer": "Josh Norris",
  "solid": [
   "Zach Benson",
   "Andre Lee"
  ],
  "at": "2026-12-20T19:59:38Z",
  "kick": "2026-12-20T23:00:00.000Z"
 },
 "buffalo-sabres-montreal-canadiens-2026-12-18": {
  "outs": [
   "home",
   "away"
  ],
  "labels": {
   "home": "Buffalo Sabres win",
   "away": "Montreal Canadiens win"
  },
  "proj": {
   "home": 0.272,
   "away": 0.728
  },
  "z": {
   "home": -0.694,
   "away": 1.771
  },
  "lean": "away",
  "scorePick": "1-2",
  "scorer": "Zach Benson",
  "solid": [
   "Cole Caufield"
  ],
  "at": "2026-12-18T13:46:27Z",
  "kick": "2026-12-19T00:30:00.000Z"
 },
 "buffalo-sabres-new-jersey-devils-2026-12-26": {
  "v": 2,
  "outs": [
   "home",
   "away"
  ],
  "labels": {
   "home": "Buffalo Sabres win",
   "away": "New Jersey Devils win"
  },
  "proj": {
   "home": 0.332,
   "away": 0.668
  },
  "gap": 10,
  "z": {
   "home": 0.224,
   "away": 1.977
  },
  "lean": "away",
  "pass": false,
  "fav": {
   "home": [
    "team",
    "name",
    "num",
    "doy",
    "chain",
    "ev_ecl",
    "ev_pi",
    "ev_moon",
    "ev_trag",
    "ev_hol",
    "season"
   ],
   "away": [
    "lib",
    "datec",
    "sky",
    "phrase",
    "bday",
    "teamdate",
    "ev_soc",
    "ev_s911",
    "ev_pap",
    "ev_hist",
    "ev_sport",
    "club"
   ]
  },
  "scorePick": "1-2",
  "scorer": "Jack Hughes",
  "solid": [
   "Jack Quinn",
   "Josh Norris"
  ],
  "at": "2026-12-26T00:01:50Z",
  "kick": "2026-12-27T00:00:00.000Z"
 },
 "cagliari-genoa-2027-01-02": {
  "v": 15,
  "outs": [
   "home",
   "draw",
   "away"
  ],
  "labels": {
   "home": "Cagliari win",
   "draw": "Draw",
   "away": "Genoa win"
  },
  "proj": {
   "home": 0.303,
   "draw": 0.228,
   "away": 0.469
  },
  "gap": 10,
  "z": {
   "home": -0.82,
   "draw": -1.528,
   "away": 0.276
  },
  "lean": "away",
  "pass": false,
  "fav": {
   "away": [
    "team",
    "teamdate"
   ],
   "draw": [
    "echo"
   ]
  },
  "scorePick": "1-2",
  "scorer": null,
  "solid": [],
  "at": "2027-01-02T00:02:15Z",
  "kick": "2027-01-02T11:30:00.000Z"
 },
 "calgary-flames-san-jose-sharks-2026-12-29": {
  "v": 5,
  "outs": [
   "home",
   "away"
  ],
  "labels": {
   "home": "Calgary Flames win",
   "away": "San Jose Sharks win"
  },
  "proj": {
   "home": 0.448,
   "away": 0.552
  },
  "gap": 10,
  "z": {
   "home": -0.993,
   "away": -0.47
  },
  "lean": "home",
  "pass": false,
  "fav": {
   "away": [
    "team",
    "lib",
    "datec",
    "num",
    "bday",
    "age",
    "echo",
    "ev_pap",
    "ev_moon",
    "ev_hist",
    "season",
    "club"
   ],
   "home": [
    "name",
    "sky",
    "doy",
    "teamdate",
    "chain",
    "ev_soc",
    "ev_s911",
    "ev_ecl",
    "ev_trag",
    "ev_sport",
    "ev_hol"
   ]
  },
  "scorePick": "5-1",
  "scorer": "Tyler Toffoli",
  "solid": [
   "Alexander Wennberg",
   "Joel Farabee"
  ],
  "at": "2026-12-29T15:01:16Z",
  "kick": "2026-12-30T01:00:00.000Z"
 },
 "calgary-flames-vancouver-canucks-2026-12-26": {
  "v": 2,
  "outs": [
   "home",
   "away"
  ],
  "labels": {
   "home": "Calgary Flames win",
   "away": "Vancouver Canucks win"
  },
  "proj": {
   "home": 0.611,
   "away": 0.389
  },
  "gap": 10,
  "z": {
   "home": 0.249,
   "away": -0.878
  },
  "lean": null,
  "pass": true,
  "fav": {
   "home": [
    "team",
    "name",
    "phrase",
    "num",
    "bday",
    "chain",
    "ev_soc",
    "ev_ecl",
    "ev_moon",
    "ev_trag",
    "ev_hist",
    "ev_sport",
    "ev_hol",
    "season"
   ],
   "away": [
    "lib",
    "datec",
    "sky",
    "doy",
    "teamdate",
    "echo",
    "ev_s911",
    "ev_pap",
    "ev_pi",
    "club"
   ]
  },
  "scorePick": "2-1",
  "scorer": "Marco Rossi",
  "solid": [
   "Brock Boeser"
  ],
  "at": "2026-12-26T00:01:50Z",
  "kick": "2026-12-27T03:00:00.000Z"
 },
 "calgary-flames-winnipeg-jets-2026-12-31": {
  "v": 14,
  "outs": [
   "home",
   "away"
  ],
  "labels": {
   "home": "Calgary Flames win",
   "away": "Winnipeg Jets win"
  },
  "proj": {
   "home": 0.288,
   "away": 0.712
  },
  "gap": 10,
  "z": {
   "home": 0.05,
   "away": 2.317
  },
  "lean": "home",
  "pass": false,
  "fav": {
   "away": [
    "team",
    "name",
    "num",
    "doy",
    "teamdate",
    "chain"
   ],
   "home": [
    "lib",
    "datec",
    "age",
    "echo",
    "season",
    "club"
   ]
  },
  "scorePick": "5-1",
  "scorer": "Matt Coronato",
  "solid": [
   "Mark Scheifele",
   "Kyle Connor"
  ],
  "at": "2026-12-31T15:47:33Z",
  "kick": "2027-01-01T01:00:00.000Z"
 },
 "carolina-hurricanes-nashville-predators-2027-01-02": {
  "v": 16,
  "outs": [
   "home",
   "away"
  ],
  "labels": {
   "home": "Carolina Hurricanes win",
   "away": "Nashville Predators win"
  },
  "proj": {
   "home": 0.386,
   "away": 0.614
  },
  "gap": 10,
  "z": {
   "home": -0.232,
   "away": 0.927
  },
  "lean": "home",
  "pass": false,
  "fav": {
   "home": [
    "team",
    "datec",
    "teamdate",
    "age"
   ],
   "away": [
    "name",
    "echo",
    "season"
   ]
  },
  "scorePick": "5-3",
  "scorer": "Andrei Svechnikov",
  "solid": [],
  "odds": {
   "home": 1.27,
   "away": 3.95
  },
  "at": "2027-01-02T15:43:14Z",
  "kick": "2027-01-03T00:00:00.000Z"
 },
 "carolina-hurricanes-pittsburgh-penguins-2026-12-26": {
  "v": 2,
  "outs": [
   "home",
   "away"
  ],
  "labels": {
   "home": "Carolina Hurricanes win",
   "away": "Pittsburgh Penguins win"
  },
  "proj": {
   "home": 0.281,
   "away": 0.719
  },
  "gap": 10,
  "z": {
   "home": 0.048,
   "away": 2.397
  },
  "lean": "away",
  "pass": false,
  "fav": {
   "away": [
    "team",
    "name",
    "datec",
    "phrase",
    "num",
    "doy",
    "age",
    "ev_s911",
    "ev_pap",
    "ev_pi",
    "ev_moon",
    "ev_trag",
    "ev_hist",
    "ev_sport",
    "club"
   ],
   "home": [
    "lib",
    "sky",
    "bday",
    "teamdate",
    "echo",
    "ev_soc",
    "ev_ecl"
   ]
  },
  "scorePick": "3-7",
  "scorer": "Andrei Svechnikov",
  "solid": [
   "Mark Jankowski",
   "Jackson Blake"
  ],
  "at": "2026-12-26T00:01:50Z",
  "kick": "2026-12-27T00:00:00.000Z"
 },
 "carolina-hurricanes-tampa-bay-lightning-2026-12-28": {
  "v": 4,
  "outs": [
   "home",
   "away"
  ],
  "labels": {
   "home": "Carolina Hurricanes win",
   "away": "Tampa Bay Lightning win"
  },
  "proj": {
   "home": 0.236,
   "away": 0.764
  },
  "gap": 10,
  "z": {
   "home": 0.129,
   "away": 3.072
  },
  "lean": "away",
  "pass": false,
  "fav": {
   "away": [
    "team",
    "lib",
    "datec",
    "phrase",
    "doy",
    "bday",
    "teamdate",
    "age",
    "ev_s911",
    "ev_ecl",
    "ev_pi",
    "ev_sport",
    "ev_hol",
    "club"
   ],
   "home": [
    "name",
    "sky",
    "chain",
    "echo",
    "ev_soc",
    "ev_pap",
    "ev_moon",
    "ev_hist"
   ]
  },
  "scorePick": "1-2",
  "scorer": "John Carlson",
  "solid": [
   "Nikolaj Ehlers",
   "Andrei Svechnikov"
  ],
  "at": "2026-12-28T00:01:20Z",
  "kick": "2026-12-29T00:00:00.000Z"
 },
 "celta-vigo-atletico-madrid-2026-12-20": {
  "outs": [
   "home",
   "draw",
   "away"
  ],
  "labels": {
   "home": "Celta Vigo win",
   "draw": "Draw",
   "away": "Atletico Madrid win"
  },
  "proj": {
   "home": 0.292,
   "draw": 0.375,
   "away": 0.334
  },
  "z": {
   "home": -0.236,
   "draw": 0.39,
   "away": 0.1
  },
  "lean": null,
  "scorePick": "1-3",
  "scorer": null,
  "solid": [],
  "at": "2026-12-20T13:34:25Z",
  "kick": "2026-12-20T15:15:00.000Z"
 },
 "charlotte-hornets-cleveland-cavaliers-2027-01-02": {
  "v": 16,
  "outs": [
   "home",
   "away"
  ],
  "labels": {
   "home": "Charlotte Hornets win",
   "away": "Cleveland Cavaliers win"
  },
  "proj": {
   "home": 0.286,
   "away": 0.714
  },
  "gap": 10,
  "z": {
   "home": -1.274,
   "away": 1.012
  },
  "lean": "away",
  "pass": false,
  "fav": {
   "away": [
    "team",
    "name",
    "teamdate"
   ],
   "home": [
    "echo"
   ]
  },
  "scorePick": null,
  "scorer": "Donovan Mitchell",
  "solid": [],
  "odds": {
   "home": 2.09,
   "away": 1.78
  },
  "at": "2027-01-02T15:46:23Z",
  "kick": "2027-01-02T18:00:00.000Z"
 },
 "charlotte-hornets-orlando-magic-2026-12-29": {
  "v": 5,
  "outs": [
   "home",
   "away"
  ],
  "labels": {
   "home": "Charlotte Hornets win",
   "away": "Orlando Magic win"
  },
  "proj": {
   "home": 0.337,
   "away": 0.663
  },
  "gap": 10,
  "z": {
   "home": -0.604,
   "away": 1.09
  },
  "lean": "away",
  "pass": false,
  "fav": {
   "home": [
    "team",
    "lib",
    "datec",
    "bday",
    "ev_soc",
    "ev_pap",
    "ev_moon",
    "ev_hist",
    "ev_hol",
    "club"
   ],
   "away": [
    "name",
    "sky",
    "num",
    "doy",
    "teamdate",
    "chain",
    "ev_s911",
    "ev_ecl",
    "ev_trag",
    "ev_sport",
    "season"
   ]
  },
  "scorePick": null,
  "scorer": null,
  "solid": [],
  "at": "2026-12-29T15:01:16Z",
  "kick": "2026-12-30T00:00:00.000Z"
 },
 "charlotte-hornets-san-antonio-spurs-2026-12-31": {
  "v": 14,
  "outs": [
   "home",
   "away"
  ],
  "labels": {
   "home": "Charlotte Hornets win",
   "away": "San Antonio Spurs win"
  },
  "proj": {
   "home": 0.588,
   "away": 0.412
  },
  "gap": 10,
  "z": {
   "home": -1.188,
   "away": -2.078
  },
  "lean": "home",
  "pass": false,
  "fav": {
   "away": [
    "team",
    "name",
    "lib",
    "datec",
    "club"
   ],
   "home": [
    "num",
    "teamdate",
    "season"
   ]
  },
  "scorePick": null,
  "scorer": "Brandon Miller",
  "solid": [
   "Stephon Castle"
  ],
  "at": "2026-12-31T15:47:33Z",
  "kick": "2026-12-31T18:00:00.000Z"
 },
 "chelsea-aston-villa-2026-12-21": {
  "outs": [
   "home",
   "draw",
   "away"
  ],
  "labels": {
   "home": "Chelsea win",
   "draw": "Draw",
   "away": "Aston Villa win"
  },
  "proj": {
   "home": 0.39,
   "draw": 0.324,
   "away": 0.286
  },
  "gap": 10,
  "z": {
   "home": 0.897,
   "draw": 0.436,
   "away": 0.117
  },
  "lean": null,
  "scorePick": "2-1",
  "scorer": null,
  "solid": [],
  "at": "2026-12-20T19:37:55Z",
  "kick": "2026-12-21T20:00:00.000Z"
 },
 "chicago-blackhawks-boston-bruins-2027-01-01": {
  "v": 15,
  "outs": [
   "home",
   "away"
  ],
  "labels": {
   "home": "Chicago Blackhawks win",
   "away": "Boston Bruins win"
  },
  "proj": {
   "home": 0.72,
   "away": 0.28
  },
  "gap": 10,
  "z": {
   "home": 1.616,
   "away": -0.748
  },
  "lean": "home",
  "pass": false,
  "fav": {
   "home": [
    "team",
    "bday",
    "teamdate",
    "club"
   ],
   "away": [
    "name",
    "datec",
    "echo"
   ]
  },
  "scorePick": "6-2",
  "scorer": "Frank Nazar",
  "solid": [
   "Pavel Zacha"
  ],
  "at": "2027-01-01T19:30:10Z",
  "kick": "2027-01-01T20:00:00.000Z"
 },
 "chicago-blackhawks-ottawa-senators-2026-12-20": {
  "outs": [
   "home",
   "away"
  ],
  "labels": {
   "home": "Chicago Blackhawks win",
   "away": "Ottawa Senators win"
  },
  "proj": {
   "home": 0.226,
   "away": 0.774
  },
  "z": {
   "home": -0.721,
   "away": 2.35
  },
  "lean": "away",
  "scorePick": "1-2",
  "scorer": "Michael Amadio",
  "solid": [
   "Ryan Donato"
  ],
  "at": "2026-12-20T07:21:44Z",
  "kick": "2026-12-20T13:00:00.000Z"
 },
 "chicago-blackhawks-philadelphia-flyers-2026-12-27": {
  "v": 3,
  "outs": [
   "home",
   "away"
  ],
  "labels": {
   "home": "Chicago Blackhawks win",
   "away": "Philadelphia Flyers win"
  },
  "proj": {
   "home": 0.247,
   "away": 0.753
  },
  "gap": 10,
  "z": {
   "home": -0.97,
   "away": 1.817
  },
  "lean": "away",
  "pass": false,
  "fav": {
   "away": [
    "team",
    "lib",
    "datec",
    "sky",
    "doy",
    "bday",
    "age",
    "chain",
    "echo",
    "ev_soc",
    "ev_s911",
    "ev_moon",
    "ev_hist",
    "ev_hol",
    "season"
   ],
   "home": [
    "name",
    "teamdate",
    "ev_pap",
    "ev_ecl",
    "ev_pi",
    "ev_trag",
    "ev_sport",
    "club"
   ]
  },
  "scorePick": "1-7",
  "scorer": "Christian Dvorak",
  "solid": [],
  "at": "2026-12-27T17:32:29Z",
  "kick": "2026-12-27T20:00:00.000Z"
 },
 "chicago-blackhawks-vegas-golden-knights-2026-12-29": {
  "v": 5,
  "outs": [
   "home",
   "away"
  ],
  "labels": {
   "home": "Chicago Blackhawks win",
   "away": "Vegas Golden Knights win"
  },
  "proj": {
   "home": 0.46,
   "away": 0.54
  },
  "gap": 10,
  "z": {
   "home": -1.37,
   "away": -0.967
  },
  "lean": "home",
  "pass": false,
  "fav": {
   "home": [
    "team",
    "name",
    "lib",
    "sky",
    "doy",
    "echo",
    "ev_soc",
    "ev_s911",
    "ev_pap",
    "ev_ecl",
    "ev_pi",
    "ev_moon",
    "ev_trag",
    "ev_sport",
    "ev_hol",
    "club"
   ],
   "away": [
    "datec",
    "bday",
    "teamdate",
    "age",
    "chain",
    "ev_hist",
    "season"
   ]
  },
  "scorePick": "4-1",
  "scorer": "Tomas Hertl",
  "solid": [
   "William Karlsson",
   "Mark Stone"
  ],
  "at": "2026-12-29T15:01:16Z",
  "kick": "2026-12-30T01:00:00.000Z"
 },
 "chicago-bulls-boston-celtics-2026-12-30": {
  "v": 10,
  "outs": [
   "home",
   "away"
  ],
  "labels": {
   "home": "Chicago Bulls win",
   "away": "Boston Celtics win"
  },
  "proj": {
   "home": 0.49,
   "away": 0.51
  },
  "gap": 10,
  "z": {
   "home": 0.463,
   "away": 0.563
  },
  "lean": "away",
  "pass": false,
  "fav": {
   "home": [
    "team",
    "num",
    "doy",
    "chain"
   ],
   "away": [
    "name",
    "lib",
    "datec",
    "bday",
    "teamdate",
    "age",
    "echo",
    "season",
    "club"
   ]
  },
  "scorePick": null,
  "scorer": "Matas Buzelis",
  "solid": [
   "Paul George"
  ],
  "at": "2026-12-30T20:04:47Z",
  "kick": "2026-12-31T01:00:00.000Z"
 },
 "chicago-bulls-detroit-pistons-2026-12-26": {
  "v": 2,
  "outs": [
   "home",
   "away"
  ],
  "labels": {
   "home": "Chicago Bulls win",
   "away": "Detroit Pistons win"
  },
  "proj": {
   "home": 0.156,
   "away": 0.844
  },
  "gap": 10,
  "z": {
   "home": -2.152,
   "away": 2.06
  },
  "lean": null,
  "pass": true,
  "fav": {
   "away": [
    "team",
    "name",
    "doy",
    "bday",
    "age",
    "chain",
    "ev_soc",
    "ev_s911",
    "ev_pap",
    "ev_ecl",
    "ev_pi",
    "ev_moon",
    "ev_trag",
    "ev_sport",
    "ev_hol"
   ],
   "home": [
    "lib",
    "datec",
    "sky",
    "ev_hist",
    "club"
   ]
  },
  "scorePick": null,
  "scorer": "John Collins",
  "solid": [],
  "at": "2026-12-26T00:01:50Z",
  "kick": "2026-12-27T01:00:00.000Z"
 },
 "chicago-bulls-los-angeles-lakers-2027-01-02": {
  "v": 16,
  "outs": [
   "home",
   "away"
  ],
  "labels": {
   "home": "Chicago Bulls win",
   "away": "Los Angeles Lakers win"
  },
  "proj": {
   "home": 0.255,
   "away": 0.745
  },
  "gap": 10,
  "z": {
   "home": -0.906,
   "away": 1.776
  },
  "lean": "away",
  "pass": false,
  "fav": {
   "away": [
    "team",
    "datec",
    "teamdate"
   ],
   "home": [
    "bday",
    "echo",
    "club"
   ]
  },
  "scorePick": null,
  "scorer": null,
  "solid": [],
  "odds": {
   "home": 3.31,
   "away": 1.35
  },
  "at": "2027-01-02T15:46:23Z",
  "kick": "2027-01-03T01:00:00.000Z"
 },
 "cleveland-cavaliers-la-clippers-2026-12-31": {
  "v": 14,
  "outs": [
   "home",
   "away"
  ],
  "labels": {
   "home": "Cleveland Cavaliers win",
   "away": "LA Clippers win"
  },
  "proj": {
   "home": 0.802,
   "away": 0.198
  },
  "gap": 10,
  "z": {
   "home": 3.009,
   "away": -0.494
  },
  "lean": "home",
  "pass": false,
  "fav": {
   "home": [
    "team",
    "name",
    "lib",
    "datec",
    "num",
    "doy",
    "bday",
    "teamdate"
   ],
   "away": [
    "season",
    "club"
   ]
  },
  "scorePick": null,
  "scorer": null,
  "solid": [],
  "at": "2026-12-31T15:47:33Z",
  "kick": "2026-12-31T20:00:00.000Z"
 },
 "cleveland-cavaliers-washington-wizards-2026-12-27": {
  "v": 3,
  "outs": [
   "home",
   "away"
  ],
  "labels": {
   "home": "Cleveland Cavaliers win",
   "away": "Washington Wizards win"
  },
  "proj": {
   "home": 0.391,
   "away": 0.609
  },
  "gap": 10,
  "z": {
   "home": 0.456,
   "away": 1.563
  },
  "lean": "away",
  "pass": false,
  "fav": {
   "away": [
    "team",
    "name",
    "datec",
    "sky",
    "num",
    "doy",
    "teamdate",
    "chain",
    "ev_soc",
    "ev_s911",
    "ev_pap",
    "ev_ecl",
    "ev_pi",
    "ev_sport",
    "club"
   ],
   "home": [
    "lib",
    "bday",
    "age",
    "echo",
    "ev_moon",
    "ev_trag",
    "ev_hist",
    "ev_hol",
    "season"
   ]
  },
  "scorePick": null,
  "scorer": null,
  "solid": [],
  "at": "2026-12-27T17:32:29Z",
  "kick": "2026-12-27T23:00:00.000Z"
 },
 "colorado-avalanche-carolina-hurricanes-2026-12-18": {
  "outs": [
   "home",
   "away"
  ],
  "labels": {
   "home": "Colorado Avalanche win",
   "away": "Carolina Hurricanes win"
  },
  "proj": {
   "home": 0.528,
   "away": 0.472
  },
  "z": {
   "home": 0.916,
   "away": 0.64
  },
  "lean": null,
  "scorePick": "5-4",
  "scorer": "Brock Nelson",
  "solid": [
   "Martin Necas",
   "Cale Makar"
  ],
  "at": "2026-12-18T13:46:27Z",
  "kick": "2026-12-19T02:00:00.000Z"
 },
 "colorado-avalanche-new-york-islanders-2026-12-16": {
  "outs": [
   "home",
   "away"
  ],
  "labels": {
   "home": "Colorado Avalanche win",
   "away": "New York Islanders win"
  },
  "proj": {
   "home": 0.637,
   "away": 0.363
  },
  "z": {
   "home": 3.384,
   "away": 1.978
  },
  "lean": "home",
  "scorePick": "5-4",
  "scorer": "Gabriel Landeskog",
  "solid": [
   "Artturi Lehkonen"
  ],
  "at": "2026-12-16T14:58:26Z",
  "kick": "2026-12-17T02:00:00.000Z"
 },
 "colorado-avalanche-seattle-kraken-2026-12-20": {
  "outs": [
   "home",
   "away"
  ],
  "labels": {
   "home": "Colorado Avalanche win",
   "away": "Seattle Kraken win"
  },
  "proj": {
   "home": 0.56,
   "away": 0.44
  },
  "gap": 10,
  "z": {
   "home": 0.342,
   "away": -0.262
  },
  "lean": null,
  "scorePick": "6-0",
  "scorer": "Martin Necas",
  "solid": [
   "Matty Beniers",
   "Nicolas Roy"
  ],
  "at": "2026-12-20T19:59:38Z",
  "kick": "2026-12-21T01:00:00.000Z"
 },
 "colorado-avalanche-st-louis-blues-2026-12-29": {
  "v": 5,
  "outs": [
   "home",
   "away"
  ],
  "labels": {
   "home": "Colorado Avalanche win",
   "away": "St. Louis Blues win"
  },
  "proj": {
   "home": 0.445,
   "away": 0.555
  },
  "gap": 10,
  "z": {
   "home": -0.044,
   "away": 0.513
  },
  "lean": "away",
  "pass": false,
  "fav": {
   "away": [
    "team",
    "name",
    "lib",
    "num",
    "doy",
    "chain",
    "ev_soc",
    "ev_pap",
    "ev_sport",
    "season",
    "club"
   ],
   "home": [
    "datec",
    "sky",
    "phrase",
    "bday",
    "teamdate",
    "ev_s911",
    "ev_ecl",
    "ev_pi",
    "ev_moon",
    "ev_trag",
    "ev_hist",
    "ev_hol"
   ]
  },
  "scorePick": "3-6",
  "scorer": "Nathan MacKinnon",
  "solid": [
   "Martin Necas",
   "Brock Nelson"
  ],
  "at": "2026-12-29T15:01:16Z",
  "kick": "2026-12-30T02:00:00.000Z"
 },
 "columbus-blue-jackets-boston-bruins-2027-01-02": {
  "v": 16,
  "outs": [
   "home",
   "away"
  ],
  "labels": {
   "home": "Columbus Blue Jackets win",
   "away": "Boston Bruins win"
  },
  "proj": {
   "home": 0.488,
   "away": 0.512
  },
  "gap": 10,
  "z": {
   "home": -1.536,
   "away": -1.413
  },
  "lean": "home",
  "pass": false,
  "fav": {
   "away": [
    "name",
    "bday",
    "echo",
    "club"
   ],
   "home": [
    "datec"
   ]
  },
  "scorePick": "5-3",
  "scorer": "Kent Johnson",
  "solid": [
   "David Pastrnak",
   "James Hagens"
  ],
  "odds": {
   "home": 1.7,
   "away": 2.2
  },
  "at": "2027-01-02T15:43:14Z",
  "kick": "2027-01-03T00:00:00.000Z"
 },
 "columbus-blue-jackets-carolina-hurricanes-2026-12-15": {
  "outs": [
   "home",
   "away"
  ],
  "labels": {
   "home": "Columbus Blue Jackets win",
   "away": "Carolina Hurricanes win"
  },
  "proj": {
   "home": 0.943,
   "away": 0.057
  },
  "z": {
   "home": 6.436,
   "away": -0.58
  },
  "lean": "home",
  "scorePick": "5-4",
  "scorer": "Kent Johnson",
  "solid": [
   "Mark Jankowski",
   "Taylor Hall"
  ],
  "at": "2026-12-15T20:17:48Z",
  "kick": "2026-12-16T00:00:00.000Z"
 },
 "columbus-blue-jackets-edmonton-oilers-2026-12-27": {
  "v": 3,
  "outs": [
   "home",
   "away"
  ],
  "labels": {
   "home": "Columbus Blue Jackets win",
   "away": "Edmonton Oilers win"
  },
  "proj": {
   "home": 0.292,
   "away": 0.708
  },
  "gap": 10,
  "z": {
   "home": -0.59,
   "away": 1.623
  },
  "lean": "away",
  "pass": false,
  "fav": {
   "away": [
    "team",
    "datec",
    "bday",
    "ev_s911",
    "ev_pap",
    "ev_ecl",
    "ev_moon",
    "ev_trag",
    "season",
    "club"
   ],
   "home": [
    "name",
    "lib",
    "sky",
    "num",
    "doy",
    "teamdate",
    "echo",
    "ev_soc",
    "ev_pi",
    "ev_hist",
    "ev_sport"
   ]
  },
  "scorePick": "2-5",
  "scorer": "Leon Draisaitl",
  "solid": [
   "Mathieu Joseph"
  ],
  "at": "2026-12-27T17:32:29Z",
  "kick": "2026-12-27T23:00:00.000Z"
 },
 "columbus-blue-jackets-los-angeles-kings-2026-12-19": {
  "outs": [
   "home",
   "away"
  ],
  "labels": {
   "home": "Columbus Blue Jackets win",
   "away": "Los Angeles Kings win"
  },
  "proj": {
   "home": 0.356,
   "away": 0.644
  },
  "z": {
   "home": 0.045,
   "away": 1.522
  },
  "lean": "away",
  "scorePick": "1-2",
  "scorer": "Matthew Knies",
  "solid": [
   "Zach Werenski",
   "Kent Johnson"
  ],
  "at": "2026-12-19T09:12:47Z",
  "kick": "2026-12-20T00:00:00.000Z"
 },
 "columbus-blue-jackets-montreal-canadiens-2026-12-22": {
  "outs": [
   "home",
   "away"
  ],
  "labels": {
   "home": "Columbus Blue Jackets win",
   "away": "Montreal Canadiens win"
  },
  "proj": {
   "home": 0.531,
   "away": 0.469
  },
  "gap": 10,
  "z": {
   "home": 0.236,
   "away": -0.077
  },
  "lean": null,
  "pass": true,
  "fav": {
   "away": [
    "team",
    "datec",
    "age",
    "echo",
    "ev_soc",
    "ev_s911",
    "ev_moon",
    "ev_trag",
    "ev_sport",
    "ev_hol",
    "club"
   ],
   "home": [
    "name",
    "lib",
    "sky",
    "num",
    "doy",
    "bday",
    "teamdate",
    "custom",
    "chain",
    "ev_pap",
    "ev_ecl",
    "ev_pi",
    "ev_hist",
    "season"
   ]
  },
  "scorePick": "4-1",
  "scorer": "Charlie Coyle",
  "solid": [
   "Zach Werenski",
   "Matthew Knies"
  ],
  "at": "2026-12-22T07:57:01Z",
  "kick": "2026-12-23T00:00:00.000Z"
 },
 "columbus-blue-jackets-seattle-kraken-2026-12-17": {
  "outs": [
   "home",
   "away"
  ],
  "labels": {
   "home": "Columbus Blue Jackets win",
   "away": "Seattle Kraken win"
  },
  "proj": {
   "home": 0.528,
   "away": 0.472
  },
  "z": {
   "home": 0.746,
   "away": 0.462
  },
  "lean": null,
  "scorePick": "7-3",
  "scorer": "Matty Beniers",
  "solid": [
   "Jordan Eberle"
  ],
  "at": "2026-12-17T06:04:44Z",
  "kick": "2026-12-18T00:00:00.000Z"
 },
 "columbus-blue-jackets-washington-capitals-2026-12-31": {
  "v": 14,
  "outs": [
   "home",
   "away"
  ],
  "labels": {
   "home": "Columbus Blue Jackets win",
   "away": "Washington Capitals win"
  },
  "proj": {
   "home": 0.523,
   "away": 0.477
  },
  "gap": 10,
  "z": {
   "home": 0.707,
   "away": 0.477
  },
  "lean": "home",
  "pass": false,
  "fav": {
   "away": [
    "team",
    "bday",
    "chain",
    "season",
    "club"
   ],
   "home": [
    "name",
    "lib",
    "datec",
    "num",
    "doy",
    "teamdate",
    "age",
    "echo"
   ]
  },
  "scorePick": "7-1",
  "scorer": "Charlie Coyle",
  "solid": [
   "Matthew Knies",
   "Pierre-Luc Dubois"
  ],
  "at": "2026-12-31T15:47:33Z",
  "kick": "2026-12-31T19:00:00.000Z"
 },
 "coventry-brentford-2026-12-30": {
  "v": 10,
  "outs": [
   "home",
   "draw",
   "away"
  ],
  "labels": {
   "home": "Coventry City win",
   "draw": "Draw",
   "away": "Brentford win"
  },
  "proj": {
   "home": 0.188,
   "draw": 0.55,
   "away": 0.261
  },
  "gap": 10,
  "z": {
   "home": -0.401,
   "draw": 2.278,
   "away": 0.416
  },
  "lean": "draw",
  "pass": false,
  "fav": {
   "draw": [
    "team",
    "lib",
    "datec",
    "num",
    "ann",
    "season"
   ],
   "home": [
    "name",
    "doy",
    "bday"
   ],
   "away": [
    "phrase",
    "teamdate",
    "age",
    "custom",
    "club"
   ]
  },
  "scorePick": "1-1",
  "scorer": null,
  "solid": [],
  "at": "2026-12-30T20:14:07Z",
  "kick": "2026-12-30T19:30:00.000Z"
 },
 "coventry-chelsea-2026-12-27": {
  "v": 2,
  "outs": [
   "home",
   "draw",
   "away"
  ],
  "labels": {
   "home": "Coventry City win",
   "draw": "Draw",
   "away": "Chelsea win"
  },
  "proj": {
   "home": 0.182,
   "draw": 0.546,
   "away": 0.271
  },
  "gap": 10,
  "z": {
   "home": -2.239,
   "draw": 0.507,
   "away": -1.243
  },
  "lean": null,
  "pass": true,
  "fav": {
   "draw": [
    "team",
    "name",
    "bday",
    "ann",
    "echo",
    "ev_s911",
    "ev_ecl",
    "ev_pi",
    "ev_hist",
    "ev_sport"
   ],
   "away": [
    "lib",
    "phrase",
    "num",
    "teamdate",
    "age",
    "custom",
    "chain",
    "ev_pap",
    "ev_moon",
    "ev_trag"
   ],
   "home": [
    "sky",
    "ev_soc",
    "club"
   ]
  },
  "scorePick": "1-1",
  "scorer": null,
  "solid": [],
  "at": "2026-12-27T00:01:18Z",
  "kick": "2026-12-27T14:00:00.000Z"
 },
 "crystal-palace-arsenal-2026-12-27": {
  "v": 3,
  "outs": [
   "home",
   "draw",
   "away"
  ],
  "labels": {
   "home": "Crystal Palace win",
   "draw": "Draw",
   "away": "Arsenal win"
  },
  "proj": {
   "home": 0.254,
   "draw": 0.407,
   "away": 0.339
  },
  "gap": 10,
  "z": {
   "home": -0.002,
   "draw": 1.177,
   "away": 0.717
  },
  "lean": "away",
  "pass": false,
  "fav": {
   "draw": [
    "team",
    "sky",
    "num",
    "ann",
    "chain",
    "ev_pap",
    "ev_moon"
   ],
   "home": [
    "name",
    "lib",
    "datec",
    "phrase",
    "bday",
    "age",
    "echo",
    "ev_soc",
    "ev_pi",
    "ev_sport",
    "season"
   ],
   "away": [
    "teamdate",
    "custom",
    "ev_s911",
    "ev_ecl",
    "ev_trag",
    "ev_hist",
    "club"
   ]
  },
  "scorePick": "1-2",
  "scorer": null,
  "solid": [],
  "at": "2026-12-27T17:32:29Z",
  "kick": "2026-12-27T19:00:00.000Z"
 },
 "crystal-palace-bournemouth-2026-12-30": {
  "v": 10,
  "outs": [
   "home",
   "draw",
   "away"
  ],
  "labels": {
   "home": "Crystal Palace win",
   "draw": "Draw",
   "away": "AFC Bournemouth win"
  },
  "proj": {
   "home": 0.267,
   "draw": 0.265,
   "away": 0.468
  },
  "gap": 10,
  "z": {
   "home": 0.276,
   "draw": 0.263,
   "away": 1.684
  },
  "lean": "away",
  "pass": false,
  "fav": {
   "away": [
    "team",
    "datec",
    "ann"
   ],
   "home": [
    "name",
    "phrase",
    "bday",
    "teamdate",
    "custom",
    "echo"
   ],
   "draw": [
    "lib",
    "num",
    "club"
   ]
  },
  "scorePick": "1-3",
  "scorer": null,
  "solid": [],
  "at": "2026-12-30T20:14:07Z",
  "kick": "2026-12-30T19:30:00.000Z"
 },
 "dallas-mavericks-miami-heat-2026-12-29": {
  "v": 5,
  "outs": [
   "home",
   "away"
  ],
  "labels": {
   "home": "Dallas Mavericks win",
   "away": "Miami Heat win"
  },
  "proj": {
   "home": 0.461,
   "away": 0.539
  },
  "gap": 10,
  "z": {
   "home": 0.035,
   "away": 0.425
  },
  "lean": "away",
  "pass": false,
  "fav": {
   "home": [
    "team",
    "sky",
    "bday",
    "age",
    "ev_pap",
    "ev_ecl",
    "ev_pi",
    "ev_sport"
   ],
   "away": [
    "name",
    "lib",
    "datec",
    "num",
    "teamdate",
    "ev_soc",
    "ev_trag",
    "ev_hist",
    "club"
   ]
  },
  "scorePick": null,
  "scorer": "Daniel Gafford",
  "solid": [
   "Bam Adebayo"
  ],
  "at": "2026-12-29T15:01:16Z",
  "kick": "2026-12-30T01:00:00.000Z"
 },
 "dallas-mavericks-phoenix-suns-2026-12-26": {
  "v": 2,
  "outs": [
   "home",
   "away"
  ],
  "labels": {
   "home": "Dallas Mavericks win",
   "away": "Phoenix Suns win"
  },
  "proj": {
   "home": 0.48,
   "away": 0.52
  },
  "gap": 10,
  "z": {
   "home": 2.067,
   "away": 2.269
  },
  "lean": null,
  "pass": true,
  "fav": {
   "away": [
    "team",
    "name",
    "datec",
    "sky",
    "phrase",
    "ev_s911",
    "ev_pi",
    "ev_moon",
    "ev_hol",
    "club"
   ],
   "home": [
    "lib",
    "num",
    "doy",
    "teamdate",
    "chain",
    "echo",
    "ev_soc",
    "ev_pap",
    "ev_ecl",
    "ev_trag",
    "ev_hist",
    "ev_sport",
    "season"
   ]
  },
  "scorePick": null,
  "scorer": "Cooper Flagg",
  "solid": [],
  "at": "2026-12-26T00:01:50Z",
  "kick": "2026-12-27T01:00:00.000Z"
 },
 "dallas-stars-calgary-flames-2026-12-22": {
  "outs": [
   "home",
   "away"
  ],
  "labels": {
   "home": "Dallas Stars win",
   "away": "Calgary Flames win"
  },
  "proj": {
   "home": 0.499,
   "away": 0.501
  },
  "gap": 10,
  "z": {
   "home": 2.966,
   "away": 2.977
  },
  "lean": null,
  "pass": true,
  "fav": {
   "home": [
    "team",
    "lib",
    "phrase",
    "doy",
    "custom",
    "ev_s911",
    "ev_pi",
    "ev_hist",
    "ev_sport",
    "club"
   ],
   "away": [
    "name",
    "datec",
    "sky",
    "num",
    "bday",
    "teamdate",
    "chain",
    "ev_soc",
    "ev_pap",
    "ev_ecl",
    "ev_moon",
    "ev_trag",
    "ev_hol",
    "season"
   ]
  },
  "scorePick": "1-5",
  "scorer": "Roope Hintz",
  "solid": [
   "Matvei Gridin",
   "Wyatt Johnston"
  ],
  "at": "2026-12-22T07:57:01Z",
  "kick": "2026-12-23T01:00:00.000Z"
 },
 "dallas-stars-chicago-blackhawks-2027-01-02": {
  "v": 16,
  "outs": [
   "home",
   "away"
  ],
  "labels": {
   "home": "Dallas Stars win",
   "away": "Chicago Blackhawks win"
  },
  "proj": {
   "home": 0.595,
   "away": 0.405
  },
  "gap": 10,
  "z": {
   "home": 1.729,
   "away": 0.771
  },
  "lean": "home",
  "pass": false,
  "fav": {
   "home": [
    "team",
    "name",
    "bday",
    "teamdate"
   ],
   "away": [
    "datec",
    "season",
    "club"
   ]
  },
  "scorePick": "5-3",
  "scorer": "Oliver Moore",
  "solid": [
   "Wyatt Johnston",
   "Roope Hintz"
  ],
  "odds": {
   "home": 1.34,
   "away": 3.4
  },
  "at": "2027-01-02T15:43:14Z",
  "kick": "2027-01-03T01:00:00.000Z"
 },
 "dallas-stars-new-york-rangers-2026-12-31": {
  "v": 14,
  "outs": [
   "home",
   "away"
  ],
  "labels": {
   "home": "Dallas Stars win",
   "away": "New York Rangers win"
  },
  "proj": {
   "home": 0.691,
   "away": 0.309
  },
  "gap": 10,
  "z": {
   "home": 0.574,
   "away": -1.44
  },
  "lean": "away",
  "pass": false,
  "fav": {
   "home": [
    "team",
    "name",
    "lib",
    "datec",
    "num",
    "doy",
    "bday",
    "teamdate",
    "club"
   ],
   "away": [
    "echo",
    "season"
   ]
  },
  "scorePick": "1-4",
  "scorer": "Roope Hintz",
  "solid": [
   "Will Cuylle",
   "Wyatt Johnston"
  ],
  "at": "2026-12-31T15:47:33Z",
  "kick": "2027-01-01T02:00:00.000Z"
 },
 "dallas-stars-washington-capitals-2026-12-15": {
  "outs": [
   "home",
   "away"
  ],
  "labels": {
   "home": "Dallas Stars win",
   "away": "Washington Capitals win"
  },
  "proj": {
   "home": 0.47,
   "away": 0.53
  },
  "z": {
   "home": 0.585,
   "away": 0.88
  },
  "lean": null,
  "scorePick": "1-5",
  "scorer": "Mikko Rantanen",
  "solid": [
   "Jamie Benn"
  ],
  "at": "2026-12-15T20:17:48Z",
  "kick": "2026-12-16T02:30:00.000Z"
 },
 "denver-nuggets-indiana-pacers-2026-12-27": {
  "v": 3,
  "outs": [
   "home",
   "away"
  ],
  "labels": {
   "home": "Denver Nuggets win",
   "away": "Indiana Pacers win"
  },
  "proj": {
   "home": 0.355,
   "away": 0.645
  },
  "gap": 10,
  "z": {
   "home": -0.592,
   "away": 0.904
  },
  "lean": "away",
  "pass": false,
  "fav": {
   "home": [
    "team",
    "phrase",
    "bday",
    "age",
    "chain",
    "ev_pap",
    "ev_ecl",
    "ev_trag"
   ],
   "away": [
    "name",
    "lib",
    "datec",
    "sky",
    "num",
    "doy",
    "teamdate",
    "ev_soc",
    "ev_s911",
    "ev_pi",
    "ev_moon",
    "ev_hist",
    "ev_sport",
    "season",
    "club"
   ]
  },
  "scorePick": null,
  "scorer": "Jamal Murray",
  "solid": [],
  "at": "2026-12-27T17:32:29Z",
  "kick": "2026-12-28T01:00:00.000Z"
 },
 "denver-nuggets-minnesota-timberwolves-2026-12-28": {
  "v": 4,
  "outs": [
   "home",
   "away"
  ],
  "labels": {
   "home": "Denver Nuggets win",
   "away": "Minnesota Timberwolves win"
  },
  "proj": {
   "home": 0.629,
   "away": 0.371
  },
  "gap": 10,
  "z": {
   "home": 3.071,
   "away": 1.751
  },
  "lean": "home",
  "pass": false,
  "fav": {
   "home": [
    "team",
    "lib",
    "datec",
    "sky",
    "phrase",
    "num",
    "bday",
    "ev_s911",
    "ev_pap",
    "ev_ecl",
    "ev_pi",
    "ev_moon",
    "ev_hist",
    "club"
   ],
   "away": [
    "name",
    "doy",
    "teamdate",
    "chain",
    "echo",
    "ev_soc",
    "ev_trag",
    "ev_sport",
    "ev_hol",
    "season"
   ]
  },
  "scorePick": null,
  "scorer": "Nikola Jokic",
  "solid": [
   "Jaden McDaniels"
  ],
  "at": "2026-12-28T04:00:58Z",
  "kick": "2026-12-29T03:30:00.000Z"
 },
 "denver-nuggets-new-york-knicks-2027-01-02": {
  "v": 16,
  "outs": [
   "home",
   "away"
  ],
  "labels": {
   "home": "Denver Nuggets win",
   "away": "New York Knicks win"
  },
  "proj": {
   "home": 0.438,
   "away": 0.562
  },
  "gap": 10,
  "z": {
   "home": -1.391,
   "away": -0.764
  },
  "lean": "away",
  "pass": false,
  "fav": {
   "away": [
    "team",
    "datec",
    "bday"
   ],
   "home": [
    "club"
   ]
  },
  "scorePick": null,
  "scorer": "Nikola Jokic",
  "solid": [],
  "odds": {
   "home": 1.57,
   "away": 2.46
  },
  "at": "2027-01-02T15:46:23Z",
  "kick": "2027-01-02T22:00:00.000Z"
 },
 "deportivo-real-madrid-2026-12-20": {
  "outs": [
   "home",
   "draw",
   "away"
  ],
  "labels": {
   "home": "Deportivo win",
   "draw": "Draw",
   "away": "Real Madrid win"
  },
  "proj": {
   "home": 0.243,
   "draw": 0.426,
   "away": 0.331
  },
  "gap": 10,
  "z": {
   "home": -0.554,
   "draw": 0.852,
   "away": 0.215
  },
  "lean": null,
  "scorePick": "1-3",
  "scorer": null,
  "solid": [],
  "at": "2026-12-20T19:59:38Z",
  "kick": "2026-12-20T20:00:00.000Z"
 },
 "detroit-pistons-new-orleans-pelicans-2026-12-30": {
  "v": 10,
  "outs": [
   "home",
   "away"
  ],
  "labels": {
   "home": "Detroit Pistons win",
   "away": "New Orleans Pelicans win"
  },
  "proj": {
   "home": 0.62,
   "away": 0.38
  },
  "gap": 10,
  "z": {
   "home": 0.296,
   "away": -0.927
  },
  "lean": "home",
  "pass": false,
  "fav": {
   "away": [
    "team",
    "name",
    "lib",
    "num",
    "doy",
    "chain",
    "season"
   ],
   "home": [
    "datec",
    "bday",
    "teamdate",
    "club"
   ]
  },
  "scorePick": null,
  "scorer": "Michael Porter Jr.",
  "solid": [],
  "at": "2026-12-30T20:04:47Z",
  "kick": "2026-12-31T00:00:00.000Z"
 },
 "detroit-pistons-orlando-magic-2027-01-01": {
  "v": 15,
  "outs": [
   "home",
   "away"
  ],
  "labels": {
   "home": "Detroit Pistons win",
   "away": "Orlando Magic win"
  },
  "proj": {
   "home": 0.849,
   "away": 0.151
  },
  "gap": 10,
  "z": {
   "home": 3.731,
   "away": -0.593
  },
  "lean": "home",
  "pass": false,
  "fav": {
   "away": [
    "team"
   ],
   "home": [
    "datec",
    "teamdate",
    "club"
   ]
  },
  "scorePick": null,
  "scorer": "Daniss Jenkins",
  "solid": [],
  "at": "2027-01-01T19:30:10Z",
  "kick": "2027-01-02T00:30:00.000Z"
 },
 "detroit-pistons-portland-trail-blazers-2026-12-27": {
  "v": 3,
  "outs": [
   "home",
   "away"
  ],
  "labels": {
   "home": "Detroit Pistons win",
   "away": "Portland Trail Blazers win"
  },
  "proj": {
   "home": 0.563,
   "away": 0.437
  },
  "gap": 10,
  "z": {
   "home": 1.05,
   "away": 0.414
  },
  "lean": "home",
  "pass": false,
  "fav": {
   "away": [
    "team",
    "lib",
    "datec",
    "sky",
    "echo",
    "ev_s911",
    "ev_pap",
    "ev_ecl",
    "ev_pi",
    "ev_trag",
    "ev_hist",
    "ev_sport",
    "club"
   ],
   "home": [
    "name",
    "num",
    "doy",
    "bday",
    "teamdate",
    "age",
    "chain",
    "ev_soc",
    "ev_hol",
    "season"
   ]
  },
  "scorePick": null,
  "scorer": "Toumani Camara",
  "solid": [],
  "at": "2026-12-27T17:32:29Z",
  "kick": "2026-12-28T00:00:00.000Z"
 },
 "detroit-red-wings-carolina-hurricanes-2026-12-31": {
  "v": 14,
  "outs": [
   "home",
   "away"
  ],
  "labels": {
   "home": "Detroit Red Wings win",
   "away": "Carolina Hurricanes win"
  },
  "proj": {
   "home": 0.707,
   "away": 0.293
  },
  "gap": 10,
  "z": {
   "home": 1.481,
   "away": -0.721
  },
  "lean": "away",
  "pass": false,
  "fav": {
   "home": [
    "team",
    "name",
    "teamdate",
    "season"
   ],
   "away": [
    "lib",
    "datec",
    "num",
    "doy",
    "bday",
    "chain",
    "club"
   ]
  },
  "scorePick": "2-7",
  "scorer": "Emmitt Finnie",
  "solid": [
   "Mark Jankowski",
   "Alex DeBrincat"
  ],
  "at": "2026-12-31T15:47:33Z",
  "kick": "2026-12-31T19:00:00.000Z"
 },
 "detroit-red-wings-edmonton-oilers-2027-01-02": {
  "v": 16,
  "outs": [
   "home",
   "away"
  ],
  "labels": {
   "home": "Detroit Red Wings win",
   "away": "Edmonton Oilers win"
  },
  "proj": {
   "home": 0.735,
   "away": 0.265
  },
  "gap": 10,
  "z": {
   "home": 1.316,
   "away": -1.232
  },
  "lean": "home",
  "pass": false,
  "fav": {
   "home": [
    "team",
    "name",
    "datec",
    "teamdate",
    "age",
    "echo",
    "club"
   ]
  },
  "scorePick": "7-2",
  "scorer": "Colton Dach",
  "solid": [
   "Vasily Podkolzin",
   "Emmitt Finnie"
  ],
  "odds": {
   "home": 2.2,
   "away": 1.7
  },
  "at": "2027-01-02T15:43:14Z",
  "kick": "2027-01-02T20:30:00.000Z"
 },
 "detroit-red-wings-los-angeles-kings-2026-12-15": {
  "outs": [
   "home",
   "away"
  ],
  "labels": {
   "home": "Detroit Red Wings win",
   "away": "Los Angeles Kings win"
  },
  "proj": {
   "home": 0.493,
   "away": 0.507
  },
  "z": {
   "home": 1.158,
   "away": 1.227
  },
  "lean": null,
  "scorePick": "1-5",
  "scorer": "Emmitt Finnie",
  "solid": [
   "Trevor Moore"
  ],
  "at": "2026-12-15T20:17:48Z",
  "kick": "2026-12-16T00:30:00.000Z"
 },
 "detroit-red-wings-tampa-bay-lightning-2026-12-20": {
  "outs": [
   "home",
   "away"
  ],
  "labels": {
   "home": "Detroit Red Wings win",
   "away": "Tampa Bay Lightning win"
  },
  "proj": {
   "home": 0.441,
   "away": 0.559
  },
  "gap": 10,
  "z": {
   "home": 1.685,
   "away": 2.283
  },
  "lean": "away",
  "scorePick": "2-7",
  "scorer": "Nikita Kucherov",
  "solid": [
   "Lucas Raymond",
   "Anthony Cirelli"
  ],
  "at": "2026-12-20T19:59:38Z",
  "kick": "2026-12-20T22:00:00.000Z"
 },
 "detroit-red-wings-toronto-maple-leafs-2026-12-22": {
  "outs": [
   "home",
   "away"
  ],
  "labels": {
   "home": "Detroit Red Wings win",
   "away": "Toronto Maple Leafs win"
  },
  "proj": {
   "home": 0.478,
   "away": 0.522
  },
  "gap": 10,
  "z": {
   "home": -0.282,
   "away": -0.063
  },
  "lean": null,
  "pass": true,
  "fav": {
   "home": [
    "team",
    "name",
    "datec",
    "phrase",
    "num",
    "custom",
    "chain",
    "ev_soc",
    "ev_pap",
    "ev_pi",
    "ev_moon",
    "ev_trag",
    "ev_sport",
    "season"
   ],
   "away": [
    "lib",
    "sky",
    "doy",
    "bday",
    "teamdate",
    "age",
    "echo",
    "ev_s911",
    "ev_ecl",
    "ev_hist",
    "club"
   ]
  },
  "scorePick": "2-7",
  "scorer": "Lucas Raymond",
  "solid": [
   "William Nylander"
  ],
  "at": "2026-12-22T07:57:01Z",
  "kick": "2026-12-23T00:00:00.000Z"
 },
 "edmonton-oilers-anaheim-ducks-2026-12-20": {
  "outs": [
   "home",
   "away"
  ],
  "labels": {
   "home": "Edmonton Oilers win",
   "away": "Anaheim Ducks win"
  },
  "proj": {
   "home": 0.495,
   "away": 0.505
  },
  "gap": 10,
  "z": {
   "home": 0.726,
   "away": 0.775
  },
  "lean": null,
  "scorePick": "1-7",
  "scorer": "Evan Bouchard",
  "solid": [
   "Leon Draisaitl"
  ],
  "at": "2026-12-20T19:59:38Z",
  "kick": "2026-12-21T00:00:00.000Z"
 },
 "edmonton-oilers-dallas-stars-2026-12-17": {
  "outs": [
   "home",
   "away"
  ],
  "labels": {
   "home": "Edmonton Oilers win",
   "away": "Dallas Stars win"
  },
  "proj": {
   "home": 0.704,
   "away": 0.296
  },
  "z": {
   "home": 1.862,
   "away": -0.306
  },
  "lean": "home",
  "scorePick": "4-2",
  "scorer": "Jason Robertson",
  "solid": [
   "Wyatt Johnston",
   "Jamie Benn"
  ],
  "at": "2026-12-17T06:04:44Z",
  "kick": "2026-12-18T01:00:00.000Z"
 },
 "edmonton-oilers-utah-mammoth-2026-12-19": {
  "outs": [
   "home",
   "away"
  ],
  "labels": {
   "home": "Edmonton Oilers win",
   "away": "Utah Mammoth win"
  },
  "proj": {
   "home": 0.617,
   "away": 0.383
  },
  "z": {
   "home": 2.092,
   "away": 0.895
  },
  "lean": "home",
  "scorePick": "6-3",
  "scorer": "Leon Draisaitl",
  "solid": [
   "Vincent Trocheck",
   "Mathieu Joseph"
  ],
  "at": "2026-12-19T09:12:47Z",
  "kick": "2026-12-19T20:30:00.000Z"
 },
 "espanyol-barcelona-2027-01-02": {
  "v": 16,
  "outs": [
   "home",
   "draw",
   "away"
  ],
  "labels": {
   "home": "Espanyol win",
   "draw": "Draw",
   "away": "Barcelona win"
  },
  "proj": {
   "home": 0.272,
   "draw": 0.44,
   "away": 0.288
  },
  "gap": 10,
  "z": {
   "home": -0.712,
   "draw": 0.495,
   "away": -0.57
  },
  "lean": "away",
  "pass": false,
  "fav": {
   "away": [
    "datec",
    "chain"
   ],
   "draw": [
    "teamdate",
    "club"
   ],
   "home": [
    "echo"
   ]
  },
  "scorePick": "1-4",
  "scorer": null,
  "solid": [],
  "odds": {
   "home": 12,
   "draw": 8,
   "away": 1.19
  },
  "at": "2027-01-02T15:43:14Z",
  "kick": "2027-01-02T20:00:00.000Z"
 },
 "everton-manchester-city-2026-12-29": {
  "v": 4,
  "outs": [
   "home",
   "draw",
   "away"
  ],
  "labels": {
   "home": "Everton win",
   "draw": "Draw",
   "away": "Manchester City win"
  },
  "proj": {
   "home": 0.328,
   "draw": 0.409,
   "away": 0.262
  },
  "gap": 10,
  "z": {
   "home": 0.008,
   "draw": 0.558,
   "away": -0.555
  },
  "lean": "home",
  "pass": false,
  "fav": {
   "home": [
    "team",
    "lib",
    "bday",
    "custom"
   ],
   "draw": [
    "name",
    "datec",
    "sky",
    "num",
    "ev_s911",
    "ev_pi",
    "ev_sport",
    "season"
   ],
   "away": [
    "ann",
    "teamdate",
    "chain",
    "ev_soc",
    "ev_pap",
    "ev_ecl",
    "ev_moon",
    "ev_trag",
    "ev_hist",
    "club"
   ]
  },
  "scorePick": "2-1",
  "scorer": null,
  "solid": [],
  "at": "2026-12-29T00:01:44Z",
  "kick": "2026-12-29T20:15:00.000Z"
 },
 "everton-sunderland-2026-12-26": {
  "v": 2,
  "outs": [
   "home",
   "draw",
   "away"
  ],
  "labels": {
   "home": "Everton win",
   "draw": "Draw",
   "away": "Sunderland win"
  },
  "proj": {
   "home": 0.311,
   "draw": 0.295,
   "away": 0.394
  },
  "gap": 10,
  "z": {
   "home": -0.328,
   "draw": -0.462,
   "away": 0.257
  },
  "lean": null,
  "pass": true,
  "fav": {
   "away": [
    "team",
    "num",
    "bday",
    "ann",
    "teamdate",
    "chain",
    "echo",
    "season"
   ],
   "home": [
    "name",
    "lib",
    "datec",
    "sky",
    "doy",
    "custom",
    "ev_s911",
    "ev_moon",
    "ev_sport"
   ],
   "draw": [
    "ev_soc",
    "ev_pap",
    "ev_ecl",
    "ev_pi",
    "ev_trag",
    "ev_hist",
    "club"
   ]
  },
  "scorePick": "1-2",
  "scorer": null,
  "solid": [],
  "at": "2026-12-26T00:01:50Z",
  "kick": "2026-12-26T15:00:00.000Z"
 },
 "feyenoord-rotterdam-fc-twente-2026-12-20": {
  "outs": [
   "home",
   "draw",
   "away"
  ],
  "labels": {
   "home": "Feyenoord Rotterdam win",
   "draw": "Draw",
   "away": "FC Twente win"
  },
  "proj": {
   "home": 0.361,
   "draw": 0.382,
   "away": 0.257
  },
  "z": {
   "home": 0.364,
   "draw": 0.509,
   "away": -0.482
  },
  "lean": null,
  "scorePick": "2-1",
  "scorer": null,
  "solid": [],
  "at": "2026-12-20T09:21:55Z",
  "kick": "2026-12-20T13:30:00.000Z"
 },
 "fiorentina-bologna-2026-12-20": {
  "outs": [
   "home",
   "draw",
   "away"
  ],
  "labels": {
   "home": "Fiorentina win",
   "draw": "Draw",
   "away": "Bologna win"
  },
  "proj": {
   "home": 0.434,
   "draw": 0.404,
   "away": 0.162
  },
  "z": {
   "home": 0.31,
   "draw": 0.133,
   "away": -2.155
  },
  "lean": null,
  "scorePick": "3-1",
  "scorer": null,
  "solid": [],
  "at": "2026-12-20T09:21:55Z",
  "kick": "2026-12-20T11:30:00.000Z"
 },
 "fiorentina-lazio-2027-01-02": {
  "v": 15,
  "outs": [
   "home",
   "draw",
   "away"
  ],
  "labels": {
   "home": "Fiorentina win",
   "draw": "Draw",
   "away": "Lazio win"
  },
  "proj": {
   "home": 0.441,
   "draw": 0.325,
   "away": 0.234
  },
  "gap": 10,
  "z": {
   "home": 1.089,
   "draw": 0.328,
   "away": -0.499
  },
  "lean": "home",
  "pass": false,
  "fav": {
   "draw": [
    "team",
    "teamdate",
    "echo"
   ],
   "home": [
    "datec",
    "season"
   ]
  },
  "scorePick": "2-1",
  "scorer": null,
  "solid": [],
  "at": "2027-01-02T00:02:15Z",
  "kick": "2027-01-02T14:00:00.000Z"
 },
 "florida-panthers-buffalo-sabres-2026-12-30": {
  "v": 10,
  "outs": [
   "home",
   "away"
  ],
  "labels": {
   "home": "Florida Panthers win",
   "away": "Buffalo Sabres win"
  },
  "proj": {
   "home": 0.384,
   "away": 0.616
  },
  "gap": 10,
  "z": {
   "home": -1.145,
   "away": 0.037
  },
  "lean": "away",
  "pass": false,
  "fav": {
   "home": [
    "team",
    "doy",
    "bday",
    "teamdate",
    "club"
   ],
   "away": [
    "name",
    "lib",
    "datec",
    "phrase",
    "num",
    "age",
    "chain",
    "season"
   ]
  },
  "scorePick": "1-3",
  "scorer": "Brady Tkachuk",
  "solid": [
   "Tage Thompson",
   "Jack Quinn"
  ],
  "at": "2026-12-30T20:04:47Z",
  "kick": "2026-12-31T00:00:00.000Z"
 },
 "florida-panthers-calgary-flames-2026-12-19": {
  "outs": [
   "home",
   "away"
  ],
  "labels": {
   "home": "Florida Panthers win",
   "away": "Calgary Flames win"
  },
  "proj": {
   "home": 0.651,
   "away": 0.349
  },
  "z": {
   "home": 0.735,
   "away": -0.826
  },
  "lean": null,
  "scorePick": "2-1",
  "scorer": "Carter Verhaeghe",
  "solid": [
   "Anton Lundell",
   "Martin Pospisil"
  ],
  "at": "2026-12-19T09:12:47Z",
  "kick": "2026-12-19T18:00:00.000Z"
 },
 "florida-panthers-montreal-canadiens-2027-01-02": {
  "v": 16,
  "outs": [
   "home",
   "away"
  ],
  "labels": {
   "home": "Florida Panthers win",
   "away": "Montreal Canadiens win"
  },
  "proj": {
   "home": 0.18,
   "away": 0.82
  },
  "gap": 10,
  "z": {
   "home": 0.562,
   "away": 4.352
  },
  "lean": "away",
  "pass": false,
  "fav": {
   "away": [
    "team",
    "season"
   ],
   "home": [
    "name",
    "datec",
    "bday",
    "teamdate",
    "age",
    "echo",
    "club"
   ]
  },
  "scorePick": "3-4",
  "scorer": "Sam Reinhart",
  "solid": [
   "Anton Lundell",
   "Matthew Tkachuk"
  ],
  "odds": {
   "home": 1.7,
   "away": 2.2
  },
  "at": "2027-01-02T15:43:14Z",
  "kick": "2027-01-02T18:00:00.000Z"
 },
 "florida-panthers-nashville-predators-2026-12-28": {
  "v": 4,
  "outs": [
   "home",
   "away"
  ],
  "labels": {
   "home": "Florida Panthers win",
   "away": "Nashville Predators win"
  },
  "proj": {
   "home": 0.302,
   "away": 0.698
  },
  "gap": 10,
  "z": {
   "home": -0.048,
   "away": 2.05
  },
  "lean": "away",
  "pass": false,
  "fav": {
   "home": [
    "team",
    "datec",
    "sky",
    "age",
    "chain",
    "ev_pap",
    "ev_ecl",
    "ev_pi",
    "ev_moon",
    "ev_hist"
   ],
   "away": [
    "name",
    "lib",
    "num",
    "doy",
    "bday",
    "teamdate",
    "echo",
    "ev_soc",
    "ev_s911",
    "ev_trag",
    "ev_sport",
    "ev_hol",
    "season",
    "club"
   ]
  },
  "scorePick": "1-2",
  "scorer": "Sam Reinhart",
  "solid": [
   "Anton Lundell",
   "Filip Forsberg"
  ],
  "at": "2026-12-28T00:01:20Z",
  "kick": "2026-12-29T00:00:00.000Z"
 },
 "florida-panthers-st-louis-blues-2026-12-21": {
  "outs": [
   "home",
   "away"
  ],
  "labels": {
   "home": "Florida Panthers win",
   "away": "St. Louis Blues win"
  },
  "proj": {
   "home": 0.286,
   "away": 0.714
  },
  "gap": 10,
  "z": {
   "home": -0.176,
   "away": 2.116
  },
  "lean": "away",
  "scorePick": "1-2",
  "scorer": "Jimmy Snuggerud",
  "solid": [
   "Carter Verhaeghe",
   "Sam Bennett"
  ],
  "at": "2026-12-20T19:37:55Z",
  "kick": "2026-12-22T00:00:00.000Z"
 },
 "florida-panthers-tampa-bay-lightning-2026-12-26": {
  "v": 2,
  "outs": [
   "home",
   "away"
  ],
  "labels": {
   "home": "Florida Panthers win",
   "away": "Tampa Bay Lightning win"
  },
  "proj": {
   "home": 0.387,
   "away": 0.613
  },
  "gap": 10,
  "z": {
   "home": 0.733,
   "away": 1.878
  },
  "lean": "away",
  "pass": false,
  "fav": {
   "home": [
    "team",
    "sky",
    "bday",
    "chain",
    "ev_soc",
    "ev_ecl",
    "ev_trag",
    "ev_sport",
    "season"
   ],
   "away": [
    "name",
    "lib",
    "datec",
    "num",
    "teamdate",
    "echo",
    "ev_s911",
    "ev_pap",
    "ev_pi",
    "ev_moon",
    "ev_hist",
    "club"
   ]
  },
  "scorePick": "1-2",
  "scorer": "Sam Bennett",
  "solid": [
   "Matthew Tkachuk",
   "Jake Guentzel"
  ],
  "at": "2026-12-26T00:01:50Z",
  "kick": "2026-12-26T23:00:00.000Z"
 },
 "frosinone-lazio-2026-12-18": {
  "outs": [
   "home",
   "draw",
   "away"
  ],
  "labels": {
   "home": "Frosinone win",
   "draw": "Draw",
   "away": "Lazio win"
  },
  "proj": {
   "home": 0.255,
   "draw": 0.389,
   "away": 0.356
  },
  "z": {
   "home": -0.7,
   "draw": 0.357,
   "away": 0.137
  },
  "lean": null,
  "scorePick": "1-4",
  "scorer": "Gustav Isaksen",
  "solid": [
   "Mattia Zaccagni",
   "Davide Frattesi"
  ],
  "at": "2026-12-18T16:03:22Z",
  "kick": "2026-12-18T17:30:00.000Z"
 },
 "fulham-arsenal-2026-12-30": {
  "v": 10,
  "outs": [
   "home",
   "draw",
   "away"
  ],
  "labels": {
   "home": "Fulham win",
   "draw": "Draw",
   "away": "Arsenal win"
  },
  "proj": {
   "home": 0.345,
   "draw": 0.244,
   "away": 0.411
  },
  "gap": 10,
  "z": {
   "home": 1.501,
   "draw": 0.633,
   "away": 1.941
  },
  "lean": "away",
  "pass": false,
  "fav": {
   "home": [
    "team",
    "phrase",
    "num",
    "teamdate",
    "custom",
    "echo",
    "club"
   ],
   "draw": [
    "name",
    "lib",
    "bday",
    "age"
   ],
   "away": [
    "datec",
    "doy",
    "ann"
   ]
  },
  "scorePick": "1-4",
  "scorer": null,
  "solid": [],
  "at": "2026-12-30T20:14:07Z",
  "kick": "2026-12-30T19:30:00.000Z"
 },
 "fulham-brighton-2026-12-26": {
  "v": 2,
  "outs": [
   "home",
   "draw",
   "away"
  ],
  "labels": {
   "home": "Fulham win",
   "draw": "Draw",
   "away": "Brighton & Hove Albion win"
  },
  "proj": {
   "home": 0.458,
   "draw": 0.312,
   "away": 0.23
  },
  "gap": 10,
  "z": {
   "home": 1.101,
   "draw": 0.144,
   "away": -0.617
  },
  "lean": "home",
  "pass": false,
  "fav": {
   "home": [
    "team",
    "name",
    "num",
    "doy",
    "ann",
    "teamdate",
    "custom",
    "chain",
    "ev_soc",
    "ev_s911",
    "ev_ecl",
    "ev_pi",
    "ev_trag",
    "ev_hist",
    "ev_sport",
    "club"
   ],
   "draw": [
    "lib",
    "datec",
    "phrase",
    "ev_pap",
    "ev_hol",
    "season"
   ],
   "away": [
    "sky",
    "bday",
    "age",
    "ev_moon"
   ]
  },
  "scorePick": "3-2",
  "scorer": null,
  "solid": [],
  "at": "2026-12-26T00:01:50Z",
  "kick": "2026-12-26T15:00:00.000Z"
 },
 "genoa-udinese-2026-12-20": {
  "outs": [
   "home",
   "draw",
   "away"
  ],
  "labels": {
   "home": "Genoa win",
   "draw": "Draw",
   "away": "Udinese win"
  },
  "proj": {
   "home": 0.418,
   "draw": 0.3,
   "away": 0.281
  },
  "gap": 10,
  "z": {
   "home": 1.078,
   "draw": 0.251,
   "away": 0.086
  },
  "lean": "home",
  "scorePick": "2-1",
  "scorer": null,
  "solid": [],
  "at": "2026-12-20T16:18:30Z",
  "kick": "2026-12-20T17:00:00.000Z"
 },
 "getafe-levante-2026-12-20": {
  "outs": [
   "home",
   "draw",
   "away"
  ],
  "labels": {
   "home": "Getafe win",
   "draw": "Draw",
   "away": "Levante win"
  },
  "proj": {
   "home": 0.307,
   "draw": 0.357,
   "away": 0.337
  },
  "gap": 10,
  "z": {
   "home": 1.152,
   "draw": 1.531,
   "away": 1.384
  },
  "lean": null,
  "scorePick": "1-2",
  "scorer": null,
  "solid": [],
  "at": "2026-12-20T16:18:30Z",
  "kick": "2026-12-20T17:30:00.000Z"
 },
 "go-ahead-eagles-ajax-amsterdam-2026-12-20": {
  "outs": [
   "home",
   "draw",
   "away"
  ],
  "labels": {
   "home": "Go Ahead Eagles win",
   "draw": "Draw",
   "away": "Ajax Amsterdam win"
  },
  "proj": {
   "home": 0.333,
   "draw": 0.28,
   "away": 0.387
  },
  "z": {
   "home": 0.667,
   "draw": 0.227,
   "away": 1.038
  },
  "lean": null,
  "scorePick": "1-3",
  "scorer": null,
  "solid": [],
  "at": "2026-12-20T13:34:25Z",
  "kick": "2026-12-20T15:45:00.000Z"
 },
 "golden-state-warriors-brooklyn-nets-2027-01-02": {
  "v": 16,
  "outs": [
   "home",
   "away"
  ],
  "labels": {
   "home": "Golden State Warriors win",
   "away": "Brooklyn Nets win"
  },
  "proj": {
   "home": 0.551,
   "away": 0.449
  },
  "gap": 10,
  "z": {
   "home": -0.013,
   "away": -0.528
  },
  "lean": "home",
  "pass": false,
  "fav": {
   "home": [
    "team",
    "chain",
    "echo"
   ],
   "away": [
    "datec"
   ]
  },
  "scorePick": null,
  "scorer": "Charles Bassey",
  "solid": [],
  "odds": {
   "home": 1.33,
   "away": 3.49
  },
  "at": "2027-01-02T15:46:23Z",
  "kick": "2027-01-03T01:30:00.000Z"
 },
 "golden-state-warriors-denver-nuggets-2026-12-25": {
  "v": 2,
  "outs": [
   "home",
   "away"
  ],
  "labels": {
   "home": "Golden State Warriors win",
   "away": "Denver Nuggets win"
  },
  "proj": {
   "home": 0.472,
   "away": 0.528
  },
  "gap": 10,
  "z": {
   "home": 1.704,
   "away": 1.984
  },
  "lean": null,
  "pass": true,
  "fav": {
   "away": [
    "name",
    "lib",
    "datec",
    "num",
    "teamdate",
    "ev_soc",
    "ev_pap",
    "ev_ecl",
    "ev_trag",
    "ev_hist",
    "ev_sport",
    "ev_hol",
    "club"
   ],
   "home": [
    "sky",
    "echo",
    "ev_s911",
    "ev_pi"
   ]
  },
  "scorePick": null,
  "scorer": "Nikola Jokic",
  "solid": [],
  "at": "2026-12-25T06:49:24Z",
  "kick": "2026-12-26T03:30:00.000Z"
 },
 "golden-state-warriors-houston-rockets-2026-12-30": {
  "v": 10,
  "outs": [
   "home",
   "away"
  ],
  "labels": {
   "home": "Golden State Warriors win",
   "away": "Houston Rockets win"
  },
  "proj": {
   "home": 0.622,
   "away": 0.378
  },
  "gap": 10,
  "z": {
   "home": 0.635,
   "away": -0.614
  },
  "lean": "home",
  "pass": false,
  "fav": {
   "away": [
    "team",
    "name",
    "phrase",
    "num",
    "age",
    "season"
   ],
   "home": [
    "lib",
    "datec",
    "teamdate",
    "chain",
    "club"
   ]
  },
  "scorePick": null,
  "scorer": "Kevin Durant",
  "solid": [],
  "at": "2026-12-30T20:04:47Z",
  "kick": "2026-12-31T03:00:00.000Z"
 },
 "golden-state-warriors-minnesota-timberwolves-2026-12-27": {
  "v": 3,
  "outs": [
   "home",
   "away"
  ],
  "labels": {
   "home": "Golden State Warriors win",
   "away": "Minnesota Timberwolves win"
  },
  "proj": {
   "home": 0.512,
   "away": 0.488
  },
  "gap": 10,
  "z": {
   "home": 1.62,
   "away": 1.501
  },
  "lean": "home",
  "pass": false,
  "fav": {
   "home": [
    "team",
    "datec",
    "sky",
    "bday",
    "echo",
    "ev_ecl",
    "ev_moon",
    "ev_trag",
    "ev_hist",
    "season"
   ],
   "away": [
    "name",
    "lib",
    "num",
    "doy",
    "teamdate",
    "chain",
    "ev_soc",
    "ev_pap",
    "ev_pi",
    "ev_sport",
    "club"
   ]
  },
  "scorePick": null,
  "scorer": "Ayo Dosunmu",
  "solid": [],
  "at": "2026-12-27T17:32:29Z",
  "kick": "2026-12-28T01:30:00.000Z"
 },
 "houston-rockets-dallas-mavericks-2027-01-01": {
  "v": 15,
  "outs": [
   "home",
   "away"
  ],
  "labels": {
   "home": "Houston Rockets win",
   "away": "Dallas Mavericks win"
  },
  "proj": {
   "home": 0.157,
   "away": 0.843
  },
  "gap": 10,
  "z": {
   "home": -0.696,
   "away": 3.499
  },
  "lean": "away",
  "pass": false,
  "fav": {
   "home": [
    "name",
    "club"
   ],
   "away": [
    "bday",
    "teamdate"
   ]
  },
  "scorePick": null,
  "scorer": null,
  "solid": [],
  "at": "2027-01-01T19:30:10Z",
  "kick": "2027-01-02T01:30:00.000Z"
 },
 "houston-rockets-oklahoma-city-thunder-2026-12-27": {
  "v": 3,
  "outs": [
   "home",
   "away"
  ],
  "labels": {
   "home": "Houston Rockets win",
   "away": "Oklahoma City Thunder win"
  },
  "proj": {
   "home": 0.394,
   "away": 0.606
  },
  "gap": 10,
  "z": {
   "home": 0.609,
   "away": 1.689
  },
  "lean": "away",
  "pass": false,
  "fav": {
   "away": [
    "team",
    "name",
    "lib",
    "datec",
    "sky",
    "bday",
    "chain",
    "echo",
    "ev_soc",
    "ev_s911",
    "ev_pap",
    "ev_ecl",
    "ev_trag",
    "ev_sport"
   ],
   "home": [
    "num",
    "teamdate",
    "ev_pi",
    "ev_moon",
    "season",
    "club"
   ]
  },
  "scorePick": null,
  "scorer": null,
  "solid": [],
  "at": "2026-12-27T17:32:29Z",
  "kick": "2026-12-27T20:30:00.000Z"
 },
 "hull-leeds-2026-12-29": {
  "v": 4,
  "outs": [
   "home",
   "draw",
   "away"
  ],
  "labels": {
   "home": "Hull City win",
   "draw": "Draw",
   "away": "Leeds United win"
  },
  "proj": {
   "home": 0.36,
   "draw": 0.27,
   "away": 0.37
  },
  "gap": 10,
  "z": {
   "home": 1.18,
   "draw": 0.463,
   "away": 1.251
  },
  "lean": "away",
  "pass": false,
  "fav": {
   "away": [
    "team",
    "name",
    "datec",
    "phrase",
    "num",
    "bday",
    "age",
    "chain",
    "ev_soc",
    "ev_pap",
    "ev_hol"
   ],
   "home": [
    "lib",
    "sky",
    "ann",
    "custom",
    "echo",
    "ev_ecl",
    "ev_pi",
    "ev_moon",
    "club"
   ],
   "draw": [
    "doy",
    "teamdate",
    "ev_s911",
    "ev_trag",
    "ev_hist",
    "ev_sport"
   ]
  },
  "scorePick": "1-3",
  "scorer": null,
  "solid": [],
  "at": "2026-12-29T00:01:44Z",
  "kick": "2026-12-29T19:30:00.000Z"
 },
 "hull-liverpool-2026-12-26": {
  "v": 2,
  "outs": [
   "home",
   "draw",
   "away"
  ],
  "labels": {
   "home": "Hull City win",
   "draw": "Draw",
   "away": "Liverpool win"
  },
  "proj": {
   "home": 0.19,
   "draw": 0.547,
   "away": 0.263
  },
  "gap": 10,
  "z": {
   "home": -0.359,
   "draw": 2.281,
   "away": 0.457
  },
  "lean": "draw",
  "pass": false,
  "fav": {
   "draw": [
    "team",
    "num",
    "doy",
    "chain",
    "echo",
    "ev_soc",
    "ev_s911",
    "ev_pap",
    "ev_trag",
    "ev_sport",
    "ev_hol"
   ],
   "away": [
    "name",
    "lib",
    "phrase",
    "ann",
    "teamdate",
    "custom",
    "ev_moon",
    "ev_hist"
   ],
   "home": [
    "datec",
    "sky",
    "bday",
    "age",
    "ev_ecl",
    "ev_pi",
    "season"
   ]
  },
  "scorePick": "1-1",
  "scorer": null,
  "solid": [],
  "at": "2026-12-26T00:01:50Z",
  "kick": "2026-12-26T17:30:00.000Z"
 },
 "indiana-pacers-la-clippers-2026-12-29": {
  "v": 5,
  "outs": [
   "home",
   "away"
  ],
  "labels": {
   "home": "Indiana Pacers win",
   "away": "LA Clippers win"
  },
  "proj": {
   "home": 0.558,
   "away": 0.442
  },
  "gap": 10,
  "z": {
   "home": -1.33,
   "away": -1.915
  },
  "lean": "home",
  "pass": false,
  "fav": {
   "home": [
    "team",
    "lib",
    "sky",
    "phrase",
    "ev_s911",
    "ev_pi",
    "ev_moon",
    "ev_hist",
    "ev_sport",
    "season",
    "club"
   ],
   "away": [
    "name",
    "datec",
    "num",
    "teamdate",
    "age",
    "ev_soc",
    "ev_pap",
    "ev_ecl",
    "ev_trag"
   ]
  },
  "scorePick": null,
  "scorer": null,
  "solid": [],
  "at": "2026-12-29T15:01:16Z",
  "kick": "2026-12-30T00:00:00.000Z"
 },
 "indiana-pacers-minnesota-timberwolves-2027-01-02": {
  "v": 16,
  "outs": [
   "home",
   "away"
  ],
  "labels": {
   "home": "Indiana Pacers win",
   "away": "Minnesota Timberwolves win"
  },
  "proj": {
   "home": 0.502,
   "away": 0.498
  },
  "gap": 10,
  "z": {
   "home": -1.358,
   "away": -1.376
  },
  "lean": "home",
  "pass": false,
  "fav": {
   "away": [
    "name",
    "echo"
   ],
   "home": [
    "datec"
   ]
  },
  "scorePick": null,
  "scorer": "Ayo Dosunmu",
  "solid": [],
  "odds": {
   "home": 2.2,
   "away": 1.7
  },
  "at": "2027-01-02T15:46:23Z",
  "kick": "2027-01-03T00:00:00.000Z"
 },
 "indiana-pacers-orlando-magic-2026-12-31": {
  "v": 14,
  "outs": [
   "home",
   "away"
  ],
  "labels": {
   "home": "Indiana Pacers win",
   "away": "Orlando Magic win"
  },
  "proj": {
   "home": 0.567,
   "away": 0.433
  },
  "gap": 10,
  "z": {
   "home": -0.306,
   "away": -0.982
  },
  "lean": "home",
  "pass": false,
  "fav": {
   "home": [
    "team",
    "num",
    "doy",
    "teamdate",
    "chain",
    "club"
   ],
   "away": [
    "name",
    "age",
    "season"
   ]
  },
  "scorePick": null,
  "scorer": "Jay Huff",
  "solid": [],
  "at": "2026-12-31T15:47:33Z",
  "kick": "2026-12-31T20:00:00.000Z"
 },
 "ipswich-brentford-2026-12-26": {
  "v": 2,
  "outs": [
   "home",
   "draw",
   "away"
  ],
  "labels": {
   "home": "Ipswich Town win",
   "draw": "Draw",
   "away": "Brentford win"
  },
  "proj": {
   "home": 0.16,
   "draw": 0.261,
   "away": 0.579
  },
  "gap": 10,
  "z": {
   "home": 0.594,
   "draw": 1.818,
   "away": 3.81
  },
  "lean": "away",
  "pass": false,
  "fav": {
   "away": [
    "team",
    "lib",
    "datec",
    "sky",
    "num",
    "ev_soc",
    "ev_ecl",
    "ev_pi",
    "ev_moon",
    "ev_hol",
    "club"
   ],
   "home": [
    "name",
    "bday",
    "teamdate",
    "season"
   ],
   "draw": [
    "phrase",
    "doy",
    "ann",
    "chain",
    "ev_pap",
    "ev_trag",
    "ev_hist",
    "ev_sport"
   ]
  },
  "scorePick": "1-2",
  "scorer": null,
  "solid": [],
  "at": "2026-12-26T00:01:50Z",
  "kick": "2026-12-26T15:00:00.000Z"
 },
 "ipswich-chelsea-2026-12-30": {
  "v": 10,
  "outs": [
   "home",
   "draw",
   "away"
  ],
  "labels": {
   "home": "Ipswich Town win",
   "draw": "Draw",
   "away": "Chelsea win"
  },
  "proj": {
   "home": 0.232,
   "draw": 0.425,
   "away": 0.343
  },
  "gap": 10,
  "z": {
   "home": -1.25,
   "draw": 0.262,
   "away": -0.279
  },
  "lean": "away",
  "pass": false,
  "fav": {
   "home": [
    "team",
    "name",
    "bday",
    "ann"
   ],
   "away": [
    "lib",
    "datec",
    "teamdate",
    "custom",
    "season"
   ],
   "draw": [
    "num",
    "age",
    "club"
   ]
  },
  "scorePick": "1-4",
  "scorer": null,
  "solid": [],
  "at": "2026-12-30T20:04:47Z",
  "kick": "2026-12-30T20:15:00.000Z"
 },
 "la-clippers-golden-state-warriors-2026-12-23": {
  "outs": [
   "home",
   "away"
  ],
  "labels": {
   "home": "LA Clippers win",
   "away": "Golden State Warriors win"
  },
  "proj": {
   "home": 0.544,
   "away": 0.456
  },
  "gap": 10,
  "z": {
   "home": 1.989,
   "away": 1.545
  },
  "lean": null,
  "pass": true,
  "fav": {
   "away": [
    "team",
    "name",
    "num",
    "bday",
    "teamdate",
    "ev_ecl",
    "ev_trag",
    "ev_hist"
   ],
   "home": [
    "lib",
    "datec",
    "sky",
    "phrase",
    "doy",
    "ev_soc",
    "ev_s911",
    "ev_pap",
    "ev_pi",
    "ev_moon",
    "ev_sport",
    "ev_hol",
    "season",
    "club"
   ]
  },
  "scorePick": null,
  "scorer": "Yaxel Lendeborg",
  "solid": [],
  "at": "2026-12-23T16:48:59Z",
  "kick": "2026-12-24T03:30:00.000Z"
 },
 "la-clippers-memphis-grizzlies-2026-12-26": {
  "v": 2,
  "outs": [
   "home",
   "away"
  ],
  "labels": {
   "home": "LA Clippers win",
   "away": "Memphis Grizzlies win"
  },
  "proj": {
   "home": 0.207,
   "away": 0.793
  },
  "gap": 10,
  "z": {
   "home": 1.37,
   "away": 4.73
  },
  "lean": null,
  "pass": true,
  "fav": {
   "away": [
    "team",
    "name",
    "lib",
    "doy",
    "chain",
    "ev_soc",
    "ev_ecl",
    "ev_pi",
    "ev_moon",
    "ev_trag",
    "ev_sport"
   ],
   "home": [
    "datec",
    "num",
    "bday",
    "teamdate",
    "age",
    "echo",
    "ev_s911",
    "ev_pap",
    "ev_hist",
    "ev_hol",
    "season",
    "club"
   ]
  },
  "scorePick": null,
  "scorer": "Cedric Coward",
  "solid": [],
  "at": "2026-12-26T00:01:50Z",
  "kick": "2026-12-27T03:30:00.000Z"
 },
 "la-clippers-philadelphia-76ers-2026-12-27": {
  "v": 3,
  "outs": [
   "home",
   "away"
  ],
  "labels": {
   "home": "LA Clippers win",
   "away": "Philadelphia 76ers win"
  },
  "proj": {
   "home": 0.28,
   "away": 0.72
  },
  "gap": 10,
  "z": {
   "home": 0.139,
   "away": 2.496
  },
  "lean": "away",
  "pass": false,
  "fav": {
   "away": [
    "team",
    "name",
    "lib",
    "phrase",
    "num",
    "echo",
    "ev_soc",
    "ev_s911",
    "ev_pi",
    "ev_trag",
    "ev_hist",
    "ev_sport"
   ],
   "home": [
    "datec",
    "doy",
    "bday",
    "teamdate",
    "chain",
    "ev_pap",
    "ev_ecl",
    "ev_moon",
    "ev_hol",
    "club"
   ]
  },
  "scorePick": null,
  "scorer": null,
  "solid": [],
  "at": "2026-12-27T17:32:29Z",
  "kick": "2026-12-28T02:00:00.000Z"
 },
 "lecce-internazionale-2026-12-18": {
  "outs": [
   "home",
   "draw",
   "away"
  ],
  "labels": {
   "home": "Lecce win",
   "draw": "Draw",
   "away": "Internazionale win"
  },
  "proj": {
   "home": 0.148,
   "draw": 0.231,
   "away": 0.621
  },
  "z": {
   "home": -1.022,
   "draw": 0.094,
   "away": 2.562
  },
  "lean": "away",
  "scorePick": "1-4",
  "scorer": "Petar Sucic",
  "solid": [
   "Willem Geubbels",
   "Marcus Thuram"
  ],
  "at": "2026-12-18T15:56:44Z",
  "kick": "2026-12-18T19:45:00.000Z"
 },
 "leeds-everton-2027-01-01": {
  "v": 15,
  "outs": [
   "home",
   "draw",
   "away"
  ],
  "labels": {
   "home": "Leeds United win",
   "draw": "Draw",
   "away": "Everton win"
  },
  "proj": {
   "home": 0.311,
   "draw": 0.41,
   "away": 0.279
  },
  "gap": 10,
  "z": {
   "home": 0.909,
   "draw": 1.598,
   "away": 0.638
  },
  "lean": "home",
  "pass": false,
  "fav": {
   "home": [
    "team",
    "name",
    "bday"
   ],
   "draw": [
    "datec",
    "teamdate",
    "club"
   ]
  },
  "scorePick": "3-1",
  "scorer": null,
  "solid": [],
  "at": "2027-01-01T19:30:10Z",
  "kick": "2027-01-01T20:00:00.000Z"
 },
 "leeds-fulham-2026-12-19": {
  "outs": [
   "home",
   "draw",
   "away"
  ],
  "labels": {
   "home": "Leeds United win",
   "draw": "Draw",
   "away": "Fulham win"
  },
  "proj": {
   "home": 0.328,
   "draw": 0.293,
   "away": 0.379
  },
  "z": {
   "home": 0.436,
   "draw": 0.152,
   "away": 0.796
  },
  "lean": null,
  "scorePick": "1-2",
  "scorer": "Sean Longstaff",
  "solid": [
   "Dominic Calvert-Lewin"
  ],
  "at": "2026-12-19T14:57:03Z",
  "kick": "2026-12-19T15:00:00.000Z"
 },
 "levante-valencia-2027-01-02": {
  "v": 15,
  "outs": [
   "home",
   "draw",
   "away"
  ],
  "labels": {
   "home": "Levante win",
   "draw": "Draw",
   "away": "Valencia win"
  },
  "proj": {
   "home": 0.393,
   "draw": 0.245,
   "away": 0.361
  },
  "gap": 10,
  "z": {
   "home": 0.08,
   "draw": -1.102,
   "away": -0.134
  },
  "lean": "home",
  "pass": false,
  "fav": {
   "home": [
    "team"
   ],
   "draw": [
    "datec"
   ],
   "away": [
    "custom",
    "season",
    "club"
   ]
  },
  "scorePick": "2-1",
  "scorer": null,
  "solid": [],
  "at": "2027-01-02T00:02:15Z",
  "kick": "2027-01-02T15:15:00.000Z"
 },
 "liverpool-coventry-2027-01-02": {
  "v": 15,
  "outs": [
   "home",
   "draw",
   "away"
  ],
  "labels": {
   "home": "Liverpool win",
   "draw": "Draw",
   "away": "Coventry City win"
  },
  "proj": {
   "home": 0.205,
   "draw": 0.377,
   "away": 0.418
  },
  "gap": 10,
  "z": {
   "home": -0.917,
   "draw": 0.609,
   "away": 0.868
  },
  "lean": "away",
  "pass": false,
  "fav": {
   "away": [
    "team",
    "name",
    "phrase",
    "ann"
   ],
   "draw": [
    "datec",
    "teamdate",
    "custom",
    "echo"
   ],
   "home": [
    "club"
   ]
  },
  "scorePick": "0-2",
  "scorer": null,
  "solid": [],
  "at": "2027-01-02T00:02:15Z",
  "kick": "2027-01-02T15:00:00.000Z"
 },
 "liverpool-tottenham-2026-12-19": {
  "outs": [
   "home",
   "draw",
   "away"
  ],
  "labels": {
   "home": "Liverpool win",
   "draw": "Draw",
   "away": "Tottenham Hotspur win"
  },
  "proj": {
   "home": 0.293,
   "draw": 0.306,
   "away": 0.401
  },
  "z": {
   "home": 0.506,
   "draw": 0.618,
   "away": 1.296
  },
  "lean": null,
  "scorePick": "1-2",
  "scorer": "Alexander Isak",
  "solid": [
   "Bradley Barcola",
   "Dominik Szoboszlai"
  ],
  "at": "2026-12-19T16:43:33Z",
  "kick": "2026-12-19T17:30:00.000Z"
 },
 "lorient-aj-auxerre-2027-01-02": {
  "v": 16,
  "outs": [
   "home",
   "draw",
   "away"
  ],
  "labels": {
   "home": "Lorient win",
   "draw": "Draw",
   "away": "AJ Auxerre win"
  },
  "proj": {
   "home": 0.555,
   "draw": 0.2,
   "away": 0.245
  },
  "gap": 10,
  "z": {
   "home": 1.979,
   "draw": -0.57,
   "away": -0.068
  },
  "lean": "home",
  "pass": false,
  "fav": {
   "home": [
    "team",
    "datec",
    "teamdate"
   ],
   "draw": [
    "season"
   ]
  },
  "scorePick": "3-1",
  "scorer": null,
  "solid": [],
  "odds": {
   "home": 1.62,
   "draw": 3.85,
   "away": 5.75
  },
  "at": "2027-01-02T15:43:14Z",
  "kick": "2027-01-02T20:00:00.000Z"
 },
 "los-angeles-kings-new-jersey-devils-2027-01-02": {
  "v": 16,
  "outs": [
   "home",
   "away"
  ],
  "labels": {
   "home": "Los Angeles Kings win",
   "away": "New Jersey Devils win"
  },
  "proj": {
   "home": 0.643,
   "away": 0.357
  },
  "gap": 10,
  "z": {
   "home": -0.326,
   "away": -1.802
  },
  "lean": "home",
  "pass": false,
  "fav": {
   "away": [
    "team",
    "datec",
    "bday",
    "club"
   ],
   "home": [
    "name",
    "teamdate",
    "echo"
   ]
  },
  "scorePick": "5-3",
  "scorer": "Alex Laferriere",
  "solid": [
   "Adrian Kempe",
   "Timo Meier"
  ],
  "odds": {
   "home": 1.91,
   "away": 1.91
  },
  "at": "2027-01-02T15:43:14Z",
  "kick": "2027-01-03T02:00:00.000Z"
 },
 "los-angeles-kings-toronto-maple-leafs-2026-12-30": {
  "v": 10,
  "outs": [
   "home",
   "away"
  ],
  "labels": {
   "home": "Los Angeles Kings win",
   "away": "Toronto Maple Leafs win"
  },
  "proj": {
   "home": 0.617,
   "away": 0.383
  },
  "gap": 10,
  "z": {
   "home": 0.581,
   "away": -0.614
  },
  "lean": "home",
  "pass": false,
  "fav": {
   "away": [
    "team",
    "name",
    "lib",
    "bday",
    "echo"
   ],
   "home": [
    "datec",
    "phrase",
    "num",
    "doy",
    "teamdate",
    "season",
    "club"
   ]
  },
  "scorePick": "4-1",
  "scorer": "Quinton Byfield",
  "solid": [],
  "at": "2026-12-30T20:04:47Z",
  "kick": "2026-12-31T03:00:00.000Z"
 },
 "los-angeles-kings-utah-mammoth-2026-12-26": {
  "v": 2,
  "outs": [
   "home",
   "away"
  ],
  "labels": {
   "home": "Los Angeles Kings win",
   "away": "Utah Mammoth win"
  },
  "proj": {
   "home": 0.42,
   "away": 0.58
  },
  "gap": 10,
  "z": {
   "home": 0.394,
   "away": 1.205
  },
  "lean": "away",
  "pass": false,
  "fav": {
   "away": [
    "team",
    "lib",
    "datec",
    "phrase",
    "bday",
    "teamdate",
    "chain",
    "echo",
    "ev_soc",
    "ev_pap",
    "ev_ecl",
    "ev_pi",
    "ev_moon",
    "ev_trag",
    "ev_hist",
    "ev_sport",
    "ev_hol"
   ],
   "home": [
    "name",
    "sky",
    "num",
    "doy",
    "ev_s911",
    "season",
    "club"
   ]
  },
  "scorePick": "1-2",
  "scorer": "Nick Schmaltz",
  "solid": [
   "Lawson Crouse",
   "Anders Lee"
  ],
  "at": "2026-12-26T00:01:50Z",
  "kick": "2026-12-27T03:00:00.000Z"
 },
 "los-angeles-lakers-denver-nuggets-2026-12-23": {
  "outs": [
   "home",
   "away"
  ],
  "labels": {
   "home": "Los Angeles Lakers win",
   "away": "Denver Nuggets win"
  },
  "proj": {
   "home": 0.543,
   "away": 0.457
  },
  "gap": 10,
  "z": {
   "home": 0.936,
   "away": 0.503
  },
  "lean": null,
  "pass": true,
  "fav": {
   "home": [
    "team",
    "lib",
    "datec",
    "sky",
    "doy",
    "teamdate",
    "chain",
    "ev_soc",
    "ev_pap",
    "ev_pi",
    "ev_hist",
    "ev_sport"
   ],
   "away": [
    "name",
    "phrase",
    "num",
    "bday",
    "echo",
    "ev_s911",
    "ev_ecl",
    "ev_moon",
    "ev_trag",
    "season",
    "club"
   ]
  },
  "scorePick": null,
  "scorer": "Jamal Murray",
  "solid": [
   "Luka Doncic"
  ],
  "at": "2026-12-23T16:48:59Z",
  "kick": "2026-12-24T03:00:00.000Z"
 },
 "los-angeles-lakers-houston-rockets-2026-12-29": {
  "v": 5,
  "outs": [
   "home",
   "away"
  ],
  "labels": {
   "home": "Los Angeles Lakers win",
   "away": "Houston Rockets win"
  },
  "proj": {
   "home": 0.476,
   "away": 0.524
  },
  "gap": 10,
  "z": {
   "home": -0.595,
   "away": -0.36
  },
  "lean": "away",
  "pass": false,
  "fav": {
   "away": [
    "team",
    "name",
    "sky",
    "teamdate",
    "ev_soc",
    "ev_s911",
    "ev_pap",
    "ev_ecl",
    "ev_pi",
    "ev_hist",
    "ev_hol",
    "season"
   ],
   "home": [
    "lib",
    "datec",
    "num",
    "doy",
    "bday",
    "chain",
    "ev_moon",
    "ev_trag",
    "ev_sport",
    "club"
   ]
  },
  "scorePick": null,
  "scorer": "Sandro Mamukelashvili",
  "solid": [
   "Luka Doncic"
  ],
  "at": "2026-12-29T15:01:16Z",
  "kick": "2026-12-30T03:30:00.000Z"
 },
 "los-angeles-lakers-memphis-grizzlies-2026-12-27": {
  "v": 3,
  "outs": [
   "home",
   "away"
  ],
  "labels": {
   "home": "Los Angeles Lakers win",
   "away": "Memphis Grizzlies win"
  },
  "proj": {
   "home": 0.578,
   "away": 0.422
  },
  "gap": 10,
  "z": {
   "home": 1.68,
   "away": 0.897
  },
  "lean": "home",
  "pass": false,
  "fav": {
   "home": [
    "team",
    "lib",
    "num",
    "bday",
    "teamdate",
    "ev_s911",
    "ev_ecl",
    "ev_pi",
    "ev_moon",
    "ev_hist",
    "ev_sport",
    "ev_hol",
    "season",
    "club"
   ],
   "away": [
    "name",
    "datec",
    "sky",
    "doy",
    "chain",
    "echo",
    "ev_soc",
    "ev_pap"
   ]
  },
  "scorePick": null,
  "scorer": null,
  "solid": [],
  "at": "2026-12-27T17:32:29Z",
  "kick": "2026-12-28T02:00:00.000Z"
 },
 "los-angeles-lakers-philadelphia-76ers-2026-12-25": {
  "v": 2,
  "outs": [
   "home",
   "away"
  ],
  "labels": {
   "home": "Los Angeles Lakers win",
   "away": "Philadelphia 76ers win"
  },
  "proj": {
   "home": 0.637,
   "away": 0.363
  },
  "gap": 10,
  "z": {
   "home": 0.801,
   "away": -0.61
  },
  "lean": null,
  "pass": true,
  "fav": {
   "home": [
    "team",
    "lib",
    "doy",
    "bday",
    "teamdate",
    "ev_pap",
    "ev_trag",
    "ev_hol",
    "season"
   ],
   "away": [
    "name",
    "datec",
    "sky",
    "num",
    "chain",
    "ev_soc",
    "ev_s911",
    "ev_ecl",
    "ev_pi",
    "ev_moon",
    "ev_sport",
    "club"
   ]
  },
  "scorePick": null,
  "scorer": "Austin Reaves",
  "solid": [
   "VJ Edgecombe",
   "LeBron James"
  ],
  "at": "2026-12-25T06:49:24Z",
  "kick": "2026-12-25T22:00:00.000Z"
 },
 "manchester-city-hull-2026-12-19": {
  "outs": [
   "home",
   "draw",
   "away"
  ],
  "labels": {
   "home": "Manchester City win",
   "draw": "Draw",
   "away": "Hull City win"
  },
  "proj": {
   "home": 0.194,
   "draw": 0.508,
   "away": 0.299
  },
  "z": {
   "home": -1.118,
   "draw": 1.293,
   "away": -0.034
  },
  "lean": "draw",
  "scorePick": "1-1",
  "scorer": "Enzo Fernandez",
  "solid": [
   "Erling Haaland"
  ],
  "at": "2026-12-19T14:57:03Z",
  "kick": "2026-12-19T15:00:00.000Z"
 },
 "manchester-united-nottingham-forest-2026-12-27": {
  "v": 2,
  "outs": [
   "home",
   "draw",
   "away"
  ],
  "labels": {
   "home": "Manchester United win",
   "draw": "Draw",
   "away": "Nottingham Forest win"
  },
  "proj": {
   "home": 0.468,
   "draw": 0.139,
   "away": 0.393
  },
  "gap": 10,
  "z": {
   "home": 1.97,
   "draw": -1.06,
   "away": 1.531
  },
  "lean": null,
  "pass": true,
  "fav": {
   "away": [
    "team",
    "datec",
    "custom",
    "ev_s911",
    "ev_ecl",
    "ev_moon",
    "ev_trag",
    "club"
   ],
   "draw": [
    "name",
    "doy",
    "bday",
    "ann",
    "chain",
    "ev_soc",
    "ev_pi",
    "ev_hol"
   ],
   "home": [
    "lib",
    "sky",
    "phrase",
    "num",
    "teamdate",
    "ev_pap",
    "ev_hist",
    "ev_sport"
   ]
  },
  "scorePick": "3-2",
  "scorer": null,
  "solid": [],
  "at": "2026-12-27T00:01:18Z",
  "kick": "2026-12-27T16:30:00.000Z"
 },
 "manchester-united-sunderland-2026-12-30": {
  "v": 10,
  "outs": [
   "home",
   "draw",
   "away"
  ],
  "labels": {
   "home": "Manchester United win",
   "draw": "Draw",
   "away": "Sunderland win"
  },
  "proj": {
   "home": 0.48,
   "draw": 0.266,
   "away": 0.254
  },
  "gap": 10,
  "z": {
   "home": 0.922,
   "draw": -0.555,
   "away": -0.667
  },
  "lean": "home",
  "pass": false,
  "fav": {
   "away": [
    "team",
    "name",
    "lib",
    "datec",
    "doy",
    "club"
   ],
   "draw": [
    "phrase",
    "season"
   ],
   "home": [
    "bday",
    "ann",
    "teamdate",
    "custom",
    "chain",
    "echo"
   ]
  },
  "scorePick": "3-2",
  "scorer": null,
  "solid": [],
  "at": "2026-12-30T20:14:07Z",
  "kick": "2026-12-30T19:30:00.000Z"
 },
 "memphis-grizzlies-san-antonio-spurs-2026-12-29": {
  "v": 5,
  "outs": [
   "home",
   "away"
  ],
  "labels": {
   "home": "Memphis Grizzlies win",
   "away": "San Antonio Spurs win"
  },
  "proj": {
   "home": 0.653,
   "away": 0.347
  },
  "gap": 10,
  "z": {
   "home": 0.267,
   "away": -1.314
  },
  "lean": "home",
  "pass": false,
  "fav": {
   "away": [
    "team",
    "name",
    "sky",
    "num",
    "doy",
    "teamdate",
    "age",
    "ev_ecl",
    "ev_pi",
    "ev_hist",
    "ev_sport",
    "ev_hol",
    "club"
   ],
   "home": [
    "lib",
    "datec",
    "phrase",
    "bday",
    "chain",
    "ev_soc",
    "ev_s911",
    "ev_pap",
    "ev_moon",
    "ev_trag",
    "season"
   ]
  },
  "scorePick": null,
  "scorer": "Dylan Harper",
  "solid": [],
  "at": "2026-12-29T15:01:16Z",
  "kick": "2026-12-30T01:00:00.000Z"
 },
 "memphis-grizzlies-toronto-raptors-2026-12-23": {
  "outs": [
   "home",
   "away"
  ],
  "labels": {
   "home": "Memphis Grizzlies win",
   "away": "Toronto Raptors win"
  },
  "proj": {
   "home": 0.404,
   "away": 0.596
  },
  "gap": 10,
  "z": {
   "home": 1.112,
   "away": 2.089
  },
  "lean": null,
  "pass": true,
  "fav": {
   "away": [
    "team",
    "datec",
    "doy",
    "teamdate",
    "chain",
    "echo",
    "ev_soc",
    "ev_s911",
    "ev_pap",
    "ev_pi",
    "ev_moon",
    "ev_sport",
    "ev_hol",
    "season"
   ],
   "home": [
    "lib",
    "sky",
    "num",
    "bday",
    "ev_ecl",
    "ev_trag",
    "ev_hist",
    "club"
   ]
  },
  "scorePick": null,
  "scorer": null,
  "solid": [],
  "at": "2026-12-23T16:48:59Z",
  "kick": "2026-12-24T01:00:00.000Z"
 },
 "miami-heat-charlotte-hornets-2026-12-27": {
  "v": 3,
  "outs": [
   "home",
   "away"
  ],
  "labels": {
   "home": "Miami Heat win",
   "away": "Charlotte Hornets win"
  },
  "proj": {
   "home": 0.56,
   "away": 0.44
  },
  "gap": 10,
  "z": {
   "home": 0.984,
   "away": 0.381
  },
  "lean": "home",
  "pass": false,
  "fav": {
   "home": [
    "team",
    "bday",
    "ev_soc",
    "ev_s911",
    "ev_ecl",
    "ev_pi",
    "ev_trag",
    "ev_hist",
    "ev_sport",
    "season"
   ],
   "away": [
    "name",
    "lib",
    "datec",
    "sky",
    "phrase",
    "num",
    "doy",
    "teamdate",
    "chain",
    "echo",
    "ev_pap",
    "ev_moon",
    "ev_hol",
    "club"
   ]
  },
  "scorePick": null,
  "scorer": null,
  "solid": [],
  "at": "2026-12-27T17:32:29Z",
  "kick": "2026-12-27T23:00:00.000Z"
 },
 "miami-heat-chicago-bulls-2026-12-23": {
  "outs": [
   "home",
   "away"
  ],
  "labels": {
   "home": "Miami Heat win",
   "away": "Chicago Bulls win"
  },
  "proj": {
   "home": 0.833,
   "away": 0.167
  },
  "gap": 10,
  "z": {
   "home": 3.41,
   "away": -0.608
  },
  "lean": "home",
  "pass": false,
  "fav": {
   "home": [
    "team",
    "name",
    "lib",
    "sky",
    "num",
    "doy",
    "bday",
    "teamdate",
    "chain",
    "ev_soc",
    "ev_s911",
    "ev_moon",
    "ev_trag",
    "ev_hist",
    "season"
   ],
   "away": [
    "datec",
    "phrase",
    "age",
    "ev_pap",
    "ev_ecl",
    "ev_pi",
    "ev_sport",
    "club"
   ]
  },
  "scorePick": null,
  "scorer": "Davion Mitchell",
  "solid": [],
  "at": "2026-12-23T16:48:59Z",
  "kick": "2026-12-24T00:30:00.000Z"
 },
 "milwaukee-bucks-minnesota-timberwolves-2026-12-23": {
  "outs": [
   "home",
   "away"
  ],
  "labels": {
   "home": "Milwaukee Bucks win",
   "away": "Minnesota Timberwolves win"
  },
  "proj": {
   "home": 0.34,
   "away": 0.66
  },
  "gap": 10,
  "z": {
   "home": -0.663,
   "away": 0.992
  },
  "lean": null,
  "pass": true,
  "fav": {
   "home": [
    "team",
    "lib",
    "sky",
    "doy",
    "bday",
    "ev_pap",
    "ev_ecl",
    "ev_trag",
    "club"
   ],
   "away": [
    "name",
    "datec",
    "teamdate",
    "chain",
    "ev_soc",
    "ev_s911",
    "ev_hist",
    "ev_sport",
    "season"
   ]
  },
  "scorePick": null,
  "scorer": "Jaden McDaniels",
  "solid": [
   "Ryan Rollins"
  ],
  "at": "2026-12-23T16:48:59Z",
  "kick": "2026-12-24T01:00:00.000Z"
 },
 "milwaukee-bucks-philadelphia-76ers-2027-01-01": {
  "v": 15,
  "outs": [
   "home",
   "away"
  ],
  "labels": {
   "home": "Milwaukee Bucks win",
   "away": "Philadelphia 76ers win"
  },
  "proj": {
   "home": 0.574,
   "away": 0.426
  },
  "gap": 10,
  "z": {
   "home": 0.573,
   "away": -0.174
  },
  "lean": "home",
  "pass": false,
  "fav": {
   "away": [
    "name",
    "bday"
   ],
   "home": [
    "teamdate"
   ]
  },
  "scorePick": null,
  "scorer": "Kentavious Caldwell-Pope",
  "solid": [],
  "at": "2027-01-01T19:30:10Z",
  "kick": "2027-01-02T01:00:00.000Z"
 },
 "minnesota-timberwolves-denver-nuggets-2026-12-31": {
  "v": 14,
  "outs": [
   "home",
   "away"
  ],
  "labels": {
   "home": "Minnesota Timberwolves win",
   "away": "Denver Nuggets win"
  },
  "proj": {
   "home": 0.379,
   "away": 0.621
  },
  "gap": 10,
  "z": {
   "home": -0.672,
   "away": 0.558
  },
  "lean": "away",
  "pass": false,
  "fav": {
   "home": [
    "team",
    "name",
    "lib",
    "datec",
    "num",
    "doy",
    "bday",
    "club"
   ],
   "away": [
    "teamdate",
    "chain",
    "season"
   ]
  },
  "scorePick": null,
  "scorer": "Nikola Jokic",
  "solid": [
   "Jamal Murray"
  ],
  "at": "2026-12-31T15:47:33Z",
  "kick": "2026-12-31T21:00:00.000Z"
 },
 "minnesota-timberwolves-oklahoma-city-thunder-2026-12-25": {
  "v": 2,
  "outs": [
   "home",
   "away"
  ],
  "labels": {
   "home": "Minnesota Timberwolves win",
   "away": "Oklahoma City Thunder win"
  },
  "proj": {
   "home": 0.457,
   "away": 0.543
  },
  "gap": 10,
  "z": {
   "home": 0.302,
   "away": 0.729
  },
  "lean": null,
  "pass": true,
  "fav": {
   "away": [
    "team",
    "name",
    "lib",
    "datec",
    "sky",
    "bday",
    "teamdate",
    "chain",
    "ev_soc",
    "ev_s911",
    "ev_pap",
    "ev_moon",
    "ev_hist",
    "club"
   ],
   "home": [
    "num",
    "doy",
    "echo",
    "ev_ecl",
    "ev_pi",
    "ev_trag",
    "ev_sport",
    "season"
   ]
  },
  "scorePick": null,
  "scorer": "Jared McCain",
  "solid": [],
  "at": "2026-12-25T06:49:24Z",
  "kick": "2026-12-26T01:00:00.000Z"
 },
 "minnesota-wild-anaheim-ducks-2026-12-18": {
  "outs": [
   "home",
   "away"
  ],
  "labels": {
   "home": "Minnesota Wild win",
   "away": "Anaheim Ducks win"
  },
  "proj": {
   "home": 0.848,
   "away": 0.152
  },
  "z": {
   "home": 2.709,
   "away": -1.594
  },
  "lean": "home",
  "scorePick": "7-2",
  "scorer": "Danila Yurov",
  "solid": [
   "Bobby Brink"
  ],
  "at": "2026-12-18T13:46:27Z",
  "kick": "2026-12-19T01:00:00.000Z"
 },
 "minnesota-wild-los-angeles-kings-2026-12-22": {
  "outs": [
   "home",
   "away"
  ],
  "labels": {
   "home": "Minnesota Wild win",
   "away": "Los Angeles Kings win"
  },
  "proj": {
   "home": 0.418,
   "away": 0.582
  },
  "gap": 10,
  "z": {
   "home": 0.881,
   "away": 1.706
  },
  "lean": null,
  "pass": true,
  "fav": {
   "away": [
    "team",
    "sky",
    "num",
    "doy",
    "bday",
    "custom",
    "echo",
    "ev_soc",
    "ev_s911",
    "ev_pap",
    "ev_moon",
    "ev_hist",
    "ev_sport",
    "season",
    "club"
   ],
   "home": [
    "name",
    "lib",
    "datec",
    "teamdate",
    "chain",
    "ev_ecl",
    "ev_pi",
    "ev_trag",
    "ev_hol"
   ]
  },
  "scorePick": "1-5",
  "scorer": "Kirill Kaprizov",
  "solid": [
   "Blake Coleman"
  ],
  "at": "2026-12-22T07:57:01Z",
  "kick": "2026-12-23T01:00:00.000Z"
 },
 "minnesota-wild-montreal-canadiens-2026-12-19": {
  "outs": [
   "home",
   "away"
  ],
  "labels": {
   "home": "Minnesota Wild win",
   "away": "Montreal Canadiens win"
  },
  "proj": {
   "home": 0.545,
   "away": 0.455
  },
  "z": {
   "home": 0.461,
   "away": 0.011
  },
  "lean": null,
  "scorePick": "2-1",
  "scorer": "Matt Boldy",
  "solid": [
   "Lane Hutson"
  ],
  "at": "2026-12-19T09:12:47Z",
  "kick": "2026-12-20T00:00:00.000Z"
 },
 "minnesota-wild-st-louis-blues-2027-01-02": {
  "v": 16,
  "outs": [
   "home",
   "away"
  ],
  "labels": {
   "home": "Minnesota Wild win",
   "away": "St. Louis Blues win"
  },
  "proj": {
   "home": 0.32,
   "away": 0.68
  },
  "gap": 10,
  "z": {
   "home": -1.821,
   "away": 0.065
  },
  "lean": "away",
  "pass": false,
  "fav": {
   "away": [
    "team",
    "name",
    "teamdate",
    "echo",
    "club"
   ],
   "home": [
    "datec"
   ]
  },
  "scorePick": "1-3",
  "scorer": "Dylan Holloway",
  "solid": [
   "Justin Barron",
   "Bobby Brink"
  ],
  "odds": {
   "home": 1.65,
   "away": 2.3
  },
  "at": "2027-01-02T15:43:14Z",
  "kick": "2027-01-03T00:00:00.000Z"
 },
 "minnesota-wild-toronto-maple-leafs-2026-12-15": {
  "outs": [
   "home",
   "away"
  ],
  "labels": {
   "home": "Minnesota Wild win",
   "away": "Toronto Maple Leafs win"
  },
  "proj": {
   "home": 0.528,
   "away": 0.472
  },
  "z": {
   "home": 0.669,
   "away": 0.39
  },
  "lean": null,
  "scorePick": "5-1",
  "scorer": "Easton Cowan",
  "solid": [
   "Auston Matthews",
   "Zack MacEwen"
  ],
  "at": "2026-12-15T20:17:48Z",
  "kick": "2026-12-16T01:00:00.000Z"
 },
 "minnesota-wild-vegas-golden-knights-2026-12-28": {
  "v": 4,
  "outs": [
   "home",
   "away"
  ],
  "labels": {
   "home": "Minnesota Wild win",
   "away": "Vegas Golden Knights win"
  },
  "proj": {
   "home": 0.603,
   "away": 0.397
  },
  "gap": 10,
  "z": {
   "home": 2.162,
   "away": 1.113
  },
  "lean": "home",
  "pass": false,
  "fav": {
   "home": [
    "team",
    "name",
    "lib",
    "datec",
    "phrase",
    "num",
    "bday",
    "chain",
    "ev_soc",
    "ev_pap",
    "ev_ecl",
    "ev_moon",
    "ev_trag",
    "ev_hist",
    "season"
   ],
   "away": [
    "sky",
    "doy",
    "teamdate",
    "age",
    "echo",
    "ev_s911",
    "ev_pi",
    "ev_sport",
    "ev_hol",
    "club"
   ]
  },
  "scorePick": "5-1",
  "scorer": "Joel Eriksson Ek",
  "solid": [
   "Tomas Hertl"
  ],
  "at": "2026-12-28T00:01:20Z",
  "kick": "2026-12-28T19:00:00.000Z"
 },
 "minnesota-wild-winnipeg-jets-2026-12-26": {
  "v": 2,
  "outs": [
   "home",
   "away"
  ],
  "labels": {
   "home": "Minnesota Wild win",
   "away": "Winnipeg Jets win"
  },
  "proj": {
   "home": 0.631,
   "away": 0.369
  },
  "gap": 10,
  "z": {
   "home": 0.927,
   "away": -0.409
  },
  "lean": null,
  "pass": true,
  "fav": {
   "away": [
    "team",
    "name",
    "sky",
    "teamdate",
    "age",
    "chain",
    "echo",
    "ev_soc",
    "ev_pap",
    "ev_pi",
    "ev_trag",
    "ev_hist",
    "ev_sport"
   ],
   "home": [
    "lib",
    "datec",
    "phrase",
    "num",
    "doy",
    "ev_s911",
    "ev_ecl",
    "ev_moon",
    "club"
   ]
  },
  "scorePick": "2-1",
  "scorer": "Kirill Kaprizov",
  "solid": [],
  "at": "2026-12-26T00:01:50Z",
  "kick": "2026-12-27T00:00:00.000Z"
 },
 "montreal-canadiens-columbus-blue-jackets-2026-12-29": {
  "v": 5,
  "outs": [
   "home",
   "away"
  ],
  "labels": {
   "home": "Montreal Canadiens win",
   "away": "Columbus Blue Jackets win"
  },
  "proj": {
   "home": 0.495,
   "away": 0.505
  },
  "gap": 10,
  "z": {
   "home": -1.539,
   "away": -1.491
  },
  "lean": "away",
  "pass": false,
  "fav": {
   "home": [
    "team",
    "name",
    "lib",
    "doy",
    "chain",
    "ev_s911",
    "ev_pap",
    "ev_moon",
    "ev_trag",
    "ev_sport",
    "season"
   ],
   "away": [
    "datec",
    "sky",
    "phrase",
    "num",
    "bday",
    "teamdate",
    "age",
    "echo",
    "ev_soc",
    "ev_ecl",
    "ev_pi",
    "ev_hist",
    "ev_hol",
    "club"
   ]
  },
  "scorePick": "1-5",
  "scorer": "Charlie Coyle",
  "solid": [
   "Zachary Bolduc"
  ],
  "at": "2026-12-29T15:01:16Z",
  "kick": "2026-12-30T00:00:00.000Z"
 },
 "montreal-canadiens-dallas-stars-2026-12-27": {
  "v": 4,
  "outs": [
   "home",
   "away"
  ],
  "labels": {
   "home": "Montreal Canadiens win",
   "away": "Dallas Stars win"
  },
  "proj": {
   "home": 0.522,
   "away": 0.478
  },
  "gap": 10,
  "z": {
   "home": -0.277,
   "away": -0.502
  },
  "lean": "away",
  "pass": false,
  "fav": {
   "away": [
    "team",
    "lib",
    "datec",
    "doy",
    "chain",
    "ev_s911",
    "ev_pap",
    "club"
   ],
   "home": [
    "name",
    "sky",
    "phrase",
    "num",
    "bday",
    "teamdate",
    "echo",
    "ev_soc",
    "ev_ecl",
    "ev_pi",
    "ev_moon",
    "ev_trag",
    "ev_hist",
    "ev_sport",
    "season"
   ]
  },
  "scorePick": null,
  "scorer": "Alex Newhook",
  "solid": [],
  "at": "2026-12-27T17:46:22Z",
  "kick": "2026-12-28T00:00:00.000Z"
 },
 "montreal-canadiens-toronto-maple-leafs-2026-12-26": {
  "v": 2,
  "outs": [
   "home",
   "away"
  ],
  "labels": {
   "home": "Montreal Canadiens win",
   "away": "Toronto Maple Leafs win"
  },
  "proj": {
   "home": 0.467,
   "away": 0.533
  },
  "gap": 10,
  "z": {
   "home": 0.706,
   "away": 1.033
  },
  "lean": null,
  "pass": true,
  "fav": {
   "away": [
    "team",
    "lib",
    "sky",
    "teamdate",
    "echo",
    "ev_s911",
    "ev_ecl",
    "ev_moon"
   ],
   "home": [
    "name",
    "datec",
    "num",
    "doy",
    "bday",
    "chain",
    "ev_soc",
    "ev_pap",
    "ev_pi",
    "ev_trag",
    "ev_hist",
    "ev_sport",
    "season",
    "club"
   ]
  },
  "scorePick": "1-2",
  "scorer": "Jack Roslovic",
  "solid": [
   "Nick Suzuki"
  ],
  "at": "2026-12-26T00:01:50Z",
  "kick": "2026-12-27T00:00:00.000Z"
 },
 "monza-ac-milan-2027-01-02": {
  "v": 16,
  "outs": [
   "home",
   "draw",
   "away"
  ],
  "labels": {
   "home": "Monza win",
   "draw": "Draw",
   "away": "AC Milan win"
  },
  "proj": {
   "home": 0.329,
   "draw": 0.251,
   "away": 0.42
  },
  "gap": 10,
  "z": {
   "home": 0.314,
   "draw": -0.358,
   "away": 0.923
  },
  "lean": "away",
  "pass": false,
  "fav": {
   "home": [
    "team"
   ],
   "draw": [
    "datec",
    "teamdate"
   ],
   "away": [
    "custom",
    "echo",
    "season"
   ]
  },
  "scorePick": "0-2",
  "scorer": null,
  "solid": [],
  "odds": {
   "home": 3.85,
   "draw": 3.45,
   "away": 1.87
  },
  "at": "2027-01-02T15:43:14Z",
  "kick": "2027-01-02T19:45:00.000Z"
 },
 "nashville-predators-detroit-red-wings-2026-12-26": {
  "v": 2,
  "outs": [
   "home",
   "away"
  ],
  "labels": {
   "home": "Nashville Predators win",
   "away": "Detroit Red Wings win"
  },
  "proj": {
   "home": 0.267,
   "away": 0.733
  },
  "gap": 10,
  "z": {
   "home": -1.064,
   "away": 1.463
  },
  "lean": "away",
  "pass": false,
  "fav": {
   "away": [
    "team",
    "lib",
    "num",
    "doy",
    "age",
    "chain",
    "ev_soc",
    "ev_s911",
    "ev_pap",
    "ev_ecl",
    "ev_pi",
    "ev_moon",
    "ev_trag",
    "ev_hist",
    "ev_sport",
    "club"
   ],
   "home": [
    "name",
    "sky",
    "bday",
    "teamdate",
    "echo"
   ]
  },
  "scorePick": "1-2",
  "scorer": "Steven Stamkos",
  "solid": [],
  "at": "2026-12-26T00:01:50Z",
  "kick": "2026-12-27T00:00:00.000Z"
 },
 "nashville-predators-florida-panthers-2027-01-01": {
  "v": 14,
  "outs": [
   "home",
   "away"
  ],
  "labels": {
   "home": "Nashville Predators win",
   "away": "Florida Panthers win"
  },
  "proj": {
   "home": 0.502,
   "away": 0.498
  },
  "gap": 10,
  "z": {
   "home": -0.081,
   "away": -0.098
  },
  "lean": "home",
  "pass": false,
  "fav": {
   "away": [
    "team",
    "name",
    "lib",
    "bday",
    "season"
   ],
   "home": [
    "datec",
    "num",
    "teamdate",
    "age",
    "chain",
    "echo",
    "club"
   ]
  },
  "scorePick": "3-1",
  "scorer": "Matthew Tkachuk",
  "solid": [
   "Ryan O'Reilly",
   "Sam Reinhart"
  ],
  "at": "2027-01-01T00:01:05Z",
  "kick": "2027-01-01T19:00:00.000Z"
 },
 "nashville-predators-seattle-kraken-2026-12-15": {
  "outs": [
   "home",
   "away"
  ],
  "labels": {
   "home": "Nashville Predators win",
   "away": "Seattle Kraken win"
  },
  "proj": {
   "home": 0.64,
   "away": 0.36
  },
  "z": {
   "home": 0.53,
   "away": -0.907
  },
  "lean": null,
  "scorePick": "2-1",
  "scorer": "Steven Stamkos",
  "solid": [
   "Vince Dunn",
   "Roman Josi"
  ],
  "at": "2026-12-15T20:17:48Z",
  "kick": "2026-12-16T01:00:00.000Z"
 },
 "nashville-predators-winnipeg-jets-2026-12-22": {
  "outs": [
   "home",
   "away"
  ],
  "labels": {
   "home": "Nashville Predators win",
   "away": "Winnipeg Jets win"
  },
  "proj": {
   "home": 0.638,
   "away": 0.362
  },
  "gap": 10,
  "z": {
   "home": 0.471,
   "away": -0.948
  },
  "lean": null,
  "pass": true,
  "fav": {
   "home": [
    "team",
    "lib",
    "sky",
    "num",
    "doy",
    "bday",
    "custom",
    "chain",
    "ev_s911",
    "ev_ecl",
    "ev_sport"
   ],
   "away": [
    "name",
    "datec",
    "teamdate",
    "ev_soc",
    "ev_pap",
    "ev_pi",
    "ev_moon",
    "ev_trag",
    "ev_hist",
    "ev_hol",
    "season",
    "club"
   ]
  },
  "scorePick": "4-0",
  "scorer": "Filip Forsberg",
  "solid": [
   "Mark Scheifele"
  ],
  "at": "2026-12-22T07:57:01Z",
  "kick": "2026-12-23T01:00:00.000Z"
 },
 "nec-nijmegen-ado-den-haag-2026-12-20": {
  "outs": [
   "home",
   "draw",
   "away"
  ],
  "labels": {
   "home": "NEC Nijmegen win",
   "draw": "Draw",
   "away": "ADO Den Haag win"
  },
  "proj": {
   "home": 0.274,
   "draw": 0.432,
   "away": 0.295
  },
  "z": {
   "home": -0.191,
   "draw": 0.948,
   "away": -0.007
  },
  "lean": null,
  "scorePick": "1-1",
  "scorer": null,
  "solid": [],
  "at": "2026-12-20T09:21:55Z",
  "kick": "2026-12-20T11:15:00.000Z"
 },
 "new-jersey-devils-boston-bruins-2026-12-19": {
  "outs": [
   "home",
   "away"
  ],
  "labels": {
   "home": "New Jersey Devils win",
   "away": "Boston Bruins win"
  },
  "proj": {
   "home": 0.506,
   "away": 0.494
  },
  "z": {
   "home": -0.783,
   "away": -0.843
  },
  "lean": null,
  "scorePick": "2-1",
  "scorer": "David Pastrnak",
  "solid": [],
  "at": "2026-12-19T09:12:47Z",
  "kick": "2026-12-19T17:00:00.000Z"
 },
 "new-jersey-devils-boston-bruins-2026-12-27": {
  "v": 3,
  "outs": [
   "home",
   "away"
  ],
  "labels": {
   "home": "New Jersey Devils win",
   "away": "Boston Bruins win"
  },
  "proj": {
   "home": 0.414,
   "away": 0.586
  },
  "gap": 10,
  "z": {
   "home": 0.125,
   "away": 0.994
  },
  "lean": "away",
  "pass": false,
  "fav": {
   "away": [
    "team",
    "name",
    "datec",
    "phrase",
    "doy",
    "bday",
    "age",
    "chain",
    "echo",
    "ev_s911",
    "ev_trag",
    "ev_hist",
    "ev_sport",
    "season",
    "club"
   ],
   "home": [
    "lib",
    "sky",
    "num",
    "teamdate",
    "ev_soc",
    "ev_pap",
    "ev_ecl",
    "ev_pi",
    "ev_moon"
   ]
  },
  "scorePick": "1-2",
  "scorer": "Luke Hughes",
  "solid": [
   "David Pastrnak"
  ],
  "at": "2026-12-27T17:32:29Z",
  "kick": "2026-12-28T00:00:00.000Z"
 },
 "new-jersey-devils-nashville-predators-2026-12-20": {
  "outs": [
   "home",
   "away"
  ],
  "labels": {
   "home": "New Jersey Devils win",
   "away": "Nashville Predators win"
  },
  "proj": {
   "home": 0.606,
   "away": 0.394
  },
  "gap": 10,
  "z": {
   "home": 1.909,
   "away": 0.834
  },
  "lean": "home",
  "scorePick": "6-0",
  "scorer": "Filip Forsberg",
  "solid": [
   "Arseny Gritsyuk"
  ],
  "at": "2026-12-20T19:59:38Z",
  "kick": "2026-12-21T00:00:00.000Z"
 },
 "new-jersey-devils-new-york-rangers-2026-12-15": {
  "outs": [
   "home",
   "away"
  ],
  "labels": {
   "home": "New Jersey Devils win",
   "away": "New York Rangers win"
  },
  "proj": {
   "home": 0.878,
   "away": 0.122
  },
  "z": {
   "home": 4.896,
   "away": -0.048
  },
  "lean": "home",
  "scorePick": "5-4",
  "scorer": "Arseny Gritsyuk",
  "solid": [
   "Jack Hughes",
   "Timo Meier"
  ],
  "at": "2026-12-15T20:17:48Z",
  "kick": "2026-12-16T00:00:00.000Z"
 },
 "new-jersey-devils-toronto-maple-leafs-2026-12-17": {
  "outs": [
   "home",
   "away"
  ],
  "labels": {
   "home": "New Jersey Devils win",
   "away": "Toronto Maple Leafs win"
  },
  "proj": {
   "home": 0.744,
   "away": 0.256
  },
  "z": {
   "home": 1.418,
   "away": -1.245
  },
  "lean": "home",
  "scorePick": "7-3",
  "scorer": "Timo Meier",
  "solid": [
   "Connor Brown",
   "Arseny Gritsyuk"
  ],
  "at": "2026-12-17T06:04:44Z",
  "kick": "2026-12-18T00:30:00.000Z"
 },
 "new-orleans-pelicans-los-angeles-lakers-2026-12-31": {
  "v": 14,
  "outs": [
   "home",
   "away"
  ],
  "labels": {
   "home": "New Orleans Pelicans win",
   "away": "Los Angeles Lakers win"
  },
  "proj": {
   "home": 0.87,
   "away": 0.13
  },
  "gap": 10,
  "z": {
   "home": 3.553,
   "away": -1.206
  },
  "lean": "home",
  "pass": false,
  "fav": {
   "home": [
    "team",
    "lib",
    "datec",
    "bday",
    "teamdate",
    "chain",
    "club"
   ],
   "away": [
    "name",
    "num",
    "age",
    "season"
   ]
  },
  "scorePick": null,
  "scorer": "Zion Williamson",
  "solid": [],
  "at": "2026-12-31T15:47:33Z",
  "kick": "2027-01-01T01:00:00.000Z"
 },
 "new-orleans-pelicans-miami-heat-2027-01-02": {
  "v": 16,
  "outs": [
   "home",
   "away"
  ],
  "labels": {
   "home": "New Orleans Pelicans win",
   "away": "Miami Heat win"
  },
  "proj": {
   "home": 0.795,
   "away": 0.205
  },
  "gap": 10,
  "z": {
   "home": 1.91,
   "away": -1.481
  },
  "lean": "home",
  "pass": false,
  "fav": {
   "home": [
    "team",
    "teamdate"
   ],
   "away": [
    "datec",
    "bday"
   ]
  },
  "scorePick": null,
  "scorer": "Jeremiah Fears",
  "solid": [
   "Michael Porter Jr."
  ],
  "odds": {
   "home": 3.16,
   "away": 1.38
  },
  "at": "2027-01-02T15:46:23Z",
  "kick": "2027-01-03T00:00:00.000Z"
 },
 "new-orleans-pelicans-oklahoma-city-thunder-2026-12-23": {
  "outs": [
   "home",
   "away"
  ],
  "labels": {
   "home": "New Orleans Pelicans win",
   "away": "Oklahoma City Thunder win"
  },
  "proj": {
   "home": 0.477,
   "away": 0.523
  },
  "gap": 10,
  "z": {
   "home": 2.311,
   "away": 2.545
  },
  "lean": null,
  "pass": true,
  "fav": {
   "away": [
    "team",
    "name",
    "lib",
    "datec",
    "sky",
    "doy",
    "teamdate",
    "echo",
    "ev_pap",
    "ev_ecl",
    "ev_moon",
    "ev_trag",
    "ev_hist",
    "club"
   ],
   "home": [
    "num",
    "bday",
    "chain",
    "ev_soc",
    "ev_s911",
    "ev_pi",
    "ev_sport",
    "season"
   ]
  },
  "scorePick": null,
  "scorer": "Jalen Green",
  "solid": [
   "Shai Gilgeous-Alexander"
  ],
  "at": "2026-12-23T16:48:59Z",
  "kick": "2026-12-24T01:00:00.000Z"
 },
 "new-york-islanders-boston-bruins-2026-12-22": {
  "outs": [
   "home",
   "away"
  ],
  "labels": {
   "home": "New York Islanders win",
   "away": "Boston Bruins win"
  },
  "proj": {
   "home": 0.571,
   "away": 0.429
  },
  "gap": 10,
  "z": {
   "home": 0.843,
   "away": 0.125
  },
  "lean": null,
  "pass": true,
  "fav": {
   "home": [
    "team",
    "datec",
    "bday",
    "custom",
    "chain",
    "ev_soc",
    "ev_pap",
    "ev_moon",
    "ev_trag",
    "ev_hist",
    "ev_sport",
    "ev_hol",
    "season",
    "club"
   ],
   "away": [
    "name",
    "lib",
    "sky",
    "phrase",
    "num",
    "doy",
    "teamdate",
    "age",
    "echo",
    "ev_s911",
    "ev_ecl",
    "ev_pi"
   ]
  },
  "scorePick": "2-1",
  "scorer": "Bo Horvat",
  "solid": [
   "Fraser Minten",
   "David Pastrnak"
  ],
  "at": "2026-12-22T07:57:01Z",
  "kick": "2026-12-23T00:00:00.000Z"
 },
 "new-york-islanders-new-york-rangers-2026-12-20": {
  "outs": [
   "home",
   "away"
  ],
  "labels": {
   "home": "New York Islanders win",
   "away": "New York Rangers win"
  },
  "proj": {
   "home": 0.779,
   "away": 0.221
  },
  "gap": 10,
  "z": {
   "home": 2.102,
   "away": -1.048
  },
  "lean": "home",
  "scorePick": "6-0",
  "scorer": "J.T. Miller",
  "solid": [
   "Bo Horvat",
   "Will Cuylle"
  ],
  "at": "2026-12-20T19:59:38Z",
  "kick": "2026-12-21T00:00:00.000Z"
 },
 "new-york-islanders-ottawa-senators-2026-12-27": {
  "v": 4,
  "outs": [
   "home",
   "away"
  ],
  "labels": {
   "home": "New York Islanders win",
   "away": "Ottawa Senators win"
  },
  "proj": {
   "home": 0.699,
   "away": 0.301
  },
  "gap": 10,
  "z": {
   "home": 1.558,
   "away": -0.544
  },
  "lean": "away",
  "pass": false,
  "fav": {
   "home": [
    "team",
    "name",
    "datec",
    "sky",
    "num",
    "teamdate",
    "chain",
    "echo",
    "ev_soc",
    "ev_ecl",
    "ev_pi",
    "ev_trag",
    "ev_hist",
    "ev_sport",
    "club"
   ],
   "away": [
    "lib",
    "ev_s911",
    "ev_pap",
    "ev_moon",
    "season"
   ]
  },
  "scorePick": null,
  "scorer": "Stephen Halliday",
  "solid": [
   "Tim Stützle"
  ],
  "at": "2026-12-27T17:46:22Z",
  "kick": "2026-12-28T00:00:00.000Z"
 },
 "new-york-islanders-washington-capitals-2026-12-30": {
  "v": 10,
  "outs": [
   "home",
   "away"
  ],
  "labels": {
   "home": "New York Islanders win",
   "away": "Washington Capitals win"
  },
  "proj": {
   "home": 0.238,
   "away": 0.762
  },
  "gap": 10,
  "z": {
   "home": -0.494,
   "away": 2.417
  },
  "lean": "away",
  "pass": false,
  "fav": {
   "away": [
    "team",
    "lib",
    "doy",
    "bday",
    "teamdate",
    "age",
    "season",
    "club"
   ],
   "home": [
    "name",
    "datec",
    "num",
    "chain",
    "echo"
   ]
  },
  "scorePick": "1-4",
  "scorer": "Victor Eklund",
  "solid": [
   "Ondrej Palat",
   "Jakob Chychrun"
  ],
  "at": "2026-12-30T20:04:47Z",
  "kick": "2026-12-30T21:00:00.000Z"
 },
 "new-york-knicks-brooklyn-nets-2026-12-27": {
  "v": 3,
  "outs": [
   "home",
   "away"
  ],
  "labels": {
   "home": "New York Knicks win",
   "away": "Brooklyn Nets win"
  },
  "proj": {
   "home": 0.368,
   "away": 0.632
  },
  "gap": 10,
  "z": {
   "home": -0.398,
   "away": 0.956
  },
  "lean": "away",
  "pass": false,
  "fav": {
   "away": [
    "team",
    "name",
    "lib",
    "sky",
    "num",
    "doy",
    "teamdate",
    "chain",
    "ev_soc",
    "ev_s911",
    "ev_sport",
    "season",
    "club"
   ],
   "home": [
    "datec",
    "bday",
    "ev_pap",
    "ev_ecl",
    "ev_moon",
    "ev_trag",
    "ev_hist"
   ]
  },
  "scorePick": null,
  "scorer": "Julius Randle",
  "solid": [],
  "at": "2026-12-27T17:32:29Z",
  "kick": "2026-12-27T23:00:00.000Z"
 },
 "new-york-knicks-san-antonio-spurs-2026-12-25": {
  "v": 2,
  "outs": [
   "home",
   "away"
  ],
  "labels": {
   "home": "New York Knicks win",
   "away": "San Antonio Spurs win"
  },
  "proj": {
   "home": 0.459,
   "away": 0.541
  },
  "gap": 10,
  "z": {
   "home": 0.348,
   "away": 0.758
  },
  "lean": null,
  "pass": true,
  "fav": {
   "away": [
    "team",
    "name",
    "num",
    "doy",
    "age",
    "chain",
    "echo",
    "ev_s911",
    "ev_ecl",
    "ev_moon",
    "ev_sport",
    "ev_hol",
    "season",
    "club"
   ],
   "home": [
    "lib",
    "datec",
    "sky",
    "bday",
    "teamdate",
    "ev_soc",
    "ev_pi",
    "ev_hist"
   ]
  },
  "scorePick": null,
  "scorer": "Karl-Anthony Towns",
  "solid": [],
  "at": "2026-12-25T06:49:24Z",
  "kick": "2026-12-25T17:00:00.000Z"
 },
 "new-york-knicks-utah-jazz-2026-12-23": {
  "outs": [
   "home",
   "away"
  ],
  "labels": {
   "home": "New York Knicks win",
   "away": "Utah Jazz win"
  },
  "proj": {
   "home": 0.536,
   "away": 0.464
  },
  "gap": 10,
  "z": {
   "home": 0.855,
   "away": 0.49
  },
  "lean": null,
  "pass": true,
  "fav": {
   "home": [
    "team",
    "datec",
    "sky",
    "num",
    "bday",
    "teamdate",
    "chain",
    "ev_s911",
    "ev_pap",
    "ev_ecl",
    "ev_moon",
    "ev_trag",
    "ev_hist",
    "ev_hol"
   ],
   "away": [
    "name",
    "lib",
    "phrase",
    "doy",
    "ev_soc",
    "ev_pi",
    "ev_sport",
    "season",
    "club"
   ]
  },
  "scorePick": null,
  "scorer": "Karl-Anthony Towns",
  "solid": [
   "Brice Sensabaugh"
  ],
  "at": "2026-12-23T16:48:59Z",
  "kick": "2026-12-24T00:30:00.000Z"
 },
 "new-york-rangers-detroit-red-wings-2026-12-29": {
  "v": 5,
  "outs": [
   "home",
   "away"
  ],
  "labels": {
   "home": "New York Rangers win",
   "away": "Detroit Red Wings win"
  },
  "proj": {
   "home": 0.46,
   "away": 0.54
  },
  "gap": 10,
  "z": {
   "home": 0.662,
   "away": 1.061
  },
  "lean": "home",
  "pass": false,
  "fav": {
   "away": [
    "team",
    "sky",
    "num",
    "bday",
    "age",
    "chain",
    "ev_s911",
    "ev_ecl",
    "ev_trag",
    "ev_hist",
    "ev_hol",
    "season",
    "club"
   ],
   "home": [
    "name",
    "lib",
    "datec",
    "doy",
    "teamdate",
    "echo",
    "ev_soc",
    "ev_pap",
    "ev_pi",
    "ev_moon",
    "ev_sport"
   ]
  },
  "scorePick": "6-3",
  "scorer": "Lucas Raymond",
  "solid": [
   "Tye Kartye",
   "Gabe Perreault"
  ],
  "at": "2026-12-29T15:01:16Z",
  "kick": "2026-12-30T00:00:00.000Z"
 },
 "new-york-rangers-nashville-predators-2026-12-18": {
  "outs": [
   "home",
   "away"
  ],
  "labels": {
   "home": "New York Rangers win",
   "away": "Nashville Predators win"
  },
  "proj": {
   "home": 0.355,
   "away": 0.645
  },
  "z": {
   "home": -0.113,
   "away": 1.379
  },
  "lean": "away",
  "scorePick": "1-4",
  "scorer": "Mika Zibanejad",
  "solid": [
   "Adam Fox",
   "Steven Stamkos"
  ],
  "at": "2026-12-18T13:46:27Z",
  "kick": "2026-12-19T00:00:00.000Z"
 },
 "new-york-rangers-new-jersey-devils-2026-12-22": {
  "outs": [
   "home",
   "away"
  ],
  "labels": {
   "home": "New York Rangers win",
   "away": "New Jersey Devils win"
  },
  "proj": {
   "home": 0.351,
   "away": 0.649
  },
  "gap": 10,
  "z": {
   "home": -0.081,
   "away": 1.454
  },
  "lean": "away",
  "pass": false,
  "fav": {
   "away": [
    "team",
    "lib",
    "datec",
    "sky",
    "teamdate",
    "custom",
    "chain",
    "ev_s911",
    "ev_pap",
    "ev_ecl",
    "ev_hist",
    "ev_sport",
    "ev_hol",
    "season"
   ],
   "home": [
    "name",
    "phrase",
    "num",
    "doy",
    "bday",
    "age",
    "echo",
    "ev_soc",
    "ev_pi",
    "ev_moon",
    "ev_trag",
    "club"
   ]
  },
  "scorePick": "1-5",
  "scorer": "Connor Brown",
  "solid": [
   "Luke Hughes",
   "Alexis Lafrenière"
  ],
  "at": "2026-12-22T07:57:01Z",
  "kick": "2026-12-23T00:00:00.000Z"
 },
 "newcastle-manchester-city-2026-12-26": {
  "v": 2,
  "outs": [
   "home",
   "draw",
   "away"
  ],
  "labels": {
   "home": "Newcastle United win",
   "draw": "Draw",
   "away": "Manchester City win"
  },
  "proj": {
   "home": 0.661,
   "draw": 0.167,
   "away": 0.172
  },
  "gap": 10,
  "z": {
   "home": 2.364,
   "draw": -1.071,
   "away": -1.008
  },
  "lean": "home",
  "pass": false,
  "fav": {
   "home": [
    "team",
    "lib",
    "datec",
    "num",
    "bday",
    "ann",
    "custom",
    "chain",
    "ev_soc",
    "ev_pap",
    "ev_trag",
    "ev_hist",
    "ev_sport",
    "season"
   ],
   "draw": [
    "name",
    "doy",
    "teamdate",
    "ev_s911",
    "ev_moon"
   ],
   "away": [
    "sky",
    "phrase",
    "ev_ecl",
    "ev_pi",
    "club"
   ]
  },
  "scorePick": "4-1",
  "scorer": null,
  "solid": [],
  "at": "2026-12-26T00:01:50Z",
  "kick": "2026-12-26T20:00:00.000Z"
 },
 "newcastle-nottingham-forest-2026-12-30": {
  "v": 10,
  "outs": [
   "home",
   "draw",
   "away"
  ],
  "labels": {
   "home": "Newcastle United win",
   "draw": "Draw",
   "away": "Nottingham Forest win"
  },
  "proj": {
   "home": 0.309,
   "draw": 0.347,
   "away": 0.344
  },
  "gap": 10,
  "z": {
   "home": 0.788,
   "draw": 1.082,
   "away": 1.058
  },
  "lean": "away",
  "pass": false,
  "fav": {
   "away": [
    "team",
    "datec",
    "age",
    "custom"
   ],
   "draw": [
    "name",
    "bday",
    "teamdate"
   ],
   "home": [
    "lib",
    "phrase",
    "num",
    "ann",
    "chain",
    "season",
    "club"
   ]
  },
  "scorePick": "1-4",
  "scorer": null,
  "solid": [],
  "at": "2026-12-30T20:14:07Z",
  "kick": "2026-12-30T19:30:00.000Z"
 },
 "nottingham-forest-everton-2026-12-20": {
  "outs": [
   "home",
   "draw",
   "away"
  ],
  "labels": {
   "home": "Nottingham Forest win",
   "draw": "Draw",
   "away": "Everton win"
  },
  "proj": {
   "home": 0.45,
   "draw": 0.298,
   "away": 0.253
  },
  "z": {
   "home": 1.125,
   "draw": 0.093,
   "away": -0.313
  },
  "lean": "home",
  "scorePick": "3-1",
  "scorer": null,
  "solid": [],
  "at": "2026-12-20T13:34:25Z",
  "kick": "2026-12-20T14:00:00.000Z"
 },
 "nottingham-forest-fulham-2027-01-02": {
  "v": 15,
  "outs": [
   "home",
   "draw",
   "away"
  ],
  "labels": {
   "home": "Nottingham Forest win",
   "draw": "Draw",
   "away": "Fulham win"
  },
  "proj": {
   "home": 0.29,
   "draw": 0.514,
   "away": 0.195
  },
  "gap": 10,
  "z": {
   "home": -0.526,
   "draw": 0.905,
   "away": -1.518
  },
  "lean": "draw",
  "pass": false,
  "fav": {
   "draw": [
    "team",
    "datec",
    "teamdate",
    "echo"
   ],
   "home": [
    "name",
    "age",
    "custom"
   ],
   "away": [
    "bday",
    "season"
   ]
  },
  "scorePick": "0-0",
  "scorer": null,
  "solid": [],
  "at": "2027-01-02T00:02:15Z",
  "kick": "2027-01-02T15:00:00.000Z"
 },
 "oklahoma-city-thunder-miami-heat-2026-12-31": {
  "v": 14,
  "outs": [
   "home",
   "away"
  ],
  "labels": {
   "home": "Oklahoma City Thunder win",
   "away": "Miami Heat win"
  },
  "proj": {
   "home": 0.405,
   "away": 0.595
  },
  "gap": 10,
  "z": {
   "home": 1.143,
   "away": 2.105
  },
  "lean": "away",
  "pass": false,
  "fav": {
   "home": [
    "team",
    "datec",
    "echo",
    "club"
   ],
   "away": [
    "name",
    "lib",
    "num",
    "teamdate",
    "age",
    "season"
   ]
  },
  "scorePick": null,
  "scorer": null,
  "solid": [],
  "at": "2026-12-31T15:47:33Z",
  "kick": "2027-01-01T01:00:00.000Z"
 },
 "oklahoma-city-thunder-milwaukee-bucks-2026-12-29": {
  "v": 5,
  "outs": [
   "home",
   "away"
  ],
  "labels": {
   "home": "Oklahoma City Thunder win",
   "away": "Milwaukee Bucks win"
  },
  "proj": {
   "home": 0.683,
   "away": 0.317
  },
  "gap": 10,
  "z": {
   "home": 0.896,
   "away": -1.02
  },
  "lean": "home",
  "pass": false,
  "fav": {
   "home": [
    "team",
    "num",
    "doy",
    "teamdate",
    "ev_soc",
    "ev_pi",
    "ev_trag",
    "ev_hist",
    "ev_hol"
   ],
   "away": [
    "name",
    "lib",
    "datec",
    "sky",
    "bday",
    "age",
    "chain",
    "echo",
    "ev_s911",
    "ev_pap",
    "ev_ecl",
    "ev_moon",
    "ev_sport",
    "season",
    "club"
   ]
  },
  "scorePick": null,
  "scorer": "Jared McCain",
  "solid": [],
  "at": "2026-12-29T15:01:16Z",
  "kick": "2026-12-30T01:00:00.000Z"
 },
 "oklahoma-city-thunder-utah-jazz-2027-01-02": {
  "v": 16,
  "outs": [
   "home",
   "away"
  ],
  "labels": {
   "home": "Oklahoma City Thunder win",
   "away": "Utah Jazz win"
  },
  "proj": {
   "home": 0.642,
   "away": 0.358
  },
  "gap": 10,
  "z": {
   "home": 1.142,
   "away": -0.316
  },
  "lean": "home",
  "pass": false,
  "fav": {
   "home": [
    "team",
    "datec",
    "bday",
    "teamdate"
   ],
   "away": [
    "echo"
   ]
  },
  "scorePick": null,
  "scorer": "Brice Sensabaugh",
  "solid": [],
  "odds": {
   "home": 1.16,
   "away": 5.51
  },
  "at": "2027-01-02T15:46:23Z",
  "kick": "2027-01-03T01:00:00.000Z"
 },
 "orlando-magic-charlotte-hornets-2026-12-23": {
  "outs": [
   "home",
   "away"
  ],
  "labels": {
   "home": "Orlando Magic win",
   "away": "Charlotte Hornets win"
  },
  "proj": {
   "home": 0.41,
   "away": 0.59
  },
  "gap": 10,
  "z": {
   "home": -0.074,
   "away": 0.834
  },
  "lean": null,
  "pass": true,
  "fav": {
   "home": [
    "team",
    "datec",
    "phrase",
    "bday",
    "ev_soc",
    "ev_ecl",
    "ev_pi",
    "ev_moon",
    "ev_trag",
    "ev_sport",
    "ev_hol"
   ],
   "away": [
    "name",
    "lib",
    "sky",
    "num",
    "doy",
    "teamdate",
    "chain",
    "echo",
    "ev_s911",
    "ev_pap",
    "ev_hist",
    "season",
    "club"
   ]
  },
  "scorePick": null,
  "scorer": "Desmond Bane",
  "solid": [
   "Anthony Black"
  ],
  "at": "2026-12-23T16:48:59Z",
  "kick": "2026-12-24T00:00:00.000Z"
 },
 "orlando-magic-milwaukee-bucks-2026-12-27": {
  "v": 3,
  "outs": [
   "home",
   "away"
  ],
  "labels": {
   "home": "Orlando Magic win",
   "away": "Milwaukee Bucks win"
  },
  "proj": {
   "home": 0.53,
   "away": 0.47
  },
  "gap": 10,
  "z": {
   "home": 0.066,
   "away": -0.24
  },
  "lean": "home",
  "pass": false,
  "fav": {
   "home": [
    "name",
    "lib",
    "sky",
    "age",
    "chain",
    "ev_soc",
    "ev_s911",
    "ev_ecl",
    "ev_hist",
    "ev_sport"
   ],
   "away": [
    "doy",
    "bday",
    "ev_pap",
    "ev_pi",
    "ev_moon",
    "ev_trag",
    "season",
    "club"
   ]
  },
  "scorePick": null,
  "scorer": "Anthony Black",
  "solid": [],
  "at": "2026-12-27T17:32:29Z",
  "kick": "2026-12-27T23:00:00.000Z"
 },
 "orlando-magic-toronto-raptors-2026-12-26": {
  "v": 2,
  "outs": [
   "home",
   "away"
  ],
  "labels": {
   "home": "Orlando Magic win",
   "away": "Toronto Raptors win"
  },
  "proj": {
   "home": 0.497,
   "away": 0.503
  },
  "gap": 10,
  "z": {
   "home": 1.725,
   "away": 1.753
  },
  "lean": null,
  "pass": true,
  "fav": {
   "home": [
    "team",
    "name",
    "datec",
    "sky",
    "num",
    "bday",
    "chain",
    "ev_soc",
    "ev_pap",
    "ev_pi",
    "ev_hist",
    "ev_sport",
    "club"
   ],
   "away": [
    "lib",
    "phrase",
    "teamdate",
    "age",
    "echo",
    "ev_s911",
    "ev_ecl",
    "ev_moon",
    "ev_trag",
    "season"
   ]
  },
  "scorePick": null,
  "scorer": null,
  "solid": [],
  "at": "2026-12-26T00:01:50Z",
  "kick": "2026-12-27T00:00:00.000Z"
 },
 "ottawa-senators-chicago-blackhawks-2026-12-18": {
  "outs": [
   "home",
   "away"
  ],
  "labels": {
   "home": "Ottawa Senators win",
   "away": "Chicago Blackhawks win"
  },
  "proj": {
   "home": 0.264,
   "away": 0.736
  },
  "z": {
   "home": -0.48,
   "away": 2.083
  },
  "lean": "away",
  "scorePick": "1-2",
  "scorer": "Shane Pinto",
  "solid": [],
  "at": "2026-12-18T13:46:27Z",
  "kick": "2026-12-18T18:00:00.000Z"
 },
 "ottawa-senators-dallas-stars-2026-12-29": {
  "v": 5,
  "outs": [
   "home",
   "away"
  ],
  "labels": {
   "home": "Ottawa Senators win",
   "away": "Dallas Stars win"
  },
  "proj": {
   "home": 0.477,
   "away": 0.523
  },
  "gap": 10,
  "z": {
   "home": -0.614,
   "away": -0.389
  },
  "lean": "away",
  "pass": false,
  "fav": {
   "home": [
    "team",
    "lib",
    "num",
    "ev_soc",
    "ev_s911",
    "ev_pap",
    "ev_ecl",
    "ev_pi",
    "ev_sport",
    "ev_hol",
    "season",
    "club"
   ],
   "away": [
    "name",
    "sky",
    "phrase",
    "doy",
    "bday",
    "teamdate",
    "chain",
    "echo",
    "ev_moon",
    "ev_trag",
    "ev_hist"
   ]
  },
  "scorePick": "3-6",
  "scorer": "Jamie Benn",
  "solid": [
   "Roope Hintz"
  ],
  "at": "2026-12-29T15:01:16Z",
  "kick": "2026-12-30T00:00:00.000Z"
 },
 "ottawa-senators-pittsburgh-penguins-2026-12-31": {
  "v": 14,
  "outs": [
   "home",
   "away"
  ],
  "labels": {
   "home": "Ottawa Senators win",
   "away": "Pittsburgh Penguins win"
  },
  "proj": {
   "home": 0.54,
   "away": 0.46
  },
  "gap": 10,
  "z": {
   "home": 0.893,
   "away": 0.494
  },
  "lean": "home",
  "pass": false,
  "fav": {
   "away": [
    "team",
    "name",
    "datec",
    "num",
    "doy",
    "teamdate"
   ],
   "home": [
    "lib",
    "bday",
    "echo",
    "season",
    "club"
   ]
  },
  "scorePick": "5-1",
  "scorer": "Michael Amadio",
  "solid": [],
  "at": "2026-12-31T15:47:33Z",
  "kick": "2026-12-31T19:00:00.000Z"
 },
 "philadelphia-76ers-houston-rockets-2026-12-23": {
  "outs": [
   "home",
   "away"
  ],
  "labels": {
   "home": "Philadelphia 76ers win",
   "away": "Houston Rockets win"
  },
  "proj": {
   "home": 0.434,
   "away": 0.566
  },
  "gap": 10,
  "z": {
   "home": -0.177,
   "away": 0.485
  },
  "lean": null,
  "pass": true,
  "fav": {
   "home": [
    "team",
    "name",
    "sky",
    "num",
    "bday",
    "chain",
    "ev_s911",
    "ev_moon",
    "ev_hist",
    "ev_hol",
    "season"
   ],
   "away": [
    "lib",
    "datec",
    "doy",
    "teamdate",
    "echo",
    "ev_soc",
    "ev_pap",
    "ev_ecl",
    "ev_trag",
    "ev_sport",
    "club"
   ]
  },
  "scorePick": null,
  "scorer": "Alperen Sengun",
  "solid": [],
  "at": "2026-12-23T16:48:59Z",
  "kick": "2026-12-24T00:30:00.000Z"
 },
 "philadelphia-flyers-columbus-blue-jackets-2026-12-21": {
  "outs": [
   "home",
   "away"
  ],
  "labels": {
   "home": "Philadelphia Flyers win",
   "away": "Columbus Blue Jackets win"
  },
  "proj": {
   "home": 0.475,
   "away": 0.525
  },
  "gap": 10,
  "z": {
   "home": -0.207,
   "away": 0.04
  },
  "lean": null,
  "scorePick": "1-5",
  "scorer": "Charlie Coyle",
  "solid": [
   "Travis Konecny"
  ],
  "at": "2026-12-21T00:01:47Z",
  "kick": "2026-12-22T00:00:00.000Z"
 },
 "philadelphia-flyers-detroit-red-wings-2026-12-18": {
  "outs": [
   "home",
   "away"
  ],
  "labels": {
   "home": "Philadelphia Flyers win",
   "away": "Detroit Red Wings win"
  },
  "proj": {
   "home": 0.631,
   "away": 0.369
  },
  "z": {
   "home": 0.621,
   "away": -0.725
  },
  "lean": null,
  "scorePick": "7-2",
  "scorer": "Tyson Foerster",
  "solid": [
   "Alex DeBrincat"
  ],
  "at": "2026-12-18T13:46:27Z",
  "kick": "2026-12-19T00:00:00.000Z"
 },
 "philadelphia-flyers-new-york-rangers-2026-12-16": {
  "outs": [
   "home",
   "away"
  ],
  "labels": {
   "home": "Philadelphia Flyers win",
   "away": "New York Rangers win"
  },
  "proj": {
   "home": 0.517,
   "away": 0.483
  },
  "z": {
   "home": 0.516,
   "away": 0.345
  },
  "lean": null,
  "scorePick": "5-2",
  "scorer": "J.T. Miller",
  "solid": [
   "Travis Konecny",
   "Mika Zibanejad"
  ],
  "at": "2026-12-16T14:57:13Z",
  "kick": "2026-12-17T00:30:00.000Z"
 },
 "phoenix-suns-golden-state-warriors-2026-12-28": {
  "v": 4,
  "outs": [
   "home",
   "away"
  ],
  "labels": {
   "home": "Phoenix Suns win",
   "away": "Golden State Warriors win"
  },
  "proj": {
   "home": 0.368,
   "away": 0.632
  },
  "gap": 10,
  "z": {
   "home": 0.33,
   "away": 1.68
  },
  "lean": "away",
  "pass": false,
  "fav": {
   "away": [
    "team",
    "name",
    "lib",
    "datec",
    "phrase",
    "num",
    "ev_soc",
    "ev_s911",
    "ev_pap",
    "ev_ecl",
    "ev_hist",
    "ev_sport",
    "season",
    "club"
   ],
   "home": [
    "sky",
    "doy",
    "bday",
    "teamdate",
    "age",
    "chain",
    "ev_pi",
    "ev_moon",
    "ev_trag",
    "ev_hol"
   ]
  },
  "scorePick": null,
  "scorer": "Devin Booker",
  "solid": [],
  "at": "2026-12-28T04:00:58Z",
  "kick": "2026-12-29T02:00:00.000Z"
 },
 "phoenix-suns-indiana-pacers-2026-12-23": {
  "outs": [
   "home",
   "away"
  ],
  "labels": {
   "home": "Phoenix Suns win",
   "away": "Indiana Pacers win"
  },
  "proj": {
   "home": 0.579,
   "away": 0.421
  },
  "gap": 10,
  "z": {
   "home": 2.307,
   "away": 1.508
  },
  "lean": null,
  "pass": true,
  "fav": {
   "home": [
    "team",
    "name",
    "sky",
    "phrase",
    "num",
    "bday",
    "teamdate",
    "age",
    "ev_ecl",
    "ev_moon",
    "ev_trag",
    "ev_hist"
   ],
   "away": [
    "lib",
    "datec",
    "doy",
    "chain",
    "echo",
    "ev_soc",
    "ev_pap",
    "ev_pi",
    "ev_sport",
    "season",
    "club"
   ]
  },
  "scorePick": null,
  "scorer": null,
  "solid": [],
  "at": "2026-12-23T16:48:59Z",
  "kick": "2026-12-24T02:00:00.000Z"
 },
 "phoenix-suns-new-york-knicks-2026-12-31": {
  "v": 14,
  "outs": [
   "home",
   "away"
  ],
  "labels": {
   "home": "Phoenix Suns win",
   "away": "New York Knicks win"
  },
  "proj": {
   "home": 0.428,
   "away": 0.572
  },
  "gap": 10,
  "z": {
   "home": -0.871,
   "away": -0.144
  },
  "lean": "away",
  "pass": false,
  "fav": {
   "away": [
    "team",
    "name",
    "lib",
    "teamdate",
    "club"
   ],
   "home": [
    "datec"
   ]
  },
  "scorePick": null,
  "scorer": "Devin Booker",
  "solid": [
   "Jalen Brunson"
  ],
  "at": "2026-12-31T15:47:33Z",
  "kick": "2027-01-01T02:00:00.000Z"
 },
 "phoenix-suns-philadelphia-76ers-2026-12-30": {
  "v": 10,
  "outs": [
   "home",
   "away"
  ],
  "labels": {
   "home": "Phoenix Suns win",
   "away": "Philadelphia 76ers win"
  },
  "proj": {
   "home": 0.24,
   "away": 0.76
  },
  "gap": 10,
  "z": {
   "home": -1.445,
   "away": 1.436
  },
  "lean": "away",
  "pass": false,
  "fav": {
   "away": [
    "team",
    "name",
    "phrase",
    "teamdate",
    "season"
   ],
   "home": [
    "lib",
    "datec",
    "num",
    "bday",
    "chain",
    "club"
   ]
  },
  "scorePick": null,
  "scorer": "Devin Booker",
  "solid": [],
  "at": "2026-12-30T20:04:47Z",
  "kick": "2026-12-31T02:00:00.000Z"
 },
 "phoenix-suns-sacramento-kings-2027-01-02": {
  "v": 16,
  "outs": [
   "home",
   "away"
  ],
  "labels": {
   "home": "Phoenix Suns win",
   "away": "Sacramento Kings win"
  },
  "proj": {
   "home": 0.567,
   "away": 0.433
  },
  "gap": 10,
  "z": {
   "home": 0.2,
   "away": -0.472
  },
  "lean": "home",
  "pass": false,
  "fav": {
   "away": [
    "team",
    "name"
   ],
   "home": [
    "datec",
    "teamdate",
    "season",
    "club"
   ]
  },
  "scorePick": null,
  "scorer": null,
  "solid": [],
  "odds": {
   "home": 1.15,
   "away": 5.85
  },
  "at": "2027-01-02T15:46:23Z",
  "kick": "2027-01-03T02:00:00.000Z"
 },
 "pittsburgh-penguins-buffalo-sabres-2026-12-22": {
  "outs": [
   "home",
   "away"
  ],
  "labels": {
   "home": "Pittsburgh Penguins win",
   "away": "Buffalo Sabres win"
  },
  "proj": {
   "home": 0.633,
   "away": 0.367
  },
  "gap": 10,
  "z": {
   "home": 1.846,
   "away": 0.488
  },
  "lean": "home",
  "pass": false,
  "fav": {
   "home": [
    "team",
    "name",
    "lib",
    "sky",
    "num",
    "doy",
    "teamdate",
    "custom",
    "ev_s911",
    "ev_pap",
    "ev_ecl",
    "ev_pi",
    "ev_trag",
    "ev_sport",
    "season"
   ],
   "away": [
    "datec",
    "phrase",
    "bday",
    "chain",
    "ev_soc",
    "ev_moon",
    "ev_hist",
    "club"
   ]
  },
  "scorePick": "5-1",
  "scorer": "Tage Thompson",
  "solid": [
   "Jiri Kulich"
  ],
  "at": "2026-12-22T07:57:01Z",
  "kick": "2026-12-23T00:00:00.000Z"
 },
 "pittsburgh-penguins-carolina-hurricanes-2026-12-29": {
  "v": 5,
  "outs": [
   "home",
   "away"
  ],
  "labels": {
   "home": "Pittsburgh Penguins win",
   "away": "Carolina Hurricanes win"
  },
  "proj": {
   "home": 0.389,
   "away": 0.611
  },
  "gap": 10,
  "z": {
   "home": -1.332,
   "away": -0.207
  },
  "lean": "home",
  "pass": false,
  "fav": {
   "home": [
    "team",
    "name",
    "sky",
    "num",
    "doy",
    "bday",
    "age",
    "chain",
    "ev_pi",
    "ev_moon",
    "ev_trag",
    "ev_sport",
    "season",
    "club"
   ],
   "away": [
    "lib",
    "datec",
    "teamdate",
    "echo",
    "ev_soc",
    "ev_s911",
    "ev_pap",
    "ev_ecl",
    "ev_hist"
   ]
  },
  "scorePick": "5-2",
  "scorer": "Logan Stankoven",
  "solid": [
   "Jackson Blake",
   "Sebastian Aho"
  ],
  "at": "2026-12-29T15:01:16Z",
  "kick": "2026-12-30T00:00:00.000Z"
 },
 "pittsburgh-penguins-los-angeles-kings-2026-12-17": {
  "outs": [
   "home",
   "away"
  ],
  "labels": {
   "home": "Pittsburgh Penguins win",
   "away": "Los Angeles Kings win"
  },
  "proj": {
   "home": 0.481,
   "away": 0.519
  },
  "z": {
   "home": 1.276,
   "away": 1.469
  },
  "lean": null,
  "scorePick": "2-4",
  "scorer": "Ben Kindel",
  "solid": [
   "Kris Letang"
  ],
  "at": "2026-12-17T06:04:44Z",
  "kick": "2026-12-18T00:00:00.000Z"
 },
 "pittsburgh-penguins-minnesota-wild-2027-01-01": {
  "v": 15,
  "outs": [
   "home",
   "away"
  ],
  "labels": {
   "home": "Pittsburgh Penguins win",
   "away": "Minnesota Wild win"
  },
  "proj": {
   "home": 0.516,
   "away": 0.484
  },
  "gap": 10,
  "z": {
   "home": -1.143,
   "away": -1.304
  },
  "lean": "away",
  "pass": false,
  "fav": {
   "away": [
    "team",
    "name",
    "bday",
    "echo",
    "season"
   ],
   "home": [
    "teamdate",
    "club"
   ]
  },
  "scorePick": "0-1",
  "scorer": "Tommy Novak",
  "solid": [
   "Michael McCarron"
  ],
  "at": "2027-01-01T19:30:10Z",
  "kick": "2027-01-01T23:00:00.000Z"
 },
 "pittsburgh-penguins-seattle-kraken-2026-12-18": {
  "outs": [
   "home",
   "away"
  ],
  "labels": {
   "home": "Pittsburgh Penguins win",
   "away": "Seattle Kraken win"
  },
  "proj": {
   "home": 0.725,
   "away": 0.275
  },
  "z": {
   "home": 1.565,
   "away": -0.856
  },
  "lean": "home",
  "scorePick": "4-3",
  "scorer": "Tommy Novak",
  "solid": [
   "Matty Beniers"
  ],
  "at": "2026-12-18T13:46:27Z",
  "kick": "2026-12-19T00:00:00.000Z"
 },
 "pittsburgh-penguins-tampa-bay-lightning-2026-12-15": {
  "outs": [
   "home",
   "away"
  ],
  "labels": {
   "home": "Pittsburgh Penguins win",
   "away": "Tampa Bay Lightning win"
  },
  "proj": {
   "home": 0.546,
   "away": 0.454
  },
  "z": {
   "home": 1.475,
   "away": 1.015
  },
  "lean": null,
  "scorePick": "5-4",
  "scorer": "Rickard Rakell",
  "solid": [
   "Jake Guentzel"
  ],
  "at": "2026-12-15T20:17:48Z",
  "kick": "2026-12-16T00:00:00.000Z"
 },
 "portland-trail-blazers-boston-celtics-2027-01-02": {
  "v": 16,
  "outs": [
   "home",
   "away"
  ],
  "labels": {
   "home": "Portland Trail Blazers win",
   "away": "Boston Celtics win"
  },
  "proj": {
   "home": 0.689,
   "away": 0.311
  },
  "gap": 10,
  "z": {
   "home": 2.389,
   "away": 0.399
  },
  "lean": "home",
  "pass": false,
  "fav": {
   "home": [
    "team",
    "datec",
    "bday"
   ],
   "away": [
    "teamdate"
   ]
  },
  "scorePick": null,
  "scorer": "Jayson Tatum",
  "solid": [],
  "odds": {
   "home": 1.95,
   "away": 1.88
  },
  "at": "2027-01-02T15:46:23Z",
  "kick": "2027-01-03T03:00:00.000Z"
 },
 "portland-trail-blazers-brooklyn-nets-2026-12-29": {
  "v": 5,
  "outs": [
   "home",
   "away"
  ],
  "labels": {
   "home": "Portland Trail Blazers win",
   "away": "Brooklyn Nets win"
  },
  "proj": {
   "home": 0.637,
   "away": 0.363
  },
  "gap": 10,
  "z": {
   "home": 1.107,
   "away": -0.295
  },
  "lean": "home",
  "pass": false,
  "fav": {
   "away": [
    "team",
    "phrase",
    "num",
    "bday",
    "ev_s911",
    "ev_ecl",
    "ev_pi",
    "ev_hist",
    "ev_sport",
    "ev_hol",
    "club"
   ],
   "home": [
    "name",
    "lib",
    "datec",
    "sky",
    "doy",
    "teamdate",
    "chain",
    "ev_soc",
    "ev_pap",
    "ev_moon",
    "ev_trag",
    "season"
   ]
  },
  "scorePick": null,
  "scorer": null,
  "solid": [],
  "at": "2026-12-29T15:01:16Z",
  "kick": "2026-12-30T03:00:00.000Z"
 },
 "psv-eindhoven-pec-zwolle-2026-12-20": {
  "outs": [
   "home",
   "draw",
   "away"
  ],
  "labels": {
   "home": "PSV Eindhoven win",
   "draw": "Draw",
   "away": "PEC Zwolle win"
  },
  "proj": {
   "home": 0.26,
   "draw": 0.416,
   "away": 0.324
  },
  "gap": 10,
  "z": {
   "home": -0.784,
   "draw": 0.386,
   "away": -0.238
  },
  "lean": null,
  "scorePick": "1-2",
  "scorer": null,
  "solid": [],
  "at": "2026-12-20T16:18:30Z",
  "kick": "2026-12-20T19:00:00.000Z"
 },
 "rayo-vallecano-atletico-madrid-2027-01-02": {
  "v": 15,
  "outs": [
   "home",
   "draw",
   "away"
  ],
  "labels": {
   "home": "Rayo Vallecano win",
   "draw": "Draw",
   "away": "Atletico Madrid win"
  },
  "proj": {
   "home": 0.161,
   "draw": 0.177,
   "away": 0.662
  },
  "gap": 10,
  "z": {
   "home": -0.877,
   "draw": -0.639,
   "away": 2.653
  },
  "lean": "away",
  "pass": false,
  "fav": {
   "away": [
    "team",
    "datec",
    "teamdate",
    "club"
   ],
   "home": [
    "echo"
   ]
  },
  "scorePick": "1-2",
  "scorer": null,
  "solid": [],
  "at": "2027-01-02T00:02:15Z",
  "kick": "2027-01-02T13:00:00.000Z"
 },
 "rayo-vallecano-malaga-2026-12-20": {
  "outs": [
   "home",
   "draw",
   "away"
  ],
  "labels": {
   "home": "Rayo Vallecano win",
   "draw": "Draw",
   "away": "Malaga win"
  },
  "proj": {
   "home": 0.21,
   "draw": 0.581,
   "away": 0.209
  },
  "z": {
   "home": 1.222,
   "draw": 3.771,
   "away": 1.221
  },
  "lean": "draw",
  "scorePick": "1-1",
  "scorer": null,
  "solid": [],
  "at": "2026-12-20T09:21:55Z",
  "kick": "2026-12-20T13:00:00.000Z"
 },
 "real-sociedad-osasuna-2027-01-02": {
  "v": 16,
  "outs": [
   "home",
   "draw",
   "away"
  ],
  "labels": {
   "home": "Real Sociedad win",
   "draw": "Draw",
   "away": "Osasuna win"
  },
  "proj": {
   "home": 0.274,
   "draw": 0.212,
   "away": 0.514
  },
  "gap": 10,
  "z": {
   "home": 0.01,
   "draw": -0.623,
   "away": 1.585
  },
  "lean": "home",
  "pass": false,
  "fav": {
   "home": [
    "team",
    "custom",
    "echo",
    "club"
   ],
   "draw": [
    "season"
   ]
  },
  "scorePick": "2-0",
  "scorer": null,
  "solid": [],
  "odds": {
   "home": 1.65,
   "draw": 4.2,
   "away": 4.9
  },
  "at": "2027-01-02T15:43:14Z",
  "kick": "2027-01-02T17:30:00.000Z"
 },
 "sacramento-kings-brooklyn-nets-2026-12-31": {
  "v": 14,
  "outs": [
   "home",
   "away"
  ],
  "labels": {
   "home": "Sacramento Kings win",
   "away": "Brooklyn Nets win"
  },
  "proj": {
   "home": 0.479,
   "away": 0.521
  },
  "gap": 10,
  "z": {
   "home": 1.796,
   "away": 2.01
  },
  "lean": "away",
  "pass": false,
  "fav": {
   "away": [
    "team",
    "name",
    "lib",
    "num",
    "teamdate",
    "club"
   ],
   "home": [
    "datec",
    "doy",
    "season"
   ]
  },
  "scorePick": null,
  "scorer": null,
  "solid": [],
  "at": "2026-12-31T15:47:33Z",
  "kick": "2026-12-31T23:00:00.000Z"
 },
 "sacramento-kings-dallas-mavericks-2026-12-23": {
  "outs": [
   "home",
   "away"
  ],
  "labels": {
   "home": "Sacramento Kings win",
   "away": "Dallas Mavericks win"
  },
  "proj": {
   "home": 0.671,
   "away": 0.329
  },
  "gap": 10,
  "z": {
   "home": 1.376,
   "away": -0.405
  },
  "lean": "home",
  "pass": false,
  "fav": {
   "away": [
    "team",
    "sky",
    "num",
    "doy",
    "teamdate",
    "ev_ecl",
    "ev_trag"
   ],
   "home": [
    "name",
    "lib",
    "datec",
    "phrase",
    "bday",
    "chain",
    "ev_soc",
    "ev_s911",
    "ev_pap",
    "ev_pi",
    "ev_moon",
    "ev_hist",
    "ev_sport",
    "ev_hol",
    "season",
    "club"
   ]
  },
  "scorePick": null,
  "scorer": "Daniel Gafford",
  "solid": [],
  "at": "2026-12-23T16:48:59Z",
  "kick": "2026-12-24T03:00:00.000Z"
 },
 "sacramento-kings-philadelphia-76ers-2026-12-29": {
  "v": 5,
  "outs": [
   "home",
   "away"
  ],
  "labels": {
   "home": "Sacramento Kings win",
   "away": "Philadelphia 76ers win"
  },
  "proj": {
   "home": 0.188,
   "away": 0.812
  },
  "gap": 10,
  "z": {
   "home": -1.094,
   "away": 2.556
  },
  "lean": "away",
  "pass": false,
  "fav": {
   "away": [
    "team",
    "name",
    "num",
    "bday",
    "teamdate",
    "echo",
    "ev_trag",
    "ev_hist",
    "ev_sport",
    "club"
   ],
   "home": [
    "lib",
    "datec",
    "sky",
    "doy",
    "chain",
    "ev_soc",
    "ev_s911",
    "ev_pap",
    "ev_moon",
    "ev_hol",
    "season"
   ]
  },
  "scorePick": null,
  "scorer": "Zach LaVine",
  "solid": [],
  "at": "2026-12-29T15:01:16Z",
  "kick": "2026-12-30T03:00:00.000Z"
 },
 "sacramento-kings-utah-jazz-2026-12-27": {
  "v": 3,
  "outs": [
   "home",
   "away"
  ],
  "labels": {
   "home": "Sacramento Kings win",
   "away": "Utah Jazz win"
  },
  "proj": {
   "home": 0.401,
   "away": 0.599
  },
  "gap": 10,
  "z": {
   "home": -1.089,
   "away": -0.089
  },
  "lean": "away",
  "pass": false,
  "fav": {
   "away": [
    "team",
    "lib",
    "datec",
    "num",
    "doy",
    "teamdate",
    "chain",
    "ev_pi",
    "ev_hist",
    "ev_sport",
    "season",
    "club"
   ],
   "home": [
    "name",
    "sky",
    "bday",
    "age",
    "echo",
    "ev_soc",
    "ev_s911",
    "ev_pap",
    "ev_ecl",
    "ev_moon",
    "ev_trag",
    "ev_hol"
   ]
  },
  "scorePick": null,
  "scorer": "Domantas Sabonis",
  "solid": [
   "Darius Acuff Jr."
  ],
  "at": "2026-12-27T17:32:29Z",
  "kick": "2026-12-27T23:00:00.000Z"
 },
 "san-antonio-spurs-atlanta-hawks-2026-12-27": {
  "v": 3,
  "outs": [
   "home",
   "away"
  ],
  "labels": {
   "home": "San Antonio Spurs win",
   "away": "Atlanta Hawks win"
  },
  "proj": {
   "home": 0.576,
   "away": 0.424
  },
  "gap": 10,
  "z": {
   "home": 2.661,
   "away": 1.899
  },
  "lean": "home",
  "pass": false,
  "fav": {
   "away": [
    "team",
    "name",
    "doy",
    "teamdate",
    "age",
    "ev_pi",
    "ev_trag",
    "ev_hist",
    "season"
   ],
   "home": [
    "lib",
    "datec",
    "sky",
    "num",
    "bday",
    "chain",
    "ev_soc",
    "ev_s911",
    "ev_pap",
    "ev_ecl",
    "ev_sport",
    "club"
   ]
  },
  "scorePick": null,
  "scorer": "Dylan Harper",
  "solid": [],
  "at": "2026-12-27T17:32:29Z",
  "kick": "2026-12-28T00:00:00.000Z"
 },
 "san-jose-sharks-philadelphia-flyers-2027-01-01": {
  "v": 15,
  "outs": [
   "home",
   "away"
  ],
  "labels": {
   "home": "San Jose Sharks win",
   "away": "Philadelphia Flyers win"
  },
  "proj": {
   "home": 0.647,
   "away": 0.353
  },
  "gap": 10,
  "z": {
   "home": 1.059,
   "away": -0.453
  },
  "lean": "home",
  "pass": false,
  "fav": {
   "home": [
    "team",
    "name",
    "bday",
    "teamdate",
    "echo",
    "club"
   ],
   "away": [
    "datec",
    "age"
   ]
  },
  "scorePick": "6-1",
  "scorer": "Tyson Foerster",
  "solid": [
   "Will Smith",
   "Macklin Celebrini"
  ],
  "at": "2027-01-01T19:30:10Z",
  "kick": "2027-01-01T21:00:00.000Z"
 },
 "san-jose-sharks-toronto-maple-leafs-2027-01-02": {
  "v": 16,
  "outs": [
   "home",
   "away"
  ],
  "labels": {
   "home": "San Jose Sharks win",
   "away": "Toronto Maple Leafs win"
  },
  "proj": {
   "home": 0.566,
   "away": 0.434
  },
  "gap": 10,
  "z": {
   "home": 0.742,
   "away": 0.081
  },
  "lean": "away",
  "pass": false,
  "fav": {
   "home": [
    "team",
    "echo",
    "season"
   ],
   "away": [
    "name",
    "datec",
    "teamdate"
   ]
  },
  "scorePick": "2-4",
  "scorer": "Tyler Toffoli",
  "solid": [
   "Auston Matthews",
   "Michael Misa"
  ],
  "odds": {
   "home": 2.2,
   "away": 1.7
  },
  "at": "2027-01-02T15:43:14Z",
  "kick": "2027-01-03T00:00:00.000Z"
 },
 "san-jose-sharks-vegas-golden-knights-2026-12-26": {
  "v": 2,
  "outs": [
   "home",
   "away"
  ],
  "labels": {
   "home": "San Jose Sharks win",
   "away": "Vegas Golden Knights win"
  },
  "proj": {
   "home": 0.566,
   "away": 0.434
  },
  "gap": 10,
  "z": {
   "home": 2.414,
   "away": 1.754
  },
  "lean": null,
  "pass": true,
  "fav": {
   "home": [
    "team",
    "sky",
    "phrase",
    "doy",
    "bday",
    "ev_s911",
    "ev_pi",
    "season",
    "club"
   ],
   "away": [
    "name",
    "lib",
    "datec",
    "num",
    "teamdate",
    "chain",
    "ev_soc",
    "ev_pap",
    "ev_ecl",
    "ev_moon",
    "ev_trag",
    "ev_hist",
    "ev_sport"
   ]
  },
  "scorePick": "4-1",
  "scorer": "Trevor Connelly",
  "solid": [
   "Michael Misa",
   "Mark Stone"
  ],
  "at": "2026-12-26T00:01:50Z",
  "kick": "2026-12-27T03:00:00.000Z"
 },
 "sc-cambuur-fc-groningen-2026-12-20": {
  "outs": [
   "home",
   "draw",
   "away"
  ],
  "labels": {
   "home": "SC Cambuur win",
   "draw": "Draw",
   "away": "FC Groningen win"
  },
  "proj": {
   "home": 0.307,
   "draw": 0.206,
   "away": 0.487
  },
  "z": {
   "home": -0.142,
   "draw": -1.134,
   "away": 1.015
  },
  "lean": "away",
  "scorePick": "1-3",
  "scorer": null,
  "solid": [],
  "at": "2026-12-20T09:21:55Z",
  "kick": "2026-12-20T13:30:00.000Z"
 },
 "sc-freiburg-vfb-stuttgart-2026-12-20": {
  "outs": [
   "home",
   "draw",
   "away"
  ],
  "labels": {
   "home": "SC Freiburg win",
   "draw": "Draw",
   "away": "VfB Stuttgart win"
  },
  "proj": {
   "home": 0.28,
   "draw": 0.523,
   "away": 0.198
  },
  "z": {
   "home": 0.177,
   "draw": 1.74,
   "away": -0.689
  },
  "lean": "draw",
  "scorePick": "1-1",
  "scorer": null,
  "solid": [],
  "at": "2026-12-20T13:34:25Z",
  "kick": "2026-12-20T14:30:00.000Z"
 },
 "schalke-04-borussia-monchengladbach-2026-12-20": {
  "outs": [
   "home",
   "draw",
   "away"
  ],
  "labels": {
   "home": "Schalke 04 win",
   "draw": "Draw",
   "away": "Borussia Monchengladbach win"
  },
  "proj": {
   "home": 0.527,
   "draw": 0.187,
   "away": 0.285
  },
  "gap": 10,
  "z": {
   "home": 2.282,
   "draw": -0.304,
   "away": 0.743
  },
  "lean": "home",
  "scorePick": "2-1",
  "scorer": null,
  "solid": [],
  "at": "2026-12-20T16:18:30Z",
  "kick": "2026-12-20T18:30:00.000Z"
 },
 "seattle-kraken-new-york-islanders-2027-01-02": {
  "v": 16,
  "outs": [
   "home",
   "away"
  ],
  "labels": {
   "home": "Seattle Kraken win",
   "away": "New York Islanders win"
  },
  "proj": {
   "home": 0.597,
   "away": 0.403
  },
  "gap": 10,
  "z": {
   "home": -0.547,
   "away": -1.53
  },
  "lean": "home",
  "pass": false,
  "fav": {
   "home": [
    "team",
    "echo",
    "club"
   ],
   "away": [
    "datec"
   ]
  },
  "scorePick": "2-1",
  "scorer": "Simon Holmstrom",
  "solid": [
   "Ryker Evans",
   "Matthew Schaefer"
  ],
  "odds": {
   "home": 2.1,
   "away": 1.77
  },
  "at": "2027-01-02T15:43:14Z",
  "kick": "2027-01-03T03:00:00.000Z"
 },
 "seattle-kraken-philadelphia-flyers-2026-12-29": {
  "v": 5,
  "outs": [
   "home",
   "away"
  ],
  "labels": {
   "home": "Seattle Kraken win",
   "away": "Philadelphia Flyers win"
  },
  "proj": {
   "home": 0.361,
   "away": 0.639
  },
  "gap": 10,
  "z": {
   "home": -1.436,
   "away": -0.012
  },
  "lean": "away",
  "pass": false,
  "fav": {
   "away": [
    "team",
    "lib",
    "sky",
    "teamdate",
    "ev_soc",
    "ev_ecl",
    "ev_pi",
    "ev_moon",
    "ev_trag",
    "ev_hist",
    "ev_hol",
    "club"
   ],
   "home": [
    "name",
    "datec",
    "phrase",
    "num",
    "doy",
    "bday",
    "chain",
    "echo",
    "ev_s911",
    "ev_pap",
    "ev_sport",
    "season"
   ]
  },
  "scorePick": "2-4",
  "scorer": "Jordan Eberle",
  "solid": [
   "Vince Dunn"
  ],
  "at": "2026-12-29T15:01:16Z",
  "kick": "2026-12-30T02:40:00.000Z"
 },
 "seattle-kraken-san-jose-sharks-2026-12-22": {
  "outs": [
   "home",
   "away"
  ],
  "labels": {
   "home": "Seattle Kraken win",
   "away": "San Jose Sharks win"
  },
  "proj": {
   "home": 0.626,
   "away": 0.374
  },
  "gap": 10,
  "z": {
   "home": 1.99,
   "away": 0.704
  },
  "lean": "home",
  "pass": false,
  "fav": {
   "home": [
    "team",
    "name",
    "sky",
    "num",
    "doy",
    "teamdate",
    "age",
    "ev_pap",
    "ev_ecl",
    "ev_trag",
    "ev_sport",
    "ev_hol"
   ],
   "away": [
    "lib",
    "datec",
    "bday",
    "custom",
    "chain",
    "ev_soc",
    "ev_s911",
    "ev_pi",
    "ev_moon",
    "ev_hist",
    "season",
    "club"
   ]
  },
  "scorePick": "6-0",
  "scorer": "Michael Misa",
  "solid": [
   "Jordan Eberle",
   "Matty Beniers"
  ],
  "at": "2026-12-22T07:57:01Z",
  "kick": "2026-12-23T02:40:00.000Z"
 },
 "st-louis-blues-new-york-rangers-2026-12-27": {
  "v": 3,
  "outs": [
   "home",
   "away"
  ],
  "labels": {
   "home": "St. Louis Blues win",
   "away": "New York Rangers win"
  },
  "proj": {
   "home": 0.672,
   "away": 0.328
  },
  "gap": 10,
  "z": {
   "home": 1.979,
   "away": 0.187
  },
  "lean": "home",
  "pass": false,
  "fav": {
   "home": [
    "team",
    "lib",
    "sky",
    "doy",
    "age",
    "chain",
    "ev_soc",
    "ev_s911",
    "ev_pap",
    "ev_ecl",
    "ev_hist",
    "ev_sport",
    "club"
   ],
   "away": [
    "name",
    "datec",
    "num",
    "bday",
    "teamdate",
    "ev_pi",
    "ev_moon",
    "ev_trag"
   ]
  },
  "scorePick": "5-4",
  "scorer": "Adam Fox",
  "solid": [
   "Pius Suter"
  ],
  "at": "2026-12-27T17:32:29Z",
  "kick": "2026-12-27T22:00:00.000Z"
 },
 "st-louis-blues-winnipeg-jets-2026-12-15": {
  "outs": [
   "home",
   "away"
  ],
  "labels": {
   "home": "St. Louis Blues win",
   "away": "Winnipeg Jets win"
  },
  "proj": {
   "home": 0.174,
   "away": 0.826
  },
  "z": {
   "home": 0.438,
   "away": 4.336
  },
  "lean": "away",
  "scorePick": "1-5",
  "scorer": "Pavel Buchnevich",
  "solid": [
   "Jimmy Snuggerud",
   "Kyle Connor"
  ],
  "at": "2026-12-15T20:17:48Z",
  "kick": "2026-12-16T01:00:00.000Z"
 },
 "sunderland-crystal-palace-2026-12-20": {
  "outs": [
   "home",
   "draw",
   "away"
  ],
  "labels": {
   "home": "Sunderland win",
   "draw": "Draw",
   "away": "Crystal Palace win"
  },
  "proj": {
   "home": 0.555,
   "draw": 0.188,
   "away": 0.257
  },
  "z": {
   "home": 1.646,
   "draw": -1.06,
   "away": -0.277
  },
  "lean": "home",
  "scorePick": "1-0",
  "scorer": null,
  "solid": [],
  "at": "2026-12-20T13:34:25Z",
  "kick": "2026-12-20T14:00:00.000Z"
 },
 "sunderland-hull-2027-01-02": {
  "v": 15,
  "outs": [
   "home",
   "draw",
   "away"
  ],
  "labels": {
   "home": "Sunderland win",
   "draw": "Draw",
   "away": "Hull City win"
  },
  "proj": {
   "home": 0.312,
   "draw": 0.37,
   "away": 0.319
  },
  "gap": 10,
  "z": {
   "home": -0.067,
   "draw": 0.36,
   "away": -0.01
  },
  "lean": "away",
  "pass": false,
  "fav": {
   "home": [
    "team",
    "datec"
   ],
   "draw": [
    "phrase",
    "ann",
    "club"
   ]
  },
  "scorePick": "0-4",
  "scorer": null,
  "solid": [],
  "at": "2027-01-02T00:02:15Z",
  "kick": "2027-01-02T15:00:00.000Z"
 },
 "tampa-bay-lightning-buffalo-sabres-2027-01-02": {
  "v": 16,
  "outs": [
   "home",
   "away"
  ],
  "labels": {
   "home": "Tampa Bay Lightning win",
   "away": "Buffalo Sabres win"
  },
  "proj": {
   "home": 0.456,
   "away": 0.544
  },
  "gap": 10,
  "z": {
   "home": -0.572,
   "away": -0.136
  },
  "lean": "away",
  "pass": false,
  "fav": {
   "away": [
    "name",
    "bday",
    "teamdate",
    "chain",
    "club"
   ],
   "home": [
    "datec"
   ]
  },
  "scorePick": "0-2",
  "scorer": "John Carlson",
  "solid": [
   "Jiri Kulich",
   "Jason Zucker"
  ],
  "odds": {
   "home": 1.87,
   "away": 1.95
  },
  "at": "2027-01-02T15:43:14Z",
  "kick": "2027-01-03T00:00:00.000Z"
 },
 "tampa-bay-lightning-calgary-flames-2026-12-17": {
  "outs": [
   "home",
   "away"
  ],
  "labels": {
   "home": "Tampa Bay Lightning win",
   "away": "Calgary Flames win"
  },
  "proj": {
   "home": 0.681,
   "away": 0.319
  },
  "z": {
   "home": 1.363,
   "away": -0.539
  },
  "lean": "home",
  "scorePick": "7-2",
  "scorer": "Jake Guentzel",
  "solid": [
   "Yegor Sharangovich"
  ],
  "at": "2026-12-17T06:04:44Z",
  "kick": "2026-12-18T00:00:00.000Z"
 },
 "tampa-bay-lightning-montreal-canadiens-2026-12-31": {
  "v": 14,
  "outs": [
   "home",
   "away"
  ],
  "labels": {
   "home": "Tampa Bay Lightning win",
   "away": "Montreal Canadiens win"
  },
  "proj": {
   "home": 0.462,
   "away": 0.538
  },
  "gap": 10,
  "z": {
   "home": 0.125,
   "away": 0.503
  },
  "lean": "away",
  "pass": false,
  "fav": {
   "away": [
    "team",
    "doy",
    "teamdate",
    "chain",
    "club"
   ],
   "home": [
    "name",
    "lib",
    "datec",
    "num",
    "bday",
    "echo",
    "season"
   ]
  },
  "scorePick": "1-5",
  "scorer": "Oliver Kapanen",
  "solid": [
   "Brayden Point"
  ],
  "at": "2026-12-31T15:47:33Z",
  "kick": "2026-12-31T19:00:00.000Z"
 },
 "tampa-bay-lightning-nashville-predators-2026-12-29": {
  "v": 5,
  "outs": [
   "home",
   "away"
  ],
  "labels": {
   "home": "Tampa Bay Lightning win",
   "away": "Nashville Predators win"
  },
  "proj": {
   "home": 0.472,
   "away": 0.528
  },
  "gap": 10,
  "z": {
   "home": -2.289,
   "away": -2.012
  },
  "lean": "away",
  "pass": false,
  "fav": {
   "away": [
    "team",
    "datec",
    "phrase",
    "doy",
    "bday",
    "teamdate",
    "ev_soc",
    "ev_s911",
    "ev_pap",
    "ev_pi",
    "ev_moon",
    "ev_trag",
    "ev_hist",
    "ev_sport",
    "ev_hol",
    "club"
   ],
   "home": [
    "name",
    "lib",
    "sky",
    "num",
    "chain",
    "echo",
    "ev_ecl",
    "season"
   ]
  },
  "scorePick": "1-3",
  "scorer": "Steven Stamkos",
  "solid": [
   "Nikita Kucherov",
   "Filip Forsberg"
  ],
  "at": "2026-12-29T15:01:16Z",
  "kick": "2026-12-30T00:00:00.000Z"
 },
 "tampa-bay-lightning-st-louis-blues-2026-12-22": {
  "outs": [
   "home",
   "away"
  ],
  "labels": {
   "home": "Tampa Bay Lightning win",
   "away": "St. Louis Blues win"
  },
  "proj": {
   "home": 0.475,
   "away": 0.525
  },
  "gap": 10,
  "z": {
   "home": 0.872,
   "away": 1.118
  },
  "lean": null,
  "pass": true,
  "fav": {
   "away": [
    "team",
    "name",
    "sky",
    "doy",
    "ev_soc",
    "ev_s911",
    "ev_pi"
   ],
   "home": [
    "lib",
    "datec",
    "num",
    "bday",
    "teamdate",
    "custom",
    "chain",
    "ev_pap",
    "ev_ecl",
    "ev_moon",
    "ev_trag",
    "ev_hist",
    "ev_sport",
    "ev_hol",
    "season",
    "club"
   ]
  },
  "scorePick": "1-2",
  "scorer": "Brayden Point",
  "solid": [
   "Nikita Kucherov",
   "Pavel Buchnevich"
  ],
  "at": "2026-12-22T07:57:01Z",
  "kick": "2026-12-23T00:00:00.000Z"
 },
 "torino-cagliari-2026-12-20": {
  "outs": [
   "home",
   "draw",
   "away"
  ],
  "labels": {
   "home": "Torino win",
   "draw": "Draw",
   "away": "Cagliari win"
  },
  "proj": {
   "home": 0.316,
   "draw": 0.339,
   "away": 0.345
  },
  "z": {
   "home": -0.159,
   "draw": 0.017,
   "away": 0.066
  },
  "lean": null,
  "scorePick": "1-3",
  "scorer": null,
  "solid": [],
  "at": "2026-12-20T13:34:25Z",
  "kick": "2026-12-20T14:00:00.000Z"
 },
 "torino-venezia-2027-01-02": {
  "v": 15,
  "outs": [
   "home",
   "draw",
   "away"
  ],
  "labels": {
   "home": "Torino win",
   "draw": "Draw",
   "away": "Venezia win"
  },
  "proj": {
   "home": 0.36,
   "draw": 0.275,
   "away": 0.364
  },
  "gap": 10,
  "z": {
   "home": 1.286,
   "draw": 0.615,
   "away": 1.313
  },
  "lean": "away",
  "pass": false,
  "fav": {
   "home": [
    "team"
   ],
   "draw": [
    "teamdate",
    "echo"
   ],
   "away": [
    "season"
   ]
  },
  "scorePick": "1-2",
  "scorer": null,
  "solid": [],
  "at": "2027-01-02T00:02:15Z",
  "kick": "2027-01-02T14:00:00.000Z"
 },
 "toronto-maple-leafs-tampa-bay-lightning-2026-12-19": {
  "outs": [
   "home",
   "away"
  ],
  "labels": {
   "home": "Toronto Maple Leafs win",
   "away": "Tampa Bay Lightning win"
  },
  "proj": {
   "home": 0.587,
   "away": 0.413
  },
  "z": {
   "home": 2.548,
   "away": 1.671
  },
  "lean": "home",
  "scorePick": "2-1",
  "scorer": "Nikita Kucherov",
  "solid": [
   "Brayden Point",
   "Jack Roslovic"
  ],
  "at": "2026-12-19T09:12:47Z",
  "kick": "2026-12-20T00:00:00.000Z"
 },
 "toronto-maple-leafs-washington-capitals-2026-12-21": {
  "outs": [
   "home",
   "away"
  ],
  "labels": {
   "home": "Toronto Maple Leafs win",
   "away": "Washington Capitals win"
  },
  "proj": {
   "home": 0.583,
   "away": 0.417
  },
  "gap": 10,
  "z": {
   "home": 1.029,
   "away": 0.195
  },
  "lean": "home",
  "scorePick": "7-2",
  "scorer": "Boone Jenner",
  "solid": [
   "Alex Tuch"
  ],
  "at": "2026-12-20T19:37:55Z",
  "kick": "2026-12-21T19:00:00.000Z"
 },
 "toronto-raptors-la-clippers-2027-01-01": {
  "v": 15,
  "outs": [
   "home",
   "away"
  ],
  "labels": {
   "home": "Toronto Raptors win",
   "away": "LA Clippers win"
  },
  "proj": {
   "home": 0.239,
   "away": 0.761
  },
  "gap": 10,
  "z": {
   "home": -0.969,
   "away": 1.928
  },
  "lean": "away",
  "pass": false,
  "fav": {
   "away": [
    "team",
    "name",
    "datec",
    "teamdate"
   ]
  },
  "scorePick": null,
  "scorer": "Keaton Wagler",
  "solid": [],
  "at": "2027-01-01T19:30:10Z",
  "kick": "2027-01-02T00:30:00.000Z"
 },
 "toronto-raptors-new-orleans-pelicans-2026-12-28": {
  "v": 4,
  "outs": [
   "home",
   "away"
  ],
  "labels": {
   "home": "Toronto Raptors win",
   "away": "New Orleans Pelicans win"
  },
  "proj": {
   "home": 0.585,
   "away": 0.415
  },
  "gap": 10,
  "z": {
   "home": 1.335,
   "away": 0.479
  },
  "lean": "home",
  "pass": false,
  "fav": {
   "away": [
    "team",
    "num",
    "chain",
    "ev_soc",
    "ev_s911",
    "ev_moon",
    "ev_hist",
    "ev_sport"
   ],
   "home": [
    "name",
    "lib",
    "datec",
    "sky",
    "doy",
    "bday",
    "teamdate",
    "ev_pap",
    "ev_ecl",
    "ev_trag",
    "ev_hol",
    "club"
   ]
  },
  "scorePick": null,
  "scorer": "Michael Porter Jr.",
  "solid": [],
  "at": "2026-12-28T00:01:20Z",
  "kick": "2026-12-29T00:30:00.000Z"
 },
 "toronto-raptors-washington-wizards-2026-12-30": {
  "v": 10,
  "outs": [
   "home",
   "away"
  ],
  "labels": {
   "home": "Toronto Raptors win",
   "away": "Washington Wizards win"
  },
  "proj": {
   "home": 0.381,
   "away": 0.619
  },
  "gap": 10,
  "z": {
   "home": -0.777,
   "away": 0.435
  },
  "lean": "away",
  "pass": false,
  "fav": {
   "away": [
    "team",
    "name",
    "datec",
    "echo",
    "season",
    "club"
   ],
   "home": [
    "num",
    "doy",
    "teamdate"
   ]
  },
  "scorePick": null,
  "scorer": "RJ Barrett",
  "solid": [
   "Kyshawn George"
  ],
  "at": "2026-12-30T20:04:47Z",
  "kick": "2026-12-31T00:30:00.000Z"
 },
 "tottenham-bournemouth-2026-12-26": {
  "v": 2,
  "outs": [
   "home",
   "draw",
   "away"
  ],
  "labels": {
   "home": "Tottenham Hotspur win",
   "draw": "Draw",
   "away": "AFC Bournemouth win"
  },
  "proj": {
   "home": 0.204,
   "draw": 0.498,
   "away": 0.298
  },
  "gap": 10,
  "z": {
   "home": -0.602,
   "draw": 1.625,
   "away": 0.34
  },
  "lean": "draw",
  "pass": false,
  "fav": {
   "draw": [
    "team",
    "lib",
    "datec",
    "sky",
    "phrase",
    "num",
    "ann",
    "chain",
    "ev_pap",
    "ev_ecl",
    "ev_trag",
    "ev_sport"
   ],
   "away": [
    "name",
    "doy",
    "teamdate",
    "custom",
    "ev_s911",
    "ev_pi",
    "ev_moon",
    "ev_hist",
    "ev_hol",
    "club"
   ],
   "home": [
    "bday",
    "age",
    "echo",
    "ev_soc",
    "season"
   ]
  },
  "scorePick": "1-1",
  "scorer": null,
  "solid": [],
  "at": "2026-12-26T00:01:50Z",
  "kick": "2026-12-26T15:00:00.000Z"
 },
 "tottenham-brighton-2026-12-29": {
  "v": 4,
  "outs": [
   "home",
   "draw",
   "away"
  ],
  "labels": {
   "home": "Tottenham Hotspur win",
   "draw": "Draw",
   "away": "Brighton & Hove Albion win"
  },
  "proj": {
   "home": 0.31,
   "draw": 0.308,
   "away": 0.382
  },
  "gap": 10,
  "z": {
   "home": -0.707,
   "draw": -0.725,
   "away": -0.186
  },
  "lean": "away",
  "pass": false,
  "fav": {
   "away": [
    "team",
    "bday",
    "custom",
    "ev_s911",
    "ev_trag",
    "ev_hist",
    "ev_sport",
    "ev_hol"
   ],
   "home": [
    "name",
    "sky",
    "num",
    "doy",
    "ann",
    "chain",
    "echo",
    "ev_pi",
    "ev_moon"
   ],
   "draw": [
    "lib",
    "datec",
    "phrase",
    "teamdate",
    "age",
    "ev_soc",
    "ev_pap",
    "ev_ecl",
    "season",
    "club"
   ]
  },
  "scorePick": "1-2",
  "scorer": null,
  "solid": [],
  "at": "2026-12-29T00:01:44Z",
  "kick": "2026-12-29T19:30:00.000Z"
 },
 "toulouse-angers-2027-01-02": {
  "v": 16,
  "outs": [
   "home",
   "draw",
   "away"
  ],
  "labels": {
   "home": "Toulouse win",
   "draw": "Draw",
   "away": "Angers win"
  },
  "proj": {
   "home": 0.384,
   "draw": 0.398,
   "away": 0.218
  },
  "gap": 10,
  "z": {
   "home": 0.275,
   "draw": 0.367,
   "away": -1.143
  },
  "lean": "home",
  "pass": false,
  "fav": {
   "home": [
    "datec",
    "club"
   ],
   "draw": [
    "season"
   ]
  },
  "scorePick": "2-1",
  "scorer": null,
  "solid": [],
  "odds": {
   "home": 1.51,
   "draw": 4.6,
   "away": 6
  },
  "at": "2027-01-02T15:43:14Z",
  "kick": "2027-01-02T20:00:00.000Z"
 },
 "troyes-stade-rennais-2027-01-02": {
  "v": 16,
  "outs": [
   "home",
   "draw",
   "away"
  ],
  "labels": {
   "home": "Troyes win",
   "draw": "Draw",
   "away": "Stade Rennais win"
  },
  "proj": {
   "home": 0.228,
   "draw": 0.387,
   "away": 0.385
  },
  "gap": 10,
  "z": {
   "home": -1.538,
   "draw": -0.214,
   "away": -0.228
  },
  "lean": "away",
  "pass": false,
  "fav": {
   "draw": [
    "team",
    "echo"
   ],
   "away": [
    "teamdate"
   ]
  },
  "scorePick": "1-2",
  "scorer": null,
  "solid": [],
  "odds": {
   "home": 3.5,
   "draw": 3.9,
   "away": 1.95
  },
  "at": "2027-01-02T15:43:14Z",
  "kick": "2027-01-02T20:00:00.000Z"
 },
 "utah-jazz-boston-celtics-2027-01-01": {
  "v": 15,
  "outs": [
   "home",
   "away"
  ],
  "labels": {
   "home": "Utah Jazz win",
   "away": "Boston Celtics win"
  },
  "proj": {
   "home": 0.357,
   "away": 0.643
  },
  "gap": 10,
  "z": {
   "home": 0.121,
   "away": 1.597
  },
  "lean": "away",
  "pass": false,
  "fav": {
   "away": [
    "team",
    "bday",
    "teamdate"
   ],
   "home": [
    "name",
    "datec"
   ]
  },
  "scorePick": null,
  "scorer": null,
  "solid": [],
  "at": "2027-01-01T19:30:10Z",
  "kick": "2027-01-02T02:30:00.000Z"
 },
 "utah-jazz-indiana-pacers-2026-12-26": {
  "v": 2,
  "outs": [
   "home",
   "away"
  ],
  "labels": {
   "home": "Utah Jazz win",
   "away": "Indiana Pacers win"
  },
  "proj": {
   "home": 0.769,
   "away": 0.231
  },
  "gap": 10,
  "z": {
   "home": 2.614,
   "away": -0.388
  },
  "lean": "home",
  "pass": false,
  "fav": {
   "home": [
    "team",
    "datec",
    "doy",
    "bday",
    "teamdate",
    "ev_s911",
    "ev_pi",
    "ev_moon",
    "ev_hol",
    "club"
   ],
   "away": [
    "name",
    "lib",
    "phrase",
    "age",
    "chain",
    "echo",
    "ev_soc",
    "ev_pap",
    "ev_ecl",
    "ev_trag",
    "ev_hist",
    "ev_sport",
    "season"
   ]
  },
  "scorePick": null,
  "scorer": "Brice Sensabaugh",
  "solid": [],
  "at": "2026-12-26T00:01:50Z",
  "kick": "2026-12-26T22:00:00.000Z"
 },
 "utah-jazz-new-york-knicks-2026-12-30": {
  "v": 10,
  "outs": [
   "home",
   "away"
  ],
  "labels": {
   "home": "Utah Jazz win",
   "away": "New York Knicks win"
  },
  "proj": {
   "home": 0.477,
   "away": 0.523
  },
  "gap": 10,
  "z": {
   "home": -0.598,
   "away": -0.367
  },
  "lean": "away",
  "pass": false,
  "fav": {
   "home": [
    "team",
    "lib",
    "datec",
    "season"
   ],
   "away": [
    "name",
    "num",
    "bday",
    "teamdate",
    "age",
    "chain",
    "echo",
    "club"
   ]
  },
  "scorePick": null,
  "scorer": "Karl-Anthony Towns",
  "solid": [],
  "at": "2026-12-30T20:04:47Z",
  "kick": "2026-12-31T02:00:00.000Z"
 },
 "utah-mammoth-carolina-hurricanes-2026-12-17": {
  "outs": [
   "home",
   "away"
  ],
  "labels": {
   "home": "Utah Mammoth win",
   "away": "Carolina Hurricanes win"
  },
  "proj": {
   "home": 0.316,
   "away": 0.684
  },
  "z": {
   "home": -0.775,
   "away": 1.161
  },
  "lean": "away",
  "scorePick": "2-4",
  "scorer": "Dylan Guenther",
  "solid": [
   "Jackson Blake",
   "Sean Walker"
  ],
  "at": "2026-12-17T06:04:44Z",
  "kick": "2026-12-18T02:00:00.000Z"
 },
 "utah-mammoth-colorado-avalanche-2026-12-31": {
  "v": 14,
  "outs": [
   "home",
   "away"
  ],
  "labels": {
   "home": "Utah Mammoth win",
   "away": "Colorado Avalanche win"
  },
  "proj": {
   "home": 0.733,
   "away": 0.267
  },
  "gap": 10,
  "z": {
   "home": 2.229,
   "away": -0.291
  },
  "lean": "away",
  "pass": false,
  "fav": {
   "home": [
    "team",
    "datec",
    "age",
    "chain",
    "season",
    "club"
   ],
   "away": [
    "name",
    "lib",
    "num",
    "doy",
    "bday",
    "echo"
   ]
  },
  "scorePick": "1-3",
  "scorer": "Lawson Crouse",
  "solid": [
   "Nick Schmaltz"
  ],
  "at": "2026-12-31T15:47:33Z",
  "kick": "2026-12-31T23:00:00.000Z"
 },
 "utah-mammoth-new-jersey-devils-2026-12-29": {
  "v": 5,
  "outs": [
   "home",
   "away"
  ],
  "labels": {
   "home": "Utah Mammoth win",
   "away": "New Jersey Devils win"
  },
  "proj": {
   "home": 0.337,
   "away": 0.663
  },
  "gap": 10,
  "z": {
   "home": 0.174,
   "away": 1.87
  },
  "lean": "away",
  "pass": false,
  "fav": {
   "away": [
    "team",
    "name",
    "lib",
    "sky",
    "phrase",
    "doy",
    "age",
    "ev_s911",
    "ev_ecl",
    "ev_pi",
    "ev_moon",
    "ev_hist",
    "ev_hol"
   ],
   "home": [
    "datec",
    "num",
    "bday",
    "teamdate",
    "ev_soc",
    "ev_pap",
    "ev_trag",
    "ev_sport",
    "season",
    "club"
   ]
  },
  "scorePick": "3-6",
  "scorer": "Connor Brown",
  "solid": [],
  "at": "2026-12-29T15:01:16Z",
  "kick": "2026-12-30T02:00:00.000Z"
 },
 "utah-mammoth-new-york-islanders-2026-12-15": {
  "outs": [
   "home",
   "away"
  ],
  "labels": {
   "home": "Utah Mammoth win",
   "away": "New York Islanders win"
  },
  "proj": {
   "home": 0.182,
   "away": 0.818
  },
  "z": {
   "home": -0.369,
   "away": 3.389
  },
  "lean": "away",
  "scorePick": "1-5",
  "scorer": "Dylan Guenther",
  "solid": [
   "Lawson Crouse",
   "Vincent Trocheck"
  ],
  "at": "2026-12-15T20:17:48Z",
  "kick": "2026-12-16T02:00:00.000Z"
 },
 "utah-mammoth-vancouver-canucks-2027-01-02": {
  "v": 16,
  "outs": [
   "home",
   "away"
  ],
  "labels": {
   "home": "Utah Mammoth win",
   "away": "Vancouver Canucks win"
  },
  "proj": {
   "home": 0.235,
   "away": 0.765
  },
  "gap": 10,
  "z": {
   "home": -0.523,
   "away": 2.431
  },
  "lean": "away",
  "pass": false,
  "fav": {
   "away": [
    "team",
    "teamdate",
    "season"
   ],
   "home": [
    "datec",
    "bday"
   ]
  },
  "scorePick": "0-2",
  "scorer": "Vincent Trocheck",
  "solid": [
   "Jonathan Lekkerimäki"
  ],
  "odds": {
   "home": 1.29,
   "away": 3.7
  },
  "at": "2027-01-02T15:43:14Z",
  "kick": "2027-01-03T03:00:00.000Z"
 },
 "vancouver-canucks-los-angeles-kings-2026-12-28": {
  "v": 4,
  "outs": [
   "home",
   "away"
  ],
  "labels": {
   "home": "Vancouver Canucks win",
   "away": "Los Angeles Kings win"
  },
  "proj": {
   "home": 0.699,
   "away": 0.301
  },
  "gap": 10,
  "z": {
   "home": 2.957,
   "away": 0.851
  },
  "lean": "home",
  "pass": false,
  "fav": {
   "home": [
    "team",
    "name",
    "lib",
    "datec",
    "sky",
    "bday",
    "chain",
    "echo",
    "ev_soc",
    "ev_s911",
    "ev_pap",
    "ev_moon",
    "ev_hist",
    "ev_hol",
    "club"
   ],
   "away": [
    "teamdate",
    "age",
    "ev_ecl",
    "ev_pi",
    "ev_trag",
    "ev_sport",
    "season"
   ]
  },
  "scorePick": "7-2",
  "scorer": "Adrian Kempe",
  "solid": [
   "Brock Boeser",
   "Artemi Panarin"
  ],
  "at": "2026-12-28T00:01:20Z",
  "kick": "2026-12-29T02:30:00.000Z"
 },
 "vancouver-canucks-san-jose-sharks-2026-12-19": {
  "outs": [
   "home",
   "away"
  ],
  "labels": {
   "home": "Vancouver Canucks win",
   "away": "San Jose Sharks win"
  },
  "proj": {
   "home": 0.449,
   "away": 0.551
  },
  "z": {
   "home": 1.546,
   "away": 2.059
  },
  "lean": "away",
  "scorePick": "1-2",
  "scorer": "Liam Ohgren",
  "solid": [
   "Marco Rossi",
   "Michael Misa"
  ],
  "at": "2026-12-19T09:12:47Z",
  "kick": "2026-12-20T03:00:00.000Z"
 },
 "vancouver-canucks-seattle-kraken-2026-12-30": {
  "v": 10,
  "outs": [
   "home",
   "away"
  ],
  "labels": {
   "home": "Vancouver Canucks win",
   "away": "Seattle Kraken win"
  },
  "proj": {
   "home": 0.674,
   "away": 0.326
  },
  "gap": 10,
  "z": {
   "home": 1.42,
   "away": -0.391
  },
  "lean": "home",
  "pass": false,
  "fav": {
   "away": [
    "team",
    "lib",
    "datec",
    "phrase",
    "doy"
   ],
   "home": [
    "name",
    "num",
    "teamdate",
    "age",
    "season",
    "club"
   ]
  },
  "scorePick": "4-1",
  "scorer": "Ryan Winterton",
  "solid": [
   "Kaapo Kakko",
   "Matty Beniers"
  ],
  "at": "2026-12-30T20:04:47Z",
  "kick": "2026-12-31T02:30:00.000Z"
 },
 "vancouver-canucks-utah-mammoth-2026-12-21": {
  "outs": [
   "home",
   "away"
  ],
  "labels": {
   "home": "Vancouver Canucks win",
   "away": "Utah Mammoth win"
  },
  "proj": {
   "home": 0.787,
   "away": 0.213
  },
  "gap": 10,
  "z": {
   "home": 2.528,
   "away": -0.738
  },
  "lean": "home",
  "scorePick": "5-1",
  "scorer": "Anders Lee",
  "solid": [
   "Mikhail Sergachev",
   "Clayton Keller"
  ],
  "at": "2026-12-20T19:37:55Z",
  "kick": "2026-12-22T02:00:00.000Z"
 },
 "vegas-golden-knights-carolina-hurricanes-2026-12-21": {
  "outs": [
   "home",
   "away"
  ],
  "labels": {
   "home": "Vegas Golden Knights win",
   "away": "Carolina Hurricanes win"
  },
  "proj": {
   "home": 0.416,
   "away": 0.584
  },
  "gap": 10,
  "z": {
   "home": 1.142,
   "away": 1.991
  },
  "lean": "away",
  "scorePick": "1-5",
  "scorer": "Mark Jankowski",
  "solid": [
   "Sebastian Aho",
   "Tomas Hertl"
  ],
  "at": "2026-12-20T19:37:55Z",
  "kick": "2026-12-22T03:00:00.000Z"
 },
 "vegas-golden-knights-colorado-avalanche-2027-01-02": {
  "v": 16,
  "outs": [
   "home",
   "away"
  ],
  "labels": {
   "home": "Vegas Golden Knights win",
   "away": "Colorado Avalanche win"
  },
  "proj": {
   "home": 0.299,
   "away": 0.701
  },
  "gap": 10,
  "z": {
   "home": -0.921,
   "away": 1.21
  },
  "lean": "home",
  "pass": false,
  "fav": {
   "away": [
    "team",
    "teamdate",
    "age"
   ],
   "home": [
    "name",
    "echo",
    "club"
   ]
  },
  "scorePick": "2-1",
  "scorer": "Nathan MacKinnon",
  "solid": [],
  "odds": {
   "home": 2.14,
   "away": 1.74
  },
  "at": "2027-01-02T15:43:14Z",
  "kick": "2027-01-03T03:00:00.000Z"
 },
 "vegas-golden-knights-new-york-islanders-2026-12-18": {
  "outs": [
   "home",
   "away"
  ],
  "labels": {
   "home": "Vegas Golden Knights win",
   "away": "New York Islanders win"
  },
  "proj": {
   "home": 0.255,
   "away": 0.745
  },
  "z": {
   "home": -0.441,
   "away": 2.234
  },
  "lean": "away",
  "scorePick": "2-5",
  "scorer": "Bo Horvat",
  "solid": [
   "Mark Stone"
  ],
  "at": "2026-12-18T13:46:27Z",
  "kick": "2026-12-19T03:00:00.000Z"
 },
 "vegas-golden-knights-san-jose-sharks-2026-12-16": {
  "outs": [
   "home",
   "away"
  ],
  "labels": {
   "home": "Vegas Golden Knights win",
   "away": "San Jose Sharks win"
  },
  "proj": {
   "home": 0.518,
   "away": 0.482
  },
  "z": {
   "home": 1.041,
   "away": 0.859
  },
  "lean": null,
  "scorePick": "5-2",
  "scorer": "Will Smith",
  "solid": [
   "Mark Stone",
   "Ivar Stenberg"
  ],
  "at": "2026-12-16T14:57:13Z",
  "kick": "2026-12-17T03:00:00.000Z"
 },
 "vegas-golden-knights-st-louis-blues-2026-12-31": {
  "v": 14,
  "outs": [
   "home",
   "away"
  ],
  "labels": {
   "home": "Vegas Golden Knights win",
   "away": "St. Louis Blues win"
  },
  "proj": {
   "home": 0.341,
   "away": 0.659
  },
  "gap": 10,
  "z": {
   "home": 2.134,
   "away": 3.786
  },
  "lean": "away",
  "pass": false,
  "fav": {
   "away": [
    "team",
    "datec",
    "num",
    "chain"
   ],
   "home": [
    "name",
    "lib",
    "doy",
    "bday",
    "teamdate",
    "age",
    "season",
    "club"
   ]
  },
  "scorePick": "1-7",
  "scorer": "Mark Stone",
  "solid": [
   "Ivan Barbashev"
  ],
  "at": "2026-12-31T15:47:33Z",
  "kick": "2026-12-31T20:00:00.000Z"
 },
 "venezia-monza-2026-12-20": {
  "outs": [
   "home",
   "draw",
   "away"
  ],
  "labels": {
   "home": "Venezia win",
   "draw": "Draw",
   "away": "Monza win"
  },
  "proj": {
   "home": 0.264,
   "draw": 0.286,
   "away": 0.45
  },
  "z": {
   "home": -0.261,
   "draw": -0.055,
   "away": 1.075
  },
  "lean": "away",
  "scorePick": "1-2",
  "scorer": null,
  "solid": [],
  "at": "2026-12-20T13:34:25Z",
  "kick": "2026-12-20T14:00:00.000Z"
 },
 "washington-capitals-columbus-blue-jackets-2026-12-26": {
  "v": 2,
  "outs": [
   "home",
   "away"
  ],
  "labels": {
   "home": "Washington Capitals win",
   "away": "Columbus Blue Jackets win"
  },
  "proj": {
   "home": 0.343,
   "away": 0.657
  },
  "gap": 10,
  "z": {
   "home": 0.627,
   "away": 2.256
  },
  "lean": "away",
  "pass": false,
  "fav": {
   "home": [
    "team",
    "name",
    "sky",
    "teamdate",
    "age",
    "ev_s911",
    "ev_pap",
    "ev_pi"
   ],
   "away": [
    "lib",
    "datec",
    "num",
    "doy",
    "bday",
    "echo",
    "ev_soc",
    "ev_ecl",
    "ev_moon",
    "ev_trag",
    "ev_hist",
    "ev_sport",
    "club"
   ]
  },
  "scorePick": "1-2",
  "scorer": "Charlie Coyle",
  "solid": [
   "Kent Johnson"
  ],
  "at": "2026-12-26T00:01:50Z",
  "kick": "2026-12-27T01:00:00.000Z"
 },
 "washington-capitals-detroit-red-wings-2026-12-17": {
  "outs": [
   "home",
   "away"
  ],
  "labels": {
   "home": "Washington Capitals win",
   "away": "Detroit Red Wings win"
  },
  "proj": {
   "home": 0.361,
   "away": 0.639
  },
  "z": {
   "home": -0.564,
   "away": 0.864
  },
  "lean": null,
  "scorePick": "1-5",
  "scorer": "Boone Jenner",
  "solid": [
   "Emmitt Finnie"
  ],
  "at": "2026-12-17T06:04:44Z",
  "kick": "2026-12-18T00:00:00.000Z"
 },
 "washington-capitals-edmonton-oilers-2026-12-28": {
  "v": 4,
  "outs": [
   "home",
   "away"
  ],
  "labels": {
   "home": "Washington Capitals win",
   "away": "Edmonton Oilers win"
  },
  "proj": {
   "home": 0.731,
   "away": 0.269
  },
  "gap": 10,
  "z": {
   "home": 1.497,
   "away": -1.008
  },
  "lean": "home",
  "pass": false,
  "fav": {
   "home": [
    "team",
    "lib",
    "phrase",
    "doy",
    "teamdate",
    "chain",
    "ev_soc",
    "ev_s911",
    "ev_pap",
    "ev_ecl",
    "ev_pi",
    "ev_moon",
    "ev_trag"
   ],
   "away": [
    "name",
    "datec",
    "sky",
    "num",
    "bday",
    "ev_hist",
    "ev_sport",
    "ev_hol",
    "club"
   ]
  },
  "scorePick": "5-4",
  "scorer": "Ryan Leonard",
  "solid": [],
  "at": "2026-12-28T02:01:18Z",
  "kick": "2026-12-29T00:00:00.000Z"
 },
 "washington-capitals-ottawa-senators-2027-01-02": {
  "v": 16,
  "outs": [
   "home",
   "away"
  ],
  "labels": {
   "home": "Washington Capitals win",
   "away": "Ottawa Senators win"
  },
  "proj": {
   "home": 0.314,
   "away": 0.686
  },
  "gap": 10,
  "z": {
   "home": 1.519,
   "away": 3.47
  },
  "lean": "away",
  "pass": false,
  "fav": {
   "home": [
    "team",
    "datec",
    "age"
   ],
   "away": [
    "name",
    "bday",
    "teamdate",
    "club"
   ]
  },
  "scorePick": "3-5",
  "scorer": "Dylan Cozens",
  "solid": [
   "Michael Amadio",
   "Cole Hutson"
  ],
  "odds": {
   "home": 1.7,
   "away": 2.2
  },
  "at": "2027-01-02T15:43:14Z",
  "kick": "2027-01-03T00:00:00.000Z"
 },
 "washington-capitals-st-louis-blues-2026-12-19": {
  "outs": [
   "home",
   "away"
  ],
  "labels": {
   "home": "Washington Capitals win",
   "away": "St. Louis Blues win"
  },
  "proj": {
   "home": 0.359,
   "away": 0.641
  },
  "z": {
   "home": 0.155,
   "away": 1.605
  },
  "lean": "away",
  "scorePick": "1-2",
  "scorer": "Pavel Buchnevich",
  "solid": [
   "Alex Tuch",
   "Cole Hutson"
  ],
  "at": "2026-12-19T09:12:47Z",
  "kick": "2026-12-20T00:00:00.000Z"
 },
 "washington-wizards-cleveland-cavaliers-2026-12-23": {
  "outs": [
   "home",
   "away"
  ],
  "labels": {
   "home": "Washington Wizards win",
   "away": "Cleveland Cavaliers win"
  },
  "proj": {
   "home": 0.665,
   "away": 0.335
  },
  "gap": 10,
  "z": {
   "home": 2.444,
   "away": 0.732
  },
  "lean": "home",
  "pass": false,
  "fav": {
   "away": [
    "team",
    "lib",
    "bday",
    "age",
    "chain",
    "echo",
    "ev_s911",
    "ev_pap",
    "ev_sport",
    "season"
   ],
   "home": [
    "name",
    "datec",
    "sky",
    "num",
    "doy",
    "teamdate",
    "ev_soc",
    "ev_ecl",
    "ev_trag",
    "ev_hist",
    "ev_hol",
    "club"
   ]
  },
  "scorePick": null,
  "scorer": "Anthony Davis",
  "solid": [],
  "at": "2026-12-23T16:48:59Z",
  "kick": "2026-12-24T00:00:00.000Z"
 },
 "washington-wizards-portland-trail-blazers-2026-12-26": {
  "v": 2,
  "outs": [
   "home",
   "away"
  ],
  "labels": {
   "home": "Washington Wizards win",
   "away": "Portland Trail Blazers win"
  },
  "proj": {
   "home": 0.407,
   "away": 0.593
  },
  "gap": 10,
  "z": {
   "home": 0.745,
   "away": 1.691
  },
  "lean": null,
  "pass": true,
  "fav": {
   "home": [
    "team",
    "sky",
    "num",
    "chain",
    "ev_soc",
    "ev_pap",
    "ev_pi",
    "ev_trag",
    "ev_hist",
    "season"
   ],
   "away": [
    "name",
    "lib",
    "datec",
    "doy",
    "teamdate",
    "echo",
    "ev_s911",
    "ev_ecl",
    "ev_moon",
    "ev_sport",
    "club"
   ]
  },
  "scorePick": null,
  "scorer": null,
  "solid": [],
  "at": "2026-12-26T00:01:50Z",
  "kick": "2026-12-26T18:00:00.000Z"
 },
 "washington-wizards-san-antonio-spurs-2027-01-01": {
  "v": 15,
  "outs": [
   "home",
   "away"
  ],
  "labels": {
   "home": "Washington Wizards win",
   "away": "San Antonio Spurs win"
  },
  "proj": {
   "home": 0.539,
   "away": 0.461
  },
  "gap": 10,
  "z": {
   "home": -0.486,
   "away": -0.872
  },
  "lean": "home",
  "pass": false,
  "fav": {
   "home": [
    "team"
   ],
   "away": [
    "name",
    "datec"
   ]
  },
  "scorePick": null,
  "scorer": "Victor Wembanyama",
  "solid": [],
  "at": "2027-01-01T19:30:10Z",
  "kick": "2027-01-01T22:00:00.000Z"
 },
 "winnipeg-jets-calgary-flames-2027-01-02": {
  "v": 16,
  "outs": [
   "home",
   "away"
  ],
  "labels": {
   "home": "Winnipeg Jets win",
   "away": "Calgary Flames win"
  },
  "proj": {
   "home": 0.478,
   "away": 0.522
  },
  "gap": 10,
  "z": {
   "home": -0.615,
   "away": -0.397
  },
  "lean": "away",
  "pass": false,
  "fav": {
   "away": [
    "team",
    "name",
    "club"
   ],
   "home": [
    "datec",
    "teamdate"
   ]
  },
  "scorePick": "0-2",
  "scorer": "Morgan Barron",
  "solid": [
   "Mark Scheifele",
   "Dylan Samberg"
  ],
  "odds": {
   "home": 1.57,
   "away": 2.45
  },
  "at": "2027-01-02T15:43:14Z",
  "kick": "2027-01-03T00:00:00.000Z"
 },
 "winnipeg-jets-dallas-stars-2026-12-19": {
  "outs": [
   "home",
   "away"
  ],
  "labels": {
   "home": "Winnipeg Jets win",
   "away": "Dallas Stars win"
  },
  "proj": {
   "home": 0.395,
   "away": 0.605
  },
  "z": {
   "home": 1.5,
   "away": 2.562
  },
  "lean": "away",
  "scorePick": "1-2",
  "scorer": "Mark Scheifele",
  "solid": [
   "Thomas Harley"
  ],
  "at": "2026-12-19T09:12:47Z",
  "kick": "2026-12-20T00:00:00.000Z"
 },
 "winnipeg-jets-dallas-stars-2026-12-20": {
  "outs": [
   "home",
   "away"
  ],
  "labels": {
   "home": "Winnipeg Jets win",
   "away": "Dallas Stars win"
  },
  "proj": {
   "home": 0.709,
   "away": 0.291
  },
  "gap": 10,
  "z": {
   "home": 2.22,
   "away": -0.001
  },
  "lean": "home",
  "scorePick": "4-0",
  "scorer": "Roope Hintz",
  "solid": [],
  "at": "2026-12-20T19:59:38Z",
  "kick": "2026-12-20T22:00:00.000Z"
 },
 "winnipeg-jets-san-jose-sharks-2026-12-28": {
  "v": 4,
  "outs": [
   "home",
   "away"
  ],
  "labels": {
   "home": "Winnipeg Jets win",
   "away": "San Jose Sharks win"
  },
  "proj": {
   "home": 0.379,
   "away": 0.621
  },
  "gap": 10,
  "z": {
   "home": -0.598,
   "away": 0.632
  },
  "lean": "away",
  "pass": false,
  "fav": {
   "away": [
    "team",
    "name",
    "lib",
    "sky",
    "doy",
    "teamdate",
    "age",
    "echo",
    "ev_soc",
    "ev_s911",
    "ev_ecl",
    "ev_trag",
    "ev_sport",
    "club"
   ],
   "home": [
    "datec",
    "phrase",
    "num",
    "bday",
    "chain",
    "ev_pap",
    "ev_pi",
    "ev_moon",
    "ev_hist"
   ]
  },
  "scorePick": "1-5",
  "scorer": "Kyle Connor",
  "solid": [
   "Michael Misa"
  ],
  "at": "2026-12-28T00:01:20Z",
  "kick": "2026-12-29T00:00:00.000Z"
 }
};
;
/* js/data/splits.js */
/* Public betting splits per match (moneyline): % of bets and % of money on [home, away].
   Entered by hand from the source named; used only by the Flip marker on the Decode page. */
const SPLITS = {
 "boston-bruins-florida-panthers-2026-12-15": { "bets": [57, 43], "money": [31, 69], "src": "DraftKings" },
 "buffalo-sabres-calgary-flames-2026-12-15": { "bets": [87, 13], "money": [85, 15], "src": "DraftKings" },
 "new-jersey-devils-new-york-rangers-2026-12-15": { "bets": [84, 16], "money": [68, 32], "src": "DraftKings" },
 "pittsburgh-penguins-tampa-bay-lightning-2026-12-15": { "bets": [28, 72], "money": [12, 88], "src": "DraftKings" },
 "columbus-blue-jackets-carolina-hurricanes-2026-12-15": { "bets": [12, 88], "money": [27, 73], "src": "DraftKings" },
 "detroit-red-wings-los-angeles-kings-2026-12-15": { "bets": [46, 54], "money": [36, 64], "src": "DraftKings" },
 "st-louis-blues-winnipeg-jets-2026-12-15": { "bets": [75, 25], "money": [27, 73], "src": "DraftKings" },
 "nashville-predators-seattle-kraken-2026-12-15": { "bets": [79, 21], "money": [60, 40], "src": "DraftKings" },
 "minnesota-wild-toronto-maple-leafs-2026-12-15": { "bets": [89, 11], "money": [88, 12], "src": "DraftKings" },
 "utah-mammoth-new-york-islanders-2026-12-15": { "bets": [79, 21], "money": [95, 5], "src": "DraftKings" },
 "dallas-stars-washington-capitals-2026-12-15": { "bets": [86, 14], "money": [90, 10], "src": "DraftKings" }
};
;
/* js/app/track-seed.js */
/* ---------- finished prepared matches: added to the Track record once per browser ---------- */
// final scores and every scorer (ESPN match pages). The pick is the official decode (default settings, nothing learned):
// the one frozen before kickoff when there is one, otherwise a re-run of the prepared match. A pick you already saved for the same match keeps its numbers and only gets the result filled in.
function seedTrack() {
  // once: seeded picks made before the official decode existed are redone with it
  if (S.set.seededOfficial !== 1) { S.picks = S.picks.filter(p => !String(p.id).startsWith('seed-')); S.set.seededTrack = []; S.set.seededOfficial = 1; }
  const done = new Set(S.set.seededTrack || []), todo = TRACK_RESULTS.filter(r => !done.has(r.id)); if (!todo.length) return false;
  const fold = x => String(x).normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim();
  // games with an official pick frozen before kickoff (js/data/official.js) are added straight from it, with no decode.
  // The rest are decoded in the background thread a few at a time (seedRest), so a first visit never freezes the page
  const rest = []; let added = false;
  for (const r of todo) {
    const pr = PRESETS.find(p => p.id === r.id); if (!pr) continue;
    const g = pr.game, result = r.h > r.a ? 'home' : r.h < r.a ? 'away' : 'draw', fs = `${r.h}-${r.a}`, hit = n => r.scorers.some(x => fold(x) === fold(n));
    const old = S.picks.find(p => p.date === g.date && p.home === g.home.name && p.away === g.away.name);
    if (old) { if (!old.result && old.outs.includes(result)) old.result = result; if (!old.finalScore) old.finalScore = fs; if (old.scorer && old.scored == null) old.scored = hit(old.scorer); done.add(r.id); added = true; continue; }
    const F = typeof OFFICIAL === 'object' && OFFICIAL[r.id];
    if (F?.outs && F.proj) {
      S.picks.push({ v: 2, id: 'seed-' + r.id, sport: g.sport, date: g.date, home: g.home.name, away: g.away.name, outs: F.outs, labels: F.labels, z: F.z, proj: F.proj, lean: F.lean, ...(typeof F.pass === 'boolean' ? { pass: F.pass } : {}),
        scorer: F.scorer || null, scorePick: F.scorePick || null, chain: null, frozen: F.at, finalScore: fs, result: F.outs.includes(result) ? result : null, scored: F.scorer ? hit(F.scorer) : null, actualScorers: r.scorers });
      done.add(r.id); added = true;
    } else rest.push(r);
  }
  S.set.seededTrack = [...done];
  if (added) { S.picks.sort((a, b) => String(b.date).localeCompare(String(a.date))); persist(true); }
  if (rest.length) seedRest(rest, fold);
  return added;
}
let seedBusy = false;
async function seedRest(rest, fold) {
  if (seedBusy) return; seedBusy = true; let n = 0;
  const wait = () => new Promise(r => (window.requestIdleCallback || (f => setTimeout(f, 60)))(r, { timeout: 800 }));
  for (const r of rest) {
    const pr = PRESETS.find(p => p.id === r.id); if (!pr || (S.set.seededTrack || []).includes(r.id)) continue;
    await wait();
    try {
      const g = loadGame(clone(pr.game)), result = r.h > r.a ? 'home' : r.h < r.a ? 'away' : 'draw', hit = x => r.scorers.some(y => fold(y) === fold(x));
      const X = await analyzeAsync(g, officialSettings(g, 300, []), true); if (!X || X.error || !X.outs) continue;
      const f = k => Object.fromEntries(X.outs.map(o => [o, k(X.outcomes[o])])), scorer = X.scorerPick?.name || null;
      S.picks.push({ v: 2, id: 'seed-' + r.id, sport: g.sport, date: g.date, home: g.home.name, away: g.away.name, outs: X.outs, labels: f(x => x.label),
        z: f(x => +(x.z ?? 0).toFixed(3)), proj: f(x => +x.proj.toFixed(3)), lean: X.lean, pass: !!X.pass, raw: f(x => x.raw), scorer, scorePick: X.scorePick?.label || null, chain: null,
        finalScore: `${r.h}-${r.a}`, result: X.outs.includes(result) ? result : null, scored: scorer ? hit(scorer) : null, actualScorers: r.scorers });
      S.set.seededTrack = [...(S.set.seededTrack || []), r.id]; n++;
      if (n % 8 === 0) { S.picks.sort((a, b) => String(b.date).localeCompare(String(a.date))); persist(true); }
    } catch (e) {}
  }
  seedBusy = false;
  if (n) { S.picks.sort((a, b) => String(b.date).localeCompare(String(a.date))); persist(true); try { renderTracker(); } catch (e) {}
    // the new results change what the engine has learned: games still to play are read again, so a card and Decode agree
    for (const e of Object.values(MY)) if (Date.parse(e.kick) > Date.now()) e.sig = '';
    for (const id in pkMine) delete pkMine[id]; pkGen++; pkBusy = null; if (view === 'setup') renderSetup();
    myGen++; myBusy = null; myRefresh(todayGames().list, () => { if (view === 'today') renderToday(); else if (view === 'live') renderLive(); });
  }
}
;
/* js/app/helpers.js */
/* ---------- helpers ---------- */
const reduceMotion = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
/* motion: numbers count from their last value, bars grow from their last width, views and cards ease in */
const MOT = { vals: new Map(), widths: new Map() };
const motionOff = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
// plays an entrance once per match and view; later visits show the finished state
const ANIM_SEEN = new Set();
function animOnce(el, tag) { if (!el) return false; const g = S.game, k = `${tag}|${g.date}|${g.home?.name}|${g.away?.name}`; if (motionOff() || ANIM_SEEN.has(k)) { el.classList.add('still'); return false; } ANIM_SEEN.add(k); return true; }
const easeIO = t => t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
function animateIn(root) {
  if (!root) return;
  root.querySelectorAll('[data-count]').forEach(el => {
    const key = el.dataset.ck, to = +el.dataset.count, seen = MOT.vals.has(key); MOT.vals.set(key, to);
    if (seen || motionOff()) { el.textContent = Math.round(to * 100) + '%'; return; }
    const t0 = performance.now(), dur = 400, ease = k => 1 - Math.pow(1 - k, 3);
    const step = now => { const k = Math.min(1, (now - t0) / dur); el.textContent = Math.round(to * ease(k) * 100) + '%'; if (k < 1) requestAnimationFrame(step); };
    el.textContent = '0%'; requestAnimationFrame(step);
  });
  root.querySelectorAll('[data-w]').forEach(el => { if (!el.closest('.meter,.ptr')) { el.style.width = el.dataset.w + '%'; return; } // proportional strips keep widths; chart bars grow
    const t = `scaleX(${Math.max(0, Math.min(100, +el.dataset.w)) / 100})`; if (motionOff()) el.style.transform = t; else requestAnimationFrame(() => requestAnimationFrame(() => { el.style.transform = t; })); });
}
function stagger(root, sel) { if (!root || motionOff()) return; root.querySelectorAll(sel).forEach((el, i) => { el.classList.remove('rise'); if (i >= 8) return; el.style.setProperty('--i', i < 3 ? i : 2 + (i - 2) * 0.8); void el.offsetWidth; el.classList.add('rise'); }); }
const cap = s => s.charAt(0).toUpperCase() + s.slice(1);
const one = st => st === 'goals' ? 'goal' : st.replace(/s$/, '');
// everyone scores in basketball, so there the scorer pick is the game's top scorer
const scorerWord = (sport = S.game.sport) => sport === 'nba' ? 'Top scorer' : 'Scorer';
const pc = x => `${Math.round(x * 100)}%`;
const nm = side => S.game[side]?.name || (side === 'home' ? 'Home' : 'Away');
const OC = { home: 'var(--home)', draw: 'var(--draw)', away: 'var(--away)' };
const sword = z => z >= 2 ? ['Very strong', 's3'] : z >= 1 ? ['Strong', 's2'] : z >= 0.3 ? ['Moderate', 's1'] : z > -0.3 ? ['About random', 's0'] : ['Weaker than random', 's0'];
const shortLbl = o => o === 'draw' ? 'Draw' : nm(o);
const short = k => String(k).replace(/ \((?:[A-Z][a-z]{2} [A-Z][a-z]{2} \d+ \d{4}) → .*\)$/, '');
const onCiphers = () => Object.entries(GE.CIPHERS).filter(([k]) => S.set.ciphers[k]);
let toolTab = 'library', whyTab = null;
;
/* js/app/learning.js */
/* ---------- learned weights + projection calibration from the tracker ---------- */
// Rule record: for every graded match, which result each rule type favoured (the one with the most points from it).
// A rule type needs RULE_MIN graded matches; then its hit rate against guessing sets its weight in the decode:
// above guessing it counts more, below it counts less. Small samples are pulled towards x1 and the weight stays 0.5-1.5.
const RULE_MIN = 20, RULE_PULL = 20, RULE_LOW = 0.5, RULE_HIGH = 1.5;
// {home: [rule types], away: [...]} from the rule points of one decode (ties favour nobody)
function favOfRaw(raw, outs) {
  const f = {};
  for (const c of Object.keys(GE.CATS)) {
    const vals = outs.map(o => raw[o]?.[c] || 0), mx = Math.max(...vals);
    if (mx > 0 && vals.filter(v => v === mx).length === 1) (f[outs[vals.indexOf(mx)]] ||= []).push(c);
  }
  return f;
}
const favById = id => (typeof OFFICIAL === 'object' && OFFICIAL[id]?.fav) || (typeof RULE_FAV === 'object' && RULE_FAV[id]) || null;
let FAV_IDS = null; // "date|home|away" -> match id, for picks saved by hand
function favOfPick(p) {
  if (p.raw) return favOfRaw(p.raw, p.outs);
  if (String(p.id).startsWith('seed-')) return favById(String(p.id).slice(5));
  if (!FAV_IDS || FAV_IDS.n !== PRESETS.length) { FAV_IDS = { n: PRESETS.length, m: new Map(PRESETS.map(x => [`${x.game.date}|${x.game.home?.name}|${x.game.away?.name}`, x.id])) }; }
  return favById(FAV_IDS.m.get(`${p.date}|${p.home}|${p.away}`));
}
function ruleStats(rows, st = {}) { // rows: { outs, result, fav }
  for (const p of rows) {
    if (!p.result || !p.fav || !p.outs.includes(p.result)) continue;
    for (const o of p.outs) for (const c of p.fav[o] || []) { st[c] = st[c] || { n: 0, w: 0, base: 0 }; st[c].n++; st[c].base += 1 / p.outs.length; if (o === p.result) st[c].w++; }
  }
  return st;
}
function ruleWeightsOf(st, min = RULE_MIN) {
  const W = {};
  for (const c in st) { const { n, w, base } = st[c], g = base / n; if (n >= min) W[c] = Math.min(RULE_HIGH, Math.max(RULE_LOW, (w + RULE_PULL * g) / (n + RULE_PULL) / g)); }
  return W;
}
function learn(list) { // list: only these picks (Track record by sport); none = every pick, plus the back-test
  const st = {}, bt = !list && S.set.useBt && S.set.bt;
  if (bt?.cats) for (const c in bt.cats) st[c] = { ...bt.cats[c] };
  return ruleStats((list || S.picks).filter(p => p.result && p.outs).map(p => ({ outs: p.outs, result: p.result, fav: favOfPick(p) })), st);
}
// the weights a decode uses: only matches played before its own date, so a result never helps to decode itself.
// official = the frozen picks everybody sees: read from the site's own results, not from this browser's picks
function ruleWeights(before, official) {
  const old = d => !before || String(d) < String(before);
  if (!official) return ruleWeightsOf(ruleStats(S.picks.filter(p => p.result && p.outs && old(p.date)).map(p => ({ outs: p.outs, result: p.result, fav: favOfPick(p) }))));
  return ruleWeightsOf(ruleStats(TRACK_RESULTS.filter(r => old(r.id.slice(-10))).map(r => {
    const fav = favById(r.id), sp = PRESETS.find(p => p.id === r.id)?.game.sport; if (!fav || !sp) return {};
    return { outs: SPORTS[sp]?.draws ? ['home', 'draw', 'away'] : ['home', 'away'], result: r.h > r.a ? 'home' : r.h < r.a ? 'away' : 'draw', fav };
  })));
}
function calibrate() {
  const ps = S.picks.filter(p => p.result && p.z && p.outs.every(o => Number.isFinite(p.z[o])));
  const bt = S.set.useBt && S.set.bt; if (bt?.cal) for (const [o, z, i] of bt.cal) { const outs = o.split(','); if (outs[i]) ps.push({ outs, z: Object.fromEntries(outs.map((k, j) => [k, z[j]])), result: outs[i] }); }
  if (ps.length < 15) { CAL = { T: 2.5, n: ps.length, cal: false }; return; }
  let best = null;
  for (const T of [0.75, 1, 1.5, 2, 2.5, 3, 4, 6, 8, 12, 20, 50]) {
    let nll = 0;
    for (const p of ps) { const ex = p.outs.map(o => Math.exp(p.z[o] / T)), tot = ex.reduce((a, b) => a + b, 0); nll -= Math.log(ex[p.outs.indexOf(p.result)] / tot); }
    if (!best || nll < best.nll) best = { T, nll };
  }
  CAL = { T: best.T, n: ps.length, cal: true, gain: ps.reduce((a, p) => a + Math.log(p.outs.length), 0) - best.nll };
}
;
/* js/app/guardian.js */
/* ---------- The samurai of the analyzing sequence: a flat silhouette in the desk's greys, katana in both fists.
   guardDraw() paints one frame: he stands at rest, winds up and cuts toward the picked team, or straight down
   when there is no side to cut to (a draw or a pass). Units: a 200 x 440 figure inside a 500 x 490 canvas. ---------- */
const GUARD_W = 500, GUARD_H = 490, GUARD_O = [150, 40], GUARD_PIVOT = [100, 200], GUARD_REST = .55;
// left-side paths are mirrored onto the right (every x becomes 200 - x)
const guardMir = d => { let k = 0; return d.replace(/-?\d*\.?\d+/g, v => (k++ % 2 ? v : String(200 - +v))); };
const GUARD_FILL = ['M60 60C64 30 80 16 100 16C120 16 136 30 140 60L158 104L42 104Z', 'M74 102L126 102L170 108L168 182L130 180L124 216L76 216L70 180L32 182L30 108Z', 'M78 216L122 216L144 270L56 270Z',
  'M58 270C46 292 40 316 38 334C36 358 34 380 32 398L54 398C56 378 58 356 62 334C66 316 76 294 88 270Z'].flatMap((d, i) => i === 3 ? [d, guardMir(d)] : [d]);
const GUARD_FACE = 'M78 62C78 60 122 60 122 62C124 80 116 98 100 102C84 98 76 80 78 62Z';
const GUARD_BOTH = ds => ds.flatMap(d => [d, guardMir(d)]);
const GUARD_PLATE = GUARD_BOTH(['M70 100L40 108L30 176L66 182Z', 'M30 398C22 402 16 408 18 412L58 412C60 406 58 400 54 398Z']); // shoulder plates, feet
const GUARD_HORN = GUARD_BOTH(['M95 52C82 40 72 22 77 2C82 18 90 32 101 44Z']);
// the lacing of the armour, cut out of the silhouette as thin lines
const GUARD_CUT = [...[120, 138, 156, 174, 192].map(y => `M76 ${y}C90 ${y + 3} 110 ${y + 3} 124 ${y}`), 'M70 234L130 234', 'M64 252L136 252', 'M60 61C80 55 120 55 140 61', 'M76 216L124 216', 'M100 218L100 268',
  ...GUARD_BOTH(['M38 124L67 120', 'M35 142L67 140', 'M33 160L66 161', 'M72 104L68 180', 'M40 326C46 320 58 322 62 332', 'M54 284L82 288', 'M36 356L58 360'])];
let GUARD = null;
function guardInit() {
  const P = ds => { const p = new Path2D(); ds.forEach(d => p.addPath(new Path2D(d))); return p; };
  return GUARD || (GUARD = { body: [...GUARD_FILL, ...GUARD_PLATE, ...GUARD_HORN].map(d => new Path2D(d)), face: P([GUARD_FACE]), cut: P(GUARD_CUT), blade: new Path2D('M97 221C97 300 99 372 106 432C108 372 106 300 103 221Z'), hilt: P(['M97 180L103 180L103 218L97 218Z', 'M91 216L109 216L109 221L91 221Z']) });
}
/* v: 0 at rest, 0..1 winding up, 1..2 the cut (2 = it lands); side: -1 home, 1 away, 0 straight down; C: { body, cut, ink } */
function guardPose(v, side) {
  const wind = fxInOut(v), cut = fxClamp(v - 1), q = cut * cut;
  if (!side) return [GUARD_REST + (Math.PI - GUARD_REST) * wind, 1 - 2 * q]; // lifted overhead, then down toward us
  const top = side * 2.75, end = side * (2 * Math.PI - 1.3);
  return [v < 1 ? GUARD_REST + (top - GUARD_REST) * wind : top + (end - top) * q, 1];
}
function guardDraw(x, px, v, side, C) {
  const G = guardInit(), [th, sc] = guardPose(v, side), [a, b] = GUARD_PIVOT;
  x.setTransform(1, 0, 0, 1, 0, 0); x.clearRect(0, 0, x.canvas.width, x.canvas.height); x.setTransform(px, 0, 0, px, GUARD_O[0] * px, GUARD_O[1] * px);
  x.lineCap = 'round'; x.lineJoin = 'round';
  x.fillStyle = C.body; for (const p of G.body) x.fill(p); // one by one: overlapping pieces in one path would cut holes in each other
  x.fillStyle = C.cut; x.fill(G.face); x.strokeStyle = C.cut; x.lineWidth = 3; x.stroke(G.cut);
  x.fillStyle = C.ink; for (const d of [-9, 9]) { x.beginPath(); x.ellipse(100 + d, 75, 4.5, 1.8, d > 0 ? -.2 : .2, 0, Math.PI * 2); x.fill(); }
  // the trail of the cut: a flat crescent behind the tip
  if (side && v > 1 && v < 2.6) {
    const k = 1 - fxClamp((v - 2) / .6), t0 = guardPose(Math.max(1, Math.min(v, 2) - .45), side)[0] + Math.PI / 2, t1 = th + Math.PI / 2, m = Math.min(v, 2) - 1;
    if (k > 0) { x.globalAlpha = k * .28; x.beginPath(); x.arc(a, b, 230, t0, t1, side < 0); x.arc(a, b, 230 - 70 * m, t1, t0, side > 0); x.closePath(); x.fill(); x.globalAlpha = 1; }
  }
  const at = (px0, py0) => [a + (px0 - a) * Math.cos(th) - (py0 - b) * sc * Math.sin(th), b + (px0 - a) * Math.sin(th) + (py0 - b) * sc * Math.cos(th)];
  const arm = (ex, ey, hy) => { const [hx, hy2] = at(100, hy); x.beginPath(); x.moveTo(ex, ey); x.lineTo(hx, hy2); x.strokeStyle = C.cut; x.lineWidth = 25; x.stroke(); x.strokeStyle = C.body; x.lineWidth = 19; x.stroke(); };
  arm(54, 172, 190); arm(146, 172, 209);
  x.save(); x.translate(a, b); x.rotate(th); x.scale(1, sc); x.translate(-a, -b); x.fillStyle = C.ink; x.fill(G.blade); x.fill(G.hilt); x.restore();
  for (const hy of [190, 209]) { const [hx, hy2] = at(100, hy); x.beginPath(); x.arc(hx, hy2, 11, 0, Math.PI * 2); x.fillStyle = C.body; x.fill(); x.strokeStyle = C.cut; x.lineWidth = 2.5; x.stroke(); }
}
;
/* js/app/analyzing.js */
/* ---------- "Analyzing" sequence: the desk's own match panel fills in from the real decode, in 3 seconds flat.
   The team names go through the ciphers while the decode still runs, then its numbers, then the links that build the bar; the samurai (guardian.js) cuts to the
   pick and only then does it turn gold. It ends on the same panel the desk shows. ---------- */
// plays once per browser session when a match first shows, and again whenever a match is loaded
let fxWant = (() => { try { return !sessionStorage.getItem('gpFxSeen') && !motionOff(); } catch (e) { return false; } })();
let FX = null, FX_PRE = null;
// ms. The names play from the moment the panel opens (FX_NAMES at least, longer if the decode is late); FXT is the rest, squeezed so
// the whole thing lasts FX_ALL, though never into less than FX_MIN. The sound is timed from the same numbers
const FX_ALL = 3000, FX_NAMES = 700, FX_MIN = 1400, FXT = { num: [0, 780], link: [700, 1420], wind: 1020, cut: 1380, hit: 1540, out: 2100, end: 2300 };
const fxClamp = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x));
const fxEase = x => 1 - Math.pow(1 - fxClamp(x), 3);
const fxInOut = x => { x = fxClamp(x); return x < .5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2; };
const fxU = (t, [a, b]) => fxClamp((t - a) / (b - a));
function fxRng(seed) { let s = seed >>> 0; return () => { s = (s + 0x6D2B79F5) >>> 0; let x = Math.imul(s ^ (s >>> 15), 1 | s); x ^= x + Math.imul(x ^ (x >>> 7), 61 | x); return ((x ^ (x >>> 14)) >>> 0) / 4294967296; }; }

// everything the animation shows comes from the decode that is on screen
function fxData() {
  const rnd = fxRng([...(nm('home') + nm('away') + S.game.date)].reduce((h, c) => Math.imul(h ^ c.charCodeAt(0), 16777619), 2166136261));
  const key = [...new Set((R.findings || []).map(f => f.n).filter(n => Number.isInteger(n) && n > 0))].slice(0, 6);
  const pool = [...new Set(R.base.map(b => b.n).filter(n => Number.isInteger(n) && n >= 10 && n < 1000 && !key.includes(n)))];
  for (let i = pool.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [pool[i], pool[j]] = [pool[j], pool[i]]; }
  const nums = pool.slice(0, 40 - key.length).map(n => ({ n })); key.forEach((n, i) => nums.splice(Math.round((i + .5) * nums.length / key.length), 0, { n, key: 1 }));
  const order = ['home', 'draw', 'away'].filter(o => R.outs.includes(o)), top = R.lean || R.ranked[0];
  return { nums, order, top, lean: R.lean, p: o => R.outcomes[o].proj,
    links: Object.fromEntries(order.map(o => [o, [...new Set(mByPts(R.outcomes[o].matches || []).filter(m => mPts(m) > 0).map(m => m.e.n))].slice(0, 6)])) };
}

// the panel: the two teams and the samurai. Shown the moment a match is picked, while the decode still runs off the main thread
function fxShell() {
  const el = document.createElement('div'), sp = S.game.sport || 'epl', tm = o => `<div class="dk-tm">${todayLogo(sp, nm(o), 'dk-logo')}<div><span>${esc(nm(o))}</span><b class="num" data-p="${o}">&nbsp;</b></div></div>`;
  el.className = 'fx'; el.tabIndex = -1; el.setAttribute('role', 'dialog'); el.setAttribute('aria-modal', 'true'); el.setAttribute('aria-label', 'Analyzing the decode');
  el.innerHTML = `<div class="fx-in"><div class="dk-vs">${tm('home')}<div class="fx-gd"><canvas aria-hidden="true"></canvas></div>${tm('away')}</div><div class="dk-bar"></div><div class="fx-st"><div class="fx-name">${['home', 'away'].map(o => `<dl class="${o}">${['ord', 'red', 'rev', 'rred'].map(k => `<div><dd class="num" data-n="${gem(nm(o), k)}"></dd><dt>${CIPHERS[k].short}</dt></div>`).join('')}</dl>`).join('')}</div></div>
    <div class="fx-steps">${['Names', 'Numbers', 'Links'].map((s, i) => `<span class="${i ? '' : 'on'}">${s}</span>`).join('')}</div></div>`;
  document.body.appendChild(el);
  const cs = getComputedStyle(document.documentElement), v = k => cs.getPropertyValue(k).trim(), cv = el.querySelector('canvas'), x = cv.getContext('2d'), w = cv.clientWidth, d = Math.min(2, devicePixelRatio || 1);
  cv.width = Math.round(w * d); cv.height = Math.round(w * d * GUARD_H / GUARD_W);
  const C = { body: v('--accent-line'), cut: v('--bg-0'), ink: v('--ink') };
  el.fxGuard = (q, side) => guardDraw(x, cv.width / GUARD_W, q, side, C); el.fxGuard(0, 0);
  const t0 = el.fxT = performance.now(), vals = [...el.querySelectorAll('.fx-name dl div')];
  el.fxNames = now => vals.forEach((e, i) => { const q = fxEase((now - t0 - 60 - (i % 4) * 70) / 320); e.style.opacity = q; e.style.transform = q < 1 ? `translateY(${(6 * (1 - q)).toFixed(1)}px)` : 'none'; e.firstChild.textContent = Math.round(e.firstChild.dataset.n * q); });
  const tick = now => { el.fxNames(now); if (now - t0 < FX_NAMES) requestAnimationFrame(tick); }; tick(t0);
  try { if (SND.on) SFX.open(); } catch (e) {}
  // skip: double-click anywhere, or Esc / Enter / Space
  el.addEventListener('dblclick', () => { el.dataset.skip = '1'; FX?.close(); });
  el.addEventListener('keydown', e => { if (['Escape', 'Enter', ' '].includes(e.key)) { e.preventDefault(); el.dataset.skip = '1'; FX?.close(); } });
  el.focus({ preventScroll: true }); void el.offsetWidth; el.classList.add('on');
  setTimeout(() => { if (el.isConnected && !el.classList.contains('out')) document.body.classList.add('fx-open'); }, 200);
  return el;
}
function fxPrelude() { return FX || FX_PRE || motionOff() ? null : (FX_PRE = fxShell()); }

// where the animation ends: the desk for a game chosen there or on another list, else the Decode page
let fxHome = 'decode';
function fxLand() {
  const h = '#' + fxHome; fxHome = 'decode'; document.body.classList.remove('fx-open');
  if (location.hash === h) showView(); else location.hash = h;
  scrollTo(0, 0);
}
function playAnalyzing() {
  if (FX || !R || !R.outs?.length || !S.game.home.name) return;
  try { sessionStorage.setItem('gpFxSeen', '1'); } catch (e) {}
  const el = FX_PRE || fxShell(); FX_PRE = null;
  if (el.dataset.skip) { el.classList.add('out'); setTimeout(() => el.remove(), 220); fxLand(); return; }
  const D = fxData(), $$ = s => [...el.querySelectorAll(s)], bar = el.querySelector('.dk-bar'), st = el.querySelector('.fx-st'), steps = $$('.fx-steps span');
  bar.innerHTML = D.order.map(o => `<i data-o="${o}"></i>`).join('');
  const label = !D.lean ? 'Pass' : 'Pick: ' + (D.lean === 'draw' ? 'Draw' : nm(D.lean));
  st.insertAdjacentHTML('beforeend', `<div class="fx-nums">${D.nums.map(q => `<span class="num${q.key ? ' key' : ''}">${q.n}</span>`).join('')}</div>
    <div class="fx-links">${D.order.map(o => `<div class="${o}">${D.links[o].map(n => `<span class="num">${n}</span>`).join('')}</div>`).join('')}</div>
    <div class="fx-pick${D.lean ? ' yes' : ''}">${esc(label)}</div>`);
  const [zName, zNum, zLink, zPick] = st.children, nums = [...zNum.children], cols = [...zLink.children].map(c => [...c.children]), segs = [...bar.children], pct = $$('[data-p]');
  const side = D.lean === 'home' ? -1 : D.lean === 'away' ? 1 : 0, show = (e, o, y = 0) => { e.style.opacity = o; e.style.transform = y ? `translateY(${y.toFixed(1)}px)` : 'none'; };
  const zone = (z, t, [a, b]) => { const i = fxClamp((t - a) / 120), o = fxClamp((b - t) / 90); z.style.opacity = Math.min(i, o); return i > 0 && o > 0; };
  let raf = 0, t0 = 0, last = 0, smooth = 0, rate = 1, done = false, step = 0;

  function draw(t) {
    if (zone(zNum, t, FXT.num)) { const u = fxU(t, FXT.num); nums.forEach((e, i) => { const k = e.classList.contains('key'), q = fxEase((u - i / nums.length * .45) / .18); show(e, k ? q : q * (1 - .65 * fxClamp((u - .6) / .2)), 6 * (1 - q)); if (k) e.classList.toggle('lit', u > .6); }); }
    zName.style.opacity = 1 - fxClamp(t / 90);
    if (zone(zLink, t, [FXT.link[0], FXT.hit + 40])) { const u = fxU(t, FXT.link); cols.forEach(c => c.forEach((e, i) => { const q = fxEase((u - i / c.length * .6) / .3); show(e, q, 6 * (1 - q)); })); }
    // the shares grow from level to the real ones while the links come in, and settle as the blade lands
    const g = fxInOut((t - FXT.link[0] - 60) / (FXT.hit - FXT.link[0] - 60)), hit = t >= FXT.hit, sh = o => { const e = 1 / D.order.length; return e + (D.p(o) - e) * g; };
    bar.style.opacity = fxEase((t - FXT.link[0]) / 200);
    segs.forEach(e => { e.style.flexGrow = sh(e.dataset.o); }); pct.forEach(e => { e.textContent = pc(sh(e.dataset.p)); e.style.opacity = fxEase((t - FXT.link[0]) / 200); });
    // colours exactly as the desk will show them, and not before the blade lands
    if (hit !== !!el.dataset.hit) { el.dataset.hit = hit ? '1' : ''; let i = 0; for (const o of ['home', 'away', 'draw']) el.style.setProperty('--' + o, `var(--${!hit ? (o === 'home' ? 'side-1' : o === 'away' ? 'side-2' : 'line-2') : o === D.top ? (D.lean ? 'pick' : 'lead') : i++ ? 'side-2' : 'side-1'})`); }
    const pk = fxEase((t - FXT.hit) / 180); show(zPick, pk, 8 * (1 - pk));
    el.fxGuard(t < FXT.cut ? fxClamp((t - FXT.wind) / (FXT.cut - FXT.wind)) : 1 + (t - FXT.cut) / (FXT.hit - FXT.cut), side);
    const s = t <= 0 ? 0 : t < FXT.link[0] ? 1 : t < FXT.hit ? 2 : 3; if (s !== step) { step = s; steps.forEach((e, i) => { e.className = i === s ? 'on' : i < s ? 'done' : ''; }); }
  }
  const close = () => { if (done) return; done = true; cancelAnimationFrame(raf); if (el.dataset.skip) SFX.scoreStop(); el.classList.add('out'); try { fxLand(); } catch (e) {} setTimeout(() => { el.remove(); FX = null; document.querySelector('main')?.focus?.({ preventScroll: true }); }, 200); };
  // the rest starts once the names have played and the page has settled: three smooth frames in a row, or 0.4 s at most
  const w0 = performance.now(), frame = now => {
    if (done) return;
    if (!t0) {
      smooth = last && now - last < 34 ? smooth + 1 : 0; last = now;
      if (performance.now() - el.fxT < FX_NAMES || (smooth < 3 && now - w0 < 400)) { raf = requestAnimationFrame(frame); return; }
      const run = Math.max(FX_MIN, FX_ALL - (performance.now() - el.fxT)); rate = FXT.end / run; t0 = now;
      try { if (SND.on) SFX.score(1 / rate, side); } catch (e) {}
    }
    const t = (now - t0) * rate; draw(Math.min(t, FXT.out)); if (t >= FXT.out) return close();
    raf = requestAnimationFrame(frame);
  };
  FX = { close, draw, el }; draw(0);
  document.fonts?.ready ? document.fonts.ready.then(() => { raf = requestAnimationFrame(frame); }) : (raf = requestAnimationFrame(frame));
}

/* ---------- the decode engine in a background thread (same engine file, same result), so a big decode never
   freezes the page or the animation. Falls back to the main thread if workers are not available. ---------- */
let ENG_W = null, ENG_N = 0; const ENG_Q = new Map();
function engWorker() {
  if (ENG_W !== null) return ENG_W;
  try {
    const src = document.querySelector('script[src*="build/code1.js"]')?.src; if (!src || typeof Worker === 'undefined') return (ENG_W = false);
    const code = `importScripts(${JSON.stringify(src)}); onmessage = e => { let r = null, err = null; try { r = GE.analyze(e.data.g, e.data.st); if (e.data.slim && r && r.outs) r = { outs: r.outs, lean: r.lean, pass: r.pass, doubts: r.doubts, tired: r.tired, long: r.long, moved: r.moved, error: r.error, scorerPick: r.scorerPick ? { name: r.scorerPick.name } : null, scorePick: r.scorePick ? { label: r.scorePick.label } : null, outcomes: Object.fromEntries(r.outs.map(o => [o, { label: r.outcomes[o].label, proj: r.outcomes[o].proj, z: r.outcomes[o].z, raw: r.outcomes[o].raw, best: (m => m ? { n: m.e.n, t: m.e.t, hit: m.sc.hits[0]?.t || '', v: m.str?.v || 0 } : null)((r.outcomes[o].matches || []).filter(m => !m.sc.hits.every(h => h.late)).sort((a, b) => (b.str?.v || 0) - (a.str?.v || 0))[0]) }])) }; } catch (x) { err = String(x && x.message || x); } postMessage({ id: e.data.id, r, err }); };`;
    ENG_W = new Worker(URL.createObjectURL(new Blob([code], { type: 'text/javascript' })));
    ENG_W.onmessage = e => { const q = ENG_Q.get(e.data.id); if (!q) return; ENG_Q.delete(e.data.id); e.data.err ? q.bad(new Error(e.data.err)) : q.ok(e.data.r); };
    ENG_W.onerror = () => { for (const q of ENG_Q.values()) q.bad(new Error('worker')); ENG_Q.clear(); ENG_W = false; };
  } catch (e) { ENG_W = false; }
  return ENG_W;
}
function analyzeAsync(g, st, slim) { // slim: only the pick comes back (a full decode is ~1.6 MB to copy back)
  const w = engWorker();
  const local = () => GE.analyze(g, st);
  if (!w) return Promise.resolve().then(local);
  return new Promise((ok, bad) => { const id = ++ENG_N; ENG_Q.set(id, { ok, bad }); try { w.postMessage({ id, g, st, slim: !!slim }); } catch (e) { ENG_Q.delete(id); bad(e); } }).catch(local);
}
// start the worker (and load the engine file in it) once the page is idle, so the first pick is quick too
setTimeout(() => (window.requestIdleCallback || (f => setTimeout(f, 300)))(() => { engWorker(); try { guardInit(); } catch (e) {} }), 1500); // the worker and the samurai's shapes are made before the first match is picked
;
/* js/app/run.js */
/* ---------- run the engine ---------- */
const applyTheme = () => { document.documentElement.dataset.sport = sectionOf(S.game?.sport || 'epl'); };
// one-time changes to settings saved by an older version
function addNewDefaults(st) {
  if (st.playerSpans === undefined) st.playerSpans = true; if (st.playerWide === undefined) st.playerWide = true;
  if (!st.noThemes) { // one time, 1 Jan 2027: the Pi, Jesuit, Pope and secret society phrases are no source; what you added yourself stays
    st.noThemes = true; const ph = new Set(LIB_GONE.map(x => x.toLowerCase()));
    st.library = (st.library || []).filter(x => !ph.has(String(x).toLowerCase()));
  }
}
// the win odds saved with the official pick: every page decodes with the same ones, however the market moves later
const pickOdds = g => (typeof OFFICIAL === 'object' && OFFICIAL[allPresets().find(p => p.game?.date === g.date && p.game.home?.name === g.home?.name && p.game.away?.name === g.away?.name)?.id]?.odds) || null;
const engineSettings = official => { const c = cfg(), st = S.set; addNewDefaults(st); addLeagueDefaults(st); return { ...st, patSide: ptLead(S.game), odds: pickOdds(S.game), numW: st.numLearn !== false ? numWeights(S.game.date) : null, library: libUsed(st), draws: c.draws, otl: !!c.otl, ptsWin: c.ptsWin, ptsDraw: c.ptsDraw, ptsOtl: c.ptsOtl || 0, ptsTie: c.ptsTie || 0, stat: c.stat, scoreCfg: c.scoreCfg || null, learned: st.ruleConf !== false ? ruleWeights(S.game.date, official === true) : {}, temp: st.tune === true ? CAL.T : 2.5, seasonStarts: (st.seasonStarts || {})[S.game.sport] || [] }; };
const ready = () => S.game.home.name && S.game.away.name;
function run() {
  LW = ruleWeightsOf(learn()); calibrate();
  R = lockR(GE.analyze(S.game, engineSettings()), S.game);
  applyTheme(); renderStrip(); renderCtx(); if (isMatch(view)) pickInk(R);
  if (view === 'prediction') renderPrediction();
  if (view === 'players') renderPlayers();
  updateSteps();
  if (fxWant) { fxWant = false; if (R && ready()) playAnalyzing(); } // no match on screen: skip it, so a later sport switch never starts it
}
;
/* js/app/strip.js */
/* ---------- projection strip (always visible) ---------- */
function renderStrip() {
  const el = $('stripIn');
  if (!ready() || !R || R.error) { el.innerHTML = `<span class="muted">${R?.error ? esc(R.error) : 'Pick a home and away team below, or load a match file, to see the shares here.'}</span>`; return; }
  const hasRec = R.outcomes[R.outs[0]].entries.length;
  if (!hasRec) { el.innerHTML = `<span class="who">${esc(nm('home'))} vs ${esc(nm('away'))}</span><span class="muted">Add at least one record in step 3 to see the shares.</span>`; return; }
  const top = R.outcomes[R.ranked[0]];
  el.innerHTML = `<span class="who">${esc(nm('home'))} vs ${esc(nm('away'))}</span>
    <div class="pbar" aria-hidden="true">${R.outs.map(o => `<span data-w="${(R.outcomes[o].proj * 100).toFixed(1)}" data-wk="strip-${o}" style="background:${OC[o]}"></span>`).join('')}</div>
    <div class="legend">${R.outs.map(o => `<span><i class="dot" style="background:${OC[o]}"></i>${esc(shortLbl(o))} <b data-count="${R.outcomes[o].proj.toFixed(4)}" data-ck="strip-${o}">${pc(R.outcomes[o].proj)}</b></span>`).join('')}</div>
    <span><b>${R.lean ? `Pick: ${esc(top.label)}` : 'Pass'}</b>${typeof noClearRead === 'function' && noClearRead() ? ' <span class="ncr" title="' + esc(noClearRead()) + '">No clear read</span>' : ''}</span>
    <a href="#decode" tabindex="-1"><button>Open decode</button></a>`;
  animateIn(el);
}
;
/* js/app/setup.js */
/* ---------- match setup ---------- */
const sideSel = (v, k) => `<select data-k="${k}"><option value="home"${v === 'home' ? ' selected' : ''}>${esc(nm('home'))}</option><option value="away"${v === 'away' ? ' selected' : ''}>${esc(nm('away'))}</option></select>`;
const get = path => path.split('.').reduce((o, k) => o?.[k], S.game);
const field = (path, lab, type = 'text', extra = '') => `<label>${lab}<input data-path="${path}" type="${type}" value="${esc(get(path))}" ${extra}></label>`;
const roleSel = (v, k) => `<select data-k="${k}"><option value="player"${v !== 'coach' ? ' selected' : ''}>Player</option><option value="coach"${v === 'coach' ? ' selected' : ''}>Coach</option></select>`;
const inp = (k, lab, type, v, wide) => `<label${wide ? ' class="wide"' : ''}>${lab}${type === 'role' ? roleSel(v, k) : type === 'side' ? sideSel(v, k) : `<input type="${type}" data-k="${k}" value="${esc(v)}"${type === 'number' ? ' inputmode="numeric"' : ''}>`}</label>`;
const BLANKS = {
  people: () => ({ name: '', role: 'player', aliases: '', side: 'home', jersey: '', born: '', signed: '', debut: '', firstGoal: '', gpClub: '', gsClub: '', gs: '', ga: '', gsVs: '', gaVs: '', gsVenue: '', gaVenue: '', gp: '', gpVs: '', tallies: '', lastGoal: '', lastVs: '', lastHome: '', lastAway: '', lastOther: '' }),
  records: () => ({ side: 'home', who: '', split: '', w: '', d: '', l: '', o: '', t: '', pts: '' }),
  keyDates: () => ({ label: '', date: '' }), numbers: () => ({ label: '', value: '' }), phrases: () => ''
};
function stepHead(n, title, sub, ok) { return `<div class="hd"><span class="step${ok ? ' ok' : ''}" data-step="${n}">${ok ? '✓' : n}</span><div><h2>${title}</h2><div class="sub">${sub}</div></div></div>`; }
/* ---------- the match picker: day tabs, league chips (football), team search, one card per game ---------- */
let setOpen = null; // the match details form: closed once a match is loaded, open for a blank one
let pkDay = null, pkLg = 'all', pkQ = '', pkPaste = false;
const pkKick = p => typeof todayKick === 'function' ? todayKick(p) : NaN;
const pkLocalDay = t => { const d = new Date(t); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
function pkDays(pl) {
  const by = new Map(); for (const p of pl) { const t = pkKick(p); if (isNaN(t)) continue; const d = pkLocalDay(t); if (!by.has(d)) by.set(d, []); by.get(d).push(p); }
  return by;
}
function pkDayLabel(d) {
  const t = new Date(d + 'T12:00:00'), n = new Date(), dd = Math.round((new Date(t.toDateString()) - new Date(n.toDateString())) / 864e5);
  const wd = t.toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short' });
  return dd === 0 ? ['Today', wd] : dd === 1 ? ['Tomorrow', wd] : dd === -1 ? ['Yesterday', wd] : [t.toLocaleDateString('en-GB', { weekday: 'short' }), t.toLocaleDateString('en-GB', { day: 'numeric', month: 'short' })];
}
/* each card shows the pick the Decode page gives: the game decoded with your settings (same as Today), worked out in idle time */
const pkMine = {};
function pkPick(p) {
  const v = savedPick(p); if (v) return v; // started: the pick saved before kickoff
  const sig = mySig(), c = pkMine[p.id]; if (c && c.sig === sig) return c.d;
  return null;
}
function pkDecode(p) { const { g, st } = myPrep(p); return myShape(GE.analyze(g, st), st, true); } // exact %, as on the Decode page
let pkBusy = null, pkGen = 0;
function pkQueue(list) {
  const sig = mySig(); if (pkBusy === sig) return; const todo = list.filter(p => !pkPick(p)); const gen = ++pkGen; pkBusy = null; if (!todo.length) return;
  pkBusy = sig;
  const step = () => {
    if (gen !== pkGen) return;
    const p = todo.shift(); if (!p) { pkBusy = null; return; }
    myDecodeAsync(p, true).then(d => d, () => null).then(d => { if (gen !== pkGen) return;
      pkMine[p.id] = { sig, d: d || { outs: [], proj: null } };
      const el = document.querySelector(`.pk-card[data-load="${CSS.escape(p.id)}"]`); if (el) { const tmp = document.createElement('div'); tmp.innerHTML = pkGridHTML([p], true); el.replaceWith(tmp.firstElementChild); }
      step(); });
  };
  step();
}
function pkGridHTML(pl, one) {
  const by = pkDays(pl), list = one ? pl : (by.get(pkDay) || []).filter(p => (pkLg === 'all' || (p.game?.sport || 'epl') === pkLg)
    && (!pkQ || `${p.game?.home?.name} ${p.game?.away?.name} ${p.game?.home?.aliases || ''} ${p.game?.away?.aliases || ''}`.toLowerCase().includes(pkQ.toLowerCase())))
    .sort((a, b) => pkKick(a) - pkKick(b));
  if (!one) pkQueue(list);
  if (!list.length) return `<p class="pk-none">${pkQ ? 'No team matches your search.' : 'No games here.'}</p>`;
  const g = S.game, now = Date.now();
  return list.map(p => {
    const G = p.game, sp = G.sport || 'epl', t = pkKick(p), F = pkPick(p);
    const top = F?.proj ? pickTop(F, S.set.drawGap ?? 10) : null; // same rule as the Decode page
    const res = typeof TRACK_RESULTS !== 'undefined' ? TRACK_RESULTS.find(r => r.id === p.id) : null, cur = G.home.name === g.home.name && G.away.name === g.away.name && G.date === g.date;
    const live = t <= now && t > now - 2.5 * 3600e3 && !res;
    const when = res ? `<span class="pk-ft">${res.h}–${res.a} FT</span>` : live ? '<span class="pk-live">Live</span>' : `<span>${todayTime(t)}</span>`;
    const won = res && top ? (res.h > res.a ? 'home' : res.h < res.a ? 'away' : 'draw') === top : null;
    const pick = !F ? '<span class="pk-pick muted">Decoding…</span>' : top ? `<span class="pk-pick${F.lean ? ' lean' : ''}${won === true ? ' ok' : won === false ? ' no' : ''}">${won === true ? '✓ ' : won === false ? '✗ ' : ''}<i>${mixedOf(F) ? 'Pass, ' : ''}${esc(F.labels[top].replace(/ win$/, ''))}</i><b>${Math.round(F.proj[top] * 100)}%</b></span>` : '<span class="pk-pick muted">Not decoded yet</span>';
    const tm = side => `<span class="pk-tm">${todayLogo(sp, G[side].name, 'pk-logo')}<b>${esc(G[side].name)}</b></span>`;
    return `<button type="button" class="pk-card${cur ? ' on' : ''}" data-load="${esc(p.id)}" aria-pressed="${cur}">
      <span class="pk-top">${isFootball(sp) ? `<span class="pk-lg">${esc(SPORTS[sp].label)}</span>` : `<span class="pk-lg">${esc(SPORTS[sp]?.label || sp)}</span>`}${when}</span>
      ${tm('home')}${tm('away')}
      <span class="pk-foot">${pick}${cur ? '<span class="pk-on">Loaded</span>' : ''}</span></button>`;
  }).join('');
}
function pkCardHTML(pl) {
  const by = pkDays(pl), days = [...by.keys()].sort(), today = pkLocalDay(Date.now());
  if (!pkDay || !by.has(pkDay)) pkDay = days.find(d => d >= today) || days[days.length - 1] || today;
  const i0 = Math.max(0, days.indexOf(pkDay) - 3), shown = days.slice(i0, i0 + 8);
  const dayBtn = d => { const [a, b] = pkDayLabel(d); return `<button type="button" class="pk-day" data-pk-day="${d}" aria-pressed="${d === pkDay}"><b>${a}</b><small>${b}</small></button>`; };
  const inDay = by.get(pkDay) || [], lgs = FOOTBALL.filter(k => inDay.some(p => p.game?.sport === k));
  if (pkLg !== 'all' && !lgs.includes(pkLg)) pkLg = 'all';
  setTimeout(() => { const w = document.querySelector('.pk-days'), on = w?.querySelector('[aria-pressed="true"]'); if (w && on) w.scrollLeft = on.offsetLeft - (w.clientWidth - on.offsetWidth) / 2; });
  const lgBtn = (k, l, n) => `<button type="button" class="pk-chip" data-pk-lg="${k}" aria-pressed="${k === pkLg}">${esc(l)}</button>`;
  return `<div class="card pk">
    <div class="pk-hd"><h2>Pick a match</h2><div class="pk-tools">
      <button type="button" class="pk-tool" data-act="upload" title="Upload a match file"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 16V4M6 10l6-6 6 6M5 20h14"/></svg>Upload</button>
      <button type="button" class="pk-tool" data-act="pastebox" aria-expanded="${pkPaste}" title="Paste match data"><svg viewBox="0 0 24 24" aria-hidden="true"><rect x="6" y="4" width="12" height="16" rx="2"/><path d="M9 4V3h6v1M9 10h6M9 14h4"/></svg>Paste</button>
      <button type="button" class="pk-tool" data-act="new" title="Start a blank match"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 5v14M5 12h14"/></svg>Blank</button></div></div>
    ${pkPaste ? `<div class="pk-paste"><textarea id="pasteIn" rows="4" placeholder='{"format": "gematria-picks-match", ...}' aria-label="Paste match data"></textarea><button class="pri" data-act="paste">Load</button></div>` : ''}
    ${days.length ? `<div class="pk-days" role="tablist" aria-label="Day">${i0 > 0 ? `<button type="button" class="pk-day pk-more" data-pk-day="${days[i0 - 1]}" aria-label="Earlier days">‹</button>` : ''}${shown.map(dayBtn).join('')}${i0 + 8 < days.length ? `<button type="button" class="pk-day pk-more" data-pk-day="${days[i0 + 8]}" aria-label="Later days">›</button>` : ''}</div>
    <div class="pk-bar">${lgs.length > 1 ? `<div class="pk-chips">${lgBtn('all', 'All', inDay.length)}${lgs.map(k => lgBtn(k, SPORTS[k].label, inDay.filter(p => p.game?.sport === k).length)).join('')}</div>` : '<span></span>'}
      <input id="pkQ" type="search" placeholder="Search team" value="${esc(pkQ)}" aria-label="Search team"></div>
    <div id="pkGrid" class="pk-grid">${pkGridHTML(pl)}</div>` : '<p class="pk-none">No prepared matches for this sport yet.</p>'}
  </div>`;
}
function pkLoad(id) {
  const pr = allPresets().find(x => x.id === id); if (!pr) return;
  // the match panel shows at once; the decode runs in the background thread, then the pages are drawn and the
  // animation plays with nothing heavy left to do
  S.game = loadGame(clone(pr.game)); whyTab = null; setOpen = null; fxWant = false; dirty = true;
  const g = S.game, anim = !motionOff() && !!(g.home?.name && g.away?.name);
  fxHome = 'today/' + id; DK.id = id; DK.X = null; DK.gen++;
  if (anim) fxPrelude();
  LW = ruleWeightsOf(learn()); calibrate();
  analyzeAsync(g, engineSettings()).then(r => { if (S.game !== g) return; R = lockR(r, g); pkAfter(pr, anim); })
    .catch(() => { if (S.game !== g) return; R = lockR(GE.analyze(g, engineSettings()), g); pkAfter(pr, anim); });
}
function pkAfter(pr, anim) {
  // the page work comes first, while the panel waits (about 0.1 s): Setup and the hidden Decode page are
  // drawn now, so nothing heavy runs once the animation is playing and the Decode page is ready when it ends
  try { applyTheme(); renderSportSw(); renderCtx(); renderStrip(); updateSteps(); } catch (e) {}
  try { renderSetup(); } catch (e) {}
  try { dkTake(pr.id, S.game, R); renderToday(); } catch (e) {}
  if (anim) playAnalyzing();
  if (FX_PRE) { const p = FX_PRE; FX_PRE = null; p.classList.add('out'); setTimeout(() => p.remove(), 200); anim = false; } // no animation after all (no decode): straight to the page
  const idle = window.requestIdleCallback || (f => setTimeout(f, 30)), jobs = [() => persist(),
    () => { if (!anim) { fxLand(); } }]; // no "Loaded" toast: the decode itself shows which match is open
  const next = () => { const j = jobs.shift(); if (!j) return; try { j(); } catch (e) {} if (jobs.length) idle(next, { timeout: 250 }); };
  // saving waits until the animation has finished, so it never stalls a frame of it
  const after = () => document.querySelector('.fx:not(.out)') ? setTimeout(after, 300) : idle(next, { timeout: 250 });
  requestAnimationFrame(() => requestAnimationFrame(after));
}
const pkList = () => { const g = S.game, sec = s => SECTIONS[s] ? s : 'epl'; return allPresets().filter(p => sec(p.game?.sport || 'epl') === sec(g.sport) && !p.game?.custom?.league); };
$('setupBody').addEventListener('click', e => {
  const d = e.target.closest('[data-pk-day]'), l = e.target.closest('[data-pk-lg]'), c = e.target.closest('[data-load]'), pb = e.target.closest('[data-act="pastebox"]');
  if (d) { pkDay = d.dataset.pkDay; renderSetup(); }
  else if (l) { pkLg = l.dataset.pkLg; renderSetup(); }
  else if (c) pkLoad(c.dataset.load);
  else if (pb) { pkPaste = !pkPaste; renderSetup(); if (pkPaste) $('pasteIn')?.focus(); }
});
$('setupBody').addEventListener('input', e => { if (e.target.id !== 'pkQ') return; pkQ = e.target.value; const gr = $('pkGrid'); if (gr) gr.innerHTML = pkGridHTML(pkList()); });
function renderSetup() {
  const g = S.game, c = cfg(), st = c.stat;
  $('teamList').innerHTML = (SPORTS[g.sport]?.teams || []).map(([n]) => `<option value="${esc(n)}">`).join('');
  const sec = s => SECTIONS[s] ? s : 'epl'; // other football (e.g. a cup tie) sits with Football
  const pl = allPresets().filter(p => sec(p.game?.sport || 'epl') === sec(g.sport) && !p.game?.custom?.league); // only the section's own league (EPL, NHL, NFL, MLB): other competitions stay out of the list
  const presets = pkCardHTML(pl);
  const people = (g.people || []).map((p, i) => `<div class="item" data-list="people" data-i="${i}"><div class="row">
      ${inp('name', 'Name', 'text', p.name, 1)}${inp('side', 'Team', 'side', p.side)}${inp('role', 'Role', 'role', p.role || (['jersey', 'gs', 'ga', 'lastGoal'].some(k => p[k] !== '' && p[k] != null) ? 'player' : 'coach'))}${inp('born', 'Birthday', 'date', p.born)}
${inp('jersey', 'Jersey #', 'number', p.jersey)}${st ? inp('gs', `${cap(st)} this season`, 'number', p.gs) + inp('ga', `Career ${st}`, 'number', p.ga) : ''}</div>
    ${st ? `<details><summary>${cap(st)} by opponent and venue</summary><div class="row" style="margin-top:8px">${inp('gsVs', `vs ${esc(nm(p.side === 'away' ? 'home' : 'away'))} this season`, 'number', p.gsVs)}${inp('gaVs', `vs ${esc(nm(p.side === 'away' ? 'home' : 'away'))} all-time`, 'number', p.gaVs)}${inp('gsVenue', `${p.side === 'away' ? 'On the road' : 'At home'} this season`, 'number', p.gsVenue)}${inp('gaVenue', `${p.side === 'away' ? 'On the road' : 'At home'} all-time`, 'number', p.gaVenue)}</div></details>` : ''}
    <details><summary>More for this player</summary><div class="row" style="margin-top:8px">
      ${inp('aliases', 'Nicknames (comma separated)', 'text', p.aliases, 1)}
      ${inp('gp', 'Career games played', 'number', p.gp)}${inp('gpVs', 'Games vs this opponent', 'number', p.gpVs)}
      ${inp('signed', 'Signed for the club', 'date', p.signed)}${inp('debut', 'Club debut', 'date', p.debut)}${inp('gpClub', 'Games for the club', 'number', p.gpClub)}${st ? inp('firstGoal', `First ${one(st)} for the club`, 'date', p.firstGoal) + inp('gsClub', `${cap(st)} for the club`, 'number', p.gsClub) : ''}
      ${st ? inp('lastGoal', `Last ${one(st)}`, 'date', p.lastGoal) + inp('lastVs', `Last ${one(st)} vs this opponent`, 'date', p.lastVs) + inp('lastHome', `Last ${one(st)} at home`, 'date', p.lastHome) + inp('lastAway', `Last ${one(st)} away`, 'date', p.lastAway) + inp('tallies', `Other ${st} counts, e.g. road 54, vs Rangers 55`, 'text', p.tallies, 1) + inp('lastOther', `Other last-${one(st)} dates, e.g. vs Central 2024-10-26`, 'text', p.lastOther, 1) : ''}</div></details>
    <div class="act"><span class="askrow"><button class="link" data-fill="${i}">Fill with Claude</button></span><button class="link" data-del="people" data-i="${i}">Remove player</button></div></div>`).join('');
  const recs = (g.records || []).map((r, i) => `<div class="item" data-list="records" data-i="${i}"><div class="row">
      ${inp('side', 'Team', 'side', r.side)}${inp('who', 'Whose record', 'text', r.who)}${inp('split', 'Type (season, home, vs Chelsea…)', 'text', r.split, 1)}
      ${inp('w', 'Won', 'number', r.w)}${c.draws ? inp('d', 'Drawn', 'number', r.d) : ''}${inp('l', 'Lost', 'number', r.l)}${c.otl ? inp('o', 'OT lost', 'number', r.o) + inp('t', 'Tied (old)', 'number', r.t) : ''}${inp('pts', 'Points (type for head-to-head)', 'number', r.pts)}</div>
    <div class="act"><span></span><button class="link" data-del="records" data-i="${i}">Remove record</button></div></div>`).join('');
  const list = (key, cols) => (g[key] || []).map((r, i) => `<div class="item" data-list="${key}" data-i="${i}"><div class="row">${cols(r)}</div><div class="act"><span></span><button class="link" data-del="${key}" data-i="${i}">Remove</button></div></div>`).join('');
  const quick = ready() ? `<div style="display:flex;gap:8px;flex-wrap:wrap;margin-top:6px"><button data-quick="home">+ ${esc(nm('home'))} season record</button><button data-quick="away">+ ${esc(nm('away'))} season record</button><button data-add="records">+ Other record</button></div>` : `<button data-add="records">+ Add record</button>`;
  $('setupBody').innerHTML = presets + `<details class="more set-edit" id="setEdit"${setOpen ?? !ready() ? ' open' : ''}><summary>Edit match details</summary><div class="more-in">
  <div class="card">${stepHead(1, 'Teams and kickoff', 'Pick the sport, both teams and when they play.', ready() && g.date)}
    <div class="grid"><label>Sport<select data-path="sport">${(o => `<optgroup label="Football">${FOOTBALL.map(o).join('')}</optgroup><optgroup label="Other sports">${Object.keys(SPORTS).filter(k => !isFootball(k)).map(o).join('')}</optgroup>`)(k => `<option value="${k}"${g.sport === k ? ' selected' : ''}>${esc(SPORTS[k].label)}</option>`)}</select></label>
    ${field('home.name', 'Home team', 'text', 'list="teamList" placeholder="Start typing"')}${field('away.name', 'Away team', 'text', 'list="teamList" placeholder="Start typing"')}
    ${field('date', 'Date', 'date')}${field('time', 'Kickoff time (local)', 'time')}</div>
    <details style="margin-top:8px"><summary>More match options</summary><div class="grid" style="margin-top:8px">
      ${field('home.aliases', 'Home nicknames')}${GE.ordered(g.sport) ? '' : field('home.city', 'Home city')}${field('away.aliases', 'Away nicknames')}${GE.ordered(g.sport) ? '' : field('away.city', 'Away city')}
      ${field('tz', 'UTC offset at venue', 'number', 'step="0.5"')}</div>
      ${g.sport === 'other' ? `<div class="grid" style="margin-top:10px"><label class="checks"><span style="display:flex;gap:8px;align-items:center;color:var(--ink)"><input type="checkbox" data-path="custom.draws"${g.custom?.draws ? ' checked' : ''}>Draws possible</span></label>${field('custom.ptsWin', 'Points for a win', 'number')}${field('custom.ptsDraw', 'Points for a draw', 'number')}${field('custom.stat', 'Scoring stat (e.g. goals)')}</div>` : ''}
    </details></div>
  <div class="card">${stepHead(2, 'Players and coaches', st ? `Names, birthdays and ${st}. Fill in ${st} to get a scorer pick. Each player is decoded only with his own name, dates and numbers, plus the match day.` : 'Names and birthdays.', (g.people || []).some(p => p.name))}
    ${people || '<div class="empty">No players yet.</div>'}<button data-add="people">+ Add player or coach</button></div>
  <div class="card">${stepHead(3, 'Records', 'Win-draw-loss records that change with this match. Needed for a projection.', (g.records || []).some(r => r.w !== '' || r.l !== ''))}
    ${recs || '<div class="empty">No records yet.</div>'}${quick}
    <details style="margin-top:14px"${['home', 'away'].some(sd => TEAM_DATES.some(k => g[sd][k])) ? ' open' : ''}><summary>Last results (dates)</summary>
      <p class="muted small">Counts from these dates feed the match result, like "3 weeks, 6 days since Chelsea's last win on the road". The season start date for each league is in Library, Seasons.</p>
      ${['home', 'away'].map(sd => { const o = esc(nm(sd === 'home' ? 'away' : 'home')), v = sd === 'home' ? 'at home' : 'on the road';
        return `<h3 style="margin:10px 0 6px">${esc(nm(sd))}</h3><div class="grid">${field(`${sd}.next.opp`, 'Next match: opponent', 'text', 'list="teamList"')}${field(`${sd}.next.date`, 'Next match: date', 'date')}${field(`${sd}.firstGame`, 'First game this season', 'date')}${field(`${sd}.lastWin`, 'Last win', 'date')}${field(`${sd}.lastLoss`, 'Last loss', 'date')}${c.draws ? field(`${sd}.lastDraw`, 'Last draw', 'date') : ''}${field(`${sd}.lastWinVenue`, `Last win ${v}`, 'date')}${field(`${sd}.lastLossVenue`, `Last loss ${v}`, 'date')}${c.draws ? field(`${sd}.lastDrawVenue`, `Last draw ${v}`, 'date') : ''}${field(`${sd}.lastWinVs`, `Last win vs ${o}`, 'date')}${field(`${sd}.lastLossVs`, `Last loss vs ${o}`, 'date')}${c.draws ? field(`${sd}.lastDrawVs`, `Last draw vs ${o}`, 'date') : ''}${field(`${sd}.lastWinVsVenue`, `Last win vs ${o} ${v}`, 'date')}${field(`${sd}.lastLossVsVenue`, `Last loss vs ${o} ${v}`, 'date')}</div>`; }).join('')}
    </details></div>
  <div class="card"><details><summary style="font-size:18px">Optional extras: key dates, phrases, numbers</summary>
    <h3 style="margin-top:12px">Key dates</h3><p class="muted small">Season start, last win vs this opponent, manager appointed, club founded.</p>
    ${list('keyDates', r => inp('label', 'What happened', 'text', r.label, 1) + inp('date', 'Date', 'date', r.date))}<button data-add="keyDates">+ Add date</button>
    <h3 style="margin-top:18px">Phrases for this match</h3><p class="muted small">Stadium, derby name, competition.</p>
    ${(g.phrases || []).map((p, i) => `<div class="item" data-list="phrases" data-i="${i}"><div class="row"><label class="wide">Phrase<input type="text" data-k="_" value="${esc(p)}"></label></div><div class="act"><span></span><button class="link" data-del="phrases" data-i="${i}">Remove</button></div></div>`).join('')}<button data-add="phrases">+ Add phrase</button>
    <h3 style="margin-top:18px">Other numbers</h3><p class="muted small">Matchweek, games in charge, a streak.</p>
    ${list('numbers', r => inp('label', 'Label', 'text', r.label, 1) + inp('value', 'Number', 'number', r.value))}<button data-add="numbers">+ Add number</button>
  </details></div></div></details>`;
}
document.addEventListener('toggle', e => { if (e.target.id === 'setEdit') { setOpen = e.target.open; $('strip').hidden = view !== 'setup' || !setOpen; } }, true);
function updateSteps() {
  const g = S.game, oks = { 1: ready() && g.date, 2: (g.people || []).some(p => p.name), 3: (g.records || []).some(r => r.w !== '' || r.l !== '') };
  document.querySelectorAll('[data-step]').forEach(el => { const n = el.dataset.step, ok = !!oks[n]; el.classList.toggle('ok', ok); el.textContent = ok ? '✓' : n; });
}
let runT = null;
const touch = () => { dirty = true; clearTimeout(runT); runT = setTimeout(() => { persist(); run(); persist(); if (typeof myKick === 'function') myKick(); }, 150); };
const num = t => t.value === '' ? '' : +t.value;
$('setupBody').addEventListener('input', e => {
  const t = e.target, g = S.game;
  if (t.dataset.path) {
    const ks = t.dataset.path.split('.'); let o = g; while (ks.length > 1) { o[ks[0]] = o[ks[0]] || {}; o = o[ks.shift()]; }
    o[ks[0]] = t.type === 'checkbox' ? t.checked : t.type === 'number' ? num(t) : t.value;
    if (/^(home|away)\.name$/.test(t.dataset.path)) {
      const side = t.dataset.path.split('.')[0], hit = (SPORTS[g.sport]?.teams || []).find(([n]) => n.toLowerCase() === t.value.trim().toLowerCase());
      if (hit) { g[side].aliases = hit[1]; g[side].city = hit[2] || ''; for (const [k, v] of [['aliases', hit[1]], ['city', hit[2] || '']]) { const a = document.querySelector(`[data-path="${side}.${k}"]`); if (a) a.value = v; } if (addCoach(side)) { toast(`Added ${g.people[g.people.length - 1].name} as coach`); } }
    }
    return touch();
  }
  const row = t.closest('[data-list]');
  if (row && t.dataset.k) { const L = g[row.dataset.list], i = +row.dataset.i, k = t.dataset.k, v = t.type === 'number' ? num(t) : t.value; if (k === '_') L[i] = v; else L[i][k] = v; touch(); }
});
$('setupBody').addEventListener('change', e => {
  const t = e.target, p = t.dataset.path;
  if (p === 'sport' && (SECTIONS[t.value] || isFootball(t.value)) && (SECTIONS[S.game.sport] || isFootball(S.game.sport))) { switchSport(t.value, true); return; }
  if (p === 'sport') { S.game.sport = t.value; const sp = SPORTS[t.value]; if (sp.tz != null) { S.game.tz = sp.tz; S.game.time = sp.time; } renderSetup(); touch(); }
  else if (p === 'custom.draws' || p === 'custom.stat' || p === 'custom.ptsWin') renderSetup();
  else if (t.dataset.k === 'side' && t.closest('[data-list="people"]')) { const open = [...document.querySelectorAll('#setupBody details[open]')].length; renderSetup(); }
  else if (/^(home|away)\.name$/.test(p || '')) { const a = document.activeElement?.dataset?.path; renderSetup(); if (a) document.querySelector(`[data-path="${a}"]`)?.focus(); }
});
$('setupBody').addEventListener('click', e => {
  { const fb = e.target.closest('[data-fill]'); if (fb) { askFill(+fb.dataset.fill, fb); return; } }
  const a = e.target.closest('[data-add]'), d = e.target.closest('[data-del]'), q = e.target.closest('[data-quick]'), act = e.target.closest('[data-act]');
  if (a || q) {
    const k = a ? a.dataset.add : 'records'; S.game[k] = S.game[k] || [];
    const item = BLANKS[k](); if (q) { item.side = q.dataset.quick; item.who = nm(q.dataset.quick); item.split = 'season'; }
    S.game[k].push(item); renderSetup(); touch();
    const rows = document.querySelectorAll(`[data-list="${k}"]`); const last = rows[rows.length - 1];
    if (last) { last.closest('details')?.setAttribute('open', ''); if (!motionOff()) last.classList.add('rise'); last.querySelector(q ? '[data-k="w"]' : 'input')?.focus(); }
  }
  if (d) { S.game[d.dataset.del].splice(+d.dataset.i, 1); const open = d.closest('.card details')?.open; renderSetup(); if (open) document.querySelector('#setupBody .card:last-child details')?.setAttribute('open', ''); touch(); }
  if (act?.dataset.act === 'upload') { $('fileIn').click(); return; }
  if (act?.dataset.act === 'paste') { const v = $('pasteIn').value.trim(); if (v) routeText(v); return; }
  if (act?.dataset.act === 'new') { S.game = blank(S.game.sport); whyTab = null; setOpen = true; renderSetup(); touch(); toast('Blank match ready'); }
});
;
/* js/app/prediction.js */
/* ---------- prediction ---------- */
function emptyMatch(title, text) { return `<div class="card"><div class="empty-state"><h2>${title}</h2><p class="muted">${text}</p><div style="display:flex;gap:8px;flex-wrap:wrap"><button class="pri" data-act="upload">Load a match file</button><a href="#setup" tabindex="-1"><button>Open Setup</button></a></div></div></div>`; }
// result orbit: one arc per result, sized by its share; tap an arc to open it on the connection map
function orbit() {
  const r = 84, C = 2 * Math.PI * r, gap = 4; let acc = 0;
  const arcs = R.outs.map((o, i) => { const x = R.outcomes[o], len = Math.max(0, x.proj * C - gap), a = `<g class="arc${whyTab === o ? ' on' : ''}" data-why="${o}" tabindex="0" role="button" style="--i:${i}" aria-label="${esc(x.label)}: ${pc(x.proj)}"><circle cx="100" cy="100" r="${r}" fill="none" stroke="${OC[o]}" stroke-width="16" stroke-linecap="butt" stroke-dasharray="${len.toFixed(1)} ${C.toFixed(1)}" stroke-dashoffset="${(-acc).toFixed(1)}" transform="rotate(-90 100 100)"/></g>`; acc += x.proj * C; return a; }).join('');
  const top = R.outcomes[R.ranked[0]];
  return `<div class="orbit${arcPicked ? ' picked' : ''}"><svg viewBox="0 0 200 200" aria-hidden="false" role="group" aria-label="Result shares"><g class="rings"><circle cx="100" cy="100" r="62"/><circle cx="100" cy="100" r="98" stroke-dasharray="2 6"/></g>${arcs}</svg>
    <div class="core"><b class="num" style="color:${OC[R.ranked[0]]}">${pc(top.proj)}</b><span>${esc(top.label)}</span><em>beats ${pc(top.pct)}</em></div></div>`;
}
function dotPlot() {
  return `<div class="dplot" role="img" aria-label="How each result beats random number sets: ${R.outs.map(o => `${esc(R.outcomes[o].label)} ${pc(R.outcomes[o].pct)}`).join(', ')}">
    <div class="dlbl">How each result beats random <span class="muted">(50% = chance)</span></div>
    <div class="dtrack"><span class="dmid"></span>${R.outs.map((o, i) => `<span class="ddot" style="left:${(R.outcomes[o].pct * 100).toFixed(1)}%;--c:${OC[o]};--i:${i}" title="${esc(R.outcomes[o].label)}: beats ${pc(R.outcomes[o].pct)}"></span>`).join('')}</div>
    <div class="dscale"><span>0%</span><span>50%</span><span>100%</span></div>
    <ul class="dleg">${R.outs.map(o => `<li><i style="--c:${OC[o]}"></i>${esc(R.outcomes[o].label)} <b class="num">${pc(R.outcomes[o].pct)}</b></li>`).join('')}</ul></div>`;
}
let arcPicked = false;
;
/* js/app/chain.js */
/* ---------- the chain: what each result today sets up for each team's next match (shown only, never scored) ---------- */
let CHAIN = { key: '', data: null, busy: false };
const H2H = /\bvs\b|all-time|h2h|head/i;
/* "No clear read": display only, never changes the pick. Shown when the raw strength favours a
   different result than the decode's share does, or when even the strongest result is weak (z under 1). */
function noClearRead(RR = R) {
  if (!RR || RR.error || !RR.outs || !RR.ranked?.length) return null;
  const O = RR.outcomes, top = RR.ranked[0], byC = [...RR.outs].sort((a, b) => O[b].C - O[a].C);
  if (!O[top].entries?.length) return null;
  const why = [];
  if (!RR.saved && byC[0] !== top && O[byC[0]].C > O[byC[1]].C) why.push(`raw strength favours ${O[byC[0]].label}`);
  if (O[top].z < 1) why.push('even the strongest result is weak');
  return why.length ? why.join('; ') : null;
}
function bumpRec(r, res, c) { // res: W, D or L for this record's team
  const x = { ...r }, num = v => v !== '' && v != null && Number.isFinite(+v);
  if (res === 'W' && num(x.w)) x.w = +x.w + 1; if (res === 'D' && num(x.d)) x.d = +x.d + 1; if (res === 'L' && num(x.l)) x.l = +x.l + 1;
  if (num(x.pts)) x.pts = +x.pts + (res === 'W' ? c.ptsWin || 0 : res === 'D' ? c.ptsDraw || 0 : 0);
  return x;
}
const resFor = (o, side) => o === 'draw' ? 'D' : o === side ? 'W' : 'L';
const findGame = (date, a, b) => allPresets().find(p => p.game?.date === date && [p.game.home?.name, p.game.away?.name].includes(a) && (!b || [p.game.home?.name, p.game.away?.name].includes(b)));
// one team's chain: each result today -> that team's next match, decoded in full. pre = the next match's game if known; oppToday = the opponent's own game today if known
function chainSide(g, R0, sd, st, c, pre, oppToday) {
  const me = g[sd], nx = me.next, venue = nx.venue === 'away' ? 'away' : 'home', oppSide = venue === 'home' ? 'away' : 'home';
  let oppRecs = [], oppNote = '';
  if (oppToday) { const os = oppToday.home.name === nx.opp ? 'home' : 'away', OR = GE.analyze(oppToday, st);
    if (!OR.error && OR.outs) { const oo = OR.lean || OR.ranked[0];
      oppRecs = (oppToday.records || []).filter(r => r.side === os && !H2H.test(r.split || '')).map(r => ({ ...bumpRec(r, resFor(oo, os), c), side: oppSide }));
      oppNote = `${nx.opp} ${oo === 'draw' ? 'draw' : resFor(oo, os) === 'W' ? 'win' : 'lose'} today (their pick)`; } }
  const t = SPORTS[g.sport]?.teams?.find(([n]) => n.toLowerCase() === nx.opp.toLowerCase());
  const base = pre ? clone(pre) : { ...clone(blank(g.sport)), date: nx.date, time: g.time, tz: g.tz, [venue]: { name: me.name, aliases: me.aliases, city: me.city, firstGame: me.firstGame }, [oppSide]: { name: nx.opp, aliases: t?.[1] || '', city: t?.[2] || '' }, records: [], people: [] };
  const rows = [];
  for (const o of R0.outs) {
    const ng = clone(base), mine = (g.records || []).filter(r => r.side === sd && !H2H.test(r.split || '')).map(r => ({ ...bumpRec(r, resFor(o, sd), c), side: venue }));
    ng.records = [...mine, ...(oppRecs.length ? oppRecs : pre ? (ng.records || []).filter(r => r.side === oppSide) : [])];
    if (!pre) ng.people = (g.people || []).filter(p => p.role === 'coach' && p.side === sd).map(p => ({ ...p, side: venue }));
    const NR = GE.analyze(ng, st); if (NR.error || !NR.outs) continue;
    const top = NR.ranked[0];
    rows.push({ o, top, lean: NR.lean, topLabel: NR.outcomes[top].label, z: NR.outcomes[top].z, pct: NR.outcomes[top].pct });
  }
  return { sd, me: me.name, nx, venue, rows, oppNote, pre: !!pre };
}
// the result today that sets up the clearest next matches (sum of each next match's strongest pull)
function chainVerdict(R0, out) {
  const score = o => out.reduce((a, x) => a + Math.max(0, x.rows.find(r => r.o === o)?.z || 0), 0);
  const best = R0.outs.slice().sort((a, b) => score(b) - score(a))[0], pick = R0.lean || R0.ranked[0];
  return { out, best, pick, agree: best === pick };
}
async function chainCompute() {
  const g = S.game, c = cfg(), sides = ['home', 'away'].filter(sd => g[sd]?.next?.date && g[sd].next.opp && g[sd].next.date > g.date);
  const key = JSON.stringify([g.date, g.home, g.away, g.records, g.people.filter(p => p.role === 'coach'), allPresets().length, R?.lean, R?.ranked?.[0]]);
  if (!sides.length || !R || R.error) { CHAIN = { key, data: null, busy: false }; return; }
  if (CHAIN.key === key && (CHAIN.data || CHAIN.busy)) return;
  CHAIN = { key, data: null, busy: true };
  const st = { ...engineSettings(), trials: 100 }, out = [];
  for (const sd of sides) { await new Promise(r => setTimeout(r, 0)); const nx = g[sd].next; out.push(chainSide(g, R, sd, st, c, findGame(nx.date, g[sd].name, nx.opp)?.game || null, findGame(g.date, nx.opp)?.game || null)); }
  if (CHAIN.key !== key) return;
  CHAIN = { key, busy: false, data: chainVerdict(R, out) };
  renderChain();
}
function renderChain() {
  const box = $('chainBox'), note = $('chainNote'), d = CHAIN.data;
  if (note) { note.hidden = !d; if (d) { note.className = 'chainnote ' + (d.agree ? 'yes' : 'no'); note.innerHTML = d.agree ? `<b>The next match backs today's pick</b> (${esc(R.outcomes[d.pick].label)})` : `<b>The next match points to ${esc(R.outcomes[d.best].label)}</b> instead`; } }
  if (!box) return;
  if (CHAIN.busy) { box.innerHTML = '<div class="chain-wait"><span class="spin" aria-hidden="true"></span>Decoding the next matches…</div>'; return; }
  if (!d) { box.innerHTML = `<div class="empty-state"><h2>No next match yet</h2><a href="#setup" tabindex="-1"><button>Add next matches in Setup, step 3</button></a></div>`; return; }
  box.innerHTML = `<div class="chain-verdict ${d.agree ? 'yes' : 'no'}"><span class="cv-l">Next match check</span><b>${d.agree ? `Backs today's pick: ${esc(R.outcomes[d.pick].label)}` : `Points to ${esc(R.outcomes[d.best].label)}, not ${esc(R.outcomes[d.pick].label)}`}</b></div>
    <div class="chain-grid">${d.out.map(x => `<section class="chain-team"><header><span class="ct-from">${esc(x.me)}</span><span class="ct-arrow" aria-hidden="true">→</span><span class="ct-to">${x.venue === 'home' ? 'vs' : 'at'} ${esc(x.nx.opp)}</span><span class="ct-date num">${esc(GE.fmt(GE.pd(x.nx.date)))}</span></header>
      ${x.oppNote ? `<div class="ct-note">${esc(x.oppNote)}</div>` : ''}
      ${x.rows.map((r, i) => `<div class="ct-row${r.o === d.best ? ' best' : ''}" style="--i:${i}"><span class="ct-today" style="--c:${OC[r.o]}">${esc(R.outcomes[r.o].label)} today</span><span class="ct-next"><b style="color:${r.top === x.venue ? OC[x.sd] : r.top === 'draw' ? OC.draw : 'var(--ink-2)'}">${r.lean ? esc(r.topLabel) : 'No clear lean'}</b><span class="muted small">${r.lean ? '' : `${esc(r.topLabel)} strongest · `}beats ${pc(r.pct)}</span></span><span class="ct-bar"><span class="meter"><span data-w="${(r.pct * 100).toFixed(1)}"></span></span></span></div>`).join('')}</section>`).join('')}</div>`;
  animateIn(box);
}
function renderPrediction() {
  const body = $('predBody'), c = cfg();
  if (!ready()) { body.innerHTML = emptyMatch('No match loaded', 'Load a match file I prepared, or pick two teams in Setup. The decode appears here.'); return; }
  if (!R || R.error) { body.innerHTML = `<div class="card"><div class="empty-state"><h2>This match can't be decoded yet</h2><p class="muted">${esc(R?.error || 'Check the date and teams in Setup.')}</p><a href="#setup" tabindex="-1"><button class="pri">Open Setup</button></a></div></div>`; return; }
  const hasRec = R.outcomes[R.outs[0]].entries.length, top = R.outcomes[R.ranked[0]], g = S.game;
  const chips = [R.weekday + (R.ruler ? `, ruled by ${R.ruler}` : ''), `Day ${R.doy} of the year`].map(x => `<span class="chip">${esc(x)}</span>`).join('');
  const [tw] = sword(top.z);
  const tested = SEAS.filter(s => s.report), tk = tested.reduce((x, s) => x + s.report.lean.k, 0), tn = tested.reduce((x, s) => x + s.report.lean.n, 0), tm = tested.reduce((x, s) => x + s.report.lean.mu, 0);
  const honest = `<p class="honest">${tn ? `Past seasons: leans right ${pc(tk / tn)}, guessing ${pc(tm / tn)}.` : 'For fun: strength is not a win chance.'}</p>`;
  const twins = (() => { const by = new Map(); for (const b of R.base) if (b.ck && b.ph) { const k = b.ph + '|' + b.n; if (!by.has(k)) by.set(k, { ph: b.ph, n: b.n, cks: new Set(), cat: b.cat }); by.get(k).cks.add(b.ck); }
    return [...by.values()].filter(x => x.cks.size > 1 && x.n > 9).sort((x, y) => y.cks.size - x.cks.size || x.n - y.n); })();
  if (!whyTab || !R.outs.includes(whyTab)) whyTab = R.lean || R.ranked[0];
  const readout = !hasRec
    ? `<div class="lbl">Strongest connection</div><h2>Add records first</h2><p class="small muted">The decode needs records (wins, draws, losses) to turn each result into numbers. Add them in Setup, step 3.</p><div class="acts"><a href="#setup" tabindex="-1"><button class="pri">Open Setup</button></a></div>`
    : `<div class="lbl">Strongest connection</div><h2>${R.lean ? `<em>${esc(top.label)}</em>` : 'Pass'}</h2>

       ${honest}
       `;
  const fRow = f => `<div class="find"><span class="num">${nb(f.n)}</span><div><div class="o" style="color:${OC[f.o]}">${f.chain ? '<span class="tag ch">chain</span>' : ''}${f.link ? '<span class="tag jt">link</span>' : ''}${f.jersey ? '<span class="tag jt">jersey</span>' : ''}${f.own ? '<span class="tag jt">own team</span>' : ''}${esc(R.outcomes[f.o].label)}</div><div class="t">${esc(f.text)}</div></div></div>`;
  const ahead = [], seenA = new Set(); for (const o of R.outs) for (const m of R.outcomes[o].matches) for (const h of m.sc.hits) if (h.cat === 'ahead' && h.hop === 0) { const t = `${cap(h.t)} → ${m.e.t}`; if (!seenA.has(t)) { seenA.add(t); ahead.push({ o, n: m.e.n, text: t }); } }
  const why = R.findings.filter((f, i, a) => a.findIndex(x => x.n === f.n && x.o === f.o) === i);
  const sp = R.scorerPick, more = (title, n, inner) => `<details class="more"><summary>${title}</summary><div class="more-in">${inner}</div></details>`;
  const bars = hasRec ? `<div class="rbars" role="group" aria-label="Result shares">${R.outs.map(o => { const x = R.outcomes[o]; return `<button class="rbar${R.lean === o ? ' pick' : ''}" style="--c:${OC[o]}" data-why="${o}" aria-pressed="${whyTab === o}"><span class="nm">${esc(x.label)}</span><span class="pct" data-count="${x.proj.toFixed(4)}" data-ck="oc-${o}">${pc(x.proj)}</span><span class="meter"><span data-w="${(x.proj * 100).toFixed(1)}" data-wk="oc-${o}"></span></span></button>`; }).join('')}</div>
    <dl class="sumrow">${R.scorePick ? `<div><dt>Score</dt><dd class="num">${esc(R.scorePick.label)}</dd></div>` : ''}${c.stat ? `<div><dt>${scorerWord()}</dt><dd>${sp ? `<a href="#players">${esc(sp.name)}</a>` : '<span class="muted">none clear</span>'}</dd></div>` : ''}</dl>` : '';
  const lead = R.lean ? R.outcomes[R.lean] : null;
  const hasNext = ['home', 'away'].some(sd => g[sd]?.next?.date && g[sd].next.opp);
  const checks = hasRec ? dxChecks(R) : [];
  body.innerHTML = `<section class="hero2 dx">
    ${dxHeadHTML(R, g)}
    ${hasRec ? `<div class="dx-grid"><div class="dx-left">${dxVerdictHTML(R, c)}<div id="lineOdds">${lineHTML(gmPre(S.game)?.id, S.game)}</div>${typeof moneyHTML === 'function' ? moneyHTML() : ''}
      ${hasNext ? '<p id="chainNote" class="chainnote" hidden></p>' : ''}</div>
      <div class="dx-right">${dxPastHTML(R)}${dxScoreHTML(R, c)}</div></div>` : `<div class="dx-left">${readout}</div>`}
  </section>
    <section class="dash">${hasRec ? `${storyHTML(R)}
    <details class="more" id="ptAll"><summary>All links</summary><div class="more-in">${dxLinksHTML(R)}</div></details>` : ''}</section>
    ${hasRec ? signsHTML() : ''}
    ${hasRec ? patternsHTML() : ''}
    ${hasRec ? nfHTML() : ''}
    ${hasRec ? plotHTML() : ''}
    <section class="dash">${more('More', null, `<div class="dx-sky">${[R.weekday + (R.ruler ? `, ruled by ${R.ruler}` : ''), `Day ${R.doy} of the year`].map(x => `<span>${esc(x)}</span>`).join('')}</div>
    ${hasRec && hasNext ? more('Next match', null, '<div id="chainBox"></div>') : ''}
    ${checks.length ? more('Checks on this pick', checks.length, dxChecksHTML(checks)) : ''}
    ${hasRec && R.scoresAll?.length ? more('Score map', null, scoreMap()) : ''}
    ${more('Every list and number', null, `${why.length ? more('Key findings, as sentences', why.length, why.map(fRow).join('')) : ''}
    ${ahead.length ? more('Next-match numbers', ahead.length, ahead.map(fRow).join('')) : ''}
    ${twins.length ? more('Same value in two ciphers', twins.length, twins.slice(0, 8).map(x => `<div class="find"><span class="num">${nb(x.n)}</span><div><div class="o">${esc(x.ph)}</div><div class="t">${[...x.cks].map(k => esc(GE.CIPHERS[k]?.name || k)).join(' and ')}</div></div></div>`).join('')) : ''}
    ${more('Where words and dates meet', null, '<div id="xref"></div>')}
    ${more('Every number in this match', R.base.length, `<div class="scroll" style="max-height:560px;overflow:auto"><table><thead><tr><th class="n">Number</th><th>Source</th><th>Type</th></tr></thead><tbody>${R.base.slice().sort((a, b) => a.n - b.n).map(b => `<tr><td class="n">${nb(b.n)}</td><td>${esc(b.t)}</td><td>${esc(GE.CATS[b.cat])}</td></tr>`).join('')}</tbody></table></div>`)}`)}
    ${more('How the decode works', null, `<ol class="small" style="padding-left:20px;max-width:68ch">
      <li>Names, phrases and dates around the match become numbers (ciphers, date sums, day counts).</li>
      <li>Each result changes the records. Those new numbers are checked against everything decoded, including the next match.</li>
      <li>A number counts more when different kinds of source meet on it, or when it is the team's own name.</li>
      <li>Players never feed the result. They are decoded on their own in Players.</li>
      <li>Random numbers are tried 300 times. "Beats random" says how often the real links score higher.</li>
      <li>Shares compare the results. They are not win chances.</li></ol>`)}`)}</section>`;
  if (hasRec && hasNext) { renderChain(); setTimeout(chainCompute, 60); }
  renderXref();
  animateIn(body); stagger(body, '.find'); heroIn(body); watchHeadline();
}
// every decoded score as a heat grid: rows = home goals, columns = away goals, shade = how strongly it beats random
function scoreMap() {
  const all = R.scoresAll, hs = [...new Set(all.map(x => x.h))].sort((a, b) => a - b), as = [...new Set(all.map(x => x.a))].sort((a, b) => a - b), at = (h, a) => all.find(x => x.h === h && x.a === a);
  const step = p => Math.max(0, Math.min(4, Math.floor((p - 0.5) / 0.1)));
  const rank = new Map([...all].sort((x, y) => (x === R.scorePick) - (y === R.scorePick) || x.pct - y.pct).map((x, i) => [x, i])), stp = Math.min(22, 1000 / Math.max(1, all.length));
  const cell = (h, a) => { const x = at(h, a); if (!x) return '<div class="sc0" aria-hidden="true"></div>'; const s = step(x.pct), lab = `${h}-${a}: ${R.outcomes[x.o].label}, beats ${pc(x.pct)} of random sets`;
    return `<div class="scell s${s}${R.scorePick === x ? ' pick' : ''}" style="--i:${rank.get(x)};--st:${stp.toFixed(1)}ms" title="${esc(lab)}" role="img" aria-label="${esc(lab)}"><span class="num">${h}-${a}</span></div>`; };
  return `<div class="card"><div class="hd"><div><h2 class="sec-title">Score map</h2><div class="sub">Darker = stronger links. Outlined = score pick.</div></div></div>
    <div class="smap" style="--cols:${as.length}"><div class="sax"></div>${as.map(a => `<div class="sax num">${a}</div>`).join('')}
    ${hs.map(h => `<div class="sax num">${h}</div>${as.map(a => cell(h, a)).join('')}`).join('')}</div>
    <div class="slegend"><span class="muted small">${esc(nm('home'))} goals down, ${esc(nm('away'))} goals across</span><span class="ssteps"><span class="muted small">weaker</span>${[0, 1, 2, 3, 4].map(s => `<i class="s${s}"></i>`).join('')}<span class="muted small">stronger</span></span></div></div>`;
}
function renderXref() {
  const el = $('xref'); if (!el) return;
  el.innerHTML = R.xref.slice(0, 16).map(x => { const feeds = [...new Set(x.feeds.map(f => f.label))];
    return `<div class="xr"><div class="num">${nb(x.n)}</div><div>${x.srcs.slice(0, 5).map(s => `<span class="src" style="border-color:${s.owner === 'home' ? 'var(--home)' : s.owner === 'away' ? 'var(--away)' : 'var(--line)'}">${esc(short(s.key))}</span>`).join('')}${x.srcs.length > 5 ? `<span class="muted small"> +${x.srcs.length - 5}</span>` : ''}
      <div class="muted small">${feeds.length ? `Supports ${feeds.map(f => `<b>${esc(f)}</b>`).join(' and ')}` : 'Not one of the record numbers'}</div></div></div>`; }).join('') || '<p class="muted">None yet.</p>';
}
$('predBody').addEventListener('click', e => {
  const w = e.target.closest('[data-why]');
  if (w) { whyTab = w.dataset.why; document.querySelectorAll('.oc,.rbar,.rrow,.dx-seg').forEach(b => b.setAttribute('aria-pressed', b.dataset.why === whyTab)); document.querySelectorAll('.orbit .arc').forEach(a => a.classList.toggle('on', a.dataset.why === whyTab)); arcPicked = true; document.querySelector('.orbit')?.classList.add('picked'); ptGo('story', whyTab); if (w.classList.contains('oc') || w.classList.contains('rbar') || w.classList.contains('rrow') || w.classList.contains('dx-seg') || w.classList.contains('link')) $('whyCard')?.scrollIntoView?.({ behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth', block: 'start' }); return; }
  if (e.target.closest?.('#fxBtn')) { playAnalyzing(); return; }
  if (e.target.id === 'saveBtn') savePick();
  if (e.target.closest?.('#copyBtn')) copyWriteup();
});
;
/* js/app/scorer-odds.js */
/* ---------- win odds on the match pages and anytime goalscorer odds on the Players page (DraftKings via ESPN); the decode reads only the win odds saved with the official pick (pickOdds, run.js) ----------
   data/scorer-odds.json is written every 30 minutes by tools/scorer_odds.py (the add-games job) */
let SCORER_ODDS = null;
async function oddsLoad() {
  try { const r = await fetch('data/scorer-odds.json?t=' + Math.floor(Date.now() / 6e5), { cache: 'no-cache' }); if (r.ok) SCORER_ODDS = await r.json(); } catch (e) {}
  if (view === 'players') renderPlayers(); if (view === 'today') dkPaint();
  const el = document.getElementById('lineOdds'); if (el) el.innerHTML = lineHTML(gmPre(S.game)?.id, S.game);
}
const oddsGame = () => SCORER_ODDS?.games[gmPre(S.game)?.id];
const oddsOf = name => oddsGame()?.[name]?.toFixed(2) || '';
// "Odds: Nashville Predators 2.05, Florida Panthers 1.80" for one match, or nothing
const lineHTML = (id, g) => { const o = SCORER_ODDS?.lines?.[id]; return o ? `<p class="dk-draw">Odds: ${['home', 'draw', 'away'].filter(k => o[k]).map(k => `${k === 'draw' ? 'draw' : esc(g[k].name)} <b class="num">${o[k].toFixed(2)}</b>`).join(', ')}</p>` : ''; };
BOOT.push(oddsLoad);
setInterval(() => { if (!document.hidden) oddsLoad(); }, 10 * 60 * 1000);
;
/* js/app/player-links.js */
/* ---------- a player's links in plain words: { n, a: what it is, b: what it fits }, strongest kind first ---------- */
function playerLinks(p, spans = t => t) {
  const sur = p.name.split(' ').slice(1).join(' ') || p.name, out = [], seen = new Set();
  const cap = t => t.charAt(0).toUpperCase() + t.slice(1);
  const say = t => cap(spans(String(t || '')).split(p.name).join(sur).replace(/s's\b/g, "s'").trim()
    .replace(/"([^"]+)" = (\d+) \([^()]*\)/g, '“$1” = $2').replace(/^(?:\d+ )?date numerology:?(?: \d+)? \(?(.*?)\)?$/, (_, x) => `the date: ${x}`)
    .replace(/date numerology (\d+)$/, 'the date ($1)').replace(' → ', ' = ')
    .replace(/anniversary of (.+?) (?:awarded|founded)$/, 'anniversary of the $1 franchise'));
  const goal = t => cap(spans(t).replace(`${p.name} `, '').replace(/^can (?:score|reach) /, ''));
  const mine = t => t.startsWith('"') ? say(t) : goal(t), weak = t => /date numerology|of the month|left in the year|day of (the )?year|the match day|was born after|"(\w+day|Mercury|Venus|Mars|Jupiter|Saturn)"/.test(t);
  // a translated first name (Miguel for Michael) comes after his real one
  const real = p.name.split(' ')[0], tr = new Set((p.forms || []).filter(f => f.form === 'trans' && !f.t.startsWith(real)).map(f => f.t));
  const add = (r, n, a, b, src) => { const k = n + '|' + spans(src).replace(/ (at home|away|on the road)$/, ''); if (/ pick in his draft/.test(a) || seen.has(k)) return; seen.add(k); out.push({ r: weak(src) ? 6 : tr.has(/“(.+?)”/.exec(a)?.[1]) ? 5.5 : r, n, a, b, src }); };
  if (p.jersey) for (const w of p.jersey.why) add(/matchup/.test(w) ? 0 : 2, p.jersey.jersey, `He wears #${p.jersey.jersey}`, say(w.replace(/^#\d+ (?:= |matches )/, '')), w);
  for (const x of p.dayName) add(/matchup/.test(x.day) ? 0 : x.rank <= 0 ? 3 : 6, x.n, `“${x.reads[0].t}” = ${x.reads[0].v}${x.how ? `, or ${x.n} without zeros` : ''}`, say(x.day), x.day);
  for (const m of p.matches) for (const h of m.sc.hits) if (h.hop < 2 && h.t !== m.e.t) add(h.cat === 'meet' ? 0 : ['lib', 'num', 'doy'].includes(h.cat) ? 6 : h.hop ? 5 : 1, m.e.n, goal(m.e.t), say(h.t) + (h.hop ? `, and ${h.chain[0]}` : ''), h.t);
  for (const x of p.levels.list) if (x.level !== 'bronze') add(x.level === 'gold' ? 4 : 5, x.n, mine(x.mine), say(x.src) + (x.via ? `, and ${x.via}` : ''), x.src);
  out.sort((a, b) => a.r - b.r);
  // up front: at most four, one per number and one per source; date sums and theme phrases only when little else fits
  const top = [], ns = new Set(), ss = new Set();
  for (const l of out) if (top.length < (l.r < 6 ? 4 : 2) && !ns.has(l.n) && !ss.has(l.src)) { top.push(l); ns.add(l.n); ss.add(l.src); }
  return { top, more: out.filter(l => !top.includes(l)).slice(0, 8) };
}
;
/* js/app/same-number.js */
/* ---------- the same number again and again (NHL player page, display only) ----------
   One number that a player can reach tonight with a goal or a point, that is also an exact day count or the matchup number,
   and that comes back at least once more: his shirt, a game number, his name, a team name. Nothing here changes a ranking.
   sameNumbers(game, player, engine, season start) -> [{ n, items: [text] }], the number that comes back most first */
function playerReach(g, p) { // what he can reach tonight: [number, text, kind]
  const t = p.tot, has = v => v !== '' && v != null, me = g[p.side].name, nick = nickOf(g[p.side]), opp = nickOf(g[p.side === 'home' ? 'away' : 'home']), at = p.side === 'home' ? 'home' : 'road', L = [];
  const add = (v, f, kind) => { if (has(v)) L.push([+v + 1, f(ordTh(+v + 1)), kind]); }, moved = t && t.gpT < +p.cg; // his team's numbers only when he has played for another one
  add(p.gs, n => `${n} goal this season`, 'goal'); add(p.ga, n => `${n} career goal`, 'goal'); if (moved) add(t.gT, n => `${n} goal for the ${nick}`, 'goal');
  add(p.gaHR, n => `${n} career ${at} goal`, 'goal'); add(p.gaVs, n => `${n} career goal vs the ${opp}`, 'goal');
  if (t) { add(t.pts, n => `${n} point this season`, 'point'); add(t.ptsC, n => `${n} career point`, 'point'); if (moved) add(t.ptsT, n => `${n} point for the ${nick}`, 'point'); }
  add(p.gp, n => `${n} game this season`, 'game'); add(p.cg, n => `${n} career game`, 'game'); if (moved) add(t.gpT, n => `${n} game for the ${nick}`, 'game');
  return L;
}
const ordTh = n => n + (n % 100 > 10 && n % 100 < 14 ? 'th' : ['th', 'st', 'nd', 'rd'][n % 10] || 'th');
const nickOf = t => String(t.aliases || '').split(',')[0].trim() || t.name;
function playerDays(g, p, start) { // exact day counts to the match, and the matchup number
  const D = s => Date.parse(s + 'T00:00Z') / 864e5, day = D(g.date), L = [], add = (n, t) => { if (Number.isInteger(n) && n > 0) L.push([n, t, 'day']); };
  const since = (d, t) => { if (d) add(day - D(d), `${(day - D(d)).toLocaleString('en-US')} days since ${t}`); };
  since(start, 'the season started'); if (g.seasonEnd) add(D(g.seasonEnd) - day, `${D(g.seasonEnd) - day} days before the season ends`);
  since(p.lastGoal, 'his last goal'); since(p.careerDebut, 'his NHL debut'); since(p.careerFirstGoal, 'his first NHL goal');
  if (/^\d{4}-/.test(p.born || '')) {
    const y = +g.date.slice(0, 4), b = [y - 1, y, y + 1].map(k => D(k + p.born.slice(4))).filter(Number.isFinite), last = b.filter(x => x < day).pop(), next = b.find(x => x > day);
    if (last) add(day - last, `${day - last} days after his birthday`); if (next) add(next - day, `${next - day} days before his birthday`);
  }
  if (g.meet) { add(g.meet[0], `${ordTh(g.meet[0])} matchup of these teams`); }
  return L;
}
function sameNumbers(g, p, E, start) {
  if (g.sport !== 'nhl' || p.role !== 'player' || p.gaHR == null) return [];
  const opp = g[p.side === 'home' ? 'away' : 'home'], sur = E.nameForms(p.name).find(f => f.form === 'surname')?.t || p.name;
  const words = [['me', [p.name, sur]], ['team', [g[p.side].name, nickOf(g[p.side])]], ['opp', [opp.name, nickOf(opp)]], ['goal', ['Goal']]];
  const all = [...playerReach(g, p), ...playerDays(g, p, start)]; if (p.jersey) all.push([+p.jersey, `he wears #${p.jersey}`, 'shirt']);
  for (const [k, W] of words) for (const w of new Set(W)) for (const c of ['ord', 'red', 'rev', 'rred']) all.push([E.gem(w, c), `${w} = ${E.gem(w, c)}`, 'w-' + k]);
  const by = new Map();
  for (const [n, t, kind] of all) { if (n < 10) continue; const x = by.get(n) || by.set(n, { n, items: [], kinds: new Set() }).get(n); // small numbers match too easily
    if (kind !== 'day' && x.kinds.has(kind)) continue; /* his 21st point this season and for his team is one point, not two */ x.kinds.add(kind); if (!x.items.includes(t)) x.items.push(t); }
  return [...by.values()].filter(x => x.items.length > 2 && x.kinds.has('day') && (x.kinds.has('goal') || x.kinds.has('point'))).sort((a, b) => b.items.length - a.items.length || b.n - a.n).map(({ n, items }) => ({ n, items }));
}
;
/* js/app/players.js */
/* ---------- players: decoded separately from the match result ---------- */
let selPlayer = null, afterOpen = false;
document.addEventListener('toggle', e => { if (e.target.classList?.contains('after-d')) afterOpen = e.target.open; }, true);
function renderPlayers() {
  const body = $('playersBody'), c = cfg();
  if (!ready() || !R || R.error) { body.innerHTML = emptyMatch('No match loaded', 'Load a match file or pick two teams in Setup. Each player is then decoded on his own.'); return; }
  if (!c.stat) { body.innerHTML = `<div class="card"><div class="empty-state"><h2>No player decode for this sport</h2><p class="muted">This sport has no scoring stat set. Choose one in Setup to decode players.</p></div></div>`; return; }
  const ps = R.scorers;
  if (!ps.length) { body.innerHTML = `<div class="card"><div class="empty-state"><h2>No players yet</h2><p class="muted">Add players with their ${esc(c.stat)} in Setup, step 2. Each one is decoded with his own name, birthday, goal dates and jersey.</p><a href="#setup" tabindex="-1" onclick="setOpen=true;vDrawn.setup=null"><button class="pri">Add players in Setup</button></a></div></div>`; return; }
  if (selPlayer && !ps.some(p => p.name === selPlayer)) selPlayer = null;
  if (!selPlayer && $('pSheet')?.open) { $('pSheet').close(); document.documentElement.classList.remove('ps-lock'); }
  const sp = R.scorerPick, best = sp && playerLinks(sp, npDates).top[0], teaser = best ? `${best.a}: ${best.b.charAt(0).toLowerCase()}${best.b.slice(1)}` : '', shirt = p => g0(p.name)?.jersey, g0 = n => (S.game.people || []).find(x => x.name === n);
  // strength 0-100: records, name links and season goals ranked in this match (or share of random sets beaten, if the mix is off)
  const str = p => `<span class="pc-str"><i><u style="width:${Math.round(p.pct * 100)}%"></u></i><b class="num">${Math.round(p.pct * 100)}</b></span>`;
  const og = oddsGame();
  const card = p => { const open = p.name === selPlayer, j = shirt(p);
    return `<div class="pc${open ? ' open' : ''}${sp === p ? ' pick' : ''}" style="--c:var(--${sp === p ? 'pick' : 'side-1'})">
      <button class="pc-head" data-player="${esc(p.name)}" aria-haspopup="dialog">
        <span class="pc-sh num">${j !== '' && j != null ? esc(j) : '–'}</span>
        <span class="pc-main"><span class="pc-nm">${esc(p.name)}${sp === p ? '<em>Pick</em>' : p.solid ? '<em class="solid">Solid</em>' : p.form === false ? `<em class="cold">${p.gs > 0 ? `No recent ${one(c.stat)}` : `No ${one(c.stat)} this season`}</em>` : ''}</span></span>
        ${og ? `<span class="pc-odds num">${oddsOf(p.name) || '–'}</span>` : ''}${str(p)}<span class="pc-chev" aria-hidden="true"></span></button></div>`; };
  const mt = S.game.meet, mtl = mt && [`${GE.ord(mt[0])} matchup of these teams`, ...R.base.filter(b => b.cat === 'lib' && b.n === mt[0]).map(b => b.t)].join(' · ');
  const team = sd => { const tp = ps.filter(p => p.side === sd); return tp.length ? `<section class="pteam"><header><b>${esc(nm(sd))}</b>${og ? '<span class="pt-odds">Odds</span>' : ''}<span class="pt-str">Strength</span></header>${tp.sort((a, b) => b.pct - a.pct).slice(0, 5).map(card).join('')}${tp.length > 5 ? `<details class="more"><summary>All players</summary><div class="more-in">${tp.slice(5).map(card).join('')}</div></details>` : ''}</section>` : ''; };
  body.innerHTML = `${sp ? `<button class="pbanner" data-player="${esc(sp.name)}" style="--c:var(--pick)"><span class="pb-sh num">#${esc(shirt(sp) ?? '–')}</span><span class="pb-main"><span class="eyebrow">${scorerWord()} pick</span><span class="pb-nm">${esc(sp.name)}</span><span class="pb-top">${esc(teaser)}</span></span></button>` : `<div class="pbanner none"><span class="pb-main"><span class="eyebrow">${scorerWord()} pick</span><span class="pb-nm">No clear pick</span></span></div>`}
    ${mt ? `<p class="small muted" style="margin:12px 2px 0">${esc(mtl)}</p>` : ''}<div class="pcols">${team('home')}${team('away')}</div>
    ${og ? '<p class="small muted" style="margin:12px 2px 0">Odds: DraftKings, to score anytime. They play no part in the decode.</p>' : ''}
    <details class="more after-d"${afterOpen ? ' open' : ''}><summary>Add the final score</summary><div class="more-in" id="afterBox"></div></details>`;
  renderAfter(); if ($('pSheet')?.open) renderPlayerDetail(); animateIn(body); stagger(body, '.pc');
}
;
/* js/app/after-match.js */
/* ---------- after the match: what fitted the real score and scorers ---------- */
function renderAfter() {
  const el = $('afterBox'); if (!el || !R || R.error) return;
  const g = S.game, res = g.result || {}, names = [...new Set([...R.scorers.map(p => p.name), ...(g.people || []).filter(p => p.name && p.role === 'player').map(p => p.name)])];
  const sc = res.scorers || [], has2 = res.home !== '' && res.home != null && res.away !== '' && res.away != null;
  let out = '';
  if (has2 || sc.length) {
    const L = [];
    if (has2) {
      const h = +res.home, a = +res.away, o = h > a ? 'home' : h < a ? 'away' : R.outs.includes('draw') ? 'draw' : null;
      if (o && R.outcomes[o]) { const rk = R.ranked.indexOf(o) + 1; L.push(`<div><b>Result: ${esc(R.outcomes[o].label)}.</b> The app ranked it ${rk} of ${R.ranked.length}${R.lean ? ` (it leaned ${esc(R.outcomes[R.lean].label)})` : ' (no lean)'}. Its share was ${pc(R.outcomes[o].proj)}.</div>`); }
      const all = R.scoresAll || [], i = all.findIndex(x => x.h === h && x.a === a);
      L.push(i >= 0 ? `<div><b>Score ${h}-${a}:</b> ranked ${i + 1} of ${all.length} scores, beating ${pc(all[i].pct)} of random sets.${R.scorePick ? ` The score pick was ${esc(R.scorePick.label)}.` : ''}</div>` : `<div><b>Score ${h}-${a}:</b> outside the scores the app decodes.</div>`);
    }
    for (const n of sc) {
      const i = R.scorers.findIndex(x => x.name === n), p = R.scorers[i];
      if (!p) { L.push(`<div><b>${esc(n)}:</b> not decoded (add his ${esc(cfg().stat || 'goals')} in Setup).</div>`); continue; }
      const [w] = sword(p.z), hit = p.matches.map(m => m.e.t);
      L.push(`<div><b>${esc(n)}:</b> ranked ${i + 1} of ${R.scorers.length} players (${w}, ${p.mix ? `strength ${Math.round(p.pct * 100)}` : `beats ${pc(p.pct)}`}).${hit.length ? ` Numbers that came true and were connected: ${esc(hit.slice(0, 4).join('; '))}.` : ''}${p.findings[0] ? ` Top decode: ${esc(p.findings[0].text)}` : ''}</div>`);
    }
    out = `<div class="small" style="display:grid;gap:8px;margin-top:12px">${L.join('')}</div>`;
  }
  el.innerHTML = `
    <div class="grid"><label>${esc(nm('home'))}<input type="number" min="0" data-after="home" value="${esc(res.home ?? '')}"></label><label>${esc(nm('away'))}<input type="number" min="0" data-after="away" value="${esc(res.away ?? '')}"></label></div>
    <div class="checks" style="margin-top:10px">${names.map(n => `<label><input type="checkbox" data-scored="${esc(n)}"${sc.includes(n) ? ' checked' : ''}>${esc(n)}</label>`).join('')}</div>${out}`;
}
$('playersBody').addEventListener('change', e => {
  const t = e.target; if (!t.dataset.after && !t.dataset.scored) return;
  const g = S.game, r = g.result = { home: '', away: '', scorers: [], ...(g.result || {}) };
  if (t.dataset.after) r[t.dataset.after] = t.value === '' ? '' : +t.value;
  else r.scorers = t.checked ? [...new Set([...r.scorers, t.dataset.scored])] : r.scorers.filter(x => x !== t.dataset.scored);
  const pk = S.picks.find(p => p.date === g.date && p.home === nm('home') && p.away === nm('away'));
  if (pk && r.home !== '' && r.away !== '') { const h = +r.home, a = +r.away; pk.result = h > a ? 'home' : h < a ? 'away' : pk.outs.includes('draw') ? 'draw' : null; pk.finalScore = `${h}-${a}`; if (pk.scorer) pk.scored = r.scorers.includes(pk.scorer); persist(true); }
  else persist();
  renderAfter();
});
;
/* js/app/ask-claude.js */
/* ---------- ask Claude (needs the sample permission; hidden when not available) ---------- */
let SAMPLE = null; const askReady = (async () => { try { SAMPLE = window.claude?.use ? await window.claude.use('sample') : null; } catch (e) { SAMPLE = null; } document.body.classList.toggle('can-ask', !!SAMPLE); })();
const askErr = e => e?.code === 'not_granted' ? 'Claude is switched off for this page (Permissions menu).' : e?.code === 'rate_limited' ? 'Too many requests. Try again in a minute.' : 'Claude did not answer. Try again.';
async function askFill(i, btn) {
  const g = S.game, p = g.people?.[i]; if (!p?.name || !SAMPLE) return toast(p?.name ? 'Ask Claude is not available here' : 'Type the name first');
  const st = cfg().stat || 'goals', club = nm(p.side === 'away' ? 'away' : 'home');
  const prompt = `Give facts about the ${SPORTS[g.sport]?.label || ''} player or coach "${p.name}" of ${club}, as they stood just BEFORE ${g.date}. Reply with JSON only, these keys, null when you are not sure (never guess):
{"role":"player|coach","born":"YYYY-MM-DD","jersey":number,"signed":"YYYY-MM-DD date he joined ${club}","debut":"YYYY-MM-DD first competitive game for ${club}","firstGoal":"YYYY-MM-DD first ${st} for ${club}","gpClub":number games for ${club} all competitions,"gsClub":number ${st} for ${club} all competitions,"gs":number league ${st} this season,"ga":number career ${st} all clubs,"gp":number career games,"lastGoal":"YYYY-MM-DD his last ${st}","aliases":"nicknames, comma separated"}`;
  btn.disabled = true; const old = btn.textContent; btn.textContent = 'Asking Claude…';
  try {
    const r = await SAMPLE.json(prompt, { modelTier: 'complex' }), filled = [];
    const okDate = v => /^\d{4}-\d{2}-\d{2}$/.test(String(v || '')) && String(v) < g.date;
    for (const k of ['born', 'signed', 'debut', 'firstGoal', 'lastGoal']) if ((p[k] === '' || p[k] == null) && okDate(r?.[k])) { p[k] = r[k]; filled.push(k); }
    for (const k of ['jersey', 'gpClub', 'gsClub', 'gs', 'ga', 'gp']) if ((p[k] === '' || p[k] == null) && Number.isFinite(+r?.[k]) && r[k] !== null && r[k] !== '') { p[k] = Math.max(0, Math.round(+r[k])); filled.push(k); }
    if (!p.aliases && typeof r?.aliases === 'string') { p.aliases = r.aliases.slice(0, 200); filled.push('aliases'); }
    if (!p.role && (r?.role === 'player' || r?.role === 'coach')) p.role = r.role;
    touch(); renderSetup(); toast(filled.length ? `Filled ${filled.length} fields from Claude's memory. Check them: recent stats can be out of date` : 'Claude was not sure of anything new');
  } catch (e) { toast(askErr(e)); } finally { btn.disabled = false; btn.textContent = old; }
}
// the player sheet: a centred panel over the page (a full-height sheet on phones); closing puts him back in the list
function pSheet() {
  let d = $('pSheet'); if (d) return d;
  d = document.createElement('dialog'); d.id = 'pSheet'; d.className = 'psheet'; d.setAttribute('aria-labelledby', 'psTitle');
  d.innerHTML = '<div class="ps-card" id="pDetail"></div>'; document.body.appendChild(d);
  d.addEventListener('cancel', e => { e.preventDefault(); if ($('drawer') && !$('drawer').hidden) return; closePlayer(); });
  d.addEventListener('click', e => { if (e.target === d || e.target.closest('[data-psclose]')) { closePlayer(); return; } });
  return d;
}
function openPlayer(name, from) {
  selPlayer = name; const d = pSheet(); renderPlayerDetail();
  const r = from?.getBoundingClientRect?.();
  if (r) { d.style.setProperty('--ox', `${r.left + r.width / 2 - innerWidth / 2}px`); d.style.setProperty('--oy', `${r.top + r.height / 2 - innerHeight / 2}px`); }
  d.classList.remove('closing'); if (!d.open) d.showModal(); document.documentElement.classList.add('ps-lock');
  d.querySelector('.ps-card').scrollTop = 0; d.querySelector('[data-psclose]')?.focus({ preventScroll: true });
}
function closePlayer() {
  const d = $('pSheet'); if (!d?.open || d.classList.contains('closing')) return; const name = selPlayer;
  const done = () => { const dr = $('drawer'); if (dr && dr.parentElement === d) { dr.classList.remove('on'); dr.hidden = true; document.body.appendChild(dr); }
    d.classList.remove('closing'); d.close(); document.documentElement.classList.remove('ps-lock'); selPlayer = null;
    const head = [...document.querySelectorAll('#playersBody [data-player]')].find(x => x.dataset.player === name && x.classList.contains('pc-head'));
    if (head) { head.focus({ preventScroll: true }); head.scrollIntoView?.({ behavior: 'auto', block: 'nearest' }); const pc = head.closest('.pc'); pc?.classList.remove('back'); void pc?.offsetWidth; pc?.classList.add('back'); } };
  if (motionOff() || reduceMotion()) { done(); return; }
  d.classList.add('closing'); setTimeout(done, 170);
}
function renderPlayerDetail() {
  const p = R.scorers.find(x => x.name === selPlayer), el = $('pDetail'); if (!p || !el) return;
  const who = (S.game.people || []).find(x => x.name === p.name) || {}, st = cfg().stat || 'goals', has = v => v !== '' && v != null, w1 = one(st);
  const fdate = d => { const x = new Date(d + 'T12:00:00Z'); return isNaN(x) ? d : x.toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' }); };
  const tot = who.tot, line = a => a.filter(Boolean).map(f => f.replace(/ /g, '\u00a0')).join(' · ');
  const facts = [line([has(who.gs) && `${who.gs} ${+who.gs === 1 ? w1 : st} this season`, has(who.ga) && `${who.ga} in his career`, tot && tot.gpT < who.cg && `${tot.gT} in ${tot.gpT} games for this team`, who.lastGoal && `last ${w1} ${fdate(who.lastGoal)}`]),
    line([tot && `${tot.pts} ${tot.pts === 1 ? 'point' : 'points'} this season`, tot && `${tot.ptsC} in his career`, who.born && `born ${fdate(who.born)}`, tot && S.game.seasonEnd && `season ends in ${(Date.parse(S.game.seasonEnd) - Date.parse(S.game.date)) / 864e5} days`])].filter(Boolean);
  const tag = R.scorerPick === p ? `<em class="ps-tag">${scorerWord()} pick</em>` : '', rank = [...R.scorers].sort((a, b) => b.pct - a.pct).indexOf(p) + 1;
  const odds = oddsOf(p.name);
  const same = sameNumbers(S.game, who, GE, LEAGUES.nhl.start).slice(0, 3);
  const { top, more } = playerLinks(p, npDates), row = l => `<li><span class="num">${nb(l.n)}</span><div><b>${esc(l.a)}</b><p>${esc(l.b)}</p></div></li>`;
  el.style.setProperty('--c', R.scorerPick === p ? 'var(--pick)' : 'var(--ink)');
  el.innerHTML = `<header class="ps-head">
      <span class="ps-sh num">${has(who.jersey) ? esc(who.jersey) : '–'}</span>
      <div class="ps-who"><h2 id="psTitle">${esc(p.name)}</h2><p>${esc(nm(p.side))}${tag}</p></div>
      <button class="ps-x" data-psclose aria-label="Close"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg></button>
    </header>
    <div class="ps-str"><p><span>Strength</span><b class="num">${Math.round(p.pct * 100)}</b><span>· ${GE.ord(rank)} of ${R.scorers.length} players</span></p><i><u style="width:${Math.round(p.pct * 100)}%"></u></i>${odds ? `<p class="ps-odds"><span>Odds to score anytime</span><b class="num">${odds}</b><span>· DraftKings</span></p>` : ''}${facts.length ? `<p class="ps-facts">${facts.map(f => esc(cap(f))).join('<br>')}</p>` : ''}</div>
    ${same.length ? `<section class="ps-same"><h3>Same number</h3><ul class="ps-links">${same.map(x => `<li><span class="num">${nb(x.n)}</span><p>${x.items.map(t => esc(cap(t))).join('<br>')}</p></li>`).join('')}</ul></section>` : ''}
    ${top.length ? `<section><h3>Why he could score</h3><ul class="ps-links">${top.map(row).join('')}</ul></section>` : '<p class="muted">None of his numbers connect yet.</p>'}
    ${more.length ? `<details class="ps-more"><summary>More links</summary><ul class="ps-links">${more.map(row).join('')}</ul></details>` : ''}`;
}
$('playersBody').addEventListener('click', e => {
  const b = e.target.closest('[data-player]'); if (!b) return;
  openPlayer(b.dataset.player, b.closest('.pc') || b);
});
;
/* js/app/save-pick.js */
/* ---------- save pick / write-up ---------- */
function savePick() {
  if (!R || R.error || !ready()) return toast('Pick both teams first');
  const o = R.outcomes, f = k => Object.fromEntries(R.outs.map(x => [x, k(o[x])]));
  S.picks.unshift({ v: 2, id: Date.now().toString(36), sport: S.game.sport, date: S.game.date, home: nm('home'), away: nm('away'), outs: R.outs, labels: f(x => x.label), scores: f(x => +x.score.toFixed(2)), edges: f(x => +x.edge.toFixed(2)),
    raw: f(x => x.raw), z: f(x => +x.z.toFixed(3)), proj: f(x => +x.proj.toFixed(3)), lean: R.lean, pass: !!R.pass, scorer: R.scorerPick?.name || null, scorePick: R.scorePick?.label || null, chain: CHAIN.data && !CHAIN.busy ? CHAIN.data.best : null, finalScore: '', result: null, scored: null });
  persist(true); renderTracker(); toast('Saved. Mark the result in Tracker after the match');
}
function writeup() {
  const top = R.outcomes[R.ranked[0]];
  const L = [`${R.dateLabel}: ${nm('home')} vs ${nm('away')}`, R.weekday, R.lean ? `Strongest connection: ${top.label} (${pc(top.proj)} of the connection strength)` : `Pass: ${(R.doubts || []).join(', ')}`, R.outs.map(o => `${R.outcomes[o].label} ${pc(R.outcomes[o].proj)}`).join(' · '), ''];
  for (const o of R.outs) { const x = R.outcomes[o]; L.push(`${x.label}: ${pc(x.proj)}, ${sword(x.z)[0].toLowerCase()}`); for (const m of x.matches.slice(0, 6)) { L.push(`• ${m.e.t}`); for (const h of m.sc.hits.slice(0, 3)) L.push(`   ${h.t}${h.chain.length ? ' → ' + h.chain.join(' → ') : ''}`); } L.push(''); }
  if (R.scorePick) L.push(`Score pick: ${R.scorePick.label}`, '');
  if (R.findings.length) { L.push('Key findings:'); for (const f of R.findings.slice(0, 6)) L.push(`• ${f.text}`); L.push(''); }
  if (R.scorerPick) { L.push(`Scorer pick: ${R.scorerPick.name}`); for (const m of R.scorerPick.matches) { L.push(`• ${m.e.t}`); for (const h of m.sc.hits.slice(0, 3)) L.push(`   ${h.t}${h.chain.length ? ' → ' + h.chain.join(' → ') : ''}`); } }
  return L.join('\n');
}
async function copyWriteup() { try { await navigator.clipboard.writeText(writeup()); toast('Write-up copied'); } catch (e) { toast('Copy was blocked by the browser'); } }
;
/* js/app/tracker.js */
/* ---------- tracker ---------- */
$('hist').addEventListener('change', e => { const t = e.target; if (!t.dataset.final) return; const p = S.picks.find(x => x.id === t.dataset.final); if (p) { p.finalScore = t.value.trim(); persist(true); renderTracker(); } });
$('hist').addEventListener('click', e => {
  const b = e.target.closest('[data-pick]'); if (!b) return;
  const p = S.picks.find(x => x.id === b.dataset.pick); if (!p) return;
  const r = b.dataset.r;
  if (r === 'del') S.picks = S.picks.filter(x => x !== p);
  else if (r === 'yes' || r === 'no') p.scored = p.scored === (r === 'yes') ? null : r === 'yes';
  else p.result = p.result === r ? null : r;
  persist(true); renderTracker(); run();
});
let trEditing = false, trShowAll = false;
$('trEdit').addEventListener('click', () => { trEditing = !trEditing; renderTracker(); });
$('trAll').addEventListener('click', () => { trShowAll = true; renderTracker(); });
let trSport = null; // the Track record's sport filter: null follows the sport chosen in the sidebar
const pickSport = p => sectionOf(p.sport || 'epl'); // every football league counts under Football
function renderTracker() {
  if (view === 'league' && teamOfHash()) renderLeague(); // an open team page shows newly added results too
  calibrate();
  const ALL = S.picks, counts = {}; ALL.forEach(p => { const k = pickSport(p); counts[k] = (counts[k] || 0) + 1; });
  const sports = Object.keys(SECTIONS).filter(k => counts[k]);
  let sel = trSport ?? (counts[sectionOf(curSport())] ? sectionOf(curSport()) : 'all'); if (sel !== 'all' && !counts[sel]) sel = 'all';
  const PK = sel === 'all' ? ALL : ALL.filter(p => pickSport(p) === sel);
  const sw = $('trSport'); if (sw) sw.innerHTML = sports.length > 1 ? [['all', 'All sports', ALL.length], ...sports.map(k => [k, SECTIONS[k], counts[k]])].map(([k, l, n]) => `<button type="button" role="tab" data-tr-sport="${k}" aria-selected="${sel === k}">${esc(l)}</button>`).join('') : '';
  LW = ruleWeightsOf(learn()); // the weights in use: every sport together
  const st = learn(sel === 'all' ? undefined : PK), conf = S.set.ruleConf !== false;
  const mr = $('myRec'); if (mr && typeof myRecordHTML === 'function') mr.innerHTML = myRecordHTML(sel);
  const swBox = $('swRec'); if (swBox) swBox.innerHTML = swRecordHTML(sel) + rulesRecordHTML(sel);
  const done = PK.filter(p => p.result), leaned = done.filter(p => p.lean), hits = leaned.filter(p => p.lean === p.result).length;
  const sp = PK.filter(p => p.scorer && p.scored != null), sh = sp.filter(p => p.scored).length;
  $('kpis').innerHTML = [[leaned.length ? `${hits} of ${leaned.length}` : '–', 'Picks right'], [sp.length ? `${sh} of ${sp.length}` : '–', 'Scorer picks right']]
    .map(([v, l]) => `<div class="kpi"><b>${v}</b><span>${l}</span></div>`).join('');
  const ks = Object.keys(st).sort((a, b) => st[b].n - st[a].n);
  $('bars').innerHTML = ks.length ? ks.map(k => { const c = st[k], r = c.w / c.n; return `<div class="bar"><span>${esc(GE.CATS[k] || k)}</span><div class="tr"><div class="fl" style="width:${(r * 100).toFixed(1)}%"></div><div class="mid" style="left:${(c.base / c.n * 100).toFixed(1)}%"></div></div><span class="vv">${c.w} of ${c.n} · ${!conf ? 'weight ×1.00' : LW[k] ? `weight ×${LW[k].toFixed(2)}` : `needs ${RULE_MIN}`}</span></div>`; }).join('')
    : '<p class="empty">Mark some results and each rule type shows how often it was right. From 20 graded matches a rule type’s record changes its weight.</p>';
  const short3 = { home: 'Home', draw: 'Draw', away: 'Away' };
  // the plain list: date, match, pick, right or missed. Edit results brings back the buttons, scores and scorers
  const shown = trShowAll ? PK : PK.slice(0, 10);
  $('trEdit').textContent = trEditing ? 'Done' : 'Edit results'; $('trAll').hidden = trShowAll || PK.length <= 10;
  $('histHd').innerHTML = `<tr>${(trEditing ? ['Date', 'Match', 'Pick', 'Scorer pick', 'Score pick', 'Result', 'Scored?', ''] : ['Date', 'Match', 'Pick', '']).map(x => `<th>${x}</th>`).join('')}</tr>`;
  if (!trEditing) { $('hist').innerHTML = shown.map(p => `<tr><td style="white-space:nowrap">${esc(nice(p.date).replace(/ \d{4}$/, ''))}</td><td>${esc(p.home)} vs ${esc(p.away)}</td><td>${p.lean ? esc(p.labels[p.lean].replace(/ win$/, '')) : '<span class="muted">Pass</span>'}</td><td>${!p.lean || !p.result ? '' : p.lean === p.result ? '<span class="td-hit ok">✓ Right</span>' : '<span class="td-hit no">✗ Missed</span>'}</td></tr>`).join('') || '<tr><td colspan="4" class="empty">No picks yet.</td></tr>'; return; }
  $('hist').innerHTML = shown.map(p => `<tr><td style="white-space:nowrap">${esc(p.date)}</td><td>${esc(p.home)} vs ${esc(p.away)}</td><td>${p.lean ? esc(p.labels[p.lean]) + (p.proj ? ` <span class="muted small">${pc(p.proj[p.lean])}</span>` : '') : '<span class="muted">No pick</span>'}</td><td>${esc(p.scorer || '–')}</td><td style="white-space:nowrap">${esc(p.scorePick || '–')}${p.scorePick ? `<input data-final="${esc(p.id)}" value="${esc(p.finalScore || '')}" placeholder="Final" aria-label="Final score" style="width:72px;min-height:36px;margin-left:6px;padding:4px 6px">` : ''}</td>
    <td class="res">${p.outs.map(o => `<button data-pick="${esc(p.id)}" data-r="${o}" class="${p.result === o ? 'on' : ''}" title="${esc(p.labels[o])}">${short3[o]}</button>`).join('')}</td>
    <td class="res">${p.scorer ? `<button data-pick="${esc(p.id)}" data-r="yes" class="${p.scored === true ? 'on' : ''}">Yes</button><button data-pick="${esc(p.id)}" data-r="no" class="${p.scored === false ? 'on' : ''}">No</button>` : ''}</td>
    <td><button class="link" data-pick="${esc(p.id)}" data-r="del" aria-label="Delete pick">Delete</button></td></tr>`).join('') || '<tr><td colspan="8" class="empty">No picks yet. Save one from the Decode page.</td></tr>';
}
document.addEventListener('click', e => { const b = e.target.closest('[data-tr-sport]'); if (!b) return; trSport = b.dataset.trSport; renderTracker(); });
;
/* js/app/number-props.js */
/* ---------- number properties (drawer + lookup) ---------- */
function matchPhrases() {
  const g = S.game, c = cfg(), W1 = c.stat ? cap(one(c.stat)).replace(/\b\w/g, x => x.toUpperCase()) : '', out = [];
  const push = (p, src) => { p = String(p || '').trim(); if (p) out.push([p, src]); };
  for (const sd of ['home', 'away']) { push(g[sd].name, 'team'); String(g[sd].aliases || '').split(',').forEach(a => push(a, 'team')); GE.ordered(g.sport) ? push(GE.placeOf(g[sd]), 'team') : push(g[sd].city, 'city'); }
  for (const p of g.people || []) { const fs = S.set.nameForms !== false ? GE.nameForms(p.name) : [{ t: p.name, form: 'full' }]; fs.forEach(f => push(f.t, 'player')); String(p.aliases || '').split(',').forEach(a => push(a, 'player')); if (W1 && p.name) { push(`${p.name} ${W1}`, 'player'); const su = fs.find(f => f.form === 'surname'); if (su) push(`${su.t} ${W1}`, 'player'); } }
  for (const p of (g.phrases || []).slice(GE.ordered(g.sport) ? 1 : 0)) push(p, 'match phrase');
  if (R && !R.error) { push(R.weekday, 'date'); }
  for (const p of S.set.library || []) push(p, 'library');
  return out;
}
function propsHTML(n) {
  const p = GE.props(n);
  const tag = p.primeIdx ? `${GE.ord(p.primeIdx)} prime number` : p.compIdx ? `${GE.ord(p.compIdx)} composite number` : '';
  const isL = Object.entries(p.is || {}).filter(([, k]) => k).map(([k, i]) => `${GE.ord(i)} ${k.toLowerCase()} number`);
  const eq = []; for (const [ph, src] of matchPhrases()) for (const [k, x] of onCiphers()) if (GE.gem(ph, k) === n) eq.push(`<li><b>${esc(ph)}</b> · ${x.short} <span class="muted">(${esc(src)})</span></li>`);
  const inMatch = R && !R.error ? R.base.filter(b => b.n === n).map(b => `<li>${esc(b.t)}</li>`).concat(R.outs.flatMap(o => R.outcomes[o].entries.filter(e => e.n === n).map(e => `<li>${esc(R.outcomes[o].label)}: ${esc(e.t)}</li>`))) : [];
  const fac = p.factors.length ? p.factors.map(([b, e]) => e > 1 ? `${b}<sup>${e}</sup>` : b).join(' × ') : String(n);
  return `<div class="bign">${n}</div>${tag ? `<div class="ptag">${tag}</div>` : ''}${isL.length ? `<div class="muted">${isL.join(' · ')}</div>` : ''}
    <h3>Words equal to ${n}</h3>${eq.length ? `<ul>${eq.join('')}</ul>` : '<p class="muted small">None in this match or your library.</p>'}
    ${gmDossierHTML(n)}
    ${inMatch.length ? `<h3>In this match</h3><ul>${inMatch.join('')}</ul>` : ''}
    <h3>Links</h3><ul>${GE.links(n).map(l => `<li>${esc(l.t)} → ${nb(l.n)}</li>`).join('')}</ul>
    <h3>The ${GE.ord(n)}…</h3><table>${Object.entries(p.nth).filter(([, v]) => v != null).map(([k, v]) => `<tr><td>${k.replace(' #', '')}</td><td class="n">${nb(v)}</td></tr>`).join('')}</table>
    <h3>Divisors</h3><p>${n} = ${fac}</p>${p.divisors ? `<p class="muted small">${p.divisors.length} divisors, sum ${nb(p.divSum)}: ${p.divisors.slice(0, 60).map(nb).join(', ')}${p.divisors.length > 60 ? ' …' : ''}</p>` : ''}
    <p class="muted small">Digit sum ${nb(p.digitSum)} · Reversed ${nb(p.reversed)}</p>
    <h3>Other bases</h3><table><thead><tr><th class="n">Read as base</th><th>System</th><th class="n">Written in base</th></tr></thead><tbody>${['Octal', 'Duodecimal', 'Hexadecimal', 'Binary'].map(k => `<tr><td class="n">${p.from[k] != null && !Number.isNaN(p.from[k]) ? nb(p.from[k]) : '–'}</td><td>${k}</td><td class="n">${esc(p.to[k])}</td></tr>`).join('')}</tbody></table>`;
}
function openProps(n) {
  n = Math.floor(Math.abs(+n)); if (!Number.isFinite(n)) return;
  const dr = $('drawer'); $('drawBody').innerHTML = propsHTML(n); $('drawNum').value = n;
  const host = $('pSheet')?.open ? $('pSheet') : $('lkMenu')?.open ? $('lkMenu') : document.body; if (dr.parentElement !== host) host.appendChild(dr); // above the player sheet when it is open
  if (dr.hidden) { dr.hidden = false; dr._ret = document.activeElement; requestAnimationFrame(() => requestAnimationFrame(() => dr.classList.add('on'))); }
  dr.scrollTop = 0; $('drawClose').focus({ preventScroll: true });
}
function closeProps() { const dr = $('drawer'); if (dr.hidden) return; dr.classList.remove('on'); setTimeout(() => { if (!dr.classList.contains('on')) dr.hidden = true; }, motionOff() ? 0 : 380); dr._ret?.focus?.(); }
document.addEventListener('click', e => { const b = e.target.closest('[data-num]'); if (b) { e.preventDefault(); openProps(+b.dataset.num); } });
document.addEventListener('keydown', e => { if (e.key === 'Escape') closeProps(); });
$('drawClose').addEventListener('click', closeProps);
$('drawNum').addEventListener('change', e => { if (e.target.value !== '') openProps(+e.target.value); });
$('look').addEventListener('input', e => {
  const v = e.target.value.trim(), out = $('lookOut');
  if (!v) { out.innerHTML = ''; return; }
  if (/^\d+$/.test(v)) { out.innerHTML = `<div class="props">${propsHTML(+v)}</div>`; return; }
  out.innerHTML = `<div class="look">${onCiphers().map(([k, x]) => `<div><b>${nb(GE.gem(v, k))}</b>${x.short}</div>`).join('')}</div>`;
});
;
/* js/app/import.js */
/* ---------- match files: import ---------- */
// Format: { "format": "gematria-picks-match", "version": 1, "matches": [ { "title": "...", "game": { ...match setup... }, "sources": [...], "notes": "..." } ] }
// Also accepted: a single { "title", "game" } object, or a bare game object with home/away.
const FILE_FORMAT = 'gematria-picks-match';
const TEAM_DATES = ['firstGame', 'lastWin', 'lastLoss', 'lastDraw', 'lastWinVenue', 'lastLossVenue', 'lastDrawVenue', 'lastWinVs', 'lastLossVs', 'lastDrawVs', 'lastWinVsVenue', 'lastLossVsVenue'];
const cleanStr = (v, n = 200) => v == null ? '' : String(v).slice(0, n).trim();
const cleanNum = v => v === '' || v == null || Number.isNaN(+v) ? '' : +v;
const cleanDate = v => /^\d{4}-\d{2}-\d{2}$/.test(String(v || '')) ? String(v) : '';
const cleanList = (a, max, f) => Array.isArray(a) ? a.slice(0, max).map(f) : [];
function cleanGame(raw) {
  const g = raw || {}, sport = SPORTS[g.sport] ? g.sport : 'other', b = blank(sport);
  const team = t => ({ name: cleanStr(t?.name), aliases: cleanStr(t?.aliases), city: cleanStr(t?.city), ...Object.fromEntries(TEAM_DATES.map(k => [k, cleanDate(t?.[k])])), next: { opp: cleanStr(t?.next?.opp), date: cleanDate(t?.next?.date), venue: t?.next?.venue === 'away' ? 'away' : 'home' } });
  const side = v => v === 'away' ? 'away' : 'home';
  return { ...b, sport, date: cleanDate(g.date) || b.date, time: /^\d{1,2}:\d{2}$/.test(g.time || '') ? g.time : b.time, tz: cleanNum(g.tz) === '' ? b.tz : +g.tz,
    custom: { draws: !!g.custom?.draws, ptsWin: cleanNum(g.custom?.ptsWin) || 0, ptsDraw: cleanNum(g.custom?.ptsDraw) || 0, stat: cleanStr(g.custom?.stat ?? 'goals', 30), league: cleanStr(g.custom?.league ?? '', 60) },
    home: team(g.home), away: team(g.away),
    phrases: cleanList(g.phrases, 60, p => cleanStr(p)),
    people: cleanList(g.people, 80, p => ({ name: cleanStr(p.name), role: p.role === 'coach' || p.role === 'player' ? p.role : '', aliases: cleanStr(p.aliases), side: side(p.side), jersey: cleanNum(p.jersey), born: cleanDate(p.born), gs: cleanNum(p.gs), ga: cleanNum(p.ga), gsVs: cleanNum(p.gsVs), gaVs: cleanNum(p.gaVs), gsVenue: cleanNum(p.gsVenue), gaVenue: cleanNum(p.gaVenue), gp: cleanNum(p.gp), gpVs: cleanNum(p.gpVs), tallies: cleanStr(p.tallies, 400), lastGoal: cleanDate(p.lastGoal), lastVs: cleanDate(p.lastVs), lastHome: cleanDate(p.lastHome), lastAway: cleanDate(p.lastAway), lastOther: cleanStr(p.lastOther, 400), signed: cleanDate(p.signed), debut: cleanDate(p.debut), firstGoal: cleanDate(p.firstGoal), gpClub: cleanNum(p.gpClub), gsClub: cleanNum(p.gsClub) })),
    records: cleanList(g.records, 100, r => ({ side: side(r.side), who: cleanStr(r.who), split: cleanStr(r.split), w: cleanNum(r.w), d: cleanNum(r.d), l: cleanNum(r.l), o: cleanNum(r.o), t: cleanNum(r.t), pts: cleanNum(r.pts) })),
    keyDates: cleanList(g.keyDates, 80, k => ({ label: cleanStr(k.label), date: cleanDate(k.date) })).filter(k => k.label && k.date),
    numbers: cleanList(g.numbers, 80, n => ({ label: cleanStr(n.label), value: cleanNum(n.value) })).filter(n => n.label && n.value !== '') };
}
function parseMatchFile(text) {
  let o; try { o = JSON.parse(text); } catch (e) { throw new Error('This is not a valid match file (it is not JSON).'); }
  const list = Array.isArray(o?.matches) ? o.matches : Array.isArray(o) ? o : o?.game ? [o] : o?.home ? [{ game: o }] : null;
  if (!list || !list.length) throw new Error('No matches found in this file.');
  return list.slice(0, 30).map((m, i) => { const game = cleanGame(m.game || m); if (!game.home.name || !game.away.name) throw new Error(`Match ${i + 1} is missing a team name.`);
    return { id: 'imp-' + Date.now().toString(36) + '-' + i, title: cleanStr(m.title) || `${game.home.name} vs ${game.away.name} · ${game.date}`, game, notes: cleanStr(m.notes, 600), imported: new Date().toISOString().slice(0, 10) }; });
}
// a prepared match replaces the user's own copy with the same title (the prepared one is newer)
const allPresets = () => [...(S.imported || []).filter(m => !PRESETS.some(p => p.title === m.title)), ...PRESETS];
function importText(text) {
  let ms; try { ms = parseMatchFile(text); } catch (e) { toast(e.message); return; }
  S.imported = [...ms, ...(S.imported || []).filter(x => !ms.some(m => m.title === x.title))].slice(0, 30);
  S.game = loadGame(clone(ms[0].game)); whyTab = null; fxWant = true; persistImports(); touch();
  toast(ms.length > 1 ? `${ms.length} matches imported. Loaded ${ms[0].title}` : `Loaded ${ms[0].title}`);
  location.hash = '#prediction'; showView();
}
function persistImports() { try { localStorage.setItem(LS + '-imports', JSON.stringify(S.imported || [])); } catch (e) {} if (col) col.doc('imports').set({ list: S.imported || [] }).catch(() => {}); }
try { const im = JSON.parse(localStorage.getItem(LS + '-imports') || '[]'); if (Array.isArray(im)) S.imported = im; } catch (e) {}
$('fileIn').addEventListener('change', async e => { const f = e.target.files?.[0]; e.target.value = ''; if (!f) return; if (f.size > 8e6) return toast('That file is too large.'); routeText(await f.text()); });
function routeText(text) { let o = null; try { o = JSON.parse(text); } catch (e) {} if (o && isBacktest(o)) return loadBacktest(o); importText(text); }
;
/* js/research/intro.js */
/* ---------- Research: seasons of finished matches, search, rule tester ---------- */
// Season file: { "format": "gematria-picks-backtest", "version": 1, "league": "...", "matches": [ { "title", "game": {...}, "result": { "home": 2, "away": 1, "scorers": ["..."] } } ] }
const BT_FORMAT = 'gematria-picks-backtest';
const FORMS = ['d', 'md', 'wd', 'w', 'm', 'yd', 'ymd', 'ywd', 'fm', 'fw', 'lm', 'sm'];
const FORMN = { d: 'days', md: 'months & days', wd: 'weeks & days', w: 'weeks', m: 'months', yd: 'years & days', ymd: 'years, months & days', ywd: 'years, weeks & days', fm: 'full months', fw: 'full weeks' };
const KINDS = ['c', 'c2', 'w', 'd', 'l', 'p', 'o', 't', 'g'];
const KINDN = { c: 'W-D-L', c2: 'W-L', w: 'wins', d: 'draws', l: 'losses', p: 'points', o: 'OT losses', t: 'ties', g: 'goals' };
const GRPS = [['season', 'Season record'], ['venue', 'Home or road record'], ['weekday', 'Weekday record'], ['h2h', 'Head-to-head record'], ['coach', "Coach's record"], ['other', 'Other record'],
  ['pseason', "Player's season goals"], ['pvs', "Player's goals vs this opponent"], ['pvenue', "Player's home or away goals"], ['pother', "Player's other counts"]];
const GRPI = Object.fromEntries(GRPS.map(([k], i) => [k, i]));
let SEAS = [], RS = { tab: 'seasons', q: '', qf: { season: 'all', cat: '', ck: '', hop: 1 }, rule: { target: 'result', cat: '', ck: '', whose: 'any', grp: '', kind: '', hop: 1, num: '', text: '', twin: false }, ruleRes: null, searchRes: null, open: null, filter: 'all', tuned: false, trials: 300 };
;
/* js/research/storage.js */
/* ---- storage: IndexedDB, falling back to memory for this visit ---- */
const IDB = (() => {
  let dbp = null;
  const open = () => dbp || (dbp = new Promise((res, rej) => { try { const r = indexedDB.open('gematria-research', 1); r.onupgradeneeded = () => r.result.createObjectStore('seasons', { keyPath: 'id' }); r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error); } catch (e) { rej(e); } }));
  const run = async (mode, fn) => { const db = await open(); return new Promise((res, rej) => { const t = db.transaction('seasons', mode), q = fn(t.objectStore('seasons')); t.oncomplete = () => res(q && 'result' in q ? q.result : undefined); t.onerror = () => rej(t.error); t.onabort = () => rej(t.error); }); };
  return { put: v => run('readwrite', s => s.put(v)), del: id => run('readwrite', s => s.delete(id)), all: () => run('readonly', s => s.getAll()) };
})();
let idbOK = true;
async function seasonsLoad() {
  try { const all = await IDB.all(); for (const s of all || []) if (s.idx && s.idx.some(ix => ix && ix.v !== 2)) { s.idx = null; s.report = null; } SEAS = (all || []).sort((a, b) => String(b.name).localeCompare(String(a.name))); } catch (e) { idbOK = false; }
  try { localStorage.removeItem(LS + '-bt'); } catch (e) {}
  if (view === 'research') renderResearch(); if (view === 'prediction') renderPrediction();
}
async function seasonSave(s) { try { await IDB.put(s); } catch (e) { if (idbOK) { idbOK = false; toast('This browser would not save seasons. They will stay until you close the page.'); } } }
;
/* js/research/load.js */
/* ---- loading a season file ---- */
function parseBacktest(o) {
  const list = Array.isArray(o?.matches) ? o.matches : [];
  const ms = [];
  for (const m of list.slice(0, 3000)) {
    const r = m?.result; if (!r || r.home === '' || r.away === '' || !Number.isFinite(+r.home) || !Number.isFinite(+r.away)) continue;
    const game = cleanGame(m.game || {}); if (!game.home.name || !game.away.name) continue;
    ms.push({ title: cleanStr(m.title) || `${game.home.name} vs ${game.away.name} · ${game.date}`, game, result: { home: +r.home, away: +r.away, scorers: cleanList(r.scorers, 40, s => cleanStr(s, 80)).filter(Boolean) } });
  }
  if (!ms.length) throw new Error('No matches with a final score were found in this file.');
  return { name: cleanStr(o.league || o.title, 120) || 'Season', notes: cleanStr(o.notes, 800), matches: ms };
}
const isBacktest = o => o?.format === BT_FORMAT || (Array.isArray(o?.matches) && o.matches.length > 30 && o.matches.every(m => m?.result));
async function loadBacktest(o) {
  let b; try { b = parseBacktest(o); } catch (e) { toast(e.message); return; }
  const old = SEAS.find(s => s.name === b.name);
  const s = { id: old?.id || 's' + Date.now().toString(36), name: b.name, notes: b.notes, matches: b.matches, idx: null, labels: null, report: null, rows: null, at: null };
  SEAS = [s, ...SEAS.filter(x => x !== old)].sort((a, c) => String(c.name).localeCompare(String(a.name)));
  await seasonSave(s);
  RS.tab = 'seasons'; toast(`${b.name}: ${b.matches.length} finished matches added. Press Run to decode them`);
  location.hash = '#research'; showView();
}
;
/* js/research/run.js */
/* ---- running a season: prediction rows + a compact index of every connection ---- */
function cfgFor(g) {
  const p = SPORTS[g.sport];
  return g.sport === 'other' || !p ? { draws: !!g.custom?.draws, otl: false, ptsWin: +g.custom?.ptsWin || 0, ptsDraw: +g.custom?.ptsDraw || 0, stat: g.custom?.stat ?? 'goals', scoreCfg: { max: 5, maxTotal: 7 } } : p;
}
function btSettings(g, trials, tuned, starts) {
  const c = cfgFor(g), st = S.set;
  return { ...st, patSide: ptLead(g), odds: pickOdds(g), library: libUsed(st), bt: null, seasonStarts: [...((st.seasonStarts || {})[g.sport] || []), ...(starts || [])], draws: c.draws, otl: !!c.otl, ptsWin: c.ptsWin, ptsDraw: c.ptsDraw, ptsOtl: c.ptsOtl || 0, ptsTie: c.ptsTie || 0, stat: c.stat, scoreCfg: c.scoreCfg || null, learned: tuned ? ruleWeights(g.date) : {}, temp: tuned ? CAL.T : 2.5, trials };
}
function btRow(m, R) {
  const r = m.result, outs = R.outs;
  const res = r.home === r.away ? (outs.includes('draw') ? 'draw' : null) : r.home > r.away ? 'home' : 'away';
  const f = k => Object.fromEntries(outs.map(o => [o, k(R.outcomes[o])]));
  const sp = R.scorePick;
  return { title: m.title, date: m.game.date, home: m.game.home.name, away: m.game.away.name, outs, res, lean: R.lean, top: R.ranked[0], z: f(x => +x.z.toFixed(3)), proj: f(x => +x.proj.toFixed(3)), raw: f(x => x.raw),
    score: `${r.home}-${r.away}`, scorePick: sp ? (Number.isFinite(sp.h) ? `${sp.h}-${sp.a}` : String(sp.label).replace(/\s/g, '')) : null,
    scorer: R.scorerPick?.name || null, scorers: r.scorers, pz: (R.scorers || []).map(s => [s.name, +(+s.z || 0).toFixed(2)]) };
}
const CATK = () => Object.keys(GE.CATS), CKK = () => Object.keys(GE.CIPHERS);
function sigLabel(b) {
  let t = String(b.t).replace(/\s*\([^()]*→[^()]*\)/g, '');
  if (b.ck) t = t.replace(/ = -?\d+ \(/, ' (');
  else if (b.form) t = t.replace(/^(?:exactly )?\d+ (?:full )?[a-z]+(?:, \d+ [a-z]+)*\s+/i, '');
  return t;
}
function sigText(n, label, form, ck) { return form ? `${n} (${FORMN[FORMS[form - 1]] || ''}) ${label}` : ck ? label.replace(/" \(/, `" = ${n} (`) : label; }
function entryGroup(split, player) {
  if (player) return /^vs /i.test(split) ? 'pvs' : /home|road|away/i.test(split) ? 'pvenue' : /season/i.test(split) ? 'pseason' : 'pother';
  return split === 'season' ? 'season' : /^(at home|on the road)$/.test(split) ? 'venue' : /^on \w+days/.test(split) ? 'weekday' : /^vs /.test(split) ? 'h2h' : /^with /.test(split) ? 'coach' : 'other';
}
function idxMatch(R, g, L) {
  const lab = s => { let i = L.m.get(s); if (i === undefined) { i = L.a.length; L.a.push(s); L.m.set(s, i); } return i; };
  const catI = Object.fromEntries(CATK().map((k, i) => [k, i])), ckI = Object.fromEntries(CKK().map((k, i) => [k, i + 1])), formI = Object.fromEntries(FORMS.map((k, i) => [k, i + 1]));
  const tw = new Map(); for (const b of R.base) if (b.ck && b.ph) { const k = b.ph + '|' + b.n; if (!tw.has(k)) tw.set(k, new Set()); tw.get(k).add(b.ck); }
  const baseBy = new Map(); for (const b of R.base) if (!baseBy.has(b.t)) baseBy.set(b.t, b);
  const sideOf = new Map(); for (const r of g.records || []) sideOf.set(r.who, r.side); sideOf.set(g.home.name, 'home'); sideOf.set(g.away.name, 'away');
  const own = o => o === 'home' ? 1 : o === 'away' ? 2 : 0;
  const S = [], sM = new Map(), E = [], eM = new Map(), C = [], P = [], PC = [];
  const sid = h => { let i = sM.get(h.t); if (i !== undefined) return i; const b = baseBy.get(h.t) || h; i = S.length / 3; sM.set(h.t, i);
    const twin = b.ck && b.ph && (tw.get(b.ph + '|' + b.n)?.size || 0) > 1 ? 1 : 0;
    S.push(b.n, lab(sigLabel(b)), (catI[b.cat] ?? 255) | own(b.owner) << 8 | (formI[b.form] || 0) << 10 | (ckI[b.ck] || 0) << 14 | (b.person ? 1 : 0) << 20 | twin << 21); return i; };
  const eid = (e, side, player) => { const k = (player ? 'P:' : '') + e.key; let i = eM.get(k); if (i !== undefined) return i; i = E.length / 5; eM.set(k, i);
    let label, kind = 0, grp;
    if (player) { label = String(e.t).replace(/\d+/g, '#'); grp = entryGroup(e.kind || '', true); kind = 8; }
    else { const m = /^(.*?) \((.*)\) can /.exec(e.t) || /^(.*?) \(([^)]*)\)/.exec(e.t) || [null, '', '']; const kd = String(e.key).split('|')[1] || ''; kind = Math.max(0, KINDS.indexOf(kd)); grp = entryGroup(m[2], false);
      side = sideOf.get(m[1]) || side; label = `${m[1]} (${m[2]}) ${KINDN[KINDS[kind]] || ''}`; }
    E.push(e.n, lab(label), kind, GRPI[grp] ?? 5, own(side)); return i; };
  R.outs.forEach((o, oi) => { for (const m of R.outcomes[o].matches) { const ei = eid(m.e, null, false); for (const h of m.sc.hits) C.push(oi, ei, sid(h), h.hop || 0, h.hop ? lab(h.chain.join(' → ')) : -1); } });
  (R.scorers || []).forEach((p, pi) => { P.push(lab(p.name), own(p.side)); for (const m of p.matches || []) { const ei = eid(m.e, p.side, true); for (const h of m.sc.hits) PC.push(pi, ei, sid(h), h.hop || 0, h.hop ? lab(h.chain.join(' → ')) : -1); } });
  const small = arr => arr.every(v => v >= -1 && v < 65535) ? Uint16Array.from(arr, v => v < 0 ? 65535 : v) : Int32Array.from(arr);
  return { v: 2, outs: R.outs.join(','), S: Int32Array.from(S), E: Int32Array.from(E), C: small(C), P: small(P), PC: small(PC) };
}
let RUN = null;
function seasonRun(s) {
  if (RUN || !s?.matches?.length) return;
  const trials = Math.max(50, Math.min(300, +RS.trials || 300)), tuned = !!RS.tuned;
  RUN = { s, i: 0, rows: [], idx: [], L: { a: [], m: new Map() }, trials, tuned, chain: !!RS.chain, t0: performance.now(), cancel: false };
  const first = new Map(); let open = '';
  for (const m of s.matches) { const dt = m.game.date; if (!open || dt < open) open = dt; for (const sd of ['home', 'away']) { const n = m.game[sd].name; if (!first.has(n) || dt < first.get(n)) first.set(n, dt); } }
  const games = new Map(); for (const m of s.matches) for (const [sd, os] of [['home', 'away'], ['away', 'home']]) { const n = m.game[sd].name; if (!games.has(n)) games.set(n, []); games.get(n).push({ date: m.game.date, opp: m.game[os].name, venue: sd }); }
  for (const l of games.values()) l.sort((a, b) => a.date.localeCompare(b.date));
  const nextOf = (n, dt, own) => own?.date ? own : (games.get(n) || []).find(x => x.date > dt) || {};
  const withFirst = g => ({ ...g, home: { ...g.home, firstGame: g.home.firstGame || first.get(g.home.name) || '', next: nextOf(g.home.name, g.date, g.home.next) }, away: { ...g.away, firstGame: g.away.firstGame || first.get(g.away.name) || '', next: nextOf(g.away.name, g.date, g.away.next) } });
  renderResearch();
  const step = () => {
    if (!RUN) return;
    if (RUN.cancel) { RUN = null; renderResearch(); return; }
    const end = performance.now() + 50;
    while (RUN.i < s.matches.length && performance.now() < end) {
      const m = s.matches[RUN.i++];
      try { const g = withFirst(m.game), st0 = btSettings(g, trials, tuned, open ? [open] : []), R = GE.analyze(g, st0), row = btRow(m, R);
        if (RUN.chain) { const cst = { ...st0, trials: 60 }, c = cfgFor(g), find = (dt, a, b) => s.matches.find(x => x.game.date === dt && [x.game.home.name, x.game.away.name].includes(a) && (!b || [x.game.home.name, x.game.away.name].includes(b)))?.game || null;
          const out = ['home', 'away'].filter(sd => g[sd].next?.date).map(sd => chainSide(g, R, sd, cst, c, find(g[sd].next.date, g[sd].name, g[sd].next.opp), find(g.date, g[sd].next.opp)));
          if (out.length) row.chain = chainVerdict(R, out).best; }
        RUN.rows.push(row); RUN.idx.push(idxMatch(R, g, RUN.L)); }
      catch (e) { RUN.rows.push({ err: true, title: m.title }); RUN.idx.push(null); }
    }
    runProgress();
    if (RUN.i < s.matches.length) setTimeout(step, 0);
    else {
      const r = RUN; RUN = null;
      s.report = btReport(r.rows); s.rows = r.rows.map(({ raw, ...x }) => x); s.idx = r.idx; s.labels = r.L.a; s.at = new Date().toISOString().slice(0, 10); s.trials = trials; s.tuned = tuned;
      delete s._L; seasonSave(s); renderResearch(); toast(`${s.name} decoded`);
    }
  };
  setTimeout(step, 40);
}
function runProgress() {
  const bar = $('rsBar'), txt = $('rsTxt'); if (!bar || !RUN) return;
  const n = RUN.s.matches.length, k = RUN.i / n, el = (performance.now() - RUN.t0) / 1000, left = RUN.i ? el / RUN.i * (n - RUN.i) : 0;
  bar.style.setProperty('--p', k.toFixed(3));
  txt.textContent = `${RUN.i} of ${n} matches${RUN.i > 3 ? ` · about ${left > 90 ? Math.round(left / 60) + ' min' : Math.max(1, Math.round(left)) + ' s'} left` : ''}`;
}
;
/* js/research/stats.js */
/* ---- statistics ---- */
function erfc(x) { const t = 1 / (1 + 0.5 * Math.abs(x)), y = t * Math.exp(-x * x - 1.26551223 + t * (1.00002368 + t * (0.37409196 + t * (0.09678418 + t * (-0.18628806 + t * (0.27886807 + t * (-1.13520398 + t * (1.48851587 + t * (-0.82215223 + t * 0.17087277))))))))); return x >= 0 ? y : 2 - y; }
function sig(k, ps) { const mu = ps.reduce((a, b) => a + b, 0), v = ps.reduce((a, p) => a + p * (1 - p), 0), z = v ? (k - mu) / Math.sqrt(v) : 0; return { k, n: ps.length, mu, z, p: 0.5 * erfc(z / Math.SQRT2) }; }
function bestT(rows) {
  let best = null;
  for (const T of [0.75, 1, 1.5, 2, 2.5, 3, 4, 6, 8, 12, 20, 50]) {
    let nll = 0; for (const r of rows) { const ex = r.outs.map(o => Math.exp(r.z[o] / T)), tot = ex.reduce((a, b) => a + b, 0); nll -= Math.log(ex[r.outs.indexOf(r.res)] / tot); }
    if (!best || nll < best.nll) best = { T, nll };
  }
  return { T: best.T, gain: rows.reduce((a, r) => a + Math.log(r.outs.length), 0) - best.nll };
}
function btReport(all) {
  const rows = all.filter(r => !r.err && r.res && r.outs.every(o => Number.isFinite(r.z[o])));
  const n = rows.length, cnt = o => rows.filter(r => r.res === o).length;
  const outs = [...new Set(rows.flatMap(r => r.outs))];
  const rate = Object.fromEntries(outs.map(o => [o, n ? cnt(o) / n : 0]));
  const L = rows.filter(r => r.lean), lean = sig(L.filter(r => r.lean === r.res).length, L.map(r => 1 / r.outs.length));
  const leanBase = sig(L.filter(r => r.lean === r.res).length, L.map(r => rate[r.lean]));
  const top = sig(rows.filter(r => r.top === r.res).length, rows.map(r => 1 / r.outs.length));
  const topBase = sig(rows.filter(r => r.top === r.res).length, rows.map(r => rate[r.top]));
  const fav = outs.slice().sort((a, b) => rate[b] - rate[a])[0];
  const byOut = outs.map(o => { const x = L.filter(r => r.lean === o); return { o, n: x.length, w: x.filter(r => r.res === o).length, base: rate[o] }; });
  const byZ = [0, 0.5, 1, 1.5, 2, 2.5].map(t => { const x = rows.filter(r => r.z[r.top] >= t); return { t, ...sig(x.filter(r => r.top === r.res).length, x.map(r => 1 / r.outs.length)), base: sig(x.filter(r => r.top === r.res).length, x.map(r => rate[r.top])) }; });
  const cats = {};
  for (const r of all) {
    if (r.err || !r.res || !r.raw) continue;
    for (const c of Object.keys(GE.CATS)) {
      const v = r.outs.map(o => r.raw[o]?.[c] || 0), mx = Math.max(...v);
      if (mx <= 0 || v.filter(x => x === mx).length > 1) continue;
      const C = cats[c] = cats[c] || { n: 0, w: 0, base: 0, var: 0 }; const p = 1 / r.outs.length;
      C.n++; C.base += p; C.var += p * (1 - p); if (r.outs[v.indexOf(mx)] === r.res) C.w++;
    }
  }
  for (const c in cats) { const C = cats[c]; C.z = C.var ? (C.w - C.base) / Math.sqrt(C.var) : 0; delete C.var; }
  const scoreFreq = {}; for (const r of rows) scoreFreq[r.score] = (scoreFreq[r.score] || 0) + 1;
  const common = Object.entries(scoreFreq).sort((a, b) => b[1] - a[1])[0] || ['–', 0];
  const SP = rows.filter(r => r.scorePick), spHit = SP.filter(r => r.scorePick === r.score).length;
  const SC = rows.filter(r => r.scorer), scHit = SC.filter(r => r.scorers.includes(r.scorer)).length;
  const cand = rows.flatMap(r => r.pz.map(([nm_, z]) => ({ z, hit: r.scorers.includes(nm_) })));
  const candRate = cand.length ? cand.filter(c => c.hit).length / cand.length : 0;
  const pzBy = [-99, 0, 1, 1.5, 2].map(t => { const x = cand.filter(c => c.z >= t); return { t, n: x.length, w: x.filter(c => c.hit).length }; });
  const cal = n >= 15 ? bestT(rows) : null;
  return { n, skipped: all.length - n, rate, fav, lean, leanBase, top, topBase, byOut, byZ, cats, common, sp: { n: SP.length, w: spHit }, sc: { n: SC.length, w: scHit, rate: candRate }, pzBy, cal, ncats: Object.keys(cats).length };
}
;
/* js/research/tune.js */
/* ---- tuning the live picks from a season ---- */
function btApply(s, on) {
  if (on && s?.report) {
    const rows = (s.rows || []).filter(r => !r.err && r.res);
    S.set.bt = { name: s.name, n: s.report.n, at: new Date().toISOString().slice(0, 10), cats: Object.fromEntries(Object.entries(s.report.cats).map(([c, x]) => [c, { n: x.n, w: x.w, base: +x.base.toFixed(3) }])),
      cal: rows.map(r => [r.outs.join(','), r.outs.map(o => r.z[o]), r.outs.indexOf(r.res)]) };
    S.set.useBt = true; toast(`Live picks now use weights tuned on ${s.name}`);
  } else { S.set.useBt = false; toast('Live picks no longer use tuned weights'); }
  persist(); run(); renderResearch();
}
;
/* js/research/rules.js */
/* ---- evaluating a rule or a search over the index ---- */
const RES_OUT = ['home', 'draw', 'away'];
const sMeta = (ix, si) => ix.S[si * 3 + 2], mCat = m => m & 255, mOwn = m => (m >> 8) & 3, mForm = m => (m >> 10) & 15, mCk = m => (m >> 14) & 63, mTwin = m => (m >> 21) & 1;
function sigOK(f, ix, si) {
  const m = sMeta(ix, si);
  if (f.cat !== '' && f.cat != null && mCat(m) !== +f.cat) return false;
  if (f.ck && mCk(m) !== +f.ck) return false;
  if (f.twin && !mTwin(m)) return false;
  return true;
}
function matchQuery(f, s, ix, ci, arr) {
  // arr = C or PC; ci = start index of a 5-tuple
  const si = arr[ci + 2], ei = arr[ci + 1], hop = arr[ci + 3];
  if (hop > (f.hop ?? 1)) return false;
  if (!sigOK(f, ix, si)) return false;
  const e5 = ei * 5;
  if (f.grp !== '' && f.grp != null && ix.E[e5 + 3] !== +f.grp) return false;
  if (f.kind !== '' && f.kind != null && ix.E[e5 + 2] !== +f.kind) return false;
  if (f.num !== '' && f.num != null) { const n = +f.num; if (ix.S[si * 3] !== n && ix.E[e5] !== n) return false; }
  if (f.text && !String(s.labels[ix.S[si * 3 + 1]]).toLowerCase().includes(f.text)) return false;
  return true;
}
function teamRates(s) {
  if (s._tr) return s._tr;
  const t = {}, add = (k, w) => { (t[k] = t[k] || { n: 0, w: 0 }).n++; if (w) t[k].w++; };
  let n = 0, dr = 0;
  for (const r of s.rows || []) { if (r.err || !r.res) continue; n++; if (r.res === 'draw') dr++; add(r.home, r.res === 'home'); add(r.away, r.res === 'away'); }
  return (s._tr = { t, draw: n ? dr / n : 0 });
}
// the fair yardstick: how often that team won that season (or how often draws happened)
function expOf(s, row, pick) { const tr = teamRates(s); if (pick === 'draw') return tr.draw; const x = tr.t[pick === 'home' ? row.home : row.away]; return x?.n ? x.w / x.n : 1 / 3; }
function evalSeason(s, f, wantList) {
  const rate = s.report?.rate || {}, out = { name: s.name, fired: 0, picks: 0, right: 0, ps: [], pg: [], list: [], players: 0, scored: 0, pbase: [] };
  s.idx.forEach((ix, mi) => {
    if (!ix) return; const row = s.rows[mi]; if (!row || row.err) return;
    const outs = ix.outs.split(',');
    if (f.target === 'scorer') {
      const P = ix.P, PC = ix.PC, fired = new Set(), det = new Map();
      for (let ci = 0; ci < PC.length; ci += 5) {
        if (!matchQuery(f, s, ix, ci, PC)) continue;
        if (f.whose && f.whose !== 'any') { const so = mOwn(sMeta(ix, PC[ci + 2])), po = P[PC[ci] * 2 + 1]; if (f.whose === 'own' ? so !== po : (so === 0 || so === po)) continue; }
        fired.add(PC[ci]); if (wantList && !det.has(PC[ci])) det.set(PC[ci], ci);
      }
      const nP = P.length / 2, scorers = new Set(row.scorers);
      for (let pi = 0; pi < nP; pi++) { const sc = scorers.has(s.labels[P[pi * 2]]); out.pbase.push(sc); if (fired.has(pi)) { out.players++; if (sc) out.scored++; if (wantList && out.list.length < 400) out.list.push({ mi, pi, ci: det.get(pi), sc }); } }
      if (fired.size) out.fired++;
      return;
    }
    const C = ix.C, hit = new Map(), det = [];
    for (let ci = 0; ci < C.length; ci += 5) {
      if (!matchQuery(f, s, ix, ci, C)) continue;
      const o = outs[C[ci]];
      if (f.whose && f.whose !== 'any') { const so = mOwn(sMeta(ix, C[ci + 2])), oo = o === 'home' ? 1 : o === 'away' ? 2 : 0; if (!oo) continue; if (f.whose === 'own' ? so !== oo : (so === 0 || so === oo)) continue; }
      hit.set(o, (hit.get(o) || 0) + 1); if (wantList && det.length < 4) det.push(ci);
    }
    if (!hit.size) return;
    out.fired++;
    let pick = null;
    const mx = Math.max(...hit.values()), tops = [...hit].filter(([, c]) => c === mx);
    if (tops.length === 1) { pick = tops[0][0]; out.picks++; out.ps.push(expOf(s, row, pick)); out.pg.push(1 / outs.length); if (pick === row.res) out.right++; }
    if (wantList && out.list.length < 400) out.list.push({ mi, pick, hit: [...hit.keys()], det });
  });
  out.base = sig(out.right, out.ps); out.guess = sig(out.right, out.pg);
  if (f.target === 'scorer') { const br = out.pbase.length ? out.pbase.filter(Boolean).length / out.pbase.length : 0; out.prate = br; out.pz = sig(out.scored, Array(out.players).fill(br)); }
  return out;
}
const ranSeasons = sel => SEAS.filter(s => s.idx && (sel === 'all' || !sel || s.id === sel));
function evalAll(f, sel, wantList) { const per = ranSeasons(sel).map(s => ({ s, r: evalSeason(s, f, wantList) })); return per; }
;
/* js/research/view.js */
/* ---- view ---- */
const pctS = x => (x * 100).toFixed(0) + '%';
function heldUp(r, scorer) { const z = scorer ? r.pz : r.base; const n = scorer ? r.players : r.picks; return n >= 20 && z.p < 0.05; }
function renderResearch() {
  const el = $('resBody'); if (!el) return;
  const tabs = [['seasons', 'Seasons'], ['search', 'Search'], ['rules', 'Test an idea']];
  const ran = SEAS.filter(s => s.idx).length;
  el.innerHTML = `<div class="card"><div class="hd"><div><h2>Research</h2><div class="sub">Decode past seasons and test ideas on them.</div></div></div>
    <div class="pills" role="tablist" aria-label="Research sections" style="margin-bottom:0">${tabs.map(([k, l]) => `<button role="tab" data-rtab="${k}" aria-selected="${RS.tab === k}">${l}</button>`).join('')}</div></div>
    <div id="rsPane">${RS.tab === 'seasons' ? seasonsHTML() : !ran ? `<div class="card"><p class="empty">Add a season and press Run first. Search and idea tests work on decoded seasons.</p><button data-ract="tab-seasons">Go to Seasons</button></div>` : RS.tab === 'search' ? searchHTML() : rulesHTML()}</div>`;
  if (RUN) runProgress();
  animateIn(el);
}
// seasons prepared with the site (data/seasons/index.json): one click loads them
function shipButtons() {
  if (!RS.ship) { RS.ship = []; fetch('data/seasons/index.json').then(r => r.json()).then(x => { RS.ship = x; if (view === 'research') renderResearch(); }).catch(() => {}); }
  return RS.ship.filter(x => !SEAS.some(s => s.name === x.name)).map(x => `<button data-ract="ship" data-file="${esc(x.file)}">Load ${esc(x.name)} <span class="num">(${x.games} games)</span></button>`).join('');
}
function seasonsHTML() {
  const used = S.set.useBt && S.set.bt;
  const sum = SEAS.filter(s => s.report);
  const tot = sum.reduce((a, s) => { const l = s.report.lean; return { k: a.k + l.k, n: a.n + l.n, mu: a.mu + l.mu }; }, { k: 0, n: 0, mu: 0 });
  return `<div class="card"><div style="display:flex;gap:8px;flex-wrap:wrap;align-items:end">
      ${shipButtons()}<button class="${RS.ship?.length ? '' : 'pri'}" data-ract="add">Add a season file</button>
      <label>Random comparisons<select id="rsTrials">${[[100, '100 (fastest)'], [150, '150'], [300, '300 (same as live picks)']].map(([v, l]) => `<option value="${v}"${RS.trials == v ? ' selected' : ''}>${l}</option>`).join('')}</select></label>
      <label class="small" style="display:flex;gap:6px;align-items:center;min-height:44px"><input type="checkbox" id="rsTuned"${RS.tuned ? ' checked' : ''}${used ? '' : ' disabled'}> Run with my tuned weights${used ? '' : ' (none applied yet)'}</label><label class="small" style="display:flex;gap:6px;align-items:center;min-height:44px"><input type="checkbox" id="rsChain"${RS.chain ? ' checked' : ''}> Also run the next-match check (slower)</label></div>
    ${used ? `<p class="small" style="margin-top:8px">Live picks use weights tuned on <b>${esc(S.set.bt.name)}</b>. <button class="link" data-ract="untune">Stop using them</button></p>` : ''}
    ${!idbOK ? '<p class="small muted">This browser is not saving seasons, so they stay only until you close the page.</p>' : ''}
    ${sum.length > 1 ? `<p style="margin-top:10px"><b>All decoded seasons together:</b> picks right ${tot.k} of ${tot.n} (${tot.n ? pctS(tot.k / tot.n) : '–'}). Guessing gets about ${tot.mu.toFixed(0)} (${tot.n ? pctS(tot.mu / tot.n) : '–'}).</p>` : ''}</div>
    ${SEAS.length ? SEAS.map(seasonCard).join('') : '<p class="muted">Load a season to decode it. Search and idea tests then work on it.</p>'}`;
}
function seasonCard(s) {
  const running = RUN?.s === s, r = s.report;
  const status = running ? `<div class="prog" style="margin-top:10px"><i id="rsBar"></i></div><p class="small muted num" id="rsTxt" style="margin-top:8px">Starting…</p><div class="skel" aria-hidden="true"><i></i><i></i><i></i><i></i></div><div style="margin-top:12px"><button data-ract="stop">Stop</button></div>`
    : `<div style="display:flex;gap:8px;flex-wrap:wrap;margin-top:10px"><button class="${s.idx ? '' : 'pri'}" data-ract="run" data-sid="${esc(s.id)}"${RUN ? ' disabled' : ''}>${s.idx ? 'Run again' : 'Run'}</button>${r ? `<button data-ract="rep" data-sid="${esc(s.id)}">${RS.open === s.id ? 'Hide report' : 'Show report'}</button>` : ''}<button class="link" data-ract="del" data-sid="${esc(s.id)}">Remove</button></div>`;
  const line = r ? `Picks right ${r.lean.k} of ${r.lean.n} (${r.lean.n ? pctS(r.lean.k / r.lean.n) : '–'}), guessing ${r.lean.n ? pctS(r.lean.mu / r.lean.n) : '–'}. Decoded ${esc(s.at)}${s.tuned ? ' with tuned weights' : ''}.` : 'Not decoded yet. Press Run to decode every match.';
  const ch = (s.rows || []).filter(x => x.chain && x.res), chLine = ch.length ? ` Next-match check right ${ch.filter(x => x.chain === x.res).length} of ${ch.length} (${pctS(ch.filter(x => x.chain === x.res).length / ch.length)}), guessing ${pctS(ch.reduce((a, x) => a + 1 / x.outs.length, 0) / ch.length)}.` : '';
  return `<div class="card"><h2>${esc(s.name)}</h2><p class="small muted" style="margin-top:4px">${s.matches?.length || 0} matches. ${line}${chLine}</p>${status}${RS.open === s.id && r && !running ? btReportHTML(s, r) : ''}</div>`;
}
const yes = p => p < 0.05;
function verdictLine(s, what) {
  if (!s.n) return `No ${what} were made.`;
  const pct = x => (x * 100).toFixed(1) + '%';
  return `${s.k} of ${s.n} right (${pct(s.k / s.n)}). Guessing would get about ${s.mu.toFixed(0)} (${pct(s.mu / s.n)}). ` +
    (yes(s.p) ? `That beats guessing; luck alone does this well ${s.p < 0.001 ? 'less than 1 time in 1,000' : `about ${Math.max(1, Math.round(s.p * 100))} times in 100`}.` : `That is what guessing produces (luck alone does at least this well ${Math.round(s.p * 100)} times in 100).`);
}
function btReportHTML(s, r) {
  const pct = x => (x * 100).toFixed(0) + '%', lbl = o => o === 'draw' ? 'Draw' : o === 'home' ? 'Home win' : 'Away win';
  const kp = [[r.lean.n ? `${r.lean.k} of ${r.lean.n}` : '–', 'Picks right'], [r.lean.n ? pct(r.lean.k / r.lean.n) : '–', `Guessing: ${r.lean.n ? pct(r.lean.mu / r.lean.n) : '–'}`],
    [`${r.top.k} of ${r.top.n}`, 'Top-rated result right, every match'], [r.sp.n ? `${r.sp.w} of ${r.sp.n}` : '–', 'Score picks exactly right'], [r.sc.n ? `${r.sc.w} of ${r.sc.n}` : '–', 'Scorer picks that scored']];
  const sigTag = b => b.n < 20 ? '<span class="muted">too few</span>' : yes(b.base?.p ?? b.p) ? '<b style="color:var(--home)">beats the odds</b>' : '<span class="muted">like guessing</span>';
  const overall = yes(r.lean.p) && yes(r.leanBase.p) ? 'The picks beat guessing and beat simply following how often each result happens.'
    : yes(r.lean.p) ? `The picks beat a pure guess, but not by more than you get from how often each result happens (${lbl(r.fav).toLowerCase()}s were ${pct(r.rate[r.fav])} of matches).`
    : 'Over this season the connections did not predict results better than chance.';
  const topLine = r.topBase && yes(r.top.p) && !yes(r.topBase.p) ? ` That is only because home wins are common: always picking the home team got ${pct(r.rate.home || 0)}.` : '';
  const catRows = Object.entries(r.cats).filter(([, c]) => c.n >= 20).sort((a, b) => b[1].z - a[1].z);
  const stand = 2.9;
  const rowsOK = (s.rows || []).length;
  return `<div class="kpis" style="margin-top:16px">${kp.map(([v, l]) => `<div class="kpi"><b>${v}</b><span>${l}</span></div>`).join('')}</div>
  <h3 style="margin-top:18px">Verdict</h3>
  <p>${esc(verdictLine(r.lean, 'picks'))}</p><p>${esc(overall)}</p>
  <p class="small muted">Picking the top-rated result in every match: ${esc(verdictLine(r.top, 'picks'))}${esc(topLine)} Always picking ${lbl(r.fav).toLowerCase()} would have been right ${pct(r.rate[r.fav])} of the time.</p>
  <h3 style="margin-top:18px">Does a stronger connection mean a better pick?</h3>
  <div class="scroll"><table><thead><tr><th>Strength</th><th>Matches</th><th>Right</th><th>Guessing</th><th></th></tr></thead><tbody>${r.byZ.map(b => `<tr><td>${b.t === 0 ? 'Any above random' : `${b.t} or more`}</td><td>${b.n}</td><td>${b.n ? `${b.k} (${pct(b.k / b.n)})` : '–'}</td><td>${b.n ? pct(b.mu / b.n) : '–'}</td><td>${sigTag(b)}</td></tr>`).join('')}</tbody></table></div>
  <p class="small muted">If the method works, "Right" should climb as strength goes up. "Beats the odds" also allows for how often each result happens.</p>
  <h3 style="margin-top:18px">Picks by result</h3>
  <div class="scroll"><table><thead><tr><th>Pick</th><th>Made</th><th>Right</th><th>How often it happened</th></tr></thead><tbody>${r.byOut.map(b => `<tr><td>${lbl(b.o)}</td><td>${b.n}</td><td>${b.n ? `${b.w} (${pct(b.w / b.n)})` : '–'}</td><td>${pct(b.base)}</td></tr>`).join('')}</tbody></table></div>
  <h3 style="margin-top:18px">Which rule types worked</h3>
  <p class="small muted">How often the result each rule type favoured happened. The dashed line is guessing. With about ${r.ncats} rule types at once, one or two look good by luck, so a rule only stands out at strength ${stand} or more.</p>
  <div class="bars">${catRows.map(([k, c]) => `<div class="bar"><span>${esc(GE.CATS[k] || k)}</span><div class="tr"><div class="fl" data-wk="bt-${esc(s.id)}-${k}" data-w="${(c.w / c.n * 100).toFixed(1)}"></div><div class="mid" style="left:${(c.base / c.n * 100).toFixed(1)}%"></div></div><span class="vv">${c.w} of ${c.n} · ${c.z >= stand ? '<b style="color:var(--home)">stands out</b>' : c.z <= -stand ? 'worse than guessing' : `strength ${c.z >= 0 ? '+' : ''}${c.z.toFixed(1)}`}</span></div>`).join('') || '<p class="empty">No rule type fired often enough.</p>'}</div>
  <h3 style="margin-top:18px">Scores and scorers</h3>
  <p>Score picks were exactly right ${r.sp.w} of ${r.sp.n} times (${r.sp.n ? pct(r.sp.w / r.sp.n) : '–'}). The most common score was ${esc(r.common[0])} (${r.common[1]} times), so always picking it would have got ${r.n ? pct(r.common[1] / r.n) : '–'}.</p>
  <p>Of all the players listed, ${pct(r.sc.rate)} scored. ${r.pzBy.slice(1).map(b => b.n ? `Strength ${b.t}+: ${b.w} of ${b.n} scored (${pct(b.w / b.n)})` : '').filter(Boolean).join('. ')}.</p>
  <div style="display:flex;gap:8px;flex-wrap:wrap;margin-top:14px">${S.set.useBt && S.set.bt?.name === s.name ? '' : `<button data-ract="tune" data-sid="${esc(s.id)}">Tune live picks on this season</button>`}${rowsOK ? `<button data-ract="list" data-sid="${esc(s.id)}">${RS.list === s.id ? 'Hide matches' : 'Show every match'}</button>` : ''}</div>
  <p class="small muted" style="margin-top:6px">Tuning moves weights toward the rule types that did best here. Judge it on a different season: tick "Run with my tuned weights" and run another season.</p>
  ${RS.list === s.id ? btListHTML(s) : ''}`;
}
function btListHTML(s) {
  const lbl = (r, o) => !o ? '<span class="muted">No pick</span>' : o === 'draw' ? 'Draw' : esc(o === 'home' ? r.home : r.away);
  const f = RS.filter || 'all';
  const rows = s.rows.map((r, i) => [r, i]).filter(([r]) => !r.err && (f === 'all' || (f === 'picks' && r.lean) || (f === 'hits' && r.lean && r.lean === r.res) || (f === 'miss' && r.lean && r.lean !== r.res)));
  return `<div class="pills" role="tablist" style="margin-top:14px">${[['all', 'All'], ['picks', 'Picks only'], ['hits', 'Right'], ['miss', 'Wrong']].map(([k, l]) => `<button role="tab" data-rfil="${k}" aria-selected="${f === k}">${l}</button>`).join('')}</div>
  <div class="scroll" style="max-height:520px;overflow:auto;margin-top:8px"><table><thead><tr><th>Date</th><th>Match</th><th>Pick</th><th>Score</th><th>Score pick</th><th>Scorer pick</th><th></th></tr></thead><tbody>${rows.map(([r, i]) =>
    `<tr><td style="white-space:nowrap">${esc(r.date)}</td><td>${esc(r.home)} vs ${esc(r.away)}</td><td>${lbl(r, r.lean)}${r.lean ? (r.lean === r.res ? ' <b style="color:var(--home)">✓</b>' : ' <span class="muted">✗</span>') : ''}</td><td>${esc(r.score)}</td><td>${esc(r.scorePick || '–')}${r.scorePick && r.scorePick === r.score ? ' <b style="color:var(--home)">✓</b>' : ''}</td><td>${esc(r.scorer || '–')}${r.scorer ? (r.scorers.includes(r.scorer) ? ' <b style="color:var(--home)">✓</b>' : ' <span class="muted">✗</span>') : ''}</td><td><button class="link" data-ropen="${esc(s.id)}:${i}">Open</button></td></tr>`).join('') || '<tr><td colspan="7" class="empty">Nothing here.</td></tr>'}</tbody></table></div>`;
}

/* search */
const catOpts = (v) => `<option value="">Any</option>${CATK().map((k, i) => `<option value="${i}"${String(v) === String(i) ? ' selected' : ''}>${esc(GE.CATS[k])}</option>`).join('')}`;
const ckOpts = (v) => `<option value="">Any</option>${CKK().map((k, i) => `<option value="${i + 1}"${String(v) === String(i + 1) ? ' selected' : ''}>${esc(GE.CIPHERS[k].name)}</option>`).join('')}`;
const seasonOpts = v => `<option value="all">All decoded seasons</option>${SEAS.filter(s => s.idx).map(s => `<option value="${esc(s.id)}"${v === s.id ? ' selected' : ''}>${esc(s.name)}</option>`).join('')}`;
const hopOpts = v => `<option value="1"${+v === 1 ? ' selected' : ''}>Exact or through one link</option><option value="0"${+v === 0 ? ' selected' : ''}>Exact matches only</option>`;
function searchHTML() {
  const q = RS.qf;
  return `<div class="card"><h3>Search the seasons</h3><p class="small muted">Type a number (like 47), a name (Liverpool, Salah) or a word (eclipse, Jesuit). You'll see every match where it was decoded and connected to a result, and how often that result happened.</p>
    <form id="rsSearch" style="display:flex;gap:8px;flex-wrap:wrap;margin-top:10px"><input id="rsQ" value="${esc(RS.q)}" placeholder="47, Liverpool, eclipse…" aria-label="Search" style="flex:1;min-width:180px"><button class="pri" type="submit">Search</button></form>
    <div class="grid" style="margin-top:10px"><label>Seasons<select data-qf="season">${seasonOpts(q.season)}</select></label><label>Rule type<select data-qf="cat">${catOpts(q.cat)}</select></label><label>Cipher<select data-qf="ck">${ckOpts(q.ck)}</select></label><label>Links<select data-qf="hop">${hopOpts(q.hop)}</select></label></div></div>
    <div id="rsOut">${RS.searchRes ? resultsHTML(RS.searchRes, false) : ''}</div>`;
}
function doSearch() {
  const q = String(RS.q || '').trim(); if (!q) { RS.searchRes = null; return; }
  const f = { target: 'result', cat: RS.qf.cat, ck: RS.qf.ck, hop: +RS.qf.hop, whose: 'any', grp: '', kind: '', twin: false, num: /^-?\d+$/.test(q) ? +q : '', text: /^-?\d+$/.test(q) ? '' : q.toLowerCase() };
  RS.searchRes = { f, q, per: evalAll(f, RS.qf.season, true) };
}
function resultsHTML(res, isRule) {
  const per = res.per, scorer = res.f.target === 'scorer';
  if (!per.length) return '<div class="card"><p class="empty">No decoded seasons match that choice.</p></div>';
  if (scorer) {
    const T = per.reduce((a, { r }) => ({ p: a.p + r.players, s: a.s + r.scored, b: a.b + r.prate * r.players }), { p: 0, s: 0, b: 0 });
    const held = per.filter(({ r }) => heldUp(r, true)).length;
    return `<div class="card"><h3>${isRule ? 'How this idea did' : 'Results'}</h3>
      <p style="margin-top:6px">${T.p ? `It picked out ${T.p} players. ${T.s} of them scored (${pctS(T.s / T.p)}). Players in general scored ${T.p ? pctS(T.b / T.p) : '–'} of the time.` : 'It never fired for a player.'}</p>
      ${badge(held, per.length)}
      <div class="scroll" style="margin-top:10px"><table><thead><tr><th>Season</th><th>Players picked</th><th>Scored</th><th>All players</th><th></th></tr></thead><tbody>${per.map(({ s, r }) => `<tr><td>${esc(s.name)}</td><td>${r.players}</td><td>${r.players ? `${r.scored} (${pctS(r.scored / r.players)})` : '–'}</td><td>${pctS(r.prate)}</td><td>${r.players < 20 ? '<span class="muted">too few</span>' : heldUp(r, true) ? '<b style="color:var(--home)">beats the odds</b>' : '<span class="muted">like chance</span>'}</td></tr>`).join('')}</tbody></table></div>
      ${listHTML(per, true)}</div>`;
  }
  const T = per.reduce((a, { r }) => ({ fired: a.fired + r.fired, picks: a.picks + r.picks, right: a.right + r.right, mu: a.mu + r.base.mu, g: a.g + r.guess.mu }), { fired: 0, picks: 0, right: 0, mu: 0, g: 0 });
  const held = per.filter(({ r }) => heldUp(r, false)).length;
  return `<div class="card"><h3>${isRule ? 'How this idea did' : `“${esc(res.q)}”`}</h3>
    <p style="margin-top:6px">${T.fired ? `${isRule ? 'It fired' : 'It connected to a result'} in ${T.fired} matches. In ${T.picks} most of its connections pointed to one result, and that result happened ${T.right} time${T.right === 1 ? "" : "s"} (${T.picks ? pctS(T.right / T.picks) : '–'}). Guessing gets about ${T.picks ? pctS(T.g / T.picks) : '–'}. Going by how often those teams won that season, you'd expect about ${T.picks ? pctS(T.mu / T.picks) : '–'}.` : 'No connections found.'}</p>
    ${T.picks ? badge(held, per.length) : ''}${T.picks ? '' : '<!--'}<p class="small muted">"Expected" allows for team strength: a team that wins a lot makes its own names and players look good, so an idea has to beat that team's real win rate.</p>${T.picks ? '' : '-->'}
    <div class="scroll" style="margin-top:10px"><table><thead><tr><th>Season</th><th>Matches</th><th>Mostly one result</th><th>Right</th><th>Expected</th><th></th></tr></thead><tbody>${per.map(({ s, r }) => `<tr><td>${esc(s.name)}</td><td>${r.fired}</td><td>${r.picks}</td><td>${r.picks ? `${r.right} (${pctS(r.right / r.picks)})` : '–'}</td><td>${r.picks ? pctS(r.base.mu / r.picks) : '–'}</td><td>${r.picks < 20 ? '<span class="muted">too few</span>' : heldUp(r, false) ? '<b style="color:var(--home)">beats the odds</b>' : '<span class="muted">like chance</span>'}</td></tr>`).join('')}</tbody></table></div>
    ${listHTML(per, false)}</div>`;
}
function badge(held, n) {
  if (n < 2) return `<p class="small muted">Test it on more than one season before trusting it.</p>`;
  return held === n ? `<p><span class="badge" style="background:var(--home)">Held up in all ${n} seasons</span></p>` : held ? `<p class="small">Beat the odds in ${held} of ${n} seasons. If it does not hold up every season, it is most likely luck.</p>` : `<p class="small muted">Did not beat the odds in any season.</p>`;
}
function connText(s, ix, ci, arr) {
  const si = arr[ci + 2], ei = arr[ci + 1], hop = arr[ci + 3], ch = arr[ci + 4];
  const o = si * 3, m = ix.S[o + 2];
  const st = sigText(ix.S[o], s.labels[ix.S[o + 1]], mForm(m), mCk(m));
  const en = ix.E[ei * 5], el = s.labels[ix.E[ei * 5 + 1]];
  return `${esc(st)}${hop ? ` <span class="muted small">→ ${esc(s.labels[ch] || 'link')}</span>` : ''} <span class="muted">meets</span> ${esc(el.replace(/#/g, en))}${/#/.test(el) ? '' : ` <b>${en}</b>`}`;
}
function listHTML(per, scorer) {
  const items = per.flatMap(({ s, r }) => r.list.map(x => ({ s, x }))).slice(0, 300);
  if (!items.length) return '';
  const lab = o => o === 'draw' ? 'Draw' : o === 'home' ? 'Home win' : 'Away win';
  return `<details style="margin-top:12px"><summary>Show the matches (${items.length}${items.length === 300 ? '+' : ''})</summary><div class="scroll" style="max-height:560px;overflow:auto;margin-top:8px"><table><thead><tr><th>Date</th><th>Match</th><th>Connection</th><th>${scorer ? 'Player' : 'Points to'}</th><th>Result</th><th></th></tr></thead><tbody>${items.map(({ s, x }) => {
    const row = s.rows[x.mi], ix = s.idx[x.mi];
    if (scorer) return `<tr><td style="white-space:nowrap">${esc(row.date)}</td><td>${esc(row.home)} vs ${esc(row.away)}</td><td class="small">${x.ci != null ? connText(s, ix, x.ci, ix.PC) : ''}</td><td>${esc(s.labels[ix.P[x.pi * 2]])}</td><td>${x.sc ? '<b style="color:var(--home)">Scored ✓</b>' : '<span class="muted">No goal</span>'}</td><td>${s.matches?.[x.mi] ? `<button class="link" data-ropen="${esc(s.id)}:${x.mi}">Open</button>` : ''}</td></tr>`;
    return `<tr><td style="white-space:nowrap">${esc(row.date)}</td><td>${esc(row.home)} vs ${esc(row.away)}</td><td class="small">${x.det.slice(0, 2).map(ci => connText(s, ix, ci, ix.C) + ` <span class="small" style="color:${OC[ix.outs.split(',')[ix.C[ci]]]}">(${lab(ix.outs.split(',')[ix.C[ci]])})</span>`).join('<br>')}</td><td>${x.pick ? lab(x.pick) : '<span class="muted">Split evenly</span>'}</td><td>${esc(row.score)} ${x.pick ? (x.pick === row.res ? '<b style="color:var(--home)">✓</b>' : '<span class="muted">✗</span>') : ''}</td><td>${s.matches?.[x.mi] ? `<button class="link" data-ropen="${esc(s.id)}:${x.mi}">Open</button>` : ''}</td></tr>`;
  }).join('')}</tbody></table></div></details>`;
}

/* rule tester */
function ruleName(f) {
  const bits = [];
  bits.push(f.target === 'scorer' ? 'Scorer idea:' : 'Result idea:');
  bits.push(f.cat !== '' ? GE.CATS[CATK()[+f.cat]] : 'any decode');
  if (f.ck) bits.push(`in ${GE.CIPHERS[CKK()[+f.ck - 1]].name}`);
  if (f.twin) bits.push('(same value in two ciphers)');
  if (f.text) bits.push(`containing “${f.text}”`);
  if (f.num !== '' && f.num != null) bits.push(`= ${f.num}`);
  if (f.whose === 'own') bits.push(f.target === 'scorer' ? '· his own team' : '· the team’s own'); if (f.whose === 'opp') bits.push('· the other team’s');
  bits.push('meets'); bits.push(f.grp !== '' ? GRPS[+f.grp][1].toLowerCase() : f.target === 'scorer' ? 'his goal counts' : 'any record');
  if (f.kind !== '' && f.target !== 'scorer') bits.push(`(${KINDN[KINDS[+f.kind]]})`);
  bits.push(+f.hop ? '· exact or one link' : '· exact only');
  return bits.join(' ');
}
function rulesHTML() {
  const f = RS.rule, sc = f.target === 'scorer';
  const grpOpts = `<option value="">Any</option>${GRPS.map(([k, l], i) => (sc ? k.startsWith('p') : !k.startsWith('p')) ? `<option value="${i}"${String(f.grp) === String(i) ? ' selected' : ''}>${l}</option>` : '').join('')}`;
  const kindOpts = `<option value="">Any</option>${KINDS.slice(0, 6).map((k, i) => `<option value="${i}"${String(f.kind) === String(i) ? ' selected' : ''}>${KINDN[k]}</option>`).join('')}`;
  const saved = S.set.rules || [];
  return `<div class="card"><h3>Test an idea</h3><p class="small muted">Build an idea the way you'd say it, for example "a team's own name in Reverse Ordinal meets its season record". It is checked against every decoded season.</p>
    <div class="grid" style="margin-top:10px">
      <label>What it predicts<select data-rf="target"><option value="result"${!sc ? ' selected' : ''}>Match result</option><option value="scorer"${sc ? ' selected' : ''}>Goalscorer</option></select></label>
      <label>What is decoded<select data-rf="cat">${catOpts(f.cat)}</select></label>
      <label>Cipher<select data-rf="ck">${ckOpts(f.ck)}</select></label>
      <label>Whose<select data-rf="whose"><option value="any">Anyone's</option><option value="own"${f.whose === 'own' ? ' selected' : ''}>${sc ? "His own team's" : 'The team it points to'}</option><option value="opp"${f.whose === 'opp' ? ' selected' : ''}>The other team's</option></select></label>
      <label>Meets which number<select data-rf="grp">${grpOpts}</select></label>
      ${sc ? '' : `<label>Record shape<select data-rf="kind">${kindOpts}</select></label>`}
      <label>Links<select data-rf="hop">${hopOpts(f.hop)}</select></label>
      <label>Only this number (optional)<input data-rf="num" inputmode="numeric" value="${esc(f.num)}" placeholder="e.g. 33"></label>
      <label>Decode contains (optional)<input data-rf="text" value="${esc(f.text)}" placeholder="e.g. Salah, eclipse"></label></div>
    <label class="small" style="display:flex;gap:6px;align-items:center;margin-top:8px"><input type="checkbox" data-rf="twin"${f.twin ? ' checked' : ''}> Only phrases with the same value in two ciphers</label>
    <p class="small" style="margin-top:8px"><b id="rsName">${esc(ruleName(f))}</b></p>
    <div style="display:flex;gap:8px;flex-wrap:wrap;margin-top:8px"><button class="pri" data-ract="test">Test it</button><button data-ract="save">Save idea</button><button class="link" data-ract="reset">Start over</button></div></div>
    <div id="rsRule">${RS.ruleRes ? resultsHTML(RS.ruleRes, true) : ''}</div>
    ${saved.length ? `<div class="card"><h3>Saved ideas</h3>${saved.map((r, i) => `<div class="find" style="grid-template-columns:minmax(0,1fr) auto"><div><b class="small">${esc(ruleName(r.f))}</b><div class="small muted">${esc(r.last || 'Not tested yet')}</div></div><div style="display:flex;gap:6px"><button data-ract="load" data-ri="${i}">Test</button><button class="link" data-ract="unsave" data-ri="${i}">Delete</button></div></div>`).join('')}</div>` : ''}`;
}
function summaryOf(res) {
  const per = res.per;
  if (res.f.target === 'scorer') { const p = per.reduce((a, { r }) => a + r.players, 0), s = per.reduce((a, { r }) => a + r.scored, 0); return `${s} of ${p} picked players scored · held up in ${per.filter(({ r }) => heldUp(r, true)).length} of ${per.length} seasons`; }
  const k = per.reduce((a, { r }) => a + r.right, 0), n = per.reduce((a, { r }) => a + r.picks, 0); return `${k} of ${n} right (${n ? pctS(k / n) : '–'}) · held up in ${per.filter(({ r }) => heldUp(r, false)).length} of ${per.length} seasons`;
}
function testRule() { RS.ruleRes = { f: { ...RS.rule, hop: +RS.rule.hop }, per: evalAll({ ...RS.rule, hop: +RS.rule.hop, text: String(RS.rule.text || '').toLowerCase().trim() }, 'all', true) }; }
;
/* js/research/events.js */
/* ---- events ---- */
document.addEventListener('click', async e => {
  const b = e.target.closest('[data-rtab],[data-ract],[data-rfil],[data-ropen]'); if (!b || !b.closest('#resBody')) return;
  if (b.dataset.rtab) { RS.tab = b.dataset.rtab; renderResearch(); return; }
  if (b.dataset.rfil) { RS.filter = b.dataset.rfil; renderResearch(); return; }
  if (b.dataset.ropen) { const [sid, i] = b.dataset.ropen.split(':'); const s = SEAS.find(x => x.id === sid), m = s?.matches?.[+i]; if (!m) return; S.game = loadGame(clone(m.game)); whyTab = null; touch(); location.hash = '#prediction'; showView(); toast(`Loaded ${m.title}. Final score ${m.result.home}-${m.result.away}`); return; }
  const a = b.dataset.ract, s = SEAS.find(x => x.id === b.dataset.sid);
  if (a === 'add') $('fileIn').click();
  else if (a === 'ship') { b.disabled = true; b.textContent = 'Loading…'; try { await loadBacktest(await fetch('data/seasons/' + b.dataset.file).then(r => r.json())); } catch (err) { toast('That season could not be loaded'); } renderResearch(); }
  else if (a === 'tab-seasons') { RS.tab = 'seasons'; renderResearch(); }
  else if (a === 'run') seasonRun(s);
  else if (a === 'stop') { if (RUN) RUN.cancel = true; }
  else if (a === 'rep') { RS.open = RS.open === s.id ? null : s.id; renderResearch(); }
  else if (a === 'list') { RS.list = RS.list === s.id ? null : s.id; renderResearch(); }
  else if (a === 'del') { if (RUN?.s === s) RUN.cancel = true; SEAS = SEAS.filter(x => x !== s); try { await IDB.del(s.id); } catch (err) {} renderResearch(); toast(`${s.name} removed`); }
  else if (a === 'tune') btApply(s, true);
  else if (a === 'untune') btApply(null, false);
  else if (a === 'test') { testRule(); renderResearch(); }
  else if (a === 'reset') { RS.rule = { target: 'result', cat: '', ck: '', whose: 'any', grp: '', kind: '', hop: 1, num: '', text: '', twin: false }; RS.ruleRes = null; renderResearch(); }
  else if (a === 'save') { testRule(); S.set.rules = [{ f: { ...RS.rule }, last: summaryOf(RS.ruleRes) }, ...(S.set.rules || [])].slice(0, 40); persist(); renderResearch(); toast('Idea saved'); }
  else if (a === 'load') { const r = S.set.rules[+b.dataset.ri]; if (!r) return; RS.rule = { ...r.f }; testRule(); r.last = summaryOf(RS.ruleRes); persist(); renderResearch(); }
  else if (a === 'unsave') { S.set.rules.splice(+b.dataset.ri, 1); persist(); renderResearch(); }
});
document.addEventListener('change', e => {
  const t = e.target; if (!t.closest?.('#resBody')) return;
  if (t.id === 'rsTrials') RS.trials = +t.value;
  else if (t.id === 'rsTuned') RS.tuned = t.checked;
  else if (t.id === 'rsChain') RS.chain = t.checked;
  else if (t.dataset.qf) { RS.qf[t.dataset.qf] = t.value; if (RS.q) { doSearch(); $('rsOut').innerHTML = resultsHTML(RS.searchRes, false); } }
  else if (t.dataset.rf && !(t.tagName === 'INPUT' && t.type !== 'checkbox')) { RS.rule[t.dataset.rf] = t.type === 'checkbox' ? t.checked : t.value; if (t.dataset.rf === 'target') { RS.rule.grp = ''; RS.ruleRes = null; } renderResearch(); }
});
document.addEventListener('input', e => { const t = e.target; if (!t.closest?.('#resBody') || !t.dataset.rf || t.tagName !== 'INPUT' || t.type === 'checkbox') return; RS.rule[t.dataset.rf] = t.value; const n = $('rsName'); if (n) n.textContent = ruleName(RS.rule); });
document.addEventListener('submit', e => { if (e.target.id !== 'rsSearch') return; e.preventDefault(); RS.q = $('rsQ').value; doSearch(); $('rsOut').innerHTML = RS.searchRes ? resultsHTML(RS.searchRes, false) : ''; animateIn($('rsOut')); });
BOOT.push(seasonsLoad);
;
/* js/app/tools.js */
/* ---------- tools: date calculator, library ---------- */
const TOOLS = [['library', 'Phrases'], ['clubs', 'Clubs'], ['seasons', 'Seasons'], ['lookup', 'Ciphers & number lookup'], ['dates', 'Date calculator']];
function renderTools() {
  $('toolTabs').innerHTML = TOOLS.map(([k, l]) => `<button role="tab" data-tool="${k}" aria-selected="${toolTab === k}">${l}</button>`).join('');
  for (const [k] of TOOLS) $('tool-' + k).hidden = k !== toolTab;
  if (toolTab === 'dates') renderDates(); if (toolTab === 'library') renderLib(); if (toolTab === 'clubs') renderClubs(); if (toolTab === 'seasons') renderSeasons();
}
$('toolTabs').addEventListener('click', e => { const b = e.target.closest('[data-tool]'); if (b) { toolTab = b.dataset.tool; renderTools(); } });
function datePicks() {
  const g = S.game, gt = GE.pd(g.date), L = [['Match date', g.date], ['Today', today()]], iso = t => new Date(t).toISOString().slice(0, 10), st = one(cfg().stat || 'goals');
  for (const p of g.people || []) {
    if (!p.name) continue; const bt = GE.pd(p.born);
    if (!isNaN(bt)) { L.push([`${p.name}: born`, p.born]); if (!isNaN(gt) && bt < gt) { const an = GE.anniv(bt, gt); L.push([`${p.name}: last birthday`, iso(an.last)], [`${p.name}: next birthday`, iso(an.next)]); } }
    if (p.lastGoal) L.push([`${p.name}: last ${st}`, p.lastGoal]); if (p.lastVs) L.push([`${p.name}: last ${st} vs opponent`, p.lastVs]);
  }
  for (const k of g.keyDates || []) { const kt = GE.pd(k.date); if (isNaN(kt) || !k.label) continue; L.push([k.label, k.date]); if (!isNaN(gt) && kt < gt) { const an = GE.anniv(kt, gt); if (an.last !== kt) L.push([`${k.label}: last anniversary`, iso(an.last)]); L.push([`${k.label}: next anniversary`, iso(an.next)]); } }
  return L;
}
function dateCard(w) {
  const v = S.dc[w], t = GE.pd(v);
  return `<span class="dc-k">${w === 'a' ? 'From' : 'To'}</span><div class="big">${isNaN(t) ? 'Pick a date' : esc(GE.fmt(t))}</div><label>Date<input type="date" data-dc="${w}" value="${esc(v)}"></label>
    <label>Or fill from<select data-pick="${w}"><option value="">Choose…</option>${datePicks().map(([l, d]) => `<option value="${esc(d)}">${esc(l)} · ${esc(d)}</option>`).join('')}</select></label>`;
}
const numTable = t => `<div><h3 class="dn-h">${esc(GE.fmt(t))}</h3><table class="ntab">${GE.dateNums(t).map(r => `<tr class="${r.kind || ''}"><td>${esc(r.t)}</td><td class="n">${nb(r.n)}</td></tr>`).join('')}</table></div>`;
function renderDates(typed) {
  // until you pick a date yourself, the first follows the open match and the second follows today (so a new day moves it on)
  const dc = S.dc; if (dc.aMine === undefined) dc.aMine = !!dc.a && dc.a !== S.game.date; // older saves: a first date other than the match's was picked by you
  if (!dc.aMine || !dc.a) { dc.a = S.game.date || today(); dc.aMine = false; } if (!dc.bMine || !dc.b) { dc.b = today(); dc.bMine = false; }
  for (const w of ['a', 'b']) { // a field you are typing in is kept, so the cursor moves on from month to day to year
    const el = $(w === 'a' ? 'dcA' : 'dcB'), big = w === typed && el.querySelector('.big');
    if (big) big.textContent = GE.fmt(GE.pd(dc[w])); else el.innerHTML = dateCard(w);
  }
  const a = GE.pd(dc.a), b = GE.pd(dc.b);
  if (isNaN(a) || isNaN(b)) { $('dRes').innerHTML = '<p class="empty">Pick two dates.</p>'; $('dTabs').innerHTML = ''; return; }
  const [lo, hi] = a <= b ? [a, b] : [b, a], bd = GE.breakdown(lo, hi, dc.units, dc.incl), D = GE.durations(lo, hi, dc.incl);
  const part = (n, u) => `${nb(n)}<small>${u}${n === 1 ? '' : 's'}</small>`;
  const main = [bd.y != null && part(bd.y, 'Year'), bd.m != null && part(bd.m, 'Month'), bd.w != null && part(bd.w, 'Week'), bd.d != null && part(bd.d, 'Day')].filter(Boolean).join(' ');
  $('dRes').innerHTML = `<div class="muted">Time between</div><div class="span" data-n="${[bd.y, bd.m, bd.w, bd.d].filter(x => x != null).length}">${main || '–'}</div>${bd.rest ? `<div class="muted small">plus ${bd.rest} day${bd.rest === 1 ? '' : 's'}</div>` : ''}
    <div class="units">${[['y', 'Years'], ['m', 'Months'], ['w', 'Weeks'], ['d', 'Days']].map(([k, l]) => `<label><input type="checkbox" data-unit="${k}"${dc.units[k] ? ' checked' : ''}>${l}</label>`).join('')}<label><input type="checkbox" id="dcIncl"${dc.incl ? ' checked' : ''}>Include end date</label></div>
    <button class="dc-swap" id="dcSwap"><span aria-hidden="true">⇄</span> Swap dates</button>`;
  $('dTabs').innerHTML = numTable(a) + numTable(b);
}
$('tool-dates').addEventListener('change', e => {
  const t = e.target; if (t.dataset.dc && !t.value) return; // half typed
  if (t.dataset.dc) { S.dc[t.dataset.dc] = t.value; S.dc[t.dataset.dc + 'Mine'] = !!t.value; } else if (t.dataset.pick && t.value) { S.dc[t.dataset.pick] = t.value; S.dc[t.dataset.pick + 'Mine'] = true; }
  else if (t.dataset.unit) S.dc.units[t.dataset.unit] = t.checked; else if (t.id === 'dcIncl') S.dc.incl = t.checked; else return;
  renderDates(t.dataset.dc); persist();
});
// a page left open past midnight: the second date moves on to the new day when you come back to it
let dcDay = today(); const dcRoll = () => { if (dcDay === today()) return; dcDay = today(); const el = $('tool-dates'); if (el && !el.hidden && el.offsetParent) renderDates(); };
document.addEventListener('visibilitychange', () => { if (!document.hidden) dcRoll(); }); setInterval(dcRoll, 60e3);
$('tool-dates').addEventListener('click', e => { if (e.target.id === 'dcSwap') { [S.dc.a, S.dc.b] = [S.dc.b, S.dc.a]; S.dc.aMine = S.dc.bMine = true; renderDates(); persist(); } });
function renderLib() {
  $('libUse').checked = !!S.set.useLib; $('libGen').checked = S.set.skipGeneric !== false;
  { const g = (S.set.library || []).filter(genericPhrase), k = g.filter(p => libSkips(S.set, p)).length; $('libGenNote').textContent = g.length ? `${g.length} generic, ${k} skipped` : 'none in your list'; }
  const gen = p => { const why = genericPhrase(p); return why && S.set.skipGeneric !== false ? ` <span class="muted small">${why}</span> <button class="link" data-libkeep="${esc(p)}">${libSkips(S.set, p) ? 'Skipped · use anyway' : 'Used · skip'}</button>` : ''; };
  const cs = onCiphers(), f = $('libFind').value.trim(), fn = f === '' ? null : +f;
  const rows = (S.set.library || []).map((p, i) => [p, i, cs.map(([k]) => GE.gem(p, k))]).filter(([, , v]) => fn == null || v.includes(fn));
  $('libTable').innerHTML = `<thead><tr><th>Phrase</th>${cs.map(([, x]) => `<th class="n">${esc(x.short)}</th>`).join('')}<th></th></tr></thead><tbody>${rows.map(([p, i, vals]) => `<tr><td>${esc(p)}${gen(p)}</td>${vals.map(v => `<td class="n"${fn === v ? ' style="font-weight:700;color:var(--pri)"' : ''}>${nb(v)}</td>`).join('')}<td><button class="link" data-libdel="${i}">Remove</button></td></tr>`).join('') || `<tr><td colspan="${cs.length + 2}" class="empty">${fn == null ? 'The library is empty.' : `No phrase equals ${fn}.`}</td></tr>`}</tbody>`;
}
$('libGen').addEventListener('change', e => { S.set.skipGeneric = e.target.checked; renderLib(); touch(); });
$('libTable').addEventListener('click', e => { const b = e.target.closest('[data-libkeep]'); if (!b) return; const k = b.dataset.libkeep.toLowerCase(), l = S.set.libKeep || []; S.set.libKeep = l.includes(k) ? l.filter(x => x !== k) : [...l, k]; renderLib(); touch(); });
$('libUse').addEventListener('change', e => { S.set.useLib = e.target.checked; touch(); });
const libAdd = () => { const v = $('libNew').value.trim(); if (!v) return; S.set.library = S.set.library || []; if (!S.set.library.some(x => x.toLowerCase() === v.toLowerCase())) S.set.library.push(v); $('libNew').value = ''; renderLib(); touch(); };
$('libAdd').addEventListener('click', libAdd);
$('libNew').addEventListener('keydown', e => { if (e.key === 'Enter') libAdd(); });
$('libReset').addEventListener('click', () => { S.set.library = LIB_DEFAULT.slice(); renderLib(); touch(); toast('Library reset'); });
$('libFind').addEventListener('input', renderLib);
$('libTable').addEventListener('click', e => { const b = e.target.closest('[data-libdel]'); if (b) { S.set.library.splice(+b.dataset.libdel, 1); renderLib(); touch(); } });
;
/* js/app/clubs.js */
/* ---------- clubs: founded, stadium, trophies and other club dates ---------- */
let clubSel = '';
function renderClubs() {
  const cl = S.set.clubs || (S.set.clubs = clone(CLUBS_DEFAULT)), g = S.game, teams = (SPORTS[g.sport]?.teams || []).map(([n]) => n);
  const names = [...new Set([g.home.name, g.away.name, ...teams, ...Object.keys(cl)].filter(Boolean))];
  if (!clubSel || !names.includes(clubSel)) clubSel = g.home.name || names[0] || '';
  const c = cl[clubSel] || {};
  $('clubBody').innerHTML = `<div class="grid"><label>Club<select id="clubSel">${names.map(n => `<option${n === clubSel ? ' selected' : ''}>${esc(n)}</option>`).join('')}</select></label></div>
    ${clubSel ? `<div class="grid" style="margin-top:12px">
      <label>Founded (date, or just the year)<input data-club="founded" value="${esc(c.founded || '')}" placeholder="1905-03-10 or 1865"></label>
      <label>Stadium<input data-club="stadium" value="${esc(c.stadium || '')}"></label>
      <label>Stadium opened (date or year)<input data-club="opened" value="${esc(c.opened || '')}" placeholder="2019-04-03 or 1898"></label></div>
    <h3 style="margin:16px 0 6px">Other club dates</h3><p class="muted small">Last title, last trophy, cup finals, famous wins.</p>
    ${(c.dates || []).length ? `<ul class="srows">${c.dates.map((x, i) => `<li><span>${esc(x.label)} <span class="num muted">${esc(x.date)}</span></span><button class="link" data-clubdel="${i}" aria-label="Remove ${esc(x.label)}">Remove</button></li>`).join('')}</ul>` : '<p class="small muted">None yet.</p>'}
    <div class="grid"><input id="clubLab" placeholder="What happened, e.g. Won the FA Cup" aria-label="What happened"><input id="clubDate" type="date" aria-label="Date"><div><button id="clubAdd">Add date</button></div></div>` : '<p class="muted">Pick teams in Setup first.</p>'}
    <div style="margin-top:12px"><button id="clubReset">Reset all clubs to the default data</button></div>`;
}
$('clubBody').addEventListener('change', e => {
  const t = e.target; if (t.id === 'clubSel') { clubSel = t.value; renderClubs(); return; }
  if (t.dataset.club) { const cl = S.set.clubs; cl[clubSel] = { ...(cl[clubSel] || {}), [t.dataset.club]: t.value.trim() }; touch(); }
});
$('clubBody').addEventListener('click', e => {
  const t = e.target, cl = S.set.clubs;
  if (t.id === 'clubAdd') { const label = $('clubLab').value.trim(), date = $('clubDate').value; if (!label || !date) return toast('Add what happened and a date'); const c = cl[clubSel] = { ...(cl[clubSel] || {}) }; c.dates = [...(c.dates || []), { label, date }]; renderClubs(); touch(); }
  else if (t.dataset.clubdel) { cl[clubSel].dates.splice(+t.dataset.clubdel, 1); renderClubs(); touch(); }
  else if (t.id === 'clubReset') { S.set.clubs = clone(CLUBS_DEFAULT); renderClubs(); touch(); toast('Club data reset'); }
});
;
/* js/app/season-starts.js */
/* ---------- season start dates per league ---------- */
function renderSeasons() {
  const ss = S.set.seasonStarts || (S.set.seasonStarts = clone(SEASON_STARTS));
  $('seaBody').innerHTML = Object.entries(SPORTS).map(([k, p]) => `<div class="item"><h3 style="margin:0 0 6px">${esc(p.label)}</h3>
    ${(ss[k] || []).length ? `<ul class="srows">${(ss[k] || []).slice().sort().map(d => `<li><span class="num">${esc(GE.fmt(GE.pd(d)))}</span><button class="link" data-seadel="${k}|${esc(d)}" aria-label="Remove ${esc(d)}">Remove</button></li>`).join('')}</ul>` : '<p class="small muted">No dates yet.</p>'}
    <div style="display:flex;gap:8px;flex-wrap:wrap;align-items:end"><label>Opening day<input type="date" data-seanew="${k}"></label><button data-seaadd="${k}">Add date</button></div></div>`).join('') +
    `<div style="margin-top:12px"><button id="seaReset">Reset to the default dates</button></div>`;
}
$('seaBody').addEventListener('click', e => {
  const t = e.target, ss = S.set.seasonStarts;
  if (t.dataset.seaadd) { const k = t.dataset.seaadd, v = document.querySelector(`[data-seanew="${k}"]`).value; if (!v) return toast('Pick a date'); ss[k] = [...new Set([...(ss[k] || []), v])]; renderSeasons(); touch(); }
  else if (t.dataset.seadel) { const [k, d] = t.dataset.seadel.split('|'); ss[k] = (ss[k] || []).filter(x => x !== d); renderSeasons(); touch(); }
  else if (t.id === 'seaReset') { S.set.seasonStarts = clone(SEASON_STARTS); renderSeasons(); touch(); toast('Season dates reset'); }
});
;
/* js/app/settings.js */
/* ---------- settings ---------- */
let setAdv = false;
function renderSettings() {
  const st = S.set;
  // one row = short name + one short line + a switch
  const tg = (attr, on, name, hint) => `<label class="tg"><span class="tg-t"><b>${name}</b>${hint ? `<small>${hint}</small>` : ''}</span><input type="checkbox" role="switch" ${attr}${on ? ' checked' : ''}><i class="tg-sw" aria-hidden="true"></i></label>`;
  const flag = (k, name, hint) => tg(`data-flag="${k}"`, st[k], name, hint);
  const flags = list => `<div class="tg-grid">${list.map(a => flag(...a)).join('')}</div>`;
  const sel = (key, label, opts, cur) => `<label class="fld"><span>${label}</span><select data-set="${key}">${opts.map(([v, l]) => `<option value="${v}"${cur == v ? ' selected' : ''}>${l}</option>`).join('')}</select></label>`;
  const num = (key, label, val, step = 1, min) => `<label class="fld"><span>${label}</span><input type="number" step="${step}"${min != null ? ` min="${min}"` : ''} data-set="${key}" value="${val}"></label>`;
  const group = (id, title, inner) => `<section class="setgroup" id="set-${id}"><header><h3>${title}</h3></header><div>${inner}</div></section>`;
  $('setBody').innerHTML = `<div class="card setcard">
  ${group('ciphers', 'Ciphers', `<div class="cchips">${Object.entries(GE.CIPHERS).map(([k, x]) => `<label class="cchip"><input type="checkbox" data-cip="${k}"${st.ciphers[k] ? ' checked' : ''}><span>${x.name}</span></label>`).join('')}</div>
    <div class="fld-row">${num('satMin', 'Satanic ciphers count from', st.satMin ?? 300, 1, 0)}</div>`)}
  ${typeof sndSettingsHTML === 'function' ? sndSettingsHTML() : ''}
  ${group('data', 'Data', `<div class="set-btns"><button data-sact="backup">Download backup</button><button data-sact="restore">Load backup</button><input type="file" id="restoreFile" accept=".json,application/json" hidden><button data-sact="reset" class="${resetArmed ? 'warn' : ''}">${resetArmed ? 'Press again to reset' : 'Reset to defaults'}</button></div>
    <p class="small muted set-note">Saved in this browser after every change. Use a backup to move to another device. Reset keeps your picks, matches and seasons.</p>`)}
  <details class="set-adv" id="setAdv"${setAdv ? ' open' : ''}><summary><b>Advanced</b><small>How the decode counts</small></summary>
  ${group('players', 'Players', flags([
    ['nameForms', 'Name forms', 'Surname alone, Alex or Alexander'],
    ['strengthMix', 'Mixed strength', 'Records, name links and goals, a third each'],
    ['nameDay', 'Match-day boost', 'Name equals a date number or his span'],
    ['playerSpans', 'Need a timespan', 'Words alone don’t count'],
    ['playerWide', 'Wider sources', 'Own team name and founding date'],
    ['birthLinks', 'Birth ties', 'Born N days before or after his coach; draft pick'],
    ['nameTrans', 'Name translations', 'George = Jorge, John = Juan'],
    ['clubsOn', 'Club history', 'Founded, stadium, trophies (also feeds the result)']]))}
  ${group('linking', 'Linking', `<div class="fld-row">
      ${num('minNum', 'Skip record numbers below', st.minNum)}</div>
    ${flags([
    ['chains', 'Span chains', 'One span hits the date and a result'],
    ['concat', 'Records as numbers', '10-3-2 → 1032'],
    ['dropZeros', 'Drop zeros', '602 → 62'],
    ['inclusive', 'Count the end day', 'Day spans include the match day']])}`)}
  ${group('scoring', 'Scoring', flags([
    ['ruleConf', 'Rule record', 'From 20 graded matches, rules that beat guessing count more, the rest less'],
    ['numLearn', 'Numbers learn', 'From 10 finished games, numbers that beat guessing count more, the rest less'],
    ['rarity', 'Rare numbers', 'Common two-digit numbers count less, long ones more'],
    ['spanTiers', 'Span tiers', 'Days, then weeks, then months'],
    ['twoCiphers', 'Two ciphers', 'Without one number hit by two words in two ciphers, a pick is a close call']]))}
  ${group('picks', 'Picks', `<div class="fld-row">
      ${num('leanGap', 'Close call: lead under (pts)', st.leanGap)}
      ${num('drawGap', 'Draw: lead needed (pts)', st.drawGap ?? 10, 1, 0)}
      ${num('passMargin', 'Close call: total ahead under (%)', st.passMargin ?? 10, 1, 0)}
      ${num('minZ', 'Close call: strength under', st.minZ, 0.25)}
      ${num('scorerZ', 'Scorer: min strength', st.scorerZ, 0.25)}
      ${num('formDays', 'Scorer: goal within (days, 0 off)', st.formDays ?? 45, 1, 0)}
      ${sel('peakW', 'Peak links', [[0, 'Marked only'], [1, 'Count twice (default)'], [2, 'Count three times']], st.peakW ?? 1)}</div>
    ${flags([
    ['tiredPass', 'Rested team first', 'NHL: when only the leader played yesterday, the pick moves to the rested team'],
    ['patLead', 'Patterns lead', 'NHL: the pick goes to the side most patterns point to; only the rested team comes first'],
    ['oddsCap', 'No long shots', 'A result with odds of 4.00 or higher is never the pick'],
    ['lateCA', 'Coach and arena last', 'They count half, after records, team names and points'],
    ['scoresOn', 'Score decode', 'Read a final score'],
    ['affinity', 'Own-name bonus', 'Football: a team’s names count more for itself'],
    ['tune', 'Fit percentages', 'Spread the shares to match your results']])}`)}
  ${group('sources', 'Result sources', `${flags([
    ['teamUsesCoaches', 'Coaches', 'Names and dates'],
    ['teamUsesPlayers', 'Players', 'Names and dates'],
    ['useLib', 'Phrase library', 'Your saved phrases']])}
    <details class="setmore"><summary>Rule types</summary><div class="tg-grid">${Object.entries(GE.CATS).map(([k, l]) => tg(`data-cat="${k}"`, st.cats[k] !== false, l + (st.ruleConf !== false && LW[k] ? ` <span class="muted small num">×${LW[k].toFixed(2)}</span>` : ''), '')).join('')}</div></details>`)}</details></div>`;
}
document.addEventListener('toggle', e => { if (e.target.id === 'setAdv') setAdv = e.target.open; }, true);
let resetArmed = false, resetT = null;
$('setBody').addEventListener('click', e => {
  const b = e.target.closest('[data-sact]'); if (!b || b.tagName === 'SELECT') return;
  if (b.dataset.sact === 'backup') {
    const text = JSON.stringify({ format: 'gematria-picks-backup', version: 1, created: new Date().toISOString(), picks: S.picks, set: S.set, imported: S.imported || [], game: S.game }, null, 1);
    const filename = `gematria-picks-backup-${new Date().toISOString().slice(0, 10)}.json`;
    const fallback = () => { const u = URL.createObjectURL(new Blob([text], { type: 'application/json' })), aEl = document.createElement('a'); aEl.href = u; aEl.download = filename; document.body.appendChild(aEl); aEl.click(); aEl.remove(); setTimeout(() => URL.revokeObjectURL(u), 4000); toast('Backup saved'); };
    const dl = window.claude?.use ? window.claude.use('downloads') : Promise.resolve(null);
    Promise.resolve(dl).then(d => d ? d.save({ filename, data: text }).then(() => toast('Backup saved'), () => toast('Backup not saved')) : fallback()).catch(fallback);
  } else if (b.dataset.sact === 'restore') { $('restoreFile').click();
  } else if (b.dataset.sact === 'reset') {
    if (!resetArmed) { resetArmed = true; renderSettings(); clearTimeout(resetT); resetT = setTimeout(() => { resetArmed = false; if (view === 'settings') renderSettings(); }, 4000); return; }
    resetArmed = false; const keep = { library: S.set.library, libKeep: S.set.libKeep || [], clubs: S.set.clubs, seasonStarts: S.set.seasonStarts, rules: S.set.rules, bt: S.set.bt, useBt: S.set.useBt };
    S.set = { ...clone(DEF_SET), ...keep }; persist(); run(); renderSettings(); toast('Settings reset');
  }
});
$('setBody').addEventListener('change', e => { const t = e.target;
  if (t.id === 'restoreFile' && t.files[0]) {
    t.files[0].text().then(txt => {
      const o = JSON.parse(txt); if (o.format !== 'gematria-picks-backup' || !o.set) throw new Error('not a backup');
      S.set = { ...clone(DEF_SET), ...o.set };
      if (Array.isArray(o.picks)) { const ids = new Set(S.picks.map(p => p.id)); S.picks = S.picks.concat(o.picks.map(migrate).filter(p => !ids.has(p.id))); }
      if (Array.isArray(o.imported)) { S.imported = [...(S.imported || []), ...o.imported.filter(r => !(S.imported || []).some(x => x.id === r.id))]; if (typeof persistImports === 'function') persistImports(); }
      persist(true); run(); renderAllViews(); toast('Backup loaded');
    }).catch(() => toast('That file is not a Gematria Picks backup'));
    t.value = ''; return;
  } });
$('setBody').addEventListener('input', e => {
  const t = e.target, st = S.set;
  if (t.dataset.cip) st.ciphers[t.dataset.cip] = t.checked; else if (t.dataset.flag) st[t.dataset.flag] = t.checked; else if (t.dataset.cat) st.cats[t.dataset.cat] = t.checked; else if (t.dataset.set) st[t.dataset.set] = +t.value; else return;
  touch();
});
;
/* js/app/misses.js */
/* ---------- Misses: every finished match the decode got wrong, and which links carried it ----------
   Read-only. It re-runs the untuned decode of each finished prepared match (as the Track record does) and compares the
   outcome the decode put on top with the one that happened, and the scorer pick with the players who scored.
   It never changes weights, percentages or saved picks. */
const MISS = { cache: new Map(), filter: 'all', sport: 'all', busy: false, pre: null };
// Each match is read once: the daily job ships the reads in data/misses.json, and any it lacks are read here and kept in
// this browser. Reads are tied to the engine build (code1.js), so an engine change reads everything again.
const MISS_VER = (() => { const s = document.querySelector('script[src*="build/code1.js"]'); return (s && /v=([\w]+)/.exec(s.src)?.[1]) || 'dev'; })();
const MISS_LS = 'gp-miss';
const missKey = s => JSON.stringify([s.h, s.a, s.res || null, s.scorers || null, 'nums2']); // 'nums2': reads made before the Numbers page are read again
function missStore() { try { const d = JSON.parse(localStorage.getItem(MISS_LS) || 'null'); return d && d.ver === MISS_VER ? d : { ver: MISS_VER, items: {} }; } catch (e) { return { ver: MISS_VER, items: {} }; } }
function missKeep(id, key, slim) { const d = missStore(); d.items[id] = { key, x: slim }; try { localStorage.setItem(MISS_LS, JSON.stringify(d)); } catch (e) {} }
function missLoadPre() {
  if (MISS.pre) return Promise.resolve(MISS.pre);
  return fetch('data/misses.json?v=' + MISS_VER, { cache: 'no-cache' }).then(r => r.ok ? r.json() : null).catch(() => null)
    .then(d => (MISS.pre = d && d.ver === MISS_VER ? d : { ver: MISS_VER, items: {} }));
}
// a read cut down to what the page shows (the full decode of a match is megabytes)
function missSlim(x) {
  if (!x) return null;
  const hit = h => ({ t: h.t, key: h.key, cat: h.cat, chain: h.chain || [] });
  const L = m => m && m.e ? { e: { n: m.e.n, t: m.e.t, key: m.e.key }, str: { v: mPts(m) }, sc: { hits: mHits(m).slice(0, 2).map(hit), raw: {} } } : null;
  const O = {}; for (const k of x.X.outs) { const o = x.X.outcomes[k]; O[k] = { label: o.label, proj: o.proj, matched: o.matched, total: o.total, score: o.score, best: mPts(mByPts(o.matches)[0] || {}) }; }
  const g = x.g;
  // the 7 strongest links of each result, for the Numbers page: [number, what it is, why]
  const nums = Object.fromEntries(x.X.outs.map(k => [k, mByPts(x.X.outcomes[k].matches).filter(m => mPts(m) > 0).slice(0, 7).map(m => [m.e.n, m.e.t, (h => h ? [h.t, ...(h.chain || [])].join(', ') : '')(mHits(m)[0])])]));
  return { ...x, nums, g: { date: g.date, sport: g.sport, home: { name: g.home.name }, away: { name: g.away.name } },
    X: { outs: x.X.outs, outcomes: O, scorePick: x.X.scorePick ? { label: x.X.scorePick.label } : null },
    topLinks: (x.topLinks || []).map(l => ({ m: L(l.m), shared: l.shared })), resLinks: (x.resLinks || []).map(L), shared: (x.shared || []).map(L),
    unmatched: (x.unmatched || []).map(e => ({ t: e.t })), wouldLink: [],
    scorers: x.scorers ? x.scorers.map(s => s.missing ? s : { ...s, best: L(s.best) }) : x.scorers,
    pick: x.pick ? { ...x.pick, best: L(x.pick.best) } : x.pick };
}

// finished matches: the shipped results, then results you marked yourself on prepared matches
function missSources() {
  const out = [], seen = new Set();
  for (const r of (typeof TRACK_RESULTS !== 'undefined' ? TRACK_RESULTS : [])) {
    const pr = PRESETS.find(p => p.id === r.id); if (!pr) continue;
    seen.add(r.id); out.push({ id: r.id, pr, h: r.h, a: r.a, scorers: r.scorers });
  }
  for (const p of S.picks) {
    if (!p.result || String(p.id).startsWith('seed-')) continue;
    const pr = PRESETS.find(x => x.game.date === p.date && x.game.home.name === p.home && x.game.away.name === p.away);
    if (!pr || seen.has(pr.id)) continue;
    const m = /^(\d+)\s*-\s*(\d+)$/.exec(p.finalScore || '');
    seen.add(pr.id); out.push({ id: pr.id, pr, h: m ? +m[1] : null, a: m ? +m[2] : null, res: p.result, scorers: p.actualScorers || null });
  }
  return out.sort((x, y) => String(y.pr.game.date).localeCompare(String(x.pr.game.date)));
}

const mFold = x => String(x).normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/\s*\(own goal\)\s*/, '').trim();
const mPts = m => m.str?.v ?? m.sc?.pts ?? 0; // the strength the decode itself uses (record = date and own-name boosts included)
const mHits = m => (m.sc?.hits || []);
const mLate = m => mHits(m).length > 0 && S.set.lateCA !== false && mHits(m).every(h => h.late); // stands only on a coach or the arena: listed last
// NHL and NBA (hits carry src, the user's order of links): the line with the best single link first; elsewhere the line with the most strength
const mTop = m => mHits(m)[0]?.src != null ? mHits(m)[0].wt * (m.e.share ?? 1) : mPts(m);
const mByPts = ms => [...ms].sort((a, b) => mLate(a) - mLate(b) || mTop(b) - mTop(a) || mPts(b) - mPts(a));
// what the match pages show first in the NHL and NBA: a team name landing on a season win-loss record (user's choice, 31 Dec 2026; display only)
const mNamed = m => GE.ordered(S.game?.sport) && mHits(m)[0]?.cat === 'team' && /^\d+\|[wlc]/.test(m.e.key) && !/all-time/i.test(m.e.t);
const mShow = ms => mByPts(ms).sort((a, b) => mNamed(b) - mNamed(a));
const mHitTxt = h => esc(h.t) + (h.chain?.length ? ` <span class="ms-step">${h.chain.map(esc).join(', ')}</span>` : '');
// a link = the entry's number plus the reason it matched; the same link can be counted for two outcomes
const mSig = m => m.e.n + '|' + (mHits(m)[0]?.key || mHits(m)[0]?.t || '');
function mCats(o) {
  const t = {};
  for (const m of o.matches) for (const [k, v] of Object.entries(m.sc?.raw || {})) t[k] = (t[k] || 0) + v;
  return t;
}
function mFindPlayer(list, name) {
  const f = mFold(name), last = f.split(' ').pop();
  let i = list.findIndex(s => mFold(s.name) === f);
  if (i < 0) i = list.findIndex(s => { const g = mFold(s.name); return g.split(' ').pop() === last && g[0] === f[0]; });
  return i;
}

// your settings that check fewer link types than the site's defaults (the Misses page uses your settings, like the Decode page)
function missNarrow() {
  const st = S.set, D = DEF_SET, out = [];
  const ci = Object.keys(D.ciphers).filter(k => D.ciphers[k] && !(st.ciphers || {})[k]).map(k => GE.CIPHERS[k]?.name || k); if (ci.length) out.push(['ciphers', `Ciphers switched off: ${ci.join(', ')}`]);
  const ca = Object.entries(st.cats || {}).filter(([, v]) => v === false).map(([k]) => GE.CATS[k] || k); if (ca.length) out.push(['cats', `Sources switched off: ${ca.join(', ')}`]);
  return out;
}
// the same match with the default linking (your own library kept)
function missDefaultSettings(g) {
  const b = btSettings(g, S.set.trials || 300, false, []), D = DEF_SET;
  return { ...b,
    ciphers: { ...(b.ciphers || {}), ...Object.fromEntries(Object.entries(D.ciphers).filter(([, v]) => v)) }, cats: Object.fromEntries(Object.entries(b.cats || {}).filter(([, v]) => v !== false)) };
}

// the analysis of one finished match
function missAnalyze(src) {
  const g = loadGame(clone(src.pr.game));
  // always the official decode (the site's default settings), so every browser reads the same misses
  const X = GE.analyze(g, officialSettings(g, 300, []));
  if (X.error || !X.outs) return null;
  const res = src.res || (src.h == null ? null : src.h > src.a ? 'home' : src.h < src.a ? 'away' : 'draw');
  // a draw that the sport can't end in (NHL overtime) is already folded into home/away by the score
  const result = X.outs.includes(res) ? res : null;
  const top = X.ranked[0]; // the pick as the Decode page shows it (a draw needs its lead)
  const O = X.outcomes, out = { id: src.id, g, X, result, top, lean: X.clear, score: src.h == null ? null : `${src.h}-${src.a}` };
  out.teamMiss = !!result && top !== result;

  if (out.teamMiss) {
    const A = O[result], T = O[top];
    const ca = mCats(A), ct = mCats(T), keys = [...new Set([...Object.keys(ca), ...Object.keys(ct)])];
    const delta = keys.map(k => ({ k, d: (ct[k] || 0) - (ca[k] || 0), a: ca[k] || 0, t: ct[k] || 0 })).filter(x => Math.abs(x.d) >= 0.05);
    out.forPick = delta.filter(x => x.d > 0).sort((a, b) => b.d - a.d);
    out.forResult = delta.filter(x => x.d < 0).sort((a, b) => a.d - b.d);
    const sigA = new Map(A.matches.map(m => [mSig(m), m]));
    out.topLinks = mByPts(T.matches).slice(0, 5).map(m => ({ m, shared: sigA.has(mSig(m)) }));
    out.resLinks = mByPts(A.matches).slice(0, 5);
    out.shared = T.matches.filter(m => sigA.has(mSig(m)));
    out.sharedPts = out.shared.reduce((t, m) => t + mPts(m), 0);
    const bestA = mPts(mByPts(A.matches)[0] || {}), bestT = mPts(mByPts(T.matches)[0] || {});
    out.bestA = bestA; out.bestT = bestT; out.singleToResult = bestA > bestT;
    const hit = new Set(A.matches.map(m => m.e.key));
    out.unmatched = A.entries.filter(e => !hit.has(e.key));
    // numbers with no link under your settings that the default linking does reach
    out.wouldLink = [];
    if (false) { // the page now reads the official decode, so there is nothing extra to link
      try {
        const D = GE.analyze(loadGame(clone(src.pr.game)), missDefaultSettings(g)).outcomes?.[result];
        const byKey = new Map((D?.matches || []).map(m => [m.e.key, m]));
        out.wouldLink = out.unmatched.map(e => byKey.get(e.key)).filter(Boolean);
      } catch (e) {}
    }
  }
  if (out.score) {
    const list = X.scoresAll || X.scores || [];
    const i = list.findIndex(s => String(s.label).replace(/\s/g, '') === out.score);
    out.scoreRank = i < 0 ? null : i + 1; out.scoreCount = list.length;
    out.scoreMiss = !!X.scorePick && String(X.scorePick.label).replace(/\s/g, '') !== out.score;
  }
  if (src.scorers) {
    const ranked = [...X.scorers].sort((a, b) => b.z - a.z);
    const pick = X.scorerPick;
    const goals = src.scorers.filter(n => !/own goal/i.test(n)), own = src.scorers.filter(n => /own goal/i.test(n));
    const uniq = [...new Set(goals.map(mFold))].map(f => goals.find(n => mFold(n) === f));
    out.scorers = uniq.map(n => {
      const i = mFindPlayer(ranked, n); if (i < 0) return { name: n, missing: true };
      const s = ranked[i], best = mByPts(s.matches)[0];
      return { name: s.name, side: s.side, rank: i + 1, of: ranked.length, z: s.z, solid: !!s.solid, links: s.matches.length, best, goals: goals.filter(x => mFold(x) === mFold(n)).length };
    });
    out.own = own;
    out.pick = pick ? { name: pick.name, z: pick.z, links: pick.matches.length, best: mByPts(pick.matches)[0], side: pick.side } : null;
    out.scorerMiss = !!pick && !goals.some(n => mFold(n) === mFold(pick.name) || mFindPlayer([pick], n) === 0);
    // the pick's best link also carried a player who did score
    const pSig = out.pick?.best ? mSig(out.pick.best) : null;
    out.sameLink = pSig ? out.scorers.filter(s => !s.missing && s.best && mSig(s.best) === pSig && mFold(s.name) !== mFold(pick.name)).map(s => s.name) : [];
  }
  out.any = out.teamMiss || out.scorerMiss;
  return out;
}

// patterns across every miss in view
function missPatterns(list) {
  const team = list.filter(x => x.teamMiss), sc = list.filter(x => x.scorerMiss);
  const cat = {};
  for (const x of team) {
    for (const d of x.forPick) { const c = cat[d.k] ||= { pick: 0, res: 0, nPick: 0, nRes: 0 }; c.pick += d.d; c.nPick++; }
    for (const d of x.forResult) { const c = cat[d.k] ||= { pick: 0, res: 0, nPick: 0, nRes: 0 }; c.res -= d.d; c.nRes++; }
  }
  const side = {}; for (const x of team) { const k = `${x.top}>${x.result}`; side[k] = (side[k] || 0) + 1; }
  const buckets = { '1 to 3': 0, '4 to 8': 0, '9 to 20': 0, '21 and lower': 0, 'not in the list': 0 };
  const bestCat = {}, pickCat = {};
  for (const x of list) {
    for (const s of x.scorers || []) {
      if (s.missing) { buckets['not in the list']++; continue; }
      buckets[s.rank <= 3 ? '1 to 3' : s.rank <= 8 ? '4 to 8' : s.rank <= 20 ? '9 to 20' : '21 and lower']++;
      const c = mHits(s.best || {})[0]?.cat; if (c) bestCat[c] = (bestCat[c] || 0) + 1;
    }
  }
  for (const x of sc) { const c = mHits(x.pick?.best || {})[0]?.cat; if (c) pickCat[c] = (pickCat[c] || 0) + 1; }
  return {
    n: list.length, team: team.length, scorer: sc.length,
    leanMiss: team.filter(x => x.lean).length, withResult: list.filter(x => x.result).length,
    single: team.filter(x => x.singleToResult).length, shared: team.filter(x => x.shared.length).length,
    matchRate: team.filter(x => { const A = x.X.outcomes[x.result], T = x.X.outcomes[x.top]; return A.matched / A.total > T.matched / T.total; }).length,
    cat, side, buckets, bestCat, pickCat, sameLink: sc.filter(x => x.sameLink.length).length,
    scoreMiss: list.filter(x => x.scoreMiss).length, scoreN: list.filter(x => x.score && x.X.scorePick).length
  };
}

/* ---------- page ---------- */
const mCatName = k => GE.CATS[k] || k;
const mN = v => (Math.round(v * 10) / 10).toFixed(1);
function mLink(m, extra = '') {
  const hs = mHits(m).slice(0, 2).map(mHitTxt).join('<br>');
  return `<li><div class="ms-lk"><b>${esc(m.e.t)}</b>${extra}<span class="ms-pts">${mN(mPts(m))}</span></div>${hs ? `<div class="ms-why">${hs}</div>` : ''}</li>`;
}
function mCatBars(rows, max, cls) {
  if (!rows.length) return '<p class="muted small">None</p>';
  return rows.slice(0, 5).map(r => `<div class="ms-cb"><span>${esc(mCatName(r.k))}</span><div class="ms-tr"><div class="ms-fl ${cls}" style="width:${(Math.abs(r.d) / max * 100).toFixed(1)}%"></div></div><span class="ms-v">${mN(Math.abs(r.d))}</span></div>`).join('');
}
let msAll = false;
function missCard(x) {
  const X = x.X, O = X.outcomes, g = x.g, head = [];
  if (x.teamMiss) head.push(`<span class="tag ms-bad">Result missed</span>`);
  if (x.scorerMiss) head.push(`<span class="tag ms-bad">Scorer missed</span>`);
  if (x.result && !x.teamMiss) head.push(`<span class="tag ms-ok">Result right</span>`);
  const sum = `<summary><span class="ms-main"><span class="ms-date">${new Date(g.date + 'T12:00').toLocaleDateString('en-GB', { day: 'numeric', month: 'short' })}</span><span class="ms-title">${esc(g.home.name)} vs ${esc(g.away.name)}</span>
    <span class="ms-line">Decode: ${esc(O[x.top].label)}${x.lean ? '' : ' (close call)'}</span>
    <span class="ms-line">Result: ${x.result ? esc(O[x.result].label) : 'not marked'}${x.score ? ` ${esc(x.score)}` : ''}</span></span><span class="ms-tags">${head.join('')}</span></summary>`;
  const parts = [];
  // outcomes side by side
  parts.push(`<div class="scroll"><table class="ms-tab"><thead><tr><th>Outcome</th><th class="n">Share</th><th class="n">Links matched</th><th class="n">Total points</th><th class="n">Strongest link</th></tr></thead><tbody>${
    X.outs.map(k => { const o = O[k]; const t = k === x.result ? '<span class="tag ms-ok">Result</span>' : k === x.top ? '<span class="tag ms-bad">Decode top</span>' : '';
      return `<tr><td>${t}${esc(o.label)}</td><td class="n">${pc(o.proj)}</td><td class="n">${o.matched} of ${o.total}</td><td class="n">${mN(o.score)}</td><td class="n">${mN(o.best ?? mPts(mByPts(o.matches)[0] || {}))}</td></tr>`; }).join('')}</tbody></table></div>`);
  if (x.teamMiss) {
    const find = [];
    if (x.singleToResult) find.push(`The strongest single link of the match (${mN(x.bestA)}) pointed to ${esc(O[x.result].label)}, but ${esc(O[x.top].label)} won on total points.`);
    if (x.shared.length) find.push(`${x.shared.length} link${x.shared.length > 1 ? 's' : ''} (${mN(x.sharedPts)} points) counted for both ${esc(O[x.top].label)} and ${esc(O[x.result].label)}.`);
    const A = O[x.result], T = O[x.top];
    if (A.matched / A.total > T.matched / T.total) find.push(`${esc(A.label)} matched a bigger share of its numbers (${A.matched} of ${A.total}) than ${esc(T.label)} (${T.matched} of ${T.total}).`);
    if (x.forPick[0]) find.push(`The biggest gap in favour of the decode top came from ${esc(mCatName(x.forPick[0].k))} (${mN(x.forPick[0].d)} points).`);
    if (x.forResult[0]) find.push(`The biggest gap in favour of the result came from ${esc(mCatName(x.forResult[0].k))} (${mN(-x.forResult[0].d)} points).`);
    parts.push(`<ul class="ms-find">${find.map(f => `<li>${f}</li>`).join('')}</ul>`);
    const max = Math.max(...x.forPick.map(r => r.d), ...x.forResult.map(r => -r.d), 1);
    parts.push(`<div class="ms-two"><div><h3>Groups that favoured ${esc(O[x.top].label)}</h3>${mCatBars(x.forPick, max, 'p')}</div><div><h3>Groups that favoured ${esc(O[x.result].label)}</h3>${mCatBars(x.forResult, max, 'r')}</div></div>`);
    parts.push(`<div class="ms-two"><div><h3>Links that carried ${esc(O[x.top].label)}</h3><ul class="ms-links">${x.topLinks.map(l => mLink(l.m, l.shared ? '<span class="tag">Also counted for the result</span>' : '')).join('')}</ul></div>
      <div><h3>Strongest links for ${esc(O[x.result].label)}</h3><ul class="ms-links">${x.resLinks.map(m => mLink(m)).join('') || '<li class="muted">None</li>'}</ul>
      ${x.unmatched.length ? `<p class="muted small">No link with your settings for ${x.unmatched.length} of its numbers: ${x.unmatched.slice(0, 6).map(e => esc(e.t)).join('; ')}${x.unmatched.length > 6 ? '; …' : ''}</p>` : ''}
      ${x.wouldLink.length ? `<h3 class="ms-h">Linked with the default settings</h3><ul class="ms-links">${mByPts(x.wouldLink).map(m => mLink(m)).join('')}</ul>` : ''}</div></div>`);
  }
  if (x.score && x.X.scorePick) parts.push(`<p class="ms-score">Score pick ${esc(X.scorePick.label)}. The real score, ${esc(x.score)}, ${x.scoreRank ? `ranked ${x.scoreRank} of ${x.scoreCount} among` : 'was not among'} the decode's scores.</p>`);
  if (x.scorers) {
    const p = x.pick;
    const rows = x.scorers.map(s => s.missing ? `<tr><td>${esc(s.name)}</td><td colspan="4" class="muted">Not in the player list, so the decode could not read him</td></tr>`
      : `<tr><td>${esc(s.name)}${s.goals > 1 ? ` <span class="muted small">${s.goals} goals</span>` : ''}${s.solid ? ' <span class="tag ch">Solid</span>' : ''}</td><td class="n">${s.rank} of ${s.of}</td><td class="n">${s.z.toFixed(2)}</td><td class="n">${s.links}</td><td>${s.best ? `${esc(s.best.e.t)}<div class="ms-why">${s.best && mHits(s.best)[0] ? mHitTxt(mHits(s.best)[0]) : ''}</div>` : '<span class="muted">No link</span>'}</td></tr>`).join('');
    parts.push(`<h3 class="ms-h">Scorers</h3>${p ? `<p class="small">Scorer pick <b>${esc(p.name)}</b> (strength ${p.z.toFixed(2)}, ${p.links} link${p.links === 1 ? '' : 's'})${p.best ? `, carried by ${esc(p.best.e.t)}: ${mHits(p.best)[0] ? mHitTxt(mHits(p.best)[0]) : ''}` : ''}. ${x.scorerMiss ? 'He did not score.' : 'He scored.'}</p>` : ''}
      ${x.sameLink.length ? `<p class="small">The same link also carried ${x.sameLink.map(esc).join(', ')}, who scored.</p>` : ''}
      <div class="scroll"><table class="ms-tab"><thead><tr><th>Scored</th><th class="n">Rank</th><th class="n">Strength</th><th class="n">Links</th><th>Best link</th></tr></thead><tbody>${rows || '<tr><td colspan="5" class="muted">No goals</td></tr>'}</tbody></table></div>
      ${x.own.length ? `<p class="muted small">Own goal${x.own.length > 1 ? 's' : ''} not counted: ${x.own.map(n => esc(n.replace(/\s*\(own goal\)/i, ''))).join(', ')}</p>` : ''}`);
  }
  // first what matters: the links that carried the wrong side and the ones that pointed to the real result
  const li = m => `<li><div class="ms-lk"><b>${esc(m.e.t)}</b></div>${mHits(m)[0] ? `<div class="ms-why">${npDates(mHitTxt(mHits(m)[0]))}</div>` : ''}</li>`;
  const short = x.teamMiss ? `<div class="ms-two"><div><h3>What led to ${esc(O[x.top].label)}</h3><ul class="ms-links">${x.topLinks.slice(0, 3).map(l => li(l.m)).join('')}</ul></div>
      <div><h3>What pointed to ${esc(O[x.result].label)}</h3><ul class="ms-links">${x.resLinks.slice(0, 3).map(li).join('') || '<li class="muted">Nothing</li>'}</ul></div></div>` : '';
  const who = x.scorerMiss ? `<p class="small">Scorer pick <b>${esc(x.pick.name)}</b> ${x.pr?.game?.sport === 'nba' ? 'was not the top scorer' : 'did not score'}.${x.scorers.length ? ` Scored: ${x.scorers.map(q => esc(q.name)).join(', ')}.` : ''}</p>` : '';
  return `<details class="ms-card">${sum}<div class="ms-body">${short}${who}<details class="more"><summary>Full analysis</summary><div class="more-in">${parts.join('')}</div></details></div></details>`;
}
function missSummary(P, list) {
  const side = Object.entries(P.side).sort((a, b) => b[1] - a[1]).map(([k, n]) => { const [t, r] = k.split('>'), w = { home: 'home win', away: 'away win', draw: 'draw' }; return `<li>Decode top <b>${w[t]}</b>, result <b>${w[r]}</b>: ${n}</li>`; }).join('');
  const cats = Object.entries(P.cat), max = Math.max(1, ...cats.map(([, c]) => Math.max(c.pick, c.res)));
  const catRows = (key, n, cls) => cats.filter(([, c]) => c[key] > 0).sort((a, b) => b[1][key] - a[1][key]).slice(0, 6)
    .map(([k, c]) => `<div class="ms-cb"><span>${esc(mCatName(k))}</span><div class="ms-tr"><div class="ms-fl ${cls}" style="width:${(c[key] / max * 100).toFixed(1)}%"></div></div><span class="ms-v">${mN(c[key])} <span class="muted">in ${c[n]}</span></span></div>`).join('') || '<p class="muted small">None</p>';
  const b = Object.entries(P.buckets).map(([k, n]) => `<li>Rank ${k}: <b>${n}</b></li>`).join('').replace('Rank not in the list', 'Not in the list');
  const cl = o => Object.entries(o).sort((a, b) => b[1] - a[1]).slice(0, 5).map(([k, n]) => `${esc(mCatName(k))} ${n}`).join(', ') || 'none';
  return `${P.team ? `<div class="card"><h2 class="sec-title">Across the missed results</h2>
      <ul class="ms-find"><li>The strongest single link pointed to the real result in <b>${P.single} of ${P.team}</b>.</li>
      <li>A link counted for both the decode top and the real result in <b>${P.shared} of ${P.team}</b>.</li>
      <li>The real result matched a bigger share of its numbers in <b>${P.matchRate} of ${P.team}</b>.</li>
      <li>${P.leanMiss} of the ${P.team} were clear picks; the rest were close calls.</li></ul>
      <h3 class="ms-h">Side</h3><ul class="ms-plain">${side}</ul>
      <div class="ms-two"><div><h3>Groups that most often favoured the wrong result</h3>${catRows('pick', 'nPick', 'p')}</div><div><h3>Groups that most often favoured the real result</h3>${catRows('res', 'nRes', 'r')}</div></div>
      <p class="muted small">Points are the gap between the two outcomes in each missed match, added up; "in N" is how many misses it happened in.</p></div>` : ''}
    ${list.some(x => x.scorers) ? `<div class="card"><h2 class="sec-title">Across the scorers</h2>
      <h3 class="ms-h">Where the players who scored were ranked</h3><ul class="ms-plain">${b}</ul>
      <ul class="ms-find"><li>Best link of the players who scored, by group: ${cl(P.bestCat)}.</li><li>Best link of the missed scorer picks, by group: ${cl(P.pickCat)}.</li>
      <li>In <b>${P.sameLink} of ${P.scorer}</b> missed scorer picks, the pick's best link also carried a player who scored.</li></ul></div>` : ''}`;
}
// every finished match, read; null while it is still loading (the page is drawn again when done). Misses and Numbers share it
const msDraw = () => view === 'misses' ? renderMisses() : view === 'numbers' ? renderNumbers() : view === 'league' && teamOfHash() ? renderLeague() : null;
function missReads(body) {
  if (!MISS.pre) { body.innerHTML = '<div class="card"><p class="muted">Loading the finished matches…</p></div>'; missLoadPre().then(msDraw); return null; }
  const src = missSources();
  // shipped and saved reads first (the page reads the official decode, so they hold for every browser)
  const mine = missStore();
  for (const s of src) { if (MISS.cache.has(s.id)) continue; const k = missKey(s), it = [MISS.pre.items?.[s.id], mine.items[s.id]].find(q => q && q.key === k); if (it) MISS.cache.set(s.id, it.x); }
  if (!src.length) { body.innerHTML = '<div class="card"><p class="empty">No finished matches yet. Results added to the Track record show up here.</p></div>'; return null; }
  const todo = src.filter(s => !MISS.cache.has(s.id));
  if (todo.length) {
    const say = () => `Reading ${src.length - todo.length} of ${src.length} finished matches…`;
    body.innerHTML = `<div class="card"><p class="muted" data-ms-wait>${say()}</p></div>`;
    if (MISS.busy) return null; MISS.busy = true;
    const step = () => {
      const s = todo.shift();
      let x = null; try { x = missSlim(missAnalyze(s)); } catch (e) {}
      MISS.cache.set(s.id, x); if (x) missKeep(s.id, missKey(s), x);
      if (todo.length && ['misses', 'numbers', 'league'].includes(view)) { document.querySelectorAll('[data-ms-wait]').forEach(p => { p.textContent = say(); }); setTimeout(step, 0); }
      else { MISS.busy = false; msDraw(); }
    };
    setTimeout(step, 0); return null;
  }
  return src.map(s => MISS.cache.get(s.id)).filter(Boolean);
}
function renderMisses() {
  const body = $('missBody'); if (!body) return;
  const all = missReads(body); if (!all) return;
  const sports = [...new Set(all.map(x => x.g.sport))];
  if (MISS.sport !== 'all' && !sports.includes(MISS.sport)) MISS.sport = 'all';
  const inSport = all.filter(x => MISS.sport === 'all' || x.g.sport === MISS.sport);
  const shown = inSport.filter(x => MISS.filter === 'team' ? x.teamMiss : MISS.filter === 'scorer' ? x.scorerMiss : x.any);
  const pill = (grp, k, l) => `<button role="tab" data-ms="${grp}" data-k="${k}" aria-selected="${MISS[grp] === k}">${l}</button>`;
  body.innerHTML = `<div class="ms-bar"><div class="pills" role="tablist" aria-label="Which misses">${pill('filter', 'all', 'All misses')}${pill('filter', 'team', 'Result missed')}${pill('filter', 'scorer', 'Scorer missed')}</div>
    ${sports.length > 1 ? `<div class="pills" role="tablist" aria-label="Sport">${pill('sport', 'all', 'All sports')}${sports.map(s => pill('sport', s, esc(SPORTS[s]?.label || s))).join('')}</div>` : ''}</div>
    ${(() => { const n = missNarrow(); return n.length ? `<div class="card ms-warn"><h2 class="sec-title">Your Decode page checks fewer links than this page</h2><ul class="ms-find">${n.map(([, t]) => `<li>${esc(t)}</li>`).join('')}</ul><p class="small">This page always reads the official decode (the site's default settings), the same for everyone. Your own settings are narrower, so your Decode page can show other shares. Change it in <a href="#settings">Settings</a>.</p></div>` : ''; })()}
    <h2 class="sec-title ms-list-h">${shown.length} missed</h2>
    ${(msAll ? shown : shown.slice(0, 10)).map(missCard).join('') || '<div class="card"><p class="empty">Nothing missed here.</p></div>'}
    ${!msAll && shown.length > 10 ? '<button type="button" data-ms-all>Show all</button>' : ''}
    <details class="more" id="msPat"${msPat ? ' open' : ''}><summary>Patterns and rule tests</summary><div class="more-in">${msPat ? msPatHTML(inSport) : ''}</div></details>`;
}
// the patterns across every miss and the Rule Lab: built only when opened
let msPat = false;
const msPatHTML = a => { const l = a.filter(x => x.any); return `${missSummary(missPatterns(l), l)}${typeof labCardHTML === 'function' ? labCardHTML() : ''}`; };
document.addEventListener('toggle', e => { if (e.target.id !== 'msPat') return; const was = msPat; msPat = e.target.open; if (msPat && !was) renderMisses(); }, true);
document.addEventListener('click', e => {
  if (e.target.closest('[data-ms-all]')) { msAll = true; renderMisses(); return; }
  const b = e.target.closest('[data-ms]'); if (!b) return;
  MISS[b.dataset.ms] = b.dataset.k; renderMisses();
});
;
/* js/app/number-record.js */
/* ---------- Numbers: how often each number pointed to the real result ----------
   Reads the 7 strongest links of every result in each finished match (missSlim in misses.js). A number counts once per match,
   and only when it stood for one result alone. The decode learns from the same record (numWeights): from NUM_MIN matches a number
   that beats guessing counts more and one that doesn't counts less, pulled towards x1 while its record is short, as rule types are. */
const NUM = { sport: 'all', all: new Set() }, NUM_MIN = 10; // fewer matches than this say nothing yet
// the numbers of one match that stood for one result alone: number -> [that result, its first link]
function numMarks(x) {
  const at = new Map(); if (!x.result || !x.nums) return at;
  for (const o of x.X.outs) for (const [n, t, why] of x.nums[o] || []) { if (!at.has(n)) at.set(n, {}); at.get(n)[o] ||= { t, why }; }
  for (const [n, os] of at) { const k = Object.keys(os); if (k.length === 1) at.set(n, [k[0], os[k[0]]]); else at.delete(n); }
  return at;
}
// what the decode learns from, one row per match: [date, how many results, numbers that hit, numbers that missed] (js/data/number-learn.js, written by tools/build_misses.py)
function numRowsOf(reads) {
  return reads.map(x => { const h = [], m = []; for (const [n, [o]] of numMarks(x)) (o === x.result ? h : m).push(n); return [x.g.date, x.X.outs.length, h.sort((a, b) => a - b), m.sort((a, b) => a - b)]; })
    .filter(r => r[2].length + r[3].length).sort((a, b) => JSON.stringify(a) < JSON.stringify(b) ? -1 : 1);
}
// each number's weight for a match on this date. Only matches at least two days older count: they are all finished before the
// morning build, so the pick saved in the morning and the one on the page learn from the same matches
function numWeights(date) {
  if (typeof NUMBER_LEARN !== 'object' || !date) return null;
  const last = new Date(Date.parse(date + 'T00:00Z') - 2 * 864e5).toISOString().slice(0, 10), st = {};
  for (const [d, k, H, M] of NUMBER_LEARN) if (d <= last) for (const [L, w] of [[H, 1], [M, 0]]) for (const n of L) { const s = st[n] ||= { n: 0, w: 0, base: 0 }; s.n++; s.w += w; s.base += 1 / k; }
  return ruleWeightsOf(st, NUM_MIN);
}
function numStats(reads) {
  const by = new Map();
  for (const x of reads) {
    for (const [n, [o, link]] of numMarks(x)) {
      const s = by.get(n) || by.set(n, { n, w: 0, c: 0, base: 0, L: [] }).get(n), hit = o === x.result;
      s.c++; s.w += hit; s.base += 1 / x.X.outs.length; s.L.push({ hit, g: x.g, score: x.score, ...link });
    }
  }
  return [...by.values()].map(s => ({ ...s, edge: (s.w - s.base) / Math.sqrt(s.c) })); // edge: how far from guessing, for its number of matches
}
function numRow(s) {
  return `<details class="nb"><summary><b>${s.n}</b><div class="tr"><div class="fl" style="width:${(s.w / s.c * 100).toFixed(1)}%"></div><div class="mid" style="left:${(s.base / s.c * 100).toFixed(1)}%"></div></div><span>${s.w} hit, ${s.c - s.w} missed</span></summary>
    ${NUM.w?.[s.n] ? `<p class="nb-w">Its links count ×${NUM.w[s.n].toFixed(2)} in the picks, from its record in all sports.</p>` : ''}<ul class="ms-links">${(NUM.all.has(s.n) ? s.L : s.L.slice(0, 10)).map(l => `<li><div class="ms-lk"><b>${esc(nice(l.g.date).replace(/ \d{4}$/, ''))}, ${esc(l.g.home.name)} ${esc(l.score || 'vs')} ${esc(l.g.away.name)}</b><span class="td-hit ${l.hit ? 'ok">✓ Hit' : 'no">✗ Missed'}</span></div><div class="ms-why">${esc(l.t)}${l.why ? `<br>${esc(l.why)}` : ''}</div></li>`).join('')}</ul>${s.L.length > 10 && !NUM.all.has(s.n) ? `<button type="button" data-nb-all="${s.n}">Show all</button>` : ''}</details>`;
}
function renderNumbers() {
  const body = $('numBody'); if (!body) return;
  const all = missReads(body); if (!all) return;
  NUM.w = S.set.numLearn !== false ? numWeights(new Date().toISOString().slice(0, 10)) : null;
  const sec = x => sectionOf(x.g.sport), sports = Object.keys(SECTIONS).filter(k => all.some(x => sec(x) === k));
  const L = numStats(NUM.sport === 'all' ? all : all.filter(x => sec(x) === NUM.sport)), ok = L.filter(s => s.c >= NUM_MIN);
  const up = ok.filter(s => s.edge > 0).sort((a, b) => b.edge - a.edge).slice(0, 8), down = ok.filter(s => s.edge < 0).sort((a, b) => a.edge - b.edge).slice(0, 8);
  const list = (t, l) => `<div class="card"><h2 class="sec-title">${t}</h2>${l.map(numRow).join('') || '<p class="empty">Not enough finished matches yet.</p>'}</div>`;
  body.innerHTML = `${sports.length > 1 ? `<div class="pills" role="tablist" aria-label="Sport">${[['all', 'All sports'], ...sports.map(k => [k, SECTIONS[k]])].map(([k, l]) => `<button type="button" role="tab" data-nb="${k}" aria-selected="${NUM.sport === k}">${esc(l)}</button>`).join('')}</div>` : ''}
    <p class="nb-note">A number hits when its link pointed to the real result. The line on each bar is what guessing would get. The decode learns from this: numbers that hit count more in the next picks, numbers that miss count less.</p>
    <div class="nb-two">${list('Hitting', up)}${list('Missing', down)}</div>
    <details class="more"><summary>All numbers</summary><div class="more-in">${ok.sort((a, b) => a.n - b.n).map(numRow).join('')}</div></details>
    <details class="more"><summary>Too early to say</summary><div class="more-in">${L.filter(s => s.c < NUM_MIN).sort((a, b) => a.n - b.n).map(numRow).join('')}</div></details>`;
}
document.addEventListener('click', e => { // the rest of one number's matches, without closing what is open
  const b = e.target.closest('[data-nb-all]'); if (!b) return; const n = +b.dataset.nbAll, d = b.closest('.nb'), all = missReads($('numBody')); if (!all) return;
  NUM.all.add(n); const T = view === 'league' && teamOfHash(), s = numStats(T ? teamGames(all, T) : NUM.sport === 'all' ? all : all.filter(x => sectionOf(x.g.sport) === NUM.sport)).find(x => x.n === n);
  d.outerHTML = numRow(s).replace('<details class="nb"', '<details class="nb" open');
});
document.addEventListener('click', e => { const b = e.target.closest('[data-nb]'); if (!b) return; NUM.sport = b.dataset.nb; renderNumbers(); });
;
/* js/app/livepage.js */
/* ---------- Live: every game of the day in the leagues we cover, straight from ESPN's public scoreboards, with
   league chips so your game is one tap away. Games we decoded show the pick next to the score (and ✓/✗ once
   final); tapping one opens its decode. Refreshes every 30 s while a game is on, else every 2 min. ---------- */
const LV_LEAGUES = [ // our sport key, ESPN path
  ['nhl', 'hockey/nhl'], ['nba', 'basketball/nba'], ['epl', 'soccer/eng.1'], ['laliga', 'soccer/esp.1'], ['bundesliga', 'soccer/ger.1'], ['seriea', 'soccer/ita.1'],
  ['ligue1', 'soccer/fra.1'], ['eredivisie', 'soccer/ned.1'], ['nfl', 'football/nfl'], ['mlb', 'baseball/mlb']];
const LV = { day: 0, lg: 'all', data: {}, at: {}, t: null, busy: false };
try { LV.lg = localStorage.getItem('gp-live-lg') || 'all'; } catch (e) {}
// days are your local calendar days: Today runs from your midnight to the next, so at midnight Today becomes Yesterday
const lvDayStart = off => { const d = new Date(); d.setHours(0, 0, 0, 0); d.setDate(d.getDate() + off); return d.getTime(); };
const lvEspnDay = off => { const d = new Date(lvDayStart(off)); return `${d.getFullYear()}${String(d.getMonth() + 1).padStart(2, '0')}${String(d.getDate()).padStart(2, '0')}`; }; // key of your local day
// ESPN files games by US Eastern date, so one local day spans two of its dates: ask for both, keep the ones that start on your day
const lvEspnRange = off => { const e = t => new Date(t - 5 * 3600e3).toISOString().slice(0, 10).replace(/-/g, ''), s = lvDayStart(off), z = lvDayStart(off + 1) - 1, a = e(s), b = e(z); return a === b ? [a] : [a, b]; };
const lvDayName = off => off === 0 ? 'Today' : off === 1 ? 'Tomorrow' : 'Yesterday';
async function lvFetch(force) {
  const d = lvEspnDay(LV.day), rg = lvEspnRange(LV.day), lo = lvDayStart(LV.day), hi = lvDayStart(LV.day + 1); if (LV.busy) return; if (!force && LV.at[d] && Date.now() - LV.at[d] < 25e3) return;
  LV.busy = true;
  const one = (sp, path, dt) => fetch(`https://site.api.espn.com/apis/site/v2/sports/${path}/scoreboard?dates=${dt}`).then(r => r.ok ? r.json() : null)
    .then(j => j ? (j.events || []).map(e => lvRow(sp, e)).filter(r => r && r.t >= lo && r.t < hi) : null).catch(() => null);
  const rows = await Promise.all(LV_LEAGUES.map(([sp, path]) => Promise.all(rg.map(dt => one(sp, path, dt))).then(rs => {
    if (rs.every(x => x === null)) return null; const seen = new Set(); return rs.flat().filter(r => r && !seen.has(r.id) && seen.add(r.id)); })));
  const all = [], failed = rows.every(r => r === null);
  rows.forEach(r => r && all.push(...r));
  if (!failed) { LV.data[d] = all; LV.at[d] = Date.now(); }
  LV.busy = false; return failed;
}
function lvRow(sp, e) {
  const c = e.competitions?.[0], H = c?.competitors?.find(t => t.homeAway === 'home'), A = c?.competitors?.find(t => t.homeAway === 'away'); if (!H || !A) return null;
  const st = c.status?.type || e.status?.type || {}, tm = t => ({ name: t.team?.displayName || t.team?.name || '?', short: t.team?.shortDisplayName || t.team?.displayName || '?', logo: t.team?.logo || '', score: t.score });
  return { sp, id: e.id, t: Date.parse(e.date), state: st.state || 'pre', detail: st.shortDetail || st.detail || '', h: tm(H), a: tm(A) };
}
// the decoded match (and pick) for an ESPN game: same two teams, kickoff within 12 h
function lvPreset(r) {
  const all = todayGames().all;
  for (const x of all) {
    if ((x.p.game.sport || 'epl') !== r.sp || Math.abs(x.t - r.t) > 12 * 3600e3) continue;
    const g = x.p.game, h = g.home?.name || g.home, a = g.away?.name || g.away;
    if ([r.h.name, r.h.short].some(n => liveSame(n, h)) && [r.a.name, r.a.short].some(n => liveSame(n, a))) return x;
  }
  return null;
}
const lvLg = sp => SPORTS[sp]?.label || sp.toUpperCase();
function lvCard(r) {
  const x = lvPreset(r), pk = x ? todayPick(x) : null, on = r.state === 'in', fin = r.state === 'post', pre = r.state === 'pre';
  const hs = +r.h.score || 0, as = +r.a.score || 0, now = hs > as ? 'home' : as > hs ? 'away' : 'draw';
  const logo = (t, side) => { const u = teamLogo(r.sp, t.name) || t.logo; return u ? `<img class="lv-logo" src="${esc(u)}" alt="" loading="lazy" decoding="async" onerror="this.remove()">` : `<span class="lv-logo td-mono">${esc(t.short.slice(0, 1))}</span>`; };
  const when = on ? `<span class="td-live">${esc(r.detail || 'Live')}</span>` : fin ? `<span class="lv-ft">${esc(r.detail || 'Final')}</span>` : `<span class="lv-ko">${todayTime(r.t)}</span>`;
  let state = '';
  if (pk && !pre) state = fin ? (now === pk.top ? '<span class="td-hit ok">✓ Right</span>' : '<span class="td-hit no">✗ Missed</span>')
    : `<span class="lv-trk ${now === pk.top ? 'ok' : 'no'}">${now === pk.top ? 'On track' : 'Not yet'}</span>`;
  const pick = pk ? `<div class="lv-pick"><span class="td-k">${pickWord(pk.F)}</span><b>${esc(pk.label)}</b>${fin ? '' : `<span class="td-pc">${Math.round(pk.share * 100)}%</span>`}${state}</div>` : '';
  const num = (v, lead) => pre ? '' : `<b class="lv-num${lead ? ' lead' : ''}">${v}</b>`;
  const tag = x ? 'button type="button"' : 'div', end = x ? 'button' : 'div';
  return `<${tag} class="lv-card${on ? ' is-on' : ''}${fin ? ' is-ft' : ''}${x ? ' is-dec' : ''}"${x ? ` data-lv-open="${esc(x.p.id)}"` : ''}>
    <div class="lv-top"><span class="lv-lg">${esc(lvLg(r.sp))}</span>${when}</div>
    <div class="lv-row">${logo(r.h)}<span class="lv-nm">${esc(r.h.name)}</span>${num(hs, hs > as)}</div>
    <div class="lv-row">${logo(r.a)}<span class="lv-nm">${esc(r.a.name)}</span>${num(as, as > hs)}</div>
    ${pick}</${end}>`;
}
function lvBody() {
  const d = lvEspnDay(LV.day), rows = LV.data[d];
  if (!rows) return `<p class="muted lv-msg">Loading scores…</p>`;
  const lgs = LV_LEAGUES.map(([sp]) => [sp, rows.filter(r => r.sp === sp)]).filter(([, a]) => a.length);
  if (LV.lg !== 'all' && LV.lg !== 'mine' && !lgs.some(([sp]) => sp === LV.lg)) LV.lg = 'all';
  const mine = rows.filter(r => lvPreset(r)), onN = a => a.filter(r => r.state === 'in').length;
  const chip = (k, label, a) => `<button type="button" class="pk-chip lv-chip" data-lv-lg="${k}" aria-pressed="${LV.lg === k}">${esc(label)}${onN(a) ? '<i class="lv-dot" aria-label="games live"></i>' : ''}</button>`;
  const chips = `<div class="pk-chips lv-chips">${chip('all', 'All', rows)}${mine.length ? chip('mine', 'Decoded', mine) : ''}${lgs.map(([sp, a]) => chip(sp, lvLg(sp), a)).join('')}</div>`;
  let list = LV.lg === 'all' ? rows : LV.lg === 'mine' ? mine : rows.filter(r => r.sp === LV.lg);
  const rank = r => r.state === 'in' ? 0 : r.state === 'pre' ? 1 : 2;
  list = list.slice().sort((a, b) => rank(a) - rank(b) || (rank(a) === 2 ? b.t - a.t : a.t - b.t));
  const groups = [['in', 'Live now'], ['pre', 'Coming up'], ['post', 'Finished']].map(([s, h]) => [h, list.filter(r => r.state === s)]).filter(([, a]) => a.length);
  if (!rows.length) return chips + `<p class="empty">No games ${LV.day === 0 ? 'today' : LV.day === 1 ? 'tomorrow' : 'yesterday'} in the leagues we cover.</p>`;
  return chips + groups.map(([h, a]) => `<section class="lv-sec"><h2 class="td-h">${h}</h2><div class="lv-grid">${a.map(lvCard).join('')}</div></section>`).join('');
}
function renderLive() {
  const el = $('liveBody'); if (!el) return;
  const days = [-1, 0, 1].map(o => `<button type="button" class="pk-day" data-lv-day="${o}" aria-pressed="${LV.day === o}"><b>${lvDayName(o)}</b><small>${new Date(lvDayStart(o)).toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short' })}</small></button>`).join('');
  LV.rendered = lvEspnDay(0);
  el.innerHTML = `<div class="pk-days lv-days">${days}</div><div id="lvList">${lvBody()}</div>`;
  lvTick(true);
}
function lvPaint() { const l = $('lvList'); if (l && view === 'live') l.innerHTML = lvBody(); }
async function lvTick(force) {
  clearTimeout(LV.t); if (view !== 'live' || document.hidden) return;
  if (LV.rendered && LV.rendered !== lvEspnDay(0)) return renderLive(); // past midnight: the day buttons move on (Today → Yesterday)
  const failed = await lvFetch(force);
  if (failed && !LV.data[lvEspnDay(LV.day)]) { const l = $('lvList'); if (l) l.innerHTML = '<p class="empty">Couldn\'t reach the scores. Trying again in a moment.</p>'; }
  else lvPaint();
  const on = (LV.data[lvEspnDay(LV.day)] || []).some(r => r.state === 'in');
  LV.t = setTimeout(() => lvTick(), Math.min(on ? 30e3 : 120e3, lvDayStart(1) - Date.now() + 1e3));
}
document.addEventListener('visibilitychange', () => { if (!document.hidden && view === 'live') lvTick(true); });
document.addEventListener('click', e => {
  const dy = e.target.closest('[data-lv-day]'); if (dy) { LV.day = +dy.dataset.lvDay; document.querySelectorAll('[data-lv-day]').forEach(b => b.setAttribute('aria-pressed', b === dy)); lvPaint(); lvTick(true); return; }
  const lg = e.target.closest('[data-lv-lg]'); if (lg) { LV.lg = lg.dataset.lvLg; try { localStorage.setItem('gp-live-lg', LV.lg); } catch (er) {} lvPaint(); return; }
  const op = e.target.closest('[data-lv-open]'); if (op && typeof pkLoad === 'function') pkLoad(op.dataset.lvOpen);
});
;
/* js/app/lab.js */
/* ---------- Rule Lab: the patterns the Misses page finds, tested across whole past seasons ----------
   Each prepared season (data/seasons/, built by tools/build_season.py) is decoded once with the site's default
   settings (tools/build_lab.py), and every match is reduced to a few numbers per outcome: its share, strongest
   single link, total points, points from links no other outcome shares, share of numbers matched and points per
   link group. The rules below are read from those numbers. Nothing here changes weights or percentages; a rule you
   mark only shows as a line on the Decode page. */
const LAB = { idx: null, files: {}, sel: 'all', loading: false, err: '' };

// the decode a fresh browser makes: default settings, nothing tuned
function officialSettings(g, trials = 300, starts = []) {
  const keep = S.set, st = clone(DEF_SET); addNewDefaults(st); addLeagueDefaults(st);
  S.set = st; try { return btSettings(g, trials, false, starts); } finally { S.set = keep; }
}
const r1 = v => Math.round(v * 10) / 10;

// one decoded match -> the numbers the rules read
function labFromX(X) {
  const O = X.outcomes, outs = X.outs, sig = {};
  for (const o of outs) sig[o] = new Set(O[o].matches.map(mSig));
  const f = { outs, lean: (X.saved ? X.now : X).clear || null, top: outs.reduce((a, b) => O[b].proj > O[a].proj ? b : a), p: {}, b: {}, t: {}, u: {}, m: {}, c: {} };
  for (const o of outs) {
    const x = O[o], others = outs.filter(k => k !== o);
    f.p[o] = Math.round(x.proj * 1000) / 1000; f.b[o] = r1(Math.max(0, ...x.matches.map(mPts))); f.t[o] = r1(x.score); f.m[o] = [x.matched, x.total];
    f.u[o] = r1(x.matches.filter(m => !others.some(k => sig[k].has(mSig(m)))).reduce((s, m) => s + mPts(m), 0));
    f.c[o] = Object.fromEntries(Object.entries(mCats(x)).filter(([, v]) => v >= 0.05).map(([k, v]) => [k, r1(v)]));
  }
  return f;
}
function labFeatures(m, starts) {
  const g = loadGame(cleanGame(clone(m.game))), X = GE.analyze(g, officialSettings(g, 300, starts));
  if (X.error || !X.outs) return null;
  const f = labFromX(X), r = m.result, res = r.home > r.away ? 'home' : r.home < r.away ? 'away' : 'draw';
  f.d = g.date; f.res = X.outs.includes(res) ? res : null; f.fs = `${r.home}-${r.away}`;
  const list = X.scoresAll || []; const si = list.findIndex(s => String(s.label).replace(/\s/g, '') === f.fs); f.sr = si < 0 ? 0 : si + 1; f.sp = X.scorePick ? String(X.scorePick.label).replace(/\s/g, '') : null;
  const ranked = [...X.scorers].sort((a, b) => b.z - a.z), goals = (r.scorers || []).filter(n => !/own goal/i.test(n));
  const uniq = [...new Set(goals.map(mFold))];
  f.s = { n: ranked.length, pick: X.scorerPick ? mFold(X.scorerPick.name) : null, r: uniq.map(u => mFindPlayer(ranked, u) + 1),
    hit: X.scorerPick ? uniq.some(u => mFindPlayer([X.scorerPick], u) === 0) : null };
  return f;
}

/* ---------- the rules ---------- */
const argmax = (outs, v) => { let best = null, bv = -Infinity, tie = false; for (const o of outs) { const x = v(o); if (x > bv) { bv = x; best = o; tie = false; } else if (x === bv) tie = true; } return tie || bv <= 0 ? null : best; };
const LAB_RULES = [
  { id: 'top', name: 'Decode top', say: 'the result with the biggest share', pick: f => f.top },
  { id: 'lean', name: 'Clear picks only', say: 'the decode top, only when it passes every check', pick: f => f.lean },
  { id: 'single', name: 'Strongest single link', say: 'the result holding the strongest single link', pick: f => argmax(f.outs, o => f.b[o]) },
  { id: 'unique', name: 'Links no other result shares', say: 'the result with the most points from links counted for it alone', pick: f => argmax(f.outs, o => f.u[o]) },
  { id: 'rate', name: 'Most of its numbers matched', say: 'the result that matched the biggest share of its numbers', pick: f => argmax(f.outs, o => f.m[o][1] ? f.m[o][0] / f.m[o][1] : 0) },
  { id: 'total', name: 'Most total points', say: 'the result with the most link points before random comparison', pick: f => argmax(f.outs, o => f.t[o]) },
  { id: 'home', name: 'Home team (reference)', say: 'always the home team, to compare against', pick: f => 'home' },
  { id: 'topHome', name: 'Decode top when it is the home team', say: 'the decode top, only when it is the home team', pick: f => f.top === 'home' ? 'home' : null },
  { id: 'topAway', name: 'Decode top when it is the away team', say: 'the decode top, only when it is the away team', pick: f => f.top === 'away' ? 'away' : null }
];
const labCatRule = k => ({ id: 'cat:' + k, name: `More points from ${GE.CATS[k] || k}`, say: `the result with the most points from ${GE.CATS[k] || k}`, pick: f => argmax(f.outs, o => f.c[o]?.[k] || 0) });
function labRuleById(id) { return LAB_RULES.find(r => r.id === id) || (id.startsWith('cat:') ? labCatRule(id.slice(4)) : null); }
function labEval(feats, rule) {
  let n = 0, k = 0, mu = 0, tk = 0;
  for (const f of feats) {
    if (!f.res) continue; const o = rule.pick(f); if (!o) continue;
    n++; k += o === f.res; mu += 1 / f.outs.length; tk += f.top === f.res;
  }
  return { n, k, mu, tk };
}
function labAll(feats) {
  const cats = new Set(); for (const f of feats) for (const o of f.outs) for (const c of Object.keys(f.c[o] || {})) cats.add(c);
  const main = LAB_RULES.map(r => ({ r, ...labEval(feats, r) }));
  const cat = [...cats].map(c => { const r = labCatRule(c); return { r, ...labEval(feats, r) }; }).filter(x => x.n >= 30).sort((a, b) => b.k / b.n - a.k / a.n);
  const sc = { picks: 0, hits: 0, scorers: 0, top3: 0, top8: 0, missing: 0, players: 0, games: 0 };
  for (const f of feats) {
    if (!f.s) continue; sc.games++; sc.players += f.s.n;
    if (f.s.hit != null) { sc.picks++; sc.hits += f.s.hit; }
    for (const r of f.s.r) { sc.scorers++; if (!r) sc.missing++; else { if (r <= 3) sc.top3++; if (r <= 8) sc.top8++; } }
  }
  const sp = feats.filter(f => f.sp && f.res), spk = sp.filter(f => f.sp === f.fs).length;
  return { main, cat, sc, score: { n: sp.length, k: spk } };
}

/* ---------- data ---------- */
async function labLoad() {
  if (LAB.idx || LAB.loading) return; LAB.loading = true;
  try {
    LAB.idx = (await fetch('data/seasons/index.json?v=' + Date.now().toString(36).slice(0, 5)).then(r => r.json())).filter(x => x.lab);
    await Promise.all(LAB.idx.map(async x => { LAB.files[x.lab] = await fetch('data/seasons/' + x.lab).then(r => r.json()); }));
  } catch (e) { LAB.err = 'The prepared seasons could not be loaded.'; LAB.idx = LAB.idx || []; }
  LAB.loading = false;
  if (view === 'misses') renderMisses(); if (view === 'prediction') renderPrediction(); if (view === 'today') dkPaint();
}
const labFeats = sel => LAB.idx ? LAB.idx.filter(x => sel === 'all' || x.lab === sel).flatMap(x => LAB.files[x.lab]?.feats || []) : [];

/* ---------- Misses page card ---------- */
const lp = (k, n) => n ? `${(k / n * 100).toFixed(1)}%` : '–';
function labRow(x, marks) {
  const d = x.n ? x.k / x.n - x.tk / x.n : 0, on = !!marks[x.r.id];
  return `<tr><td><b class="lab-nm">${esc(x.r.name)}</b><div class="ms-why">Picks ${esc(x.r.say)}.</div></td><td class="n">${x.n.toLocaleString()}</td><td class="n">${x.k.toLocaleString()} <span class="muted">${lp(x.k, x.n)}</span></td>
    <td class="n">${lp(x.mu, x.n)}</td><td class="n">${x.r.id === 'top' ? '–' : `${lp(x.tk, x.n)} <span class="${d > 0 ? 'lab-up' : d < 0 ? 'lab-dn' : 'muted'}">${d > 0 ? '+' : ''}${(d * 100).toFixed(1)}</span>`}</td>
    <td>${x.r.id === 'top' ? '' : `<button class="${on ? 'pri' : ''}" data-labmark="${esc(x.r.id)}" aria-pressed="${on}">${on ? 'Marked' : 'Mark on Decode'}</button>`}</td></tr>`;
}
function labCardHTML() {
  if (!LAB.idx) { labLoad(); return `<div class="card"><h2 class="sec-title">Rule Lab</h2><p class="muted geo-load">Loading the prepared seasons…</p></div>`; }
  if (!LAB.idx.length) return `<div class="card"><h2 class="sec-title">Rule Lab</h2><p class="muted">${esc(LAB.err || 'No prepared seasons yet.')}</p></div>`;
  const feats = labFeats(LAB.sel), A = labAll(feats), marks = S.set.labMarks || {};
  const pill = (k, l) => `<button role="tab" data-labsel="${esc(k)}" aria-selected="${LAB.sel === k}">${l}</button>`;
  const head = '<thead><tr><th>Rule</th><th class="n">Games it picks</th><th class="n">Right</th><th class="n">Guessing</th><th class="n">Decode top, same games</th><th></th></tr></thead>';
  const sc = A.sc;
  return `<div class="card lab"><h2 class="sec-title">Rule Lab: the patterns, tested across whole seasons</h2>
    <p class="small muted lab-intro">Each rule picks one result per past match. Right = how often it happened. Coloured = gap to the decode top.</p>
    <div class="pills" role="tablist" aria-label="Season">${pill('all', 'All seasons')}${LAB.idx.map(x => pill(x.lab, `${esc(x.name)} <span class="muted">${x.games}</span>`)).join('')}</div>
    <div class="scroll"><table class="ms-tab lab-t">${head}<tbody>${A.main.filter(x => x.n).map(x => labRow(x, marks)).join('')}</tbody></table></div>
    <details class="more"><summary>By link group <span class="num muted">${A.cat.length}</span></summary><div class="more-in"><p class="small muted">The result with more points from one group of links. Groups that pick in fewer than 30 games are left out.</p>
      <div class="scroll"><table class="ms-tab lab-t">${head}<tbody>${A.cat.map(x => labRow(x, marks)).join('')}</tbody></table></div></div></details>
    <h3 class="ms-h" style="margin-top:var(--s4)">Scorers and scores</h3>
    <ul class="ms-find"><li>Scorer picks that scored: <b>${sc.hits.toLocaleString()} of ${sc.picks.toLocaleString()}</b> (${lp(sc.hits, sc.picks)}).</li>
      <li>Players who scored and were ranked 1 to 3 in their game: <b>${lp(sc.top3, sc.scorers)}</b>; 1 to 8: <b>${lp(sc.top8, sc.scorers)}</b>. A game lists ${sc.games ? (sc.players / sc.games).toFixed(1) : '–'} players on average, so ranks 1 to 3 are ${sc.players ? lp(3 * sc.games, sc.players) : '–'} of them.</li>
      <li>Players who scored but were not in the player list: ${sc.missing.toLocaleString()} of ${sc.scorers.toLocaleString()}.</li>
      <li>Score picks exactly right: <b>${A.score.k} of ${A.score.n}</b> (${lp(A.score.k, A.score.n)}).</li></ul>
    <p class="small muted">${LAB.idx.filter(x => LAB.sel === 'all' || x.lab === LAB.sel).map(x => `${esc(x.name)}: ${x.games} games, decoded ${esc(LAB.files[x.lab]?.built || '')}`).join('. ')}.</p></div>`;
}

/* ---------- Decode page: lines for the rules you marked ---------- */
function labMarksHTML() {
  const ids = Object.keys(S.set.labMarks || {}).filter(k => S.set.labMarks[k]); if (!ids.length || !R?.outs) return '';
  if (!LAB.idx) { labLoad(); return ''; }
  const f = labFromX(R), all = labFeats('all');
  const rows = ids.map(id => { const r = labRuleById(id); if (!r) return ''; const o = r.pick(f), e = labEval(all, r);
    return `<li><b>${esc(r.name)}</b>: ${o ? `<span style="color:${OC[o]}">${esc(R.outcomes[o].label)}</span>` : '<span class="muted">no pick (tie)</span>'} <span class="muted small">right ${lp(e.k, e.n)} in ${e.n.toLocaleString()} past games, decode top ${lp(e.tk, e.n)}</span></li>`; }).join('');
  return rows ? `<div class="labmarks"><div class="lbl">Your marked rules</div><ul>${rows}</ul></div>` : '';
}

document.addEventListener('click', e => {
  const s = e.target.closest('[data-labsel]'); if (s) { LAB.sel = s.dataset.labsel; renderMisses(); return; }
  const m = e.target.closest('[data-labmark]'); if (!m) return;
  const id = m.dataset.labmark; S.set.labMarks = { ...(S.set.labMarks || {}) };
  if (S.set.labMarks[id]) delete S.set.labMarks[id]; else S.set.labMarks[id] = true;
  persist(); renderMisses(); toast(S.set.labMarks[id] ? 'Marked: it shows on the Decode page' : 'Mark removed');
});

/* ---------- build: run by tools/lab.html in a fresh browser (default settings) ---------- */
async function labBuild(file, report) {
  const o = await fetch('data/seasons/' + file).then(r => r.json());
  const ms = o.matches, open = ms.reduce((a, m) => !a || m.game.date < a ? m.game.date : a, '');
  const feats = [];
  for (let i = 0; i < ms.length; i++) {
    try { const f = labFeatures(ms[i], open ? [open] : []); if (f) feats.push(f); } catch (e) {}
    if (i % 10 === 0) { report(i, ms.length); await new Promise(r => setTimeout(r, 0)); }
  }
  return { name: o.league, sport: o.sport, games: ms.length, built: new Date().toISOString().slice(0, 10), settings: 'default', feats };
}
;
/* js/app/story.js */
/* ---------- The match page's text: the decode written like a plot, one number after another; the rest is under All links ---------- */
// "Predators's" -> "Predators'"; the ciphers and the dates in brackets stay in All links
const ptPlain = t => cap1(npDates(t)).replace(/s's\b/g, "s'").replace(/^"(.+?)" = (\d+) \([^)]*\)$/, '$1 = $2');
const ptSource = h => [ptPlain(h.t), ...(h.chain || []).map(cap1)];
// "Avalanche (at home) can drop to 12-3 (wins-losses)" -> "Avalanche can drop to 12-3 at home"
const ptLine = t => { const m = /^(.+?) \(([^)]+)\) (.+)$/.exec(t.replace(' (wins-losses)', '')); return !m ? t : m[2] === 'season' ? `${m[1]} ${m[3]}` : /^(at home|on the road|all-time)$/.test(m[2]) ? `${m[1]} ${m[3]} ${m[2]}` : `${m[1]} ${m[3]} (${m[2]})`; };
// a result's best links as short verses: one source, then the lines it lands on. NHL and NBA leave weak sources out (h.src, see analyze.js)
function ptVerses(O, max) {
  const by = new Map();
  for (const m of mShow(O.matches)) {
    const h = mHits(m)[0]; if (!h || mPts(m) <= 0 || h.src < 1) continue;
    const k = ptSource(h).join('|'), v = by.get(k); if (v) { if (v.to.length < 2) v.to.push(ptLine(m.e.t)); } else if (by.size < max) by.set(k, { from: ptSource(h), to: [ptLine(m.e.t)] });
  }
  return [...by.values()];
}
function storyHTML(R) {
  if (!R || R.error || !R.outs) return '<p class="muted">No decode yet.</p>';
  return `<article class="ptx" id="ptx">${R.ranked.map((o, i) => { const O = R.outcomes[o], V = ptVerses(O, i ? 3 : 5);
    return `<section data-pt="${o}"><h2>${esc(O.label)}</h2>${V.map(v => `<p>${v.from.map(esc).join('<br>')}<br><b>${v.to.map(esc).join('<br>')}</b></p>`).join('') || '<p class="muted">Nothing strong lands here.</p>'}</section>`; }).join('')}</article>`;
}
// open the text, or the full lists under it, from anywhere
function ptGo(what, o) {
  const el = what === 'why' ? $('ptAll') : o ? document.querySelector(`#ptx [data-pt="${o}"]`) : $('ptx'); if (!el) return;
  if (el.tagName === 'DETAILS') el.open = true;
  el.scrollIntoView({ behavior: motionOff() ? 'auto' : 'smooth', block: 'start' });
}
// how many key numbers point to one result only
function keyFlag(R) {
  if (!R?.keyNums) return '';
  const parts = R.outs.filter(o => R.outcomes[o].keys).map(o => `${o === 'draw' ? 'Draw' : nm(o)} ${R.outcomes[o].keys}`);
  return parts.length ? esc(parts.join(', ')) : '';
}
;
/* js/app/decode-ui.js */
/* ---------- Decode page pieces: header, verdict, past seasons, links ----------
   Display only. Nothing here changes a share, a pick or a weight. */

const dxLogo = side => { const n = nm(side), u = teamLogo(S.game.sport, n); return u ? `<img class="dx-logo" src="${u}" alt="" decoding="async" onerror="this.remove()">` : ''; };
const ICON = {
  replay: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M8 5.5v13l10.5-6.5z" fill="currentColor"/></svg>',
  copy: '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="8.5" y="8.5" width="11" height="11" rx="2.5" fill="none" stroke="currentColor" stroke-width="1.8"/><path d="M15.5 5.5h-8a2 2 0 0 0-2 2v8" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/></svg>',
  save: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7 4.5h10a1 1 0 0 1 1 1v14l-6-3.6-6 3.6v-14a1 1 0 0 1 1-1z" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"/></svg>'
};

// header: date line, then the two teams side by side, centred
function dxHeadHTML(R, g) {
  const meta = [kickLabel(g), g.custom?.league || SPORTS[g.sport]?.label].filter(Boolean).map(x => `<span>${esc(x)}</span>`).join('');
  const tm = side => `<span class="dx-tm ${side}">${dxLogo(side)}<span class="dx-nm">${esc(nm(side))}${tiredMark(g, side)}</span></span>`;
  return `<header class="dx-head"><div class="h-date dx-meta">${meta}</div>
    <h1 class="dx-teams">${tm('home')}<span class="dx-vs">vs</span>${tm('away')}</h1></header>`;
}

// verdict: the pick and one bar split by share
function dxVerdictHTML(R, c) {
  const top = R.outcomes[R.ranked[0]], lead = R.lean ? R.outcomes[R.lean] : null, sp = R.scorerPick, ncr = noClearRead();
  // one short mark at most; the reasons and the other checks are under More
  const flags = lead && ncr ? '<span class="dx-flag warn ncr">No clear read</span>' : '';
  const order = R.outs.slice().sort((a, b) => ({ home: 0, draw: 1, away: 2 })[a] - ({ home: 0, draw: 1, away: 2 })[b]);
  const seg = order.map(o => { const x = R.outcomes[o]; return `<button class="dx-seg${R.lean === o ? ' pick' : ''}" style="--c:${OC[o]};--w:${Math.max(x.proj, 0.06).toFixed(3)}" data-why="${o}" aria-pressed="${whyTab === o}" aria-label="${esc(x.label)}: ${pc(x.proj)}">
      <b class="num" data-count="${x.proj.toFixed(4)}" data-ck="oc-${o}">${pc(x.proj)}</b></button>`; }).join('');
  const leg = order.map(o => `<span class="dx-lg" style="--c:${OC[o]}"><i></i>${esc(R.outcomes[o].label)}</span>`).join('');
  return `<div class="dx-verdict">
    <div class="h-stat dx-pick"><span class="dx-k">${pickWord({ outs: R.outs, pass: !lead })}</span><b style="color:${lead ? OC[R.lean] : 'var(--ink)'}">${esc((lead || top).label)}</b>${flags ? `<div class="dx-flags">${flags}</div>` : ''}</div>
    <div class="dx-bar" role="group" aria-label="Share of the decode">${seg}</div>
    <div class="dx-legend">${leg}</div>
  </div>`;
}
/* ---------- Checks on the pick (More tab): why it is a pass, how far ahead, weighted totals, ciphers, swaps, key numbers ---------- */
function dxChecks(R) {
  const top = R.outcomes[R.ranked[0]], x = R.outcomes[R.lean || R.ranked[0]], nx = R.outcomes[R.outs.length > 1 ? R.ranked.find(k => R.outcomes[k] !== x) : R.ranked[0]], ncr = noClearRead(), out = [], add = (k, v) => out.push([k, v]);
  if (R.saved) add('Saved pick', 'from before kickoff; later rule changes do not move it');
  if (R.doubts?.length) add(R.long ? 'Odds' : R.tired ? 'Rested team' : R.moved ? 'Patterns' : R.lean ? 'Close call' : 'Pass', esc(R.moved ? R.doubts[0] : R.doubts.join(', ')));
  if (R.outcomes.draw && R.outcomes.draw.proj > top.proj) add('Draw', `needs a ${S.set.drawGap ?? 10}-point lead`);
  if (ncr && R.lean) add('No clear read', `${esc(ncr)}. The pick itself is unchanged`);
  if (nx && nx !== x) add('Numbers linked', `${esc(x.label)} ${x.matched} of ${x.total}, ${esc(nx.label)} ${nx.matched} of ${nx.total}`);
  if (top.lift > 0) {
    const pct = v => { const d = Math.round((v - 1) * 100); return `${d > 0 ? '+' : d < 0 ? '−' : ''}${Math.abs(d)}%`; };
    add('Weighted totals against chance', R.ranked.map(o => { const y = R.outcomes[o]; return `${esc(y.label.replace(/ win$/, ''))} ${Math.round(y.wsum)} (${pct(y.lift)})`; }).join(', '));
    if (top.confluence) add('Two ciphers', `${esc(top.confluence.a)} and ${esc(top.confluence.b)}`);
  }
  for (const [k, v] of dxSwapFlags(R)) add(k, v);
  const keys = keyFlag(R); if (keys) add('Key numbers', keys);
  if (typeof missNarrow === 'function' && missNarrow().length) add('Settings', 'yours are narrower than the official decode');
  return out;
}
const dxChecksHTML = L => `<dl class="dx-checks">${L.map(([k, v]) => `<div><dt>${k}</dt><dd>${v}</dd></div>`).join('')}</dl>`;
/* ---------- Swap check: two markers, never change the shares ----------
   Flip: the decode's top result is also the side with 60%+ of the public money, so the other side is marked.
   Name swap: the decode re-read with each team's names credited to the other picks the other result. */
const SWAP_MONEY = 60;
let dxSw = { R: null, X: null };
function dxSplit(g) {
  if (typeof SPLITS === 'undefined') return null;
  const p = PRESETS.find(p => p.game?.date === g.date && p.game?.home?.name === g.home?.name && p.game?.away?.name === g.away?.name);
  return p && SPLITS[p.id] || null;
}
function dxSwapFlags(R) {
  const g = S.game, out = [], top = R.ranked[0];
  if (!R.outs || R.outs.includes('draw')) return out;
  const sp = dxSplit(g), oth = top === 'home' ? 'away' : 'home';
  if (sp) { const m = sp.money[top === 'home' ? 0 : 1]; if (m >= SWAP_MONEY) out.push(['Flip', `to ${esc(nm(oth))}: ${m}% of money is on ${esc(nm(top))}`]); }
  if (dxSw.R !== R) { let X = null; try { X = GE.analyze(g, { ...engineSettings(), nameSwap: true, trials: 150 }); } catch (e) {} dxSw = { R, X }; }
  const X = dxSw.X;
  if (X?.ranked && X.ranked[0] !== top) out.push(['Name swap', `to ${esc(nm(X.ranked[0]))} ${pc(X.outcomes[X.ranked[0]].proj)}`]);
  return out;
}
// right column, under similar past games: score and scorer
function dxScoreHTML(R, c) {
  const sp = R.scorerPick;
  return `<dl class="dx-stats">
    ${c.scoreCfg || SPORTS[S.game.sport]?.scoreCfg ? `<div class="h-stat"><dt>Score</dt><dd class="num">${R.scorePick ? esc(R.scorePick.label) : '–'}</dd></div>` : ''}
    ${c.stat ? `<div class="h-stat"><dt>${scorerWord()}</dt><dd>${sp ? `<a href="#players" style="color:${OC[sp.side] || 'var(--ink)'}">${esc(sp.name)}</a>` : '–'}</dd></div>` : ''}
    ${swDecodeHTML(R, S.game)}
  </dl>`;
}

/* ---------- past seasons: how games in the same situation went ---------- */
function labSit(f) { const sg = argmax(f.outs, o => f.b[o]); return { side: f.top, sg, split: !!sg && sg !== f.top, lean: !!f.lean }; }
function labRate(list, pick) { let n = 0, k = 0, mu = 0; for (const f of list) { const o = pick(f); if (!o) continue; n++; k += o === f.res; mu += 1 / f.outs.length; } return { n, k, mu }; }
let dxOff = { key: '', X: null };
function dxOfficialX(R) {
  // the seasons were decoded with the default settings, so the situation is read from the same decode
  if (typeof missNarrow !== 'function' || !missNarrow().length) return R;
  const g = S.game, key = JSON.stringify([g.date, g.home?.name, g.away?.name, g.people?.length, g.records?.length]);
  if (dxOff.key !== key) { try { dxOff = { key, X: GE.analyze(g, officialSettings(g, 300, [])) }; } catch (e) { dxOff = { key, X: R }; } }
  return dxOff.X?.outs ? dxOff.X : R;
}
function dxRow(label, r, extra = '') {
  if (!r.n) return '';
  const p = r.k / r.n, gs = r.mu / r.n, d = Math.round((p - gs) * 100), cls = d >= 2 ? 'up' : d <= -2 ? 'dn' : 'eq';
  return `<li class="ps-row ${cls}"><span class="ps-l">${label}${extra}</span><b class="ps-v num">${Math.round(p * 100)}%</b>
    <span class="ps-m" aria-hidden="true"><i style="width:${(p * 100).toFixed(1)}%"></i><u style="left:${(gs * 100).toFixed(1)}%"></u></span>
    <span class="ps-d num">${d > 0 ? '+' : d < 0 ? '−' : '±'}${Math.abs(d)} <small>vs guessing</small></span><span class="ps-n num" title="past games">${r.n.toLocaleString()}${r.n < 40 ? ' · few' : ''}</span></li>`;
}
// games of past seasons in the same situation: same pick side, strongest link agreeing or not, clear lean or not (null while loading)
function dxPastStat(X) {
  if (!LAB.idx) { labLoad(); return null; }
  const feats = LAB.idx.filter(x => x.sport === S.game.sport && LAB.files[x.lab]).flatMap(x => LAB.files[x.lab].feats).filter(f => f.res), me = labSit(labFromX(X));
  return { any: feats.length > 0, me, top: labRate(feats.filter(f => { const s = labSit(f); return s.side === me.side && s.split === me.split && s.lean === me.lean; }), f => f.top) };
}
function dxPastHTML(R) {
  if (R.moved) return ''; // past games are sorted by the leader, and here the pick is the other team
  const P = dxPastStat(R), box = h => `<aside class="dx-past"><h3>Similar past games</h3>${h}</aside>`;
  if (!P) return box('<div class="skel" aria-hidden="true"><i></i><i></i></div>');
  if (!P.any) return ''; if (!P.top.n) return box('<p class="ps-none">None yet</p>');
  return box(`<div class="ps-big" style="--c:${OC[P.me.side]}"><b class="num">${Math.round(P.top.k / P.top.n * 100)}%</b><span><em>${esc(R.outcomes[P.me.side]?.label || P.me.side)}</em><small>won, in ${P.top.n.toLocaleString()} games like this</small></span></div>${typeof labMarksHTML === 'function' ? labMarksHTML() : ''}`);
}

/* ---------- links: each result's numbers, strongest first ---------- */
const dxHit = h => esc(cap(npDates(h.t))) + (h.chainWith ? `, same span gives ${esc(String(h.chainWith.x.n))}` : '') + (h.chain?.length ? ` <span class="ms-step">${h.chain.map(esc).join(', ')}</span>` : '');
let DX_LK = {};
function dxLinksHTML(R) {
  DX_LK = {};
  const cols = R.ranked.map(o => {
    const x = R.outcomes[o], ms = mShow(x.matches).filter(m => mPts(m) > 0); DX_LK[o] = ms;
    const li = (m, i) => `<li class="lk" data-o="${o}" data-mi="${i}" tabindex="0" role="button" aria-expanded="false" aria-label="Trace ${esc(m.e.t)}"><span class="lk-n num">${nb(m.e.n)}</span><div class="lk-b"><b>${esc(m.e.t)}</b><small>${mHits(m).slice(0, 1).map(dxHit).join('')}</small></div></li>`;
    return `<section class="lk-col" style="--c:${OC[o]}"><header><i></i><b>${esc(x.label)}</b><span class="num">${pc(x.proj)}</span></header>
      ${ms.length ? `<ol class="lk-list">${ms.map(li).join('')}</ol>` : '<p class="muted small">No links.</p>'}</section>`;
  }).join('');
  return `<div class="lk-cols">${cols}</div>`;
}

/* ---------- link trace: click a link to replay how it reaches the number ---------- */
function dxTraceHTML(m) {
  const h = mHits(m)[0]; if (!h) return '';
  const st = [], gm = /^"(.+)" = (\d+) \((.+)\)$/.exec(h.t), chain = h.chain || [];
  const chip = (cls, main, sub) => st.push(`<span class="tr-s ${cls}"><b>${main}</b>${sub ? `<small>${sub}</small>` : ''}</span>`);
  if (gm) { chip('w', esc(gm[1]), 'word'); if (chain.length || +gm[2] !== +m.e.n) chip('v num', esc(gm[2]), esc(gm[3])); }
  else chip('t', esc(cap(h.t)), '');
  for (const c of chain) chip('c', esc(c), '');
  chip('n num', esc(String(m.e.n)), gm && !chain.length && +gm[2] === +m.e.n ? esc(gm[3]) : '');
  return `<div class="lk-tr" aria-live="polite">${st.map((x, i) => (i ? `<i class="tr-a" style="--i:${i}" aria-hidden="true"></i>` : '') + x.replace('class="tr-s', `style="--i:${i}" class="tr-s`)).join('')}</div>`;
}
function dxTraceToggle(li) {
  const open = li.getAttribute('aria-expanded') === 'true';
  li.closest('.lk-cols')?.querySelectorAll('.lk[aria-expanded="true"]').forEach(x => { x.setAttribute('aria-expanded', 'false'); x.querySelector('.lk-tr')?.remove(); });
  if (open) return;
  const m = DX_LK[li.dataset.o]?.[+li.dataset.mi]; if (!m) return;
  li.setAttribute('aria-expanded', 'true'); li.insertAdjacentHTML('beforeend', dxTraceHTML(m));
}
document.addEventListener('click', e => { const li = e.target.closest('.lk[data-o]'); if (li && !e.target.closest('a,summary')) dxTraceToggle(li); });
document.addEventListener('keydown', e => { const li = e.target.closest?.('.lk[data-o]'); if (li && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); dxTraceToggle(li); } });
;
/* js/app/calc.js */
/* ---------- Calculator: gematria (words, ciphers, matches) and astronumeric (dates, sky, numerology) ---------- */
const CX_KEY = 'gp-calc';
const CX = (() => {
  const d = { tab: 'gem', ciphers: ['ord', 'red', 'rev', 'rred'], focus: 'ord', hist: [], pin: null, only: false, chart: false, custom: null, dA: '', dB: '', incl: false, word: '' };
  try { return { ...d, ...JSON.parse(localStorage.getItem(CX_KEY) || '{}') }; } catch (e) { return d; }
})();
// what the calculator shows (the View menu): panels, and where "Same value" looks for words
const CX_PARTS = [['cards', 'Cipher values'], ['breakdown', 'Letter breakdown'], ['same', 'Same value'], ['other', 'Other ciphers in Same value'], ['hist', 'History'], ['hint', 'Tips line']];
const CX_SRCS = ['History', 'Phrase', 'Team', 'City', 'Player', 'Coach', 'Event', 'Famous'];
CX.show = { ...Object.fromEntries(CX_PARTS.map(([k]) => [k, true])), ...(CX.show || {}) };
CX.srcs = { ...Object.fromEntries(CX_SRCS.map(k => [k, true])), ...(CX.srcs || {}) };
const cxSave = () => { try { localStorage.setItem(CX_KEY, JSON.stringify(CX)); } catch (e) {} };
const CX_ORDER = Object.keys(GE.CIPHERS);
const cxAll = () => [...CX_ORDER, ...(CX.custom ? ['cus'] : [])];
const cxName = k => k === 'cus' ? (CX.custom?.name || 'Custom') : GE.CIPHERS[k].short;
const cxFull = k => k === 'cus' ? (CX.custom?.name || 'Custom') : GE.CIPHERS[k].name;
const cxHue = k => Math.round(cxAll().indexOf(k) * 360 / cxAll().length + 262) % 360;
const cxOn = () => CX.ciphers.filter(k => k !== 'cus' || CX.custom);
const cxFold = p => String(p).normalize('NFD').replace(/[̀-ͯ]/g, '');
function cxVal(p, k) {
  if (k !== 'cus') return GE.gem(p, k);
  const t = cxFold(p).toLowerCase(); let s = 0;
  for (const m of t.match(/\d+/g) || []) s += +m;
  for (const ch of t) { const i = 'abcdefghijklmnopqrstuvwxyz'.indexOf(ch); if (i >= 0) s += +CX.custom.vals[i] || 0; }
  return s;
}
const cxLetters = (p, k) => k !== 'cus' ? GE.letters(p, k) : [...cxFold(p)].map(ch => { const i = 'abcdefghijklmnopqrstuvwxyz'.indexOf(ch.toLowerCase()); return i >= 0 ? [ch, +CX.custom.vals[i] || 0] : null; }).filter(Boolean);
const cxNumOnly = v => /^[\d\s,]+$/.test(v) && /\d/.test(v);

/* words to search: library, every team and person in the prepared matches */
let cxIdx = null;
function cxIndex() {
  if (cxIdx) return cxIdx;
  const m = new Map(), add = (t, src) => { t = String(t || '').trim(); if (t && t.length < 60 && !m.has(t.toLowerCase())) m.set(t.toLowerCase(), { t, src }); };
  for (const p of S.set.library || []) add(p, 'Phrase');
  for (const p of typeof PRESETS !== 'undefined' ? PRESETS : []) {
    const g = p.game || {};
    for (const sd of ['home', 'away']) { const t = g[sd] || {}; add(t.name, 'Team'); String(t.aliases || '').split(/[,|]/).forEach(a => add(a, 'Team')); add(t.city, 'City'); }
    for (const q of g.people || []) add(q.name, q.role === 'coach' ? 'Coach' : 'Player');
    for (const ph of g.phrases || []) add(ph, 'Phrase');
  }
  cxIdx = [...m.values()]; cxIdx.forEach(x => x.v = {});
  return cxIdx;
}
const cxIv = (x, k) => x.v[k] ?? (x.v[k] = cxVal(x.t, k));
function cxMatches(n, keys, skip) {
  const out = [], seen = new Set();
  if (CX.srcs.History !== false) for (const h of CX.hist) for (const k of keys) if (h.toLowerCase() !== skip && cxVal(h, k) === n) { out.push({ t: h, src: 'History', k }); seen.add(h.toLowerCase()); break; }
  for (const x of cxIndex()) { if (CX.srcs[x.src] === false || seen.has(x.t.toLowerCase()) || x.t.toLowerCase() === skip) continue; for (const k of keys) if (cxIv(x, k) === n) { out.push({ ...x, k }); break; } }
  return out;
}

function renderCalc() {
  const b = $('calcBody'); if (!b) return;
  b.innerHTML = `<div class="pills cx-tabs" role="tablist" aria-label="Calculator">${[['gem', 'Gematria'], ['astro', 'AstroNumeric']].map(([k, l]) => `<button role="tab" data-cxtab="${k}" aria-selected="${CX.tab === k}">${l}</button>`).join('')}</div>
    <div id="cxPane"></div>`;
  CX.tab === 'astro' ? renderAstro() : renderGem();
}

/* ---------- Gematria ---------- */
function renderGem() {
  const p = $('cxPane'), w = CX.word;
  p.innerHTML = `<div class="cx-in"><input id="cxWord" value="${esc(w)}" placeholder="Word, phrase or number" aria-label="Word, phrase or number" autocomplete="off" spellcheck="false">
      <button class="pri" id="cxAdd">Add</button></div>
    <div class="cx-bar"><button class="cx-cbtn" id="cxPick" aria-expanded="false">Ciphers</button><button class="cx-cbtn" id="cxView" aria-expanded="false">View</button>${CX.show.hint ? '<span class="cx-hint">Right-click or hold a history entry to find its matches</span>' : ''}</div>
    <div class="cx-pick" id="cxPickBox" hidden></div><div class="cx-pick" id="cxViewBox" hidden></div>
    <div id="cxOut"></div>`;
  cxPickBox(); cxViewBox(); cxOut();
}
function cxViewBox() {
  const box = $('cxViewBox'); if (!box) return;
  const chip = (attr, k, l, on) => `<button class="cx-chip" ${attr}="${k}" aria-pressed="${on}">${esc(l)}</button>`;
  box.innerHTML = `<h4 class="cx-vh">Show</h4><div class="cx-chips">${CX_PARTS.map(([k, l]) => chip('data-cxshow', k, l, CX.show[k])).join('')}</div>
    <h4 class="cx-vh">Same value looks in</h4><div class="cx-chips">${CX_SRCS.map(k => chip('data-cxsrc', k, k === 'Phrase' ? 'Phrases' : k === 'City' ? 'Cities' : k === 'Coach' ? 'Coaches' : k === 'History' ? 'History' : k === 'Famous' ? 'Famous people' : k + 's', CX.srcs[k])).join('')}</div>
    <div class="cx-pacts"><button class="link" data-cxview="all">Show everything</button></div>`;
}
function cxPickBox() {
  const box = $('cxPickBox'); if (!box) return;
  box.innerHTML = `<div class="cx-chips">${cxAll().map(k => `<button class="cx-chip" style="--h:${cxHue(k)}" data-cxc="${k}" aria-pressed="${CX.ciphers.includes(k)}">${esc(cxFull(k))}</button>`).join('')}</div>
    <div class="cx-pacts"><button class="link" data-cxset="base">Basic four</button><button class="link" data-cxset="all">All</button><button class="link" data-cxset="none">None</button><button class="link" id="cxCus">${CX.custom ? 'Edit custom cipher' : 'Make a custom cipher'}</button></div>
    <div id="cxCusBox"></div>`;
}
function cxCusBox() {
  const c = CX.custom || { name: 'My cipher', vals: Array.from({ length: 26 }, (_, i) => i + 1) };
  $('cxCusBox').innerHTML = `<div class="cx-cus"><label>Name<input id="cxCusName" value="${esc(c.name)}"></label>
    <div class="cx-cusg">${'abcdefghijklmnopqrstuvwxyz'.split('').map((l, i) => `<label><span>${l}</span><input type="number" inputmode="numeric" data-cxv="${i}" value="${esc(c.vals[i])}"></label>`).join('')}</div>
    <div class="cx-pacts"><button class="pri" id="cxCusSave">Save cipher</button>${CX.custom ? '<button class="link" id="cxCusDel">Delete</button>' : ''}</div></div>`;
}
function cxOut() {
  const o = $('cxOut'); if (!o) return;
  const w = CX.word.trim(), keys = cxOn();
  if (!keys.includes(CX.focus)) CX.focus = keys[0];
  let html = '';
  if (!w) html = '';
  else if (cxNumOnly(w)) html = cxNumbers(w.split(/[\s,]+/).filter(Boolean).map(Number));
  else if (!keys.length) html = '<p class="cx-note">Pick at least one cipher.</p>';
  else html = cxWordView(w, keys);
  o.innerHTML = html + (CX.show.hist ? cxHist(keys) : '');
}
function cxWordView(w, keys) {
  const f = CX.focus, total = cxVal(w, f), L = cxLetters(w, f), words = w.split(/\s+/).filter(x => /[a-z0-9]/i.test(cxFold(x)));
  const cards = keys.map(k => { const v = cxVal(w, k); return `<button class="cx-card${k === f ? ' on' : ''}${CX.pin === v ? ' pin' : ''}" style="--h:${cxHue(k)}" data-cxf="${k}" data-cxpin="${v}"><span>${esc(cxName(k))}</span><b>${v}</b></button>`; }).join('');
  const bd = words.map(word => { const ls = cxLetters(word, f), num = (cxFold(word).match(/\d+/g) || []).reduce((s, x) => s + +x, 0); return `<div class="cx-w">${ls.map(([ch, v]) => `<span class="cx-l"><i>${esc(ch)}</i><em>${v}</em></span>`).join('')}${num ? `<span class="cx-l num"><i>#</i><em>${num}</em></span>` : ''}<span class="cx-ws">${cxVal(word, f)}</span></div>`; }).join('');
  const used = new Set(L.map(([ch]) => ch.toLowerCase()));
  const chart = CX.chart ? `<div class="cx-chart">${'abcdefghijklmnopqrstuvwxyz'.split('').map(l => `<span class="${used.has(l) ? 'u' : ''}"><i>${l}</i><em>${cxLetters(l, f)[0]?.[1] ?? ''}</em></span>`).join('')}</div>` : '';
  const ms = cxMatches(total, [f], w.toLowerCase()), any = cxMatches(total, keys.filter(k => k !== f), w.toLowerCase()).filter(x => !ms.some(y => y.t === x.t));
  const list = a => a.slice(0, 40).map(x => `<li><button class="cx-mt" data-cxload="${esc(x.t)}">${esc(x.t)}</button><span>${esc(x.src)}${x.k !== f ? ` · ${esc(cxName(x.k))}` : ''}</span></li>`).join('');
  const side = CX.show.same;
  return `${CX.show.cards ? `<div class="cx-cards">${cards}</div>` : ''}
    <div class="cx-grid${side ? '' : ' solo'}">
      <section class="cx-panel cx-main" style="--h:${cxHue(f)}">
        <div class="cx-hero"><div><span class="cx-eq">"${esc(w)}" =</span><b class="cx-big">${total}</b><span class="cx-cn">${esc(cxFull(f))}</span></div></div>
        ${CX.show.breakdown ? `<div class="cx-bd">${bd}</div>` : ''}
        <div class="cx-foot"><span>${words.length} word${words.length === 1 ? '' : 's'} · ${L.length} letter${L.length === 1 ? '' : 's'}</span><button class="link" id="cxChart">${CX.chart ? 'Hide' : 'Show'} cipher chart</button><button class="link" data-num="${total}">Number facts</button></div>
        ${chart}
      </section>
      ${side ? `<section class="cx-panel cx-side"><h3>Same value · ${total}</h3>
        ${ms.length ? `<ul class="cx-ml">${list(ms)}</ul>` : '<p class="cx-note">Nothing in ' + esc(cxName(f)) + ' yet.</p>'}
        ${CX.show.other && any.length ? `<h4>In your other ciphers</h4><ul class="cx-ml">${list(any)}</ul>` : ''}
      </section>` : ''}
    </div>`;
}
function cxNumbers(ns) {
  const keys = cxOn();
  return ns.slice(0, 6).map(n => {
    const p = GE.props(n), tag = p.primeIdx ? `${GE.ord(p.primeIdx)} prime` : p.compIdx ? `${GE.ord(p.compIdx)} composite` : '';
    const is = Object.entries(p.is || {}).filter(([, k]) => k).map(([k, i]) => `${GE.ord(i)} ${k.toLowerCase()}`);
    const ms = cxMatches(n, keys, '');
    return `<section class="cx-panel cx-numv"><div class="cx-hero"><div><b class="cx-big">${n}</b><span class="cx-cn">${[tag, ...is].join(' · ') || '&nbsp;'}</span></div></div>
      <div class="cx-facts">${[['Prime #' + n, p.nth['Prime #']], ['Composite #' + n, p.nth['Composite #']], ['Triangular #' + n, p.nth['Triangular #']], ['Reversed', p.reversed], ['Digit sum', p.digitSum]].filter(([, v]) => v != null).map(([l, v]) => `<div><span>${l}</span><button class="cx-nv" data-cxload="${v}">${v}</button></div>`).join('')}</div>
      <h3>Words equal to ${n}</h3>${ms.length ? `<ul class="cx-ml">${ms.slice(0, 60).map(x => `<li><button class="cx-mt" data-cxload="${esc(x.t)}">${esc(x.t)}</button><span>${esc(x.src)} · ${esc(cxName(x.k))}</span></li>`).join('')}</ul>` : '<p class="cx-note">No words found in your ciphers.</p>'}
      <div class="cx-foot"><button class="link" data-num="${n}">All number facts</button></div></section>`;
  }).join('');
}
function cxHist(keys) {
  if (!CX.hist.length || !keys.length) return '';
  const vals = CX.hist.map(h => keys.map(k => cxVal(h, k)));
  // Find Matches (right-click or long-press an entry): only the entries that share a value with it in the same cipher
  const fi = CX.fm != null ? CX.hist.findIndex(h => h.toLowerCase() === CX.fm.toLowerCase()) : -1; if (fi < 0) CX.fm = null;
  const fv = fi >= 0 ? vals[fi] : null, hitAt = (r, j) => fv && r.i !== fi && r.v[j] === fv[j];
  let rows = CX.hist.map((h, i) => ({ h, i, v: vals[i] })).filter(r => !CX.only || CX.pin == null || r.v.includes(CX.pin));
  if (fv) rows = [rows.find(r => r.i === fi) || { h: CX.hist[fi], i: fi, v: fv }, ...rows.filter(r => r.i !== fi && r.v.some((v, j) => v === fv[j]))];
  const fmBar = fv ? `<div class="cx-fm"><span>Matches for <b>${esc(CX.hist[fi])}</b> · ${rows.length - 1}</span><button class="link" id="cxFmOff">Show all</button></div>` : '';
  return `<section class="cx-panel cx-hist"><div class="cx-hh"><h3>History</h3>
      <label class="cx-tg"><input type="checkbox" id="cxOnly" ${CX.only ? 'checked' : ''}> Only rows with ${CX.pin != null ? CX.pin : 'the picked value'}</label>
      ${CX.pin != null ? `<button class="link" id="cxUnpin">Clear ${CX.pin}</button>` : ''}<button class="link" id="cxClear">Clear history</button></div>${fmBar}
    <div class="scroll"><table class="cx-t"><thead><tr><th>Entry</th>${keys.map(k => `<th style="--h:${cxHue(k)}">${esc(cxName(k))}</th>`).join('')}<th></th></tr></thead>
    <tbody>${rows.map(r => `<tr${fv && r.i === fi ? ' class="cx-fmsrc"' : ''}><td><button class="cx-mt" data-cxload="${esc(r.h)}" data-cxi="${r.i}">${esc(r.h)}</button></td>${r.v.map((v, j) => `<td><button class="cx-v${CX.pin === v ? ' pin' : ''}${hitAt(r, j) || (fv && r.i === fi && rows.some(o => o.i !== fi && o.v[j] === v)) ? ' fm' : ''}" style="--h:${cxHue(keys[j])}" data-cxpin="${v}">${v}</button></td>`).join('')}<td><button class="cx-x" data-cxdel="${r.i}" aria-label="Remove ${esc(r.h)}">×</button></td></tr>`).join('')}</tbody></table></div></section>`;
}
function cxAddHist() {
  const w = CX.word.trim(); if (!w || cxNumOnly(w)) return;
  CX.hist = [w, ...CX.hist.filter(h => h.toLowerCase() !== w.toLowerCase())].slice(0, 200); cxSave(); cxOut();
}

/* ---------- AstroNumeric ---------- */
const cxISO = t => new Date(t).toISOString().slice(0, 10);
const cxIntl = (t, cal) => { try { return new Intl.DateTimeFormat(`en-u-ca-${cal}`, { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' }).format(new Date(t)); } catch (e) { return ''; } };
function cxIsoWeek(t) { const d = new Date(t), wd = (d.getUTCDay() + 6) % 7, th = t - wd * GE.DAY + 3 * GE.DAY, y = new Date(th).getUTCFullYear(); return 1 + Math.floor((th - Date.UTC(y, 0, 4) + ((new Date(Date.UTC(y, 0, 4)).getUTCDay() + 6) % 7) * GE.DAY) / (7 * GE.DAY)); }
const RULERS = { Tuesday: 'Mars', Wednesday: 'Mercury', Thursday: 'Jupiter', Friday: 'Venus', Saturday: 'Saturn' };
function renderAstro() {
  if (!CX.dA) CX.dA = today(); if (!CX.dB) CX.dB = S.game?.date && S.game.date !== CX.dA ? S.game.date : today();
  let picks = []; try { picks = ready() ? datePicks() : [['Today', today()]]; } catch (e) { picks = [['Today', today()]]; }
  const pick = w => `<select data-cxfill="${w}" aria-label="Fill from"><option value="">Fill from…</option>${picks.map(([l, d]) => `<option value="${esc(d)}">${esc(l)} · ${esc(d)}</option>`).join('')}</select>`;
  $('cxPane').innerHTML = `<div class="cx-dates">
      <label class="cx-dl"><span>Date</span><input type="date" id="cxA" value="${esc(CX.dA)}">${pick('A')}</label>
      <label class="cx-dl"><span>Compare with</span><input type="date" id="cxB" value="${esc(CX.dB)}">${pick('B')}</label>
    </div><div id="cxAstro"></div>`;
  cxAstroOut();
}
function cxDay(t, label) {
  const d = new Date(t), wd = GE.WD[d.getUTCDay()], doy = GE.diff(Date.UTC(d.getUTCFullYear(), 0, 1), t) + 1;
  const diy = GE.diff(Date.UTC(d.getUTCFullYear(), 0, 1), Date.UTC(d.getUTCFullYear() + 1, 0, 1)), ruler = RULERS[wd];
  const fact = (l, v, n) => `<div><span>${l}</span><b>${n != null ? `<button class="cx-nv" data-num="${n}">${esc(v)}</button>` : esc(v)}</b></div>`;
  const words = [wd, GE.MONTHS[d.getUTCMonth()], ruler].filter((x, i, a) => x && a.indexOf(x) === i);
  const keys = cxOn().slice(0, 4);
  return `<section class="cx-panel cx-day">
    <div class="cx-dh">
      <div><span class="cx-eq">${esc(label)}</span><b class="cx-date">${wd}, ${d.getUTCDate()} ${GE.MONTHS[d.getUTCMonth()]} ${d.getUTCFullYear()}</b></div></div>
    <div class="cx-facts">${fact('Day of year', doy, doy)}${fact('Days left', diy - doy, diy - doy)}${fact('ISO week', cxIsoWeek(t), cxIsoWeek(t))}${ruler ? fact('Day ruler', ruler) : ''}
      ${fact('Julian Day', Math.floor(t / GE.DAY + 2440588))}
      ${fact('Hebrew', cxIntl(t, 'hebrew'))}${fact('Islamic', cxIntl(t, 'islamic-umalqura'))}</div>
    <div class="cx-cols"><div><h3>Date numerology</h3><table class="cx-nt">${GE.dateNums(t).map(r => `<tr><td>${esc(r.t)}</td><td><button class="cx-nv" data-num="${r.n}">${r.n}</button></td></tr>`).join('')}</table></div>
      <div><h3>Words of the day</h3><table class="cx-nt"><thead><tr><th></th>${keys.map(k => `<th style="--h:${cxHue(k)}">${esc(cxName(k))}</th>`).join('')}</tr></thead>${words.map(x => `<tr><td>${esc(x)}</td>${keys.map(k => `<td><button class="cx-nv" style="--h:${cxHue(k)}" data-num="${cxVal(x, k)}">${cxVal(x, k)}</button></td>`).join('')}</tr>`).join('')}</table>
      ${cxEvents(t)}</div></div>
  </section>`;
}
function cxEvents(t) {
  const d = new Date(t), md = `${String(d.getUTCMonth() + 1).padStart(2, '0')}-${String(d.getUTCDate()).padStart(2, '0')}`;
  const ev = EVENTS_DEFAULT.map(e => Array.isArray(e) ? { name: e[0], date: e[1] } : e).filter(e => e.date && e.date.slice(5) === md && e.date < cxISO(t));
  return ev.length ? `<h3>Anniversaries</h3><ul class="cx-ml">${ev.map(e => { const y = d.getUTCFullYear() - +e.date.slice(0, 4); return `<li><span class="cx-evn">${esc(e.name)}</span><span>${esc(e.date.slice(0, 4))} · <button class="cx-nv" data-num="${y}">${y}</button> years</span></li>`; }).join('')}</ul>` : '';
}
function cxAstroOut() {
  const o = $('cxAstro'); if (!o) return;
  const a = GE.pd(CX.dA), b = GE.pd(CX.dB);
  if (isNaN(a)) { o.innerHTML = '<p class="cx-note">Pick a date.</p>'; return; }
  let span = '';
  if (!isNaN(b) && a !== b) {
    const [lo, hi] = a < b ? [a, b] : [b, a], D = GE.durations(lo, hi, CX.incl), S2 = GE.spansX(lo, hi, CX.incl);
    const row = (l, n, v) => `<div><span>${l}</span><button class="cx-nv" data-num="${n}">${esc(v ?? n)}</button></div>`;
    span = `<section class="cx-panel cx-span"><div class="cx-hh"><h3>${esc(GE.fmt(lo))} → ${esc(GE.fmt(hi))}</h3><label class="cx-tg"><input type="checkbox" id="cxIncl" ${CX.incl ? 'checked' : ''}> Count the end day</label></div>
      <div class="cx-spanbig"><b>${D.days}</b><span>days</span></div>
      <div class="cx-facts">${S2.map(s => row(s.t.replace(/^exactly /, 'Exactly '), s.n, s.n)).join('')}${row('Weeks', D.w)}${row('Months', D.m)}${row('Years', D.y)}</div>
      <p class="cx-note">${GE.fmt(hi)} is ${D.days} days ${a < b ? 'after' : 'before'} ${GE.fmt(a)}</p></section>`;
  }
  o.innerHTML = span + cxDay(a, 'Date') + (!isNaN(b) && a !== b ? cxDay(b, 'Compare with') : '');
}

/* ---------- entry menu: right-click (or long-press) a history entry ---------- */
function cxMenuClose() { document.querySelector('.cx-menu')?.remove(); }
function cxMenu(i, x, y) {
  cxMenuClose(); const h = CX.hist[i]; if (h == null) return;
  const m = document.createElement('div'); m.className = 'cx-menu'; m.setAttribute('role', 'menu');
  m.innerHTML = `<button role="menuitem" data-cxm="find" data-i="${i}">Find Matches</button><button role="menuitem" data-cxm="load" data-i="${i}">Open in calculator</button>
    <button role="menuitem" data-cxm="del" data-i="${i}">Remove</button><button role="menuitem" data-cxm="below" data-i="${i}">Remove All Below</button>`;
  document.body.appendChild(m);
  const r = m.getBoundingClientRect(); m.style.left = Math.max(8, Math.min(x, innerWidth - r.width - 8)) + 'px'; m.style.top = Math.max(8, Math.min(y, innerHeight - r.height - 8)) + 'px';
  m.querySelector('button').focus({ preventScroll: true });
}
document.addEventListener('contextmenu', e => {
  const b = e.target.closest?.('#v-calc .cx-hist .cx-mt'); if (!b) return;
  e.preventDefault(); cxMenu(+b.dataset.cxi, e.clientX, e.clientY);
});
document.addEventListener('click', e => {
  const it = e.target.closest?.('.cx-menu [data-cxm]');
  if (!it) { if (!e.target.closest?.('.cx-menu')) cxMenuClose(); return; }
  const i = +it.dataset.i, h = CX.hist[i], a = it.dataset.cxm; cxMenuClose(); if (h == null) return;
  if (a === 'find') { CX.fm = h; cxOut(); document.querySelector('#v-calc .cx-hist')?.scrollIntoView({ block: 'start', behavior: motionOff() ? 'auto' : 'smooth' }); }
  if (a === 'load') { CX.word = h; cxSave(); const w = $('cxWord'); if (w) w.value = h; cxOut(); window.scrollTo({ top: 0, behavior: motionOff() ? 'auto' : 'smooth' }); }
  if (a === 'del') { CX.hist.splice(i, 1); cxSave(); cxOut(); }
  if (a === 'below') { CX.hist = CX.hist.slice(0, i + 1); cxSave(); cxOut(); }
}, true);
// touch: hold an entry for half a second (iPhone has no contextmenu event)
let cxHold = 0, cxHeld = false;
document.addEventListener('touchstart', e => { const b = e.target.closest?.('#v-calc .cx-hist .cx-mt'); if (!b) return; cxHeld = false; const t = e.touches[0];
  clearTimeout(cxHold); cxHold = setTimeout(() => { cxHeld = true; cxMenu(+b.dataset.cxi, t.clientX, t.clientY); }, 500); }, { passive: true });
['touchend', 'touchmove', 'touchcancel'].forEach(k => document.addEventListener(k, () => clearTimeout(cxHold), { passive: true }));
document.addEventListener('click', e => { if (cxHeld && e.target.closest?.('#v-calc .cx-mt')) { cxHeld = false; e.preventDefault(); e.stopImmediatePropagation(); } }, true);
document.addEventListener('keydown', e => { if (e.key === 'Escape' && document.querySelector('.cx-menu')) { e.stopPropagation(); cxMenuClose(); } }, true);
addEventListener('scroll', cxMenuClose, { passive: true });
/* ---------- events ---------- */
document.addEventListener('click', e => {
  if (!e.target.closest('#v-calc')) return;
  const t = e.target.closest('button,[data-cxtab]'); if (!t) return;
  if (t.dataset.cxtab) { CX.tab = t.dataset.cxtab; cxSave(); renderCalc(); return; }
  if (t.id === 'cxAdd') { cxAddHist(); $('cxWord')?.focus(); return; }
  if (t.id === 'cxView') { const box = $('cxViewBox'), open = box.hidden; box.hidden = !open; t.setAttribute('aria-expanded', open); if (open) { $('cxPickBox').hidden = true; $('cxPick').setAttribute('aria-expanded', false); } return; }
  if (t.dataset.cxshow) { const k = t.dataset.cxshow; CX.show[k] = !CX.show[k]; t.setAttribute('aria-pressed', CX.show[k]); cxSave(); if (k === 'hint') { const h = document.querySelector('.cx-bar .cx-hint'); if (h) h.hidden = !CX.show.hint; else if (CX.show.hint) $('cxView').insertAdjacentHTML('afterend', '<span class="cx-hint">Right-click or hold a history entry to find its matches</span>'); } cxOut(); return; }
  if (t.dataset.cxsrc) { const k = t.dataset.cxsrc; CX.srcs[k] = !CX.srcs[k]; t.setAttribute('aria-pressed', CX.srcs[k]); cxSave(); cxOut(); return; }
  if (t.dataset.cxview === 'all') { CX_PARTS.forEach(([k]) => CX.show[k] = true); CX_SRCS.forEach(k => CX.srcs[k] = true); cxSave(); renderGem(); $('cxViewBox').hidden = false; $('cxView').setAttribute('aria-expanded', true); return; }
  if (t.id === 'cxPick') { $('cxViewBox').hidden = true; $('cxView').setAttribute('aria-expanded', false); const box = $('cxPickBox'), open = box.hidden; box.hidden = !open; t.setAttribute('aria-expanded', open); return; }
  if (t.dataset.cxc) { const k = t.dataset.cxc; CX.ciphers = CX.ciphers.includes(k) ? CX.ciphers.filter(x => x !== k) : cxAll().filter(x => x === k || CX.ciphers.includes(x)); t.setAttribute('aria-pressed', CX.ciphers.includes(k)); $('cxPick').textContent = `Ciphers`; cxSave(); cxOut(); return; }
  if (t.dataset.cxset) { CX.ciphers = t.dataset.cxset === 'all' ? cxAll() : t.dataset.cxset === 'none' ? [] : ['ord', 'red', 'rev', 'rred']; cxSave(); cxPickBox(); $('cxPick').textContent = `Ciphers`; cxOut(); return; }
  if (t.id === 'cxCus') { cxCusBox(); return; }
  if (t.id === 'cxCusSave') { const vals = [...document.querySelectorAll('[data-cxv]')].map(i => Math.round(+i.value) || 0); CX.custom = { name: $('cxCusName').value.trim() || 'Custom', vals }; if (!CX.ciphers.includes('cus')) CX.ciphers.push('cus'); cxIdx?.forEach(x => delete x.v.cus); cxSave(); cxPickBox(); $('cxPick').textContent = `Ciphers`; cxOut(); toast('Custom cipher saved'); return; }
  if (t.id === 'cxCusDel') { CX.custom = null; CX.ciphers = CX.ciphers.filter(k => k !== 'cus'); if (CX.focus === 'cus') CX.focus = 'ord'; cxSave(); cxPickBox(); $('cxPick').textContent = `Ciphers`; cxOut(); return; }
  if (t.dataset.cxf) { CX.focus = t.dataset.cxf; CX.pin = +t.dataset.cxpin; cxSave(); cxOut(); return; }
  if (t.dataset.cxpin) { const v = +t.dataset.cxpin; CX.pin = CX.pin === v ? null : v; cxSave(); cxOut(); return; }
  if (t.dataset.cxload != null) { CX.word = t.dataset.cxload; cxSave(); const i = $('cxWord'); if (i) i.value = CX.word; cxOut(); window.scrollTo({ top: 0, behavior: motionOff() ? 'auto' : 'smooth' }); return; }
  if (t.dataset.cxdel) { CX.hist.splice(+t.dataset.cxdel, 1); cxSave(); cxOut(); return; }
  if (t.id === 'cxClear') { CX.hist = []; CX.pin = null; cxSave(); cxOut(); return; }
  if (t.id === 'cxFmOff') { CX.fm = null; cxOut(); return; }
  if (t.id === 'cxUnpin') { CX.pin = null; cxSave(); cxOut(); return; }
  if (t.id === 'cxChart') { CX.chart = !CX.chart; cxSave(); cxOut(); return; }
});
document.addEventListener('input', e => {
  if (e.target.id === 'cxWord') { CX.word = e.target.value; cxSave(); cxOut(); }
});
document.addEventListener('change', e => {
  const t = e.target; if (!t.closest?.('#v-calc')) return;
  if (t.id === 'cxOnly') { CX.only = t.checked; cxSave(); cxOut(); }
  if (t.id === 'cxA' || t.id === 'cxB') { CX[t.id === 'cxA' ? 'dA' : 'dB'] = t.value; cxSave(); cxAstroOut(); }
  if (t.dataset.cxfill && t.value) { CX['d' + t.dataset.cxfill] = t.value; cxSave(); renderAstro(); }
  if (t.id === 'cxIncl') { CX.incl = t.checked; cxSave(); cxAstroOut(); }
});
document.addEventListener('keydown', e => {
  if (e.target.id !== 'cxWord') return;
  if (e.key === 'Enter') { e.preventDefault(); cxAddHist(); }
  if (e.key === 'Escape') { e.target.value = ''; CX.word = ''; cxSave(); cxOut(); }
});
;
/* js/app/views.js */
/* ---------- views: the top sections, Match has three sub-pages ---------- */
const VIEWS = ['today', 'live', 'setup', 'prediction', 'players', 'league', 'tracker', 'misses', 'numbers', 'research', 'calc', 'tools', 'settings'];
const ALIAS = { home: 'today', teams: 'league', decode: 'prediction', record: 'tracker', library: 'tools' };
const isMatch = v => ['setup', 'prediction', 'players'].includes(v); // the pages of the loaded match, opened from Today
const GROUP = { today: 'today', live: 'live', setup: 'today', prediction: 'today', players: 'today', league: 'league', research: 'research', tracker: 'record', misses: 'record', numbers: 'record', tools: 'library', calc: 'calc', settings: 'settings' };
let view = 'setup', lastSub = null;
try { lastSub = localStorage.getItem(LS + '-sub'); } catch (e) {}
function renderCtx() {
  const el = $('ctx'); if (!el) return;
  el.innerHTML = ready() ? `<b>${esc(nm('home'))} vs ${esc(nm('away'))}</b><span>${esc(kickLabel(S.game))}</span>` : '<b>No match loaded</b><span>Load a match file or pick two teams</span>';
}
// Decode and Players are drawn from the decode (R) and your settings: when neither changed since the page was
// last drawn, switching back just shows it again instead of rebuilding it
const vDrawn = {};
const vKey = () => R ? [R.__vid || Object.defineProperty(R, '__vid', { value: Math.random().toString(36).slice(2) }).__vid, mySig()].join('|') : '';
// Setup edits change the page in place, so it only needs rebuilding when another match is loaded or settings change
const vKeyS = () => [S.game && (S.game.__vid || Object.defineProperty(S.game, '__vid', { value: Math.random().toString(36).slice(2) }).__vid), mySig()].join('|');
function showView() {
  const h = location.hash.slice(1).split('/')[0], prev = view;
  let v = ALIAS[h] || h;
  if (!h) v = 'today';
  else if (v === 'match' || !VIEWS.includes(v)) v = VIEWS.includes(lastSub) ? lastSub : (ready() ? 'prediction' : 'setup');
  view = v; document.documentElement.dataset.view = v; if (isMatch(v)) pickInk(R);
  if (view !== 'players' && $('pSheet')?.open) { $('pSheet').close(); document.documentElement.classList.remove('ps-lock'); selPlayer = null; }
  if (isMatch(view)) { lastSub = view; try { localStorage.setItem(LS + '-sub', view); } catch (e) {} }
  for (const k of VIEWS) $('v-' + k).hidden = k !== view;
  document.querySelectorAll('[data-group]').forEach(a => { if (a.dataset.group === GROUP[view]) a.setAttribute('aria-current', 'page'); else a.removeAttribute('aria-current'); });
  document.querySelectorAll('[data-sub]').forEach(a => { if (a.dataset.sub === view) a.setAttribute('aria-current', 'page'); else a.removeAttribute('aria-current'); });
  $('subbar').hidden = !isMatch(view) || view === 'prediction';
  $('strip').hidden = view !== 'setup' || !(setOpen ?? !ready());
  $('mswRow').hidden = !isMatch(view); mswSync();
  renderCtx();
  if (view === 'today') renderToday(); if (view === 'setup' && vDrawn.setup !== vKeyS()) renderSetup(); if (view === 'prediction' && vDrawn.prediction !== vKey()) renderPrediction(); if (view === 'players' && vDrawn.players !== vKey()) renderPlayers(); if (view === 'league') renderLeague(); if (view === 'tracker') renderTracker(); if (view === 'misses') renderMisses(); if (view === 'numbers') renderNumbers(); if (view === 'live') renderLive(); if (view === 'research') renderResearch(); if (view === 'tools') renderTools(); if (view === 'calc') renderCalc(); if (view === 'settings') renderSettings();
  renderStrip(); updateSteps(); renderSportSw();
  if (prev !== view) window.scrollTo(0, 0);
  const vEl = $('v-' + view); if (!motionOff() && prev !== view) { vEl.classList.remove('enter'); requestAnimationFrame(() => vEl.classList.add('enter')); } // no forced layout: the fade starts on the next frame
}
document.addEventListener('click', e => { const u = e.target.closest('[data-act="upload"]'); if (u && !u.closest('#setupBody')) $('fileIn').click(); });
window.addEventListener('hashchange', showView);
function renderAllViews() { run(); showView(); }

let tT = null;
function toast(m) { const t = $('toast'); t.textContent = m; t.classList.add('on'); clearTimeout(tT); tT = setTimeout(() => t.classList.remove('on'), 2400); }

// the sidebar shows the everyday pages; More opens the rest (a page you are on always shows)
$('navMore').addEventListener('click', e => { const b = e.currentTarget, on = b.getAttribute('aria-expanded') !== 'true'; b.setAttribute('aria-expanded', on); b.closest('.nav').classList.toggle('nav-all', on); b.querySelector('span').textContent = on ? 'Less' : 'More'; });
;
/* js/app/team-page.js */
/* ---------- Team page (#teams/boston-bruins): the next game, every finished game with the decode's pick, and the numbers
   that keep coming back in that team's games. Picks are the saved ones, as on the Results page (S.picks); numbers come from
   the same reads as the Numbers page (missReads). ---------- */
const TP = { slug: '', all: false };
const teamSlug = n => mFold(n).replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
const teamIs = (t, n) => t[0] === n || String(t[1] || '').split(',').some(a => a.trim() === n); // match files may use an alias (AFC Bournemouth)
// football teams are looked up in every league: a few early matches from other leagues were saved as EPL
const tpSame = (a, b) => sectionOf(a || 'epl') === sectionOf(b);
function teamFind(n, sp) { for (const s of Object.keys(SPORTS).filter(k => tpSame(k, sp)).sort((a, b) => (b === sp) - (a === sp))) { const t = (SPORTS[s].teams || []).find(x => teamIs(x, n)); if (t) return { sp: s, t }; } return null; }
const teamHref = (n, sp) => { const f = teamFind(n, sp); return f ? '#teams/' + f.sp + '/' + teamSlug(f.t[0]) : ''; };
const teamA = (n, sp) => { const u = teamHref(n, sp); return u ? `<a class="tp-a" href="${u}">${esc(n)}</a>` : esc(n); };
function teamOfHash() {
  const [h, sp, s] = location.hash.slice(1).split('/'); if (!['teams', 'league'].includes(h) || !s || !SPORTS[sp]) return null;
  const t = (SPORTS[sp].teams || []).find(x => teamSlug(x[0]) === s); return t ? { sp, t } : null;
}
const teamGames = (all, { sp, t }) => all.filter(x => tpSame(x.g.sport, sp) && (teamIs(t, x.g.home.name) || teamIs(t, x.g.away.name)));
// one finished pick (S.picks) seen from the team's side: score with its own goals first; pick is null for an old Pass, which is not counted
function teamGameRow(p, t) {
  const side = teamIs(t, p.home) ? 'home' : 'away', other = side === 'home' ? 'away' : 'home', sc = /^(\d+)\s*-\s*(\d+)$/.exec(p.finalScore || '');
  return { p, side, opp: p[other], res: p.result === side ? 'won' : p.result === other ? 'lost' : 'drew', score: !sc ? '' : side === 'home' ? `${sc[1]}-${sc[2]}` : `${sc[2]}-${sc[1]}`,
    pick: !p.lean ? null : p.lean === side ? 'for' : p.lean === other ? 'against' : 'draw', right: p.lean === p.result };
}
function renderTeamPage(T) {
  const { sp, t } = T, n = t[0], body = $('leagueBody'), slug = sp + '/' + teamSlug(n);
  if (TP.slug !== slug) { TP.slug = slug; TP.all = false; NUM.all.clear(); window.scrollTo(0, 0); }
  const next = todayGames().all.filter(x => x.t > Date.now() && tpSame(x.p.game.sport, sp) && (teamIs(t, x.p.game.home.name) || teamIs(t, x.p.game.away.name))).sort((a, b) => a.t - b.t)[0], pk = next && todayPick(next);
  const vs = (home, opp) => `${home ? 'vs' : 'at'} ${esc(opp)}`, nh = next && teamIs(t, next.p.game.home.name);
  body.innerHTML = `<a class="tp-back" href="#teams">All teams</a>
    <header class="tp-hd">${todayLogo(sp, n, 'dk-logo')}<h2>${esc(n)}</h2></header>
    <section class="dk-p"><h2>Next game</h2>${next ? `<button type="button" class="tp-next" data-today="${esc(next.p.id)}"><b>${vs(nh, next.p.game[nh ? 'away' : 'home'].name)}</b><span>${esc(todayDay(next.t))}, ${todayTime(next.t)}</span>${pk ? `<span>Pick: ${esc(pk.label)}, ${Math.round(pk.share * 100)}%</span>` : ''}</button>` : '<p class="tp-sum">Not on the site yet. Games are added shortly before they are played.</p>'}</section>
    <section class="dk-p"><h2>Past picks</h2>${teamPast(T)}</section>
    <section class="dk-p"><h2>Numbers that keep coming back</h2><div id="tpNums"></div></section>`;
  const el = $('tpNums'), all = missReads(el); if (!all) return;
  const nums = numStats(teamGames(all, T)).filter(s => s.c >= 3).sort((a, b) => b.c - a.c || b.w - a.w || a.n - b.n).slice(0, 8);
  NUM.w = S.set.numLearn !== false ? numWeights(new Date().toISOString().slice(0, 10)) : null;
  el.innerHTML = nums.length ? `<p class="tp-sum">A number hits when its link pointed to the real result of the game. Tap one to see the games.</p>${nums.map(numRow).join('')}` : '<p class="tp-sum">No number has come back in three finished games yet.</p>';
}
function teamPast({ sp, t }) {
  const rows = S.picks.filter(p => tpSame(p.sport, sp) && p.result && (teamIs(t, p.home) || teamIs(t, p.away))).map(p => teamGameRow(p, t)); if (!rows.length) return '<p class="tp-sum">No finished games on the site yet.</p>';
  const of = k => { const r = rows.filter(y => k ? y.pick === k : y.pick); return [r.filter(y => y.right).length, r.length]; }, [w, n] = of();
  const say = [['Picked to win', of('for')], ['Picked to lose', of('against')], ['Picked to draw', of('draw')]].filter(([, v]) => v[1]);
  const id = p => PRESETS.find(q => q.game.date === p.date && q.game.home.name === p.home && q.game.away.name === p.away)?.id;
  const row = y => { const g = `${y.side === 'home' ? 'vs' : 'at'} ${esc(y.opp)}`, i = id(y.p); return `<tr><td>${esc(nice(y.p.date).replace(/ \d{4}$/, ''))}</td><td>${i ? `<button type="button" data-today="${esc(i)}">${g}</button>` : g}<small>${cap(y.res)} ${esc(y.score)}</small></td>
    <td>${y.pick ? esc({ draw: 'Draw', for: t[0], against: y.opp }[y.pick]) : 'Pass'}</td><td>${!y.pick ? '' : y.right ? '<span class="td-hit ok">Right</span>' : '<span class="td-hit no">Missed</span>'}</td></tr>`; };
  return `${n ? `<p class="tp-sum">The decode was right in <b>${w} of ${n}</b> games.</p><dl class="tp-dl">${say.map(([k, v]) => `<div><dt>${k}</dt><dd class="num">${v[0]} of ${v[1]} right</dd></div>`).join('')}</dl>` : ''}
    <table class="tp-t"><thead><tr><th>Date</th><th>Game</th><th>Pick</th><th></th></tr></thead><tbody>${(TP.all ? rows : rows.slice(0, 10)).map(row).join('')}</tbody></table>
    ${!TP.all && rows.length > 10 ? '<button type="button" class="tp-more" data-tp-all>Show all games</button>' : ''}`;
}
$('leagueBody').addEventListener('click', e => { if (e.target.closest('[data-tp-all]')) { TP.all = true; const T = teamOfHash(); if (T) renderTeamPage(T); } });
document.addEventListener('click', e => { if (e.target.closest('#sportSw [data-sport]') && teamOfHash()) location.hash = 'teams'; }); // another sport: back to the list
;
/* js/app/league.js */
/* ---------- sport sections (Football, Hockey, Basketball, American football, Baseball) and the Teams page ---------- */
const SECTIONS = { epl: 'Football', nhl: 'Hockey', nba: 'Basketball', nfl: 'American football', mlb: 'Baseball' };
const GAMES_KEY = 'gp-games';
const SPORT_ICON = {
  epl: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="m12 7 4 3-1.5 4.5h-5L8 10z"/><path d="M12 3v4M16 10l4.5-1.5M14.5 14.5l2.5 4M9.5 14.5 7 18.5M8 10 3.5 8.5"/></svg>',
  nhl: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" aria-hidden="true"><path d="M5 3l6 13.5q.6 1.5 2.2 1.5H19"/><path d="M19 3l-6 13.5q-.6 1.5-2.2 1.5H5"/><ellipse cx="12" cy="20.5" rx="3.2" ry="1.2" fill="currentColor"/></svg>',
  nba: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="M12 3v18M3 12h18M5.8 5.5q4.6 6.5 0 13M18.2 5.5q-4.6 6.5 0 13"/></svg>',
  nfl: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" aria-hidden="true"><ellipse cx="12" cy="12" rx="9.5" ry="5.5" transform="rotate(-45 12 12)"/><path d="m9 15 6-6M10.5 11.5l2 2M12 10l2 2M9 13l2 2"/></svg>',
  mlb: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="M7 4.5q3.5 7.5 0 15M17 4.5q-3.5 7.5 0 15"/><path d="m7.6 7.5 1.4-.6M8.4 10.5l1.5-.3M8.4 13.5l1.5.3M7.6 16.5l1.4.6M16.4 7.5 15 6.9M15.6 10.5l-1.5-.3M15.6 13.5l-1.5.3M16.4 16.5 15 17.1"/></svg>'
};
const curSport = () => SECTIONS[S.game?.sport] || isFootball(S.game?.sport) ? S.game.sport : 'epl';

// each sport keeps its own match: switching away stores it, switching back restores it
// exact: a football league chosen by name; without it the Football button returns to the last league used
function switchSport(sp, exact = false) {
  if (!SPORTS[sp] || (!SECTIONS[sp] && !isFootball(sp)) || sp === S.game.sport) return;
  if (!exact && sp === 'epl' && isFootball(S.game.sport)) return;
  let st = {}; try { st = JSON.parse(localStorage.getItem(GAMES_KEY) || '{}'); } catch (e) {}
  st[S.game.sport] = S.game;
  if (!exact && sp === 'epl' && isFootball(st.__foot)) sp = st.__foot;
  if (isFootball(sp)) st.__foot = sp;
  const pr = allPresets().filter(p => (p.game?.sport || 'epl') === sp && !p.game?.custom?.league).pop();
  S.game = st[sp] ? loadGame(st[sp]) : pr ? loadGame(clone(pr.game)) : blank(sp);
  try { localStorage.setItem(GAMES_KEY, JSON.stringify(st)); } catch (e) {}
  whyTab = null; persist(); renderAllViews(); renderSportSw();
  toast(`${SECTIONS[sectionOf(sp)]}: ${SPORTS[sp].label}`);
}
function renderSportSw() {
  const el = $('sportSw'); if (!el) return; const c = curSport();
  // the Football button shows the league in use (EPL, Liga, BL, SA, L1, ERE)
  el.innerHTML = Object.entries(SECTIONS).map(([k, l]) => { const lg = k === 'epl' && isFootball(c) ? c : k; return `<button data-sport="${k}"${k === sectionOf(c) ? ' aria-pressed="true"' : ' aria-pressed="false"'} title="${l} (${SPORTS[lg].label})">${SPORT_ICON[k]}<span>${k === 'epl' ? SPORTS[lg].short || 'EPL' : SPORTS[k].label}</span></button>`; }).join('');
}
document.addEventListener('click', e => { const b = e.target.closest('#sportSw [data-sport]'); if (b) switchSport(b.dataset.sport); const l = e.target.closest('[data-league]'); if (l) switchSport(l.dataset.league, true); });

// the coach of a team, added to Setup's people list once
function addCoach(side) {
  const g = S.game, t = LEAGUES[g.sport]?.teams[g[side].name]; if (!t?.coach) return false;
  g.people = g.people || []; if (g.people.some(p => p.name.trim().toLowerCase() === t.coach.toLowerCase())) return false;
  g.people.push({ ...BLANKS.people(), name: t.coach, role: 'coach', side, born: t.born || '', signed: t.hired || '' }); return true;
}

/* ---------- Teams page ---------- */
const MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const nice = d => { if (!d) return ''; const [y, m, dd] = String(d).split('-'); return dd ? `${+dd} ${MON[m - 1]} ${y}` : m ? `${MON[m - 1]} ${y}` : y; };
const ageOn = (b, on = today()) => { if (!/^\d{4}-\d\d-\d\d$/.test(b || '')) return null; let a = on.slice(0, 4) - b.slice(0, 4); if (on.slice(5) < b.slice(5)) a--; return a; };
const daysSince = (d, on = today()) => /^\d{4}-\d\d-\d\d$/.test(d || '') ? Math.round((Date.parse(on) - Date.parse(d)) / 864e5) : null;
const hueOf = s => [...s].reduce((h, c) => (h * 31 + c.charCodeAt(0)) % 360, 7);
let teamQ = '';

function teamInfo(sp, n) {
  if (LEAGUES[sp]) return LEAGUES[sp].teams[n] || {};
  const c = (S.set.clubs || CLUBS_DEFAULT)[n] || {}; return { founded: c.founded, venue: c.stadium, opened: c.opened };
}
function teamCard(sp, [n, alias, city]) {
  const t = teamInfo(sp, n), L = LEAGUES[sp], g = S.game, nick = n.split(' ').slice(-1)[0], words = n.replace(/[.&]/g, '').split(' ').filter(Boolean);
  const mono = (words.length > 1 ? words[0][0] + words[words.length - 1][0] : n.slice(0, 2)).toUpperCase(), age = ageOn(t.born), days = daysSince(t.hired);
  const on = g.home.name === n ? 'home' : g.away.name === n ? 'away' : '';
  const coachW = L ? L.coachWord : 'Manager';
  const coach = t.coach ? `<div class="tc-row"><span class="tc-k">${coachW}</span><span class="tc-v"><b>${esc(t.coach)}</b></span></div>` : L ? `<div class="tc-row"><span class="tc-k">${coachW}</span><span class="tc-v"><b class="muted">Vacant</b></span></div>` : '';
  const dl = [t.born && [`${coachW} born`, `${nice(t.born)}${age != null ? ` (${age})` : ''}`], t.hired && ['In charge since', `${nice(t.hired)}${days != null ? ` (${days.toLocaleString()} days)` : ''}`], t.opened && [`${L ? L.venueWord : 'Stadium'} opened`, nice(t.opened)], t.founded && ['Founded', nice(t.founded)]].filter(Boolean);
  return `<article class="tcard${on ? ' on' : ''}" style="--h:${hueOf(n)}">
    <header><span class="tc-mono${teamLogo(sp, n, true) ? ' has-logo' : ''}" aria-hidden="true">${teamLogo(sp, n, true) ? `<img src="${teamLogo(sp, n, true)}" alt="" loading="lazy" decoding="async" onerror="this.parentNode.classList.remove('has-logo');this.remove()">` : ''}<i>${esc(mono)}</i></span><div><h3>${teamA(n, sp)}</h3><p>${esc(city || '')}</p></div>${on ? `<span class="tc-tag">${on === 'home' ? 'Home' : 'Away'}</span>` : ''}</header>
    ${coach}
    ${t.venue ? `<div class="tc-row"><span class="tc-k">${L ? L.venueWord : 'Stadium'}</span><span class="tc-v"><b>${esc(t.venue)}</b></span></div>` : ''}
    ${dl.length ? `<details class="tc-more"><summary>Dates</summary>${dl.map(([k, v]) => `<div class="tc-row"><span class="tc-k">${k}</span><span class="tc-v"><b>${esc(v)}</b></span></div>`).join('')}</details>` : ''}
    <footer><a class="btn tc-btn" href="${teamHref(n, sp)}">Past picks</a><button class="tc-btn" data-pick="home" data-team="${esc(n)}">Set as home</button><button class="tc-btn" data-pick="away" data-team="${esc(n)}">Set as away</button></footer></article>`;
}
function renderLeague() {
  const T = teamOfHash(); if (T) return renderTeamPage(T); TP.slug = '';
  const sp = curSport(), L = LEAGUES[sp], teams = [...(SPORTS[sp].teams || [])].sort((a, b) => a[0].localeCompare(b[0]));
  const q = teamQ.trim().toLowerCase(), shown = teams.filter(([n, a, c]) => !q || `${n} ${a} ${c} ${teamInfo(sp, n).coach || ''} ${teamInfo(sp, n).venue || ''}`.toLowerCase().includes(q));
  const ss = (S.set.seasonStarts || SEASON_STARTS)[sp] || [], start = L?.start || [...ss].sort().filter(d => d <= today()).pop();
  const facts = [
    start && ['Season started', nice(start), ''],
    L?.next && ['Next season', nice(L.next), L.nextNote || ''],
    L && [`${L.champWhat} champion`, L.champ, '']
  ].filter(Boolean);
  $('leagueBody').innerHTML = `<section class="lhero lh-${sp}">
      <div class="lh-txt"><p class="lh-kick">${SPORT_ICON[sectionOf(sp)]}${SECTIONS[sectionOf(sp)]}</p><h1>${esc(L?.name || SPORTS[sp].label)}</h1>${isFootball(sp) ? `<div class="lh-leagues" role="group" aria-label="League">${FOOTBALL.map(k => `<button type="button" data-league="${k}" aria-pressed="${k === sp}">${esc(SPORTS[k].label)}</button>`).join('')}</div>` : ''}<p class="lh-sub">${esc(L?.season || '2026–27 season')}</p></div>
      <dl class="lh-facts">${facts.map(([k, v, s]) => `<div><dt>${esc(k)}</dt><dd>${esc(v)}</dd>${s ? `<small>${esc(s)}</small>` : ''}</div>`).join('')}</dl></section>
    <div class="lbar"><input id="teamQ" type="search" placeholder="Search team, city${L ? `, ${L.coachWord.toLowerCase()}` : ''} or ${L ? L.venueWord.toLowerCase() : 'stadium'}" value="${esc(teamQ)}" aria-label="Search teams">
    </div>
    <div class="tgrid">${shown.map(t => teamCard(sp, t)).join('') || '<div class="empty">No team matches.</div>'}</div>`;
}
$('leagueBody').addEventListener('input', e => { if (e.target.id !== 'teamQ') return; teamQ = e.target.value; const pos = e.target.selectionStart; renderLeague(); const i = $('teamQ'); i.focus(); i.setSelectionRange(pos, pos); });
$('leagueBody').addEventListener('click', e => {
  const b = e.target.closest('[data-pick]'); if (!b) return;
  const side = b.dataset.pick, other = side === 'home' ? 'away' : 'home', g = S.game, n = b.dataset.team, hit = SPORTS[g.sport].teams.find(([x]) => x === n);
  if (g[other].name === n) g[other] = { ...g[other], name: '', aliases: '', city: '' };
  g[side] = { ...g[side], name: n, aliases: hit?.[1] || '', city: hit?.[2] || '' };
  const added = addCoach(side); touch(); renderLeague(); renderCtx();
  toast(`${n} set as ${side}${added ? ', coach added in Setup' : ''}`);
});
BOOT.push(renderSportSw);
;
/* js/app/codes.js */
/* ---------- Theme of the match, double matches and officials (Plot; display only, never changes the pick) ----------
   Double match: two phrases share a value in two ciphers at once ("both are 37 and 53"), Gematrinator's favourite form.
   Theme: the story theme the match date itself fits best, then how each team ties to it.
   Officials: names and shirt numbers from js/data/officials.js (tools/officials.py), posted shortly before the start. */
const GC_FAM = { ord: 0, rev: 0, red: 1, rred: 1 };
const gcMemo = new Map();
const gcG = (p, k) => { const key = k + '|' + p; let v = gcMemo.get(key); if (v === undefined) gcMemo.set(key, v = GE.gem(p, k)); return v; };
const gcLen = p => p.replace(/[^a-z]/gi, '').length;
/* the ciphers in which two phrases share a value. With the same number of letters, equal Ordinal forces equal Reverse (and the
   reductions mostly follow each other), so each such pair of ciphers counts once: a double must be two separate agreements */
function gcShared(a, b, ks) {
  const same = ks.filter(k => gcG(a, k) === gcG(b, k)), all = same.filter(k => k in GC_FAM).length >= 3 && same.some(k => gcG(a, k) >= 20), hit = all ? same : same.filter(k => gcG(a, k) >= 20); // small values count only inside a Supermatch
  return { hit, n: gcLen(a) === gcLen(b) ? new Set(hit.map(k => GC_FAM[k] ?? k)).size : hit.length };
}
// Gematrinator's grades: 2 of the four base ciphers is a double, 3 a Supermatch, all 4 a Perfect Supermatch
const gcGrade = hit => Math.max(2, hit.filter(k => k in GC_FAM).length), gcGradeName = hit => ['', '', '', 'Supermatch', 'Perfect Supermatch'][gcGrade(hit)];
const gcFold = s => String(s || '').trim().toLowerCase();
const gcUniq = L => { const s = new Set(); return L.filter(x => x.ph && gcLen(x.ph) > 2 && !s.has(gcFold(x.ph)) && s.add(gcFold(x.ph))); };
const gcNames = (n, what) => [{ ph: n, what }, { ph: String(n || '').trim().split(/\s+/).slice(-1)[0], what }];
// what names a team: its names, city (NHL and NBA: the place in its name) and coach
function gcTeam(g, side) {
  const t = g[side] || {}, co = (g.people || []).filter(p => p.role === 'coach' && p.side === side && p.name);
  return gcUniq([{ ph: t.name, what: 'name' }, ...String(t.aliases || '').split(',').map(a => ({ ph: a.trim(), what: 'nickname' })), GE.ordered(g.sport) ? { ph: GE.placeOf(t), what: 'name' } : { ph: String(t.city || '').split(',')[0].trim(), what: 'city' }, ...co.flatMap(c => gcNames(c.name, 'coach'))]);
}
// what names the match day: weekday, its ruler, the date, the venue
function gcDay(g) {
  const d = new Date(GE.pd(g.date)), wd = GE.WD[d.getUTCDay()], mo = GE.MONTHS[d.getUTCMonth()], n = d.getUTCDate();
  return gcUniq([{ ph: wd, what: 'weekday' }, { ph: { Tuesday: 'Mars', Wednesday: 'Mercury', Thursday: 'Jupiter', Friday: 'Venus', Saturday: 'Saturn' }[wd], what: `ruler of ${wd}` },
    { ph: `${mo} ${GE.ord(n)}`, what: 'match date' }, { ph: `${mo} ${n}`, what: 'match date' }, { ph: GE.ordered(g.sport) ? '' : (g.phrases || [])[0], what: 'venue' }]);
}
const gcPairs = (A, B, ks) => { const out = []; for (const a of A) for (const b of B) { if (gcFold(a.ph).includes(gcFold(b.ph)) || gcFold(b.ph).includes(gcFold(a.ph))) continue; const s = gcShared(a.ph, b.ph, ks); if (s.n >= 2) out.push({ a, b, ...s }); } const top = p => Math.max(...p.hit.map(k => gcG(p.a.ph, k))); return out.sort((x, y) => gcGrade(y.hit) - gcGrade(x.hit) || y.n - x.n || top(y) - top(x)); };
// double matches per team: its names against the match day, the venue, and the officials
function doubleMatches(g, ks, off = []) {
  const ctx = gcUniq([...gcDay(g), ...off.flatMap(o => gcNames(o.name, o.role))]);
  return Object.fromEntries(['home', 'away'].map(sd => [sd, gcPairs(gcTeam(g, sd), ctx, ks)]));
}

/* ---- officials ---- */
function matchOfficials(g) {
  if (typeof OFFICIALS !== 'object') return [];
  const p = PRESETS.find(p => p.game?.date === g.date && p.game.home?.name === g.home?.name && p.game.away?.name === g.away?.name);
  return ((p && OFFICIALS[p.id]) || []).map(([name, role, no]) => ({ name, role, no }));
}
// what an official's name and number land on: each team's names, the records a win would give it, and the match day
function officialLinks(g, o, ks) {
  const L = [], seen = new Set(), push = (w, sd, t) => { if (!seen.has(t)) { seen.add(t); L.push({ w, sd, t }); } }, names = gcUniq(gcNames(o.name)), no = +o.no || 0;
  for (const sd of ['home', 'away']) {
    const W = gcTeam(g, sd);
    for (const { a, b, hit } of gcPairs(names, W, ks)) push(3, sd, `"${a.ph}" and "${b.ph}" are both ${hit.map(k => `${gcG(a.ph, k)} (${cn(k)})`).join(' and ')}`);
    for (const a of names) for (const b of W) for (const k of ks.filter(big)) for (const k2 of ks.filter(big)) { const v = gcG(a.ph, k); if (v >= 60 && v === gcG(b.ph, k2)) push(1, sd, `"${a.ph}" = ${v} (${cn(k)}) = "${b.ph}" (${cn(k2)})`); }
    if (no >= 10) for (const b of W) for (const k of ks) if (gcG(b.ph, k) === no) push(1, sd, `wears ${no} = "${b.ph}" (${cn(k)})`);
    for (const r of (g.records || []).filter(r => r.side === sd && r.w !== '' && r.w != null)) {
      const w = +r.w + 1, sp = r.split ? ` (${r.split})` : '';
      if (no >= 5 && no === w) push(2, sd, `wears ${no}: a win is number ${w}${sp}`);
      for (const a of names) for (const k of ks) if (w >= 20 && gcG(a.ph, k) === w) push(2, sd, `"${a.ph}" = ${w} (${cn(k)}): a win is number ${w}${sp}`);
    }
  }
  const t = GE.pd(g.date), d = new Date(t).getUTCDate(), left = GE.dateNums(t).filter(x => x.kind === 'doy').map(x => x.n);
  if (no >= 5 && no === d) push(2, null, `wears ${no} on the ${GE.ord(d)}`);
  if (no >= 5 && no === left[1]) push(2, null, `wears ${no} with ${no} days left in the year`);
  for (const { a, b, hit } of gcPairs(names, gcDay(g), ks)) push(3, null, `"${a.ph}" and "${b.ph}" are both ${hit.map(k => `${gcG(a.ph, k)} (${cn(k)})`).join(' and ')}`);
  return L.sort((a, b) => b.w - a.w);
}

/* ---- the three Plot sections ---- */
const gcSub = L => `<ul class="pl-sub">${L.map(t => `<li>${esc(t)}</li>`).join('')}</ul>`;
function doublesHTML() {
  const g = S.game, ks = storyCiphers(), D = doubleMatches(g, ks, matchOfficials(g)); if (!D.home.length && !D.away.length) return '';
  return `<h3 class="pl-h">Double matches</h3><ul class="pl-list">${['home', 'away'].filter(sd => D[sd].length).map(sd => `<li class="pk-dbl"><span class="pl-k">Double</span><div><b>${esc(nm(sd))}</b>${gcSub(D[sd].slice(0, 5).map(gcSay))}</div></li>`).join('')}</ul>`;
}
function officialsHTML() {
  const g = S.game, ks = storyCiphers(), O = matchOfficials(g).map(o => ({ o, L: officialLinks(g, o, ks) })).sort((a, b) => b.L.reduce((s, l) => s + l.w, 0) - a.L.reduce((s, l) => s + l.w, 0)); if (!O.length) return '';
  return `<h3 class="pl-h">Officials</h3><ul class="pl-list">${O.map(({ o, L }) => `<li class="pk-off"><span class="pl-k">${esc(o.role)}</span><div><b>${esc(o.name)}${o.no ? `, no. ${+o.no}` : ''}</b>${L.length ? gcSub(L.slice(0, 4).map(l => (l.sd ? nm(l.sd) + ': ' : 'Match day: ') + l.t)) : '<span class="pl-l">No link</span>'}</div></li>`).join('')}</ul>`;
}
;
/* js/app/codes-more.js */
/* ---------- More number readings (display only, never change the pick) ----------
   Plot: codes carried over from the last match day, the league's game number, spans between two people, captains, general
   managers and retired numbers, and the read after the match. Elsewhere: number dossier (drawer), number of the day (Today),
   Data: js/data/match-facts.js (tools/match_facts.py) and officials.js. Every hit is an exact number. */
const gmPre = g => PRESETS.find(p => p.game?.date === g.date && p.game.home?.name === g.home?.name && p.game.away?.name === g.away?.name);
const gmFacts = g => { const p = gmPre(g); return (p && typeof MATCH_FACTS === 'object' && MATCH_FACTS[p.id]) || {}; };
let gmResMap = null;
const gmResult = id => { gmResMap = gmResMap || new Map((typeof TRACK_RESULTS !== 'undefined' ? TRACK_RESULTS : []).map(r => [r.id, r])); return gmResMap.get(id); };
// numbers of the match day: its place in the year, the day and the date read as a number
function gmDay(date) {
  const t = GE.pd(date), d = new Date(t), M = d.getUTCMonth() + 1, D = d.getUTCDate(), N = new Map(), put = (n, l) => { if (!N.has(n)) N.set(n, l); };
  GE.dateNums(t).forEach(x => { if (x.kind === 'doy') put(x.n, /left/.test(x.t) ? `${x.n} days left in the year` : `day ${x.n} of the year`); });
  put(D, `the ${GE.ord(D)} of the month`); put(+`${M}${D}`, `the date ${M}/${D}`); put(+`${D}${M}`, `the date ${D}/${M}`); return N;
}
// the numbers a win gives a team: wins, record and points
function gmWins(g, sd) {
  const out = [], put = (n, t) => { if (n >= 10) out.push({ n, t }); }, has = v => v !== '' && v != null, P = SPORTS[g.sport]?.ptsWin || (g.sport === 'nhl' ? 2 : 3);
  for (const r of (g.records || []).filter(r => r.side === sd && has(r.w))) {
    const sp = r.split && r.split !== 'season' ? ` ${r.split}` : '', w = +r.w + 1;
    put(w, `number ${w}${sp}`); if (has(r.l) && !/all-time/.test(r.split || '')) put(+`${w}${+r.l}`, `${w}-${+r.l}${sp}`); if (has(r.pts) && r.split === 'season') put(+r.pts + P, `${+r.pts + P} points`);
  }
  return out;
}
const gmVals = (words, ks) => words.flatMap(w => ks.map(k => ({ n: gcG(w.ph, k), t: `"${w.ph}" = ${gcG(w.ph, k)} (${cn(k)})` })));
// where a number lands in a match: each team's names, the numbers a win gives it, and the day
function gmLand(g, ks) {
  const day = gmDay(g.date), V = {}, W = {};
  for (const sd of ['home', 'away']) { V[sd] = gmVals(gcTeam(g, sd), ks); W[sd] = gmWins(g, sd); }
  return n => { const o = []; for (const sd of ['home', 'away']) { for (const w of W[sd]) if (w.n === n) o.push({ sd, t: `a win is ${w.t}` }); if (n >= 20) for (const v of V[sd]) if (v.n === n) o.push({ sd, t: v.t }); } if (day.has(n)) o.push({ sd: null, t: day.get(n) }); return o; };
}
const gmWho = (g, h) => h.sd ? `${g[h.sd].name}: ${h.t}` : cap1(h.t);

/* ---- codes carried over: numbers that came true for last match day's winners and stand on a team again ---- */
function gmCameTrue(g, h, a, ks) {
  if (h === a) return []; const w = h > a ? 'home' : 'away', day = gmDay(g.date), V = gmVals([...gcTeam(g, w), ...gcTeam(g, w === 'home' ? 'away' : 'home'), ...gcDay(g)], ks).filter(v => v.n >= 20), out = [];
  for (const x of gmWins(g, w)) { const src = day.get(x.n) || V.find(v => v.n === x.n)?.t; if (src) out.push({ n: x.n, rec: x.t, src, team: g[w].name }); }
  return out;
}
function gmCarried(L, g, ks) { // L: the earlier matches as { g, h, a }
  const by = new Map(); for (const x of L) for (const c of gmCameTrue(x.g, x.h, x.a, ks)) { if (!by.has(c.n)) by.set(c.n, []); by.get(c.n).push(c); }
  const day = gmDay(g.date), V = gmVals([...gcTeam(g, 'home'), ...gcTeam(g, 'away'), ...gcDay(g)], ks).filter(v => v.n >= 20);
  return Object.fromEntries(['home', 'away'].map(sd => [sd, gmWins(g, sd).filter(x => by.has(x.n)).map(x => ({ ...x, then: by.get(x.n), src: day.get(x.n) || V.find(v => v.n === x.n)?.t || '' })).sort((p, q) => !!q.src - !!p.src || q.then.length - p.then.length || q.n - p.n)]));
}
function gmLastDay(g) {
  const L = PRESETS.filter(p => p.game?.sport === g.sport && p.game.date < g.date && Date.parse(g.date) - Date.parse(p.game.date) <= 8 * 864e5 && gmResult(p.id)); if (!L.length) return { L: [] };
  const date = L.map(p => p.game.date).sort().pop(); return { date, L: L.filter(p => p.game.date === date).map(p => ({ g: p.game, h: gmResult(p.id).h, a: gmResult(p.id).a })) };
}
/* ---- the league's own game number ---- */
function gmLeague(g, no, ks) {
  const out = gmLand(g, ks)(no).map(h => gmWho(g, h));
  return [...new Set(out)];
}
/* ---- spans between two people: the two coaches (never two players' birthdays: user's choice, 27 Dec 2026) ---- */
function gmPairs(g, ks) {
  const P = (g.people || []).filter(p => p.name && /^\d{4}-\d\d-\d\d$/.test(p.born || '')), coach = sd => P.find(p => p.side === sd && p.role === 'coach');
  const land = gmLand(g, ks);
  return [[coach('home'), coach('away'), 'the two coaches']].filter(([a, b]) => a && b && a.born !== b.born).map(([a, b, what]) => {
    const [o, y] = a.born < b.born ? [a, b] : [b, a], hits = [], seen = new Set();
    for (const s of GE.spansX(GE.pd(o.born), GE.pd(y.born))) if (s.n >= 10) for (const h of land(s.n)) { const t = `${s.t.replace(/^exactly /, '')} apart. ${gmWho(g, h)}`; if (!seen.has(t)) { seen.add(t); hits.push({ sd: h.sd, t }); } }
    return { a: o, b: y, what, hits };
  });
}
/* ---- captain, general manager and retired numbers ---- */
function gmClub(g, sd, ks) {
  const C = g.sport === 'nhl' && typeof CLUB_PEOPLE === 'object' ? CLUB_PEOPLE[g[sd]?.name] : null; if (!C) return [];
  const land = gmLand(g, ks), ctx = gcUniq([...gcDay(g), ...gcTeam(g, sd === 'home' ? 'away' : 'home')]), day = gmDay(g.date), out = [];
  for (const [k, role] of [['captain', 'Captain'], ['gm', 'General manager']]) {
    if (!C[k]) continue; const [name, since] = C[k], L = [], t = GE.pd(g.date), s0 = GE.pd(since);
    for (const p of gcPairs(gcUniq(gcNames(name)), ctx, ks).slice(0, 3)) L.push(gcSay(p));
    if (s0 < t) for (const s of GE.spansX(s0, t)) if (s.n >= 10) for (const h of land(s.n)) L.push(`${s.t} in the post. ${gmWho(g, h)}`);
    out.push({ role, name, L: [...new Set(L)] });
  }
  const W = gmWins(g, sd), R0 = [], small = new Map((g.records || []).filter(r => r.side === sd && r.w !== '' && r.w != null).map(r => [+r.w + 1, `number ${+r.w + 1}${r.split && r.split !== 'season' ? ` ${r.split}` : ''}`]));
  for (const [n, name] of C.retired) { const w = small.get(n) || W.find(x => x.n === n)?.t; if (w) R0.push(`${n}, ${name}: a win is ${w}`); if (n >= 5 && day.has(n)) R0.push(`${n}, ${name}: ${day.get(n)}`); }
  if (R0.length) out.push({ role: 'Retired', name: 'Retired numbers', L: R0 });
  return out;
}

/* ---- after the match: which numbers the result, the first goal and its scorer landed on ---- */
function gmAfter(g, ks) {
  const p = gmPre(g), r = p && gmResult(p.id); if (!r) return null;
  const f = gmFacts(g), rows = [], sc = `${r.h}-${r.a}`;
  const nums = [[+`${r.h}${r.a}`, sc], [+`${r.a}${r.h}`, `${r.a}-${r.h}`], ...(r.h + r.a >= 10 ? [[r.h + r.a, `${r.h + r.a} goals`]] : [])].filter(([n]) => n >= 10);
  const day = gmDay(g.date), names = gmVals([...gcTeam(g, 'home'), ...gcTeam(g, 'away')], ks), hit = n => [day.get(n), n >= 20 && names.find(v => v.n === n)?.t].filter(Boolean);
  rows.push({ k: 'Score', b: `${g.home.name} ${sc} ${g.away.name}`, L: [...new Set(nums.flatMap(([n, l]) => hit(n).map(t => `${l} reads ${n}: ${t}`)))] });
  if (r.h !== r.a) { const w = r.h > r.a ? 'home' : 'away', C = gmCameTrue(g, r.h, r.a, ks); rows.push({ k: 'Winner', b: g[w].name, L: [...new Map(C.map(c => [c.n + c.src, `The win was ${c.rec}: ${c.src}`])).values()].slice(0, 5) }); }
  const G = (f.goals || [])[0];
  if (G) {
    const [at, sd, name, no, gn] = G, own = /own goal/.test(name), who = name.replace(/ \(own goal\)/, ''), m = /^(\d) (\d+):(\d+)$/.exec(at), L = [];
    const min = m ? (m[1] - 1) * 20 + +m[2] + 1 : parseInt(at, 10), clock = m ? `${+m[2]}:${m[3]} of period ${m[1]}` : `minute ${at}`;
    if (min >= 5) for (const t of hit(min)) L.push(`Minute ${min}: ${t}`);
    if (m && +m[2] > 0) for (const t of hit(+`${+m[2]}${m[3]}`)) L.push(`${+m[2]}:${m[3]} on the clock: ${t}`);
    if (no >= 5) for (const t of hit(no)) L.push(`He wears ${no}: ${t}`);
    if (gn >= 5) for (const t of hit(gn)) L.push(`His goal number ${gn} of the season: ${t}`);
    for (const q of gcPairs(gcUniq(gcNames(who)), gcUniq([...gcTeam(g, 'home'), ...gcTeam(g, 'away'), ...gcDay(g)]), ks).slice(0, 3)) L.push(gcSay(q));
    rows.push({ k: 'First goal', b: `${who}${own ? ' (own goal)' : ''}, ${g[sd].name}, ${clock}`, L: [...new Set(L)], who });
  }
  return { r, rows };
}
function gmAfterHTML() {
  const g = S.game, A = gmAfter(g, storyCiphers()); if (!A) return '';
  const o = A.r.h > A.r.a ? 'home' : A.r.h < A.r.a ? 'away' : 'draw', O = R.outcomes?.[o], m = O && mByPts(O.matches || []).filter(m => mPts(m) > 0)[0], fg = A.rows.find(x => x.who), i = fg ? R.scorers.findIndex(x => mFold(x.name) === mFold(fg.who)) : -1, L = [];
  if (O) L.push(`The decode ranked this result ${R.ranked.indexOf(o) + 1} of ${R.ranked.length}, with ${pc(O.proj)}`);
  if (m) L.push(`Its strongest link: ${m.e.t}${mHits(m)[0] ? `, ${mHits(m)[0].t}` : ''}`);
  if (fg && R.scorers.length) L.push(i >= 0 ? `${fg.who} was ranked ${i + 1} of ${R.scorers.length} players` : `${fg.who} was not in the player list`);
  return `<h3 class="pl-h">What the result landed on</h3><ul class="pl-list">${A.rows.map(x => gmLi(x.k, x.b, x.L, 6)).join('')}${gmLi('Before', 'In the decode before the match', L, 4)}</ul>`;
}
const gcSay = p => `${gcGradeName(p.hit) ? `${gcGradeName(p.hit)}: ` : ''}"${p.a.ph}" and "${p.b.ph}"${p.b.what && p.b.what !== 'library' ? ` (${p.b.what})` : ''} are both ${p.hit.map(k => `${gcG(p.a.ph, k)} (${cn(k)})`).join(' and ')}`;
const gmLi = (k, b, L, max = 4) => `<li class="pk-dbl"><span class="pl-k">${esc(k)}</span><div><b>${esc(b)}</b>${L.length ? gcSub(L.slice(0, max)) : '<span class="pl-l">No link</span>'}</div></li>`;
function gmNumbersHTML() {
  const g = S.game, ks = storyCiphers(), last = gmLastDay(g), no = gmFacts(g).no, out = [];
  if (last.L.length) {
    const C = gmCarried(last.L, g, ks), when = GE.fmt(GE.pd(last.date)).replace(/ \d{4}$/, '');
    out.push(`<h3 class="pl-h">Codes carried over from ${esc(when)}</h3><ul class="pl-list">${['home', 'away'].map(sd => gmLi('Code', nm(sd), C[sd].map(x => { const T = [...new Map(x.then.map(c => [c.team, c])).values()]; return `${x.n}: ${T.slice(0, 2).map(c => `${c.team} won with it (${c.rec})`).join(', ')}${T.length > 2 ? ` and ${T.length - 2} more` : ''}. Now a win is ${x.t}${x.src ? `, and ${x.src}` : ''}`; }), 5)).join('')}</ul>`);
  }
  if (no) out.push(`<h3 class="pl-h">League game number</h3><ul class="pl-list">${gmLi('Game', `Game ${no} of the NHL season`, gmLeague(g, no, ks), 6)}</ul>`);
  return out.join('') || '<p class="muted">No finished match day before this one yet.</p>';
}
function gmPeopleHTML() {
  const g = S.game, ks = storyCiphers(), P = gmPairs(g, ks).filter(x => x.hits.length), club = ['home', 'away'].map(sd => [sd, gmClub(g, sd, ks).filter(x => x.L.length)]).filter(([, L]) => L.length);
  return `${officialsHTML()}${club.map(([sd, L]) => `<h3 class="pl-h">${esc(nm(sd))}: captain, manager, retired numbers</h3><ul class="pl-list">${L.map(x => gmLi(x.role === 'General manager' ? 'GM' : x.role, x.name, x.L, 5)).join('')}</ul>`).join('')}
    ${P.length ? `<h3 class="pl-h">Between two people</h3><ul class="pl-list">${P.map(x => gmLi('Span', `${x.a.name} and ${x.b.name}, ${x.what}`, x.hits.map(h => h.t), 5)).join('')}</ul>` : ''}` .trim() || '<p class="muted">No links for the people around this match yet.</p>';
}

/* ---- number dossier: the number across the whole site (shown in the number drawer) ---- */
let gmAll = null;
function gmIndex() {
  if (gmAll) return gmAll; const T = new Map(), P = new Map();
  for (const p of PRESETS) { const g = p.game; if (!g) continue;
    for (const sd of ['home', 'away']) if (g[sd]?.name) T.set(g[sd].name, gcUniq([{ ph: g[sd].name }, ...String(g[sd].aliases || '').split(',').map(a => ({ ph: a.trim() }))]).map(x => x.ph));
    for (const x of g.people || []) if (x.name) { const o = P.get(x.name); if (!o || o.date < g.date) P.set(x.name, { date: g.date, team: g[x.side]?.name || '', role: x.role, no: +x.jersey || 0 }); } }
  return gmAll = { T, P };
}
function gmDossierHTML(n) {
  const { T, P } = gmIndex(), ks = onCiphers().map(([k]) => k), ck = ph => ks.filter(k => gcG(ph, k) === n).map(cn).join(', '), sec = (h, L) => L.length ? `<h3>${h}</h3><ul>${L.slice(0, 8).join('')}</ul>${L.length > 8 ? `<details class="st-more"><summary>${L.length - 8} more</summary><ul>${L.slice(8, 60).join('')}</ul></details>` : ''}` : '';
  const li = (b, m) => `<li><b>${esc(b)}</b>${m ? ` <span class="muted">${esc(m)}</span>` : ''}</li>`;
  const teams = [...T].flatMap(([t, W]) => W.filter(ck).map(w => li(w === t ? t : `${w} (${t})`, ck(w))));
  const ppl = [...P].flatMap(([p, x]) => { const a = ck(p), last = p.split(/\s+/).pop(), b = last !== p && ck(last); return a ? [li(p, `${a}, ${x.team}`)] : b ? [li(p, `"${last}" ${b}, ${x.team}`)] : []; });
  const wear = [...P].filter(([, x]) => x.no === n).map(([p, x]) => li(p, x.team));
  const ret = typeof CLUB_PEOPLE === 'object' ? Object.entries(CLUB_PEOPLE).flatMap(([t, c]) => c.retired.filter(([k]) => k === n).map(([, p]) => li(p, t))) : [];
  const off = typeof OFFICIALS === 'object' ? [...new Map(Object.values(OFFICIALS).flat().filter(([p, , no]) => +no === n || ck(p)).map(([p, r, no]) => [p, li(p, +no === n ? `${r}, no. ${n}` : `${r}, ${ck(p)}`)])).values()] : [];
  const ev = EVENTS_DEFAULT.map(e => Array.isArray(e) ? { name: e[0], date: e[1] } : e).filter(e => { const [, m, d] = e.date.split('-').map(Number); return +`${m}${d}` === n || +`${d}${m}` === n; }).map(e => li(e.name, e.date));
  let up = 0, won = 0; const past = [];
  for (const p of PRESETS) { const r = gmResult(p.id); if (!r || !p.game || r.h === r.a) continue; for (const sd of ['home', 'away']) { const w = gmWins(p.game, sd).find(x => x.n === n); if (!w) continue; up++; const ok = (r.h > r.a) === (sd === 'home'); won += ok; past.push([p.game.date, li(p.game[sd].name, `${p.game.date}, a win was ${w.t}: ${ok ? 'won' : 'lost'}`)]); } }
  past.sort((a, b) => a[0] < b[0] ? 1 : -1);
  return [sec('Teams', teams), sec('Players and coaches', ppl), sec(`Wears ${n}`, wear), sec(`Retired ${n}`, ret), sec('Officials', off), sec(`Events on ${n}`, ev), past.length ? `${sec(`On a win's number: won ${won} of ${up}`, past.map(x => x[1]))}` : ''].join('') || '<p class="muted small">Nothing on the site carries this number.</p>';
}

/* ---- number of the day (Today) ---- */
function gmDayHTML(list) {
  const date = list.find(x => x.t > Date.now())?.p.game.date || list[0]?.p.game.date; if (!date) return '';
  const G = list.filter(x => x.p.game.date === date).map(x => x.p.game), ks = storyCiphers(), rows = [];
  for (const [n, l] of gmDay(date)) { if (n < 10) continue; const who = new Map();
    for (const g of G) for (const sd of ['home', 'away']) { const w = gmWins(g, sd).find(x => x.n === n), v = n >= 20 && gmVals(gcTeam(g, sd), ks).find(x => x.n === n); if (w) who.set(g[sd].name, `a win is ${w.t}`); else if (v) who.set(g[sd].name, v.t); }
    rows.push({ n, l, who: [...who] }); }
  rows.sort((a, b) => b.who.length - a.who.length || b.n - a.n); const x = rows[0]; if (!x?.who.length) return '';
  return `<section class="gm-day"><h2 class="td-h">Number of the day</h2><div class="gm-card"><div class="gm-big">${nb(x.n)}<span>${esc(cap1(x.l))}</span></div>
    <ul class="gm-who">${x.who.slice(0, 3).map(([t, s]) => `<li><b>${esc(t)}</b><span>${esc(s)}</span></li>`).join('')}</ul></div></section>`;
}
;
/* js/app/link-menu.js */
/* ---------- Link list: one view of the tools menu (tools-menu.js) ----------
   Every link of the open match in one list, filtered by kind (points, record, wins, losses, OT/SO, runs), result, team and
   split, and sorted by strength, number or sources. It only reads the decode; nothing here changes the pick. */
const lmKinds = [['all', 'All'], ['pts', 'Points'], ['rec', 'Record'], ['win', 'Wins'], ['loss', 'Losses'], ['draw', 'Draws'], ['ot', 'OT/SO'], ['run', 'Runs']];
const lmSorts = [['str', 'Strongest'], ['src', 'Most sources'], ['num', 'Number']];
let LM = { kind: 'all', res: 'all', team: 'all', split: 'all', sort: 'str', exact: false, q: '' };
// the kinds of one link, its main one first
function lmKinds1(m) {
  const [i, f] = m.e.key.split('|'); if (/^run/.test(i)) return ['run'];
  return [({ p: 'pts', w: 'win', l: 'loss', d: 'draw', o: 'ot', c: 'rec', c2: 'rec', c3: 'rec' })[f] || 'rec', ...(f !== 'o' && / OT loss/.test(m.e.t) ? ['ot'] : [])];
}
// one row per record number: its kinds, team, split, the results it speaks for and its sources
function lmRows() {
  const rows = new Map(), recs = S.game.records || [];
  for (const o of R.outs) for (const m of R.outcomes[o].matches || []) {
    const pts = mPts(m); if (!(pts > 0)) continue;
    const id = m.e.key + '|' + m.e.t, old = rows.get(id);
    if (old) { old.res.push(o); if (pts > old.pts) { old.pts = pts; old.hits = mHits(m); } continue; }
    const [i] = m.e.key.split('|'), run = /^run/.test(i), r = /^\d+$/.test(i) ? recs[+i] : null, kinds = lmKinds1(m);
    rows.set(id, { n: m.e.n, t: m.e.t, pts, hits: mHits(m), res: [o], kinds, team: i === 'same' ? 'both' : m.e.side || 'both', split: run || i === 'same' ? '' : r?.split || 'season' });
  }
  return [...rows.values()];
}
// a typed number must match a whole number (19, not 191); words match anywhere
const lmHas = t => /^\d+$/.test(LM.q) ? new RegExp(`(^|\\D)${LM.q}(\\D|$)`).test(t) : t.toLowerCase().includes(LM.q);
const lmOk = (x, but) => (but === 'kind' || LM.kind === 'all' || x.kinds.includes(LM.kind)) && (but === 'res' || LM.res === 'all' || x.res.includes(LM.res))
  && (but === 'team' || LM.team === 'all' || x.team === LM.team || x.team === 'both') && (but === 'split' || LM.split === 'all' || x.split === LM.split)
  && (!LM.exact || x.hits.some(h => !h.hop)) && (!LM.q || lmHas(String(x.n)) || lmHas(x.t) || x.hits.some(h => lmHas(h.t)));
function lmDraw() {
  const d = $('lkMenu'), all = lmRows(), splits = [...new Set(all.map(x => x.split).filter(Boolean))];
  // a choice kept from another match that this one does not have goes back to All
  if (LM.kind !== 'all' && !all.some(x => x.kinds.includes(LM.kind))) LM.kind = 'all'; if (LM.res !== 'all' && !R.outs.includes(LM.res)) LM.res = 'all'; if (LM.split !== 'all' && !splits.includes(LM.split)) LM.split = 'all';
  const chips = (key, label, list) => { const L = list.map(([v, t]) => [v, t, all.filter(x => lmOk(x, key) && (v === 'all' || (key === 'kind' ? x.kinds.includes(v) : key === 'res' ? x.res.includes(v) : key === 'team' ? x.team === v || x.team === 'both' : x.split === v))).length]);
    return `<div class="lm-f"><span id="lm-${key}">${label}</span><div class="pk-chips" role="group" aria-labelledby="lm-${key}">${L.map(([v, t, n]) => `<button type="button" class="pk-chip" data-lm="${key}" data-v="${esc(v)}" aria-pressed="${LM[key] === v}">${esc(t)} <span>${n}</span></button>`).join('')}</div></div>`; };
  const f = document.activeElement?.closest?.('#lkMenu [data-lm]'), back = f && [f.dataset.lm, f.dataset.v];
  d.querySelector('.lm-filters').innerHTML = chips('kind', 'Kind', lmKinds.filter(([v]) => v === 'all' || all.some(x => x.kinds.includes(v)))) + chips('res', 'Result', [['all', 'All'], ...R.outs.map(o => [o, R.outcomes[o].label])])
    + chips('team', 'Record of', [['all', 'Both'], ['home', nm('home')], ['away', nm('away')]]) + (splits.length > 1 ? chips('split', 'Where', [['all', 'All'], ...splits.map(s => [s, cap(s)])]) : '')
    + `<div class="lm-f"><span id="lm-sort">Sort</span><div class="pk-chips" role="group" aria-labelledby="lm-sort">${lmSorts.map(([v, t]) => `<button type="button" class="pk-chip" data-lm="sort" data-v="${v}" aria-pressed="${LM.sort === v}">${t}</button>`).join('')}<button type="button" class="pk-chip" data-lm="exact" data-v="1" aria-pressed="${LM.exact}">Exact links only</button></div></div>`;
  if (back) d.querySelector(`[data-lm="${back[0]}"][data-v="${CSS.escape(back[1])}"]`)?.focus({ preventScroll: true });
  lmList(all);
}
// Strongest lists the records first, then wins, losses and draws, then points, OT/SO and runs; strength orders each group (the user's order, display only)
const lmGroups = [['Record', ['rec']], ['Wins, losses and draws', ['win', 'loss', 'draw']], ['Points', ['pts']], ['OT/SO', ['ot']], ['Runs', ['run']]];
const lmGroup = x => lmGroups.findIndex(([, k]) => k.includes(x.kinds[0]));
function lmList(all = lmRows()) {
  const L = all.filter(x => lmOk(x)).sort((a, b) => (LM.sort === 'num' ? a.n - b.n : LM.sort === 'src' ? b.hits.length - a.hits.length : lmGroup(a) - lmGroup(b)) || b.pts - a.pts);
  const heads = LM.sort === 'str' && new Set(L.map(lmGroup)).size > 1, head = i => heads && (!i || lmGroup(L[i]) !== lmGroup(L[i - 1])) ? `<li class="lm-g"><h3>${cfg().draws ? lmGroups[lmGroup(L[i])][0] : lmGroups[lmGroup(L[i])][0].replace('Wins, losses and draws', 'Wins and losses')}</h3></li>` : '';
  const row = x => { let H = LM.exact ? x.hits.filter(h => !h.hop) : x.hits; if (LM.q) H = [...H.filter(h => lmHas(h.t)), ...H.filter(h => !lmHas(h.t))]; // what you searched for comes first
    return `<li style="--c:${x.res.length === 1 ? OC[x.res[0]] : 'var(--accent)'}"><span class="lm-n num">${nb(x.n)}</span><div class="lm-b"><b>${esc(x.t)}</b><em>${x.res.map(o => esc(R.outcomes[o].label)).join(', ')}</em><small>${H.slice(0, 3).map(dxHit).join('<br>')}</small>${H.length > 3 ? `<details><summary>${H.length - 3} more</summary><small>${H.slice(3).map(dxHit).join('<br>')}</small></details>` : ''}</div><span class="lm-p num">${mN(x.pts)}<small>strength</small></span></li>`; };
  $('lkMenu').querySelector('.lm-list').innerHTML = L.length ? L.map((x, i) => head(i) + row(x)).join('') : '<li class="lm-none">No links match these filters.</li>';
  $('lkMenu').querySelector('.lm-count').textContent = `${L.length} of ${all.length} links`;
}
function lmView(el) {
  el.innerHTML = '<div class="lm-filters"></div><div class="lm-bar"><input type="search" class="lm-q" placeholder="Find a word or number" aria-label="Find a word or number"><span class="lm-count" aria-live="polite"></span></div><ul class="lm-list tm-scroll"></ul>';
  const q = el.querySelector('.lm-q'); q.value = LM.q; q.addEventListener('input', () => { LM.q = q.value.trim().toLowerCase(); lmDraw(); });
  lmDraw();
}
function lmClick(e) {
  const b = e.target.closest('[data-lm]'); if (!b) return; const k = b.dataset.lm;
  if (k === 'exact') LM.exact = !LM.exact; else LM[k] = b.dataset.v; lmDraw(); $('lkMenu').querySelector('.lm-list').scrollTop = 0;
}
;
/* js/app/x-card.js */
/* ---------- X card: a match's pick and its best links as one picture for a post ----------
   Only shown in a browser that was opened once with the owner's private link (#card/<key>). The site keeps just the key's
   SHA-256, so the link can't be worked out from the code. The numbers on a card are the ones every visitor sees in the decode. */
const XC_HASH = '117bbf0040b0711f88b05918c15169ad90a976e98898109e6eea3f6f74fd5c6b', XC_LS = 'gp-card', XC = { on: false, src: null, off: new Set(), url: '', n: 0 };
const XC_COL = { page: '#131314', card: '#060606', edge: '#4b4b4d', cell: '#1c1c1c', cell2: '#141414', gold: '#ffa51e', num: '#add8e6', let: '#ee9a5c', ink: '#ffffff' };
const XC_CIPH = { Ordinal: ['ord', '#00ba00'], Reduction: ['red', '#587dfe'], Reverse: ['rev', '#50eb15'], 'Rev Reduction': ['rred', '#64e2e2'] };
const XC_ICON = { nhl: '🏒', nba: '🏀', nfl: '🏈', mlb: '⚾' };

/* ---- wording: each line is a list of [text, colour, bold] ---- */
function xcShort(t, names, the) { for (const [full, short] of names) t = t.split(full).join((the && full !== short ? 'the ' : '') + short); return t.replace(/s's\b/g, "s'"); }
// "Ottawa Senators (at home) can improve to 14-4 (wins-losses)" -> Senators can improve to | 14-4 at home
function xcResult(t, names) {
  const m = /^(.*?)(?: \(([^)]*)\))? can (.*)$/.exec(t); if (!m) return [[xcShort(t, names), 'ink', 1]];
  const i = m[3].search(/\d/), head = i < 0 ? m[3] : m[3].slice(0, i); let tail = i < 0 ? '' : m[3].slice(i).replace(/ \(wins-[^)]*\)/, '');
  const word = { 'at home': 'home', 'on the road': 'road', 'all-time': 'all-time' }[m[2]], count = /^(\d+) (.+)$/.exec(tail);
  if (word) tail = count ? `${count[1]} ${word} ${count[2]}` : `${tail} ${m[2]}`; else if (m[2] && m[2] !== 'season') tail += ` (${m[2]})`;
  return [[xcShort(`${m[1]} can ${head}`, names), 'ink', 1], [xcShort(tail, names), 'gold', 1]];
}
// what a link stands on: a word with its letters, a stretch of time, or a plain line
function xcSource(t, names, date) {
  let m = /^"(.+)" = (\d+) \((.+)\)$/.exec(t); if (m && XC_CIPH[m[3]]) return { word: m[1], n: +m[2], ciph: m[3] };
  m = /^(\d+) date numerology: (.+)$/.exec(t); if (m) return { line: [[`${date}: `, 'gold', 1], [`${m[2]} = `, 'ink'], [m[1], 'num', 1]] };
  m = /^(?:exactly )?((?:\d+ (?:years?|months?|weeks?|days?)(?:, )?)+) (since|after|before|until) (.+?)(?: \(\w+ (\w+) (\d+) (\d{4}) → \w+ (\w+) (\d+) (\d{4})\))?$/.exec(t);
  if (m) { const from = m[2] === 'since' || m[2] === 'after', d = m[4] && (from ? [m[4], m[5], m[6]] : [m[7], m[8], m[9]]); return { span: m[1].split(', ').map(p => p.split(' ')), top: [[cap(xcShort(m[2] === 'since' ? m[3] : `${m[2]} ${m[3]}`, names, true).replace(/^the /, '')) + (d ? ', ' : ''), 'ink'], ...(d ? [[`${xcMonth(d[0])} ${d[1]}, ${d[2]}`, 'gold', 1]] : [])] }; }
  return { line: [[cap(xcShort(t, names)), 'ink']] };
}
const xcMonth = a => ({ Jan: 'January', Feb: 'February', Mar: 'March', Apr: 'April', Jun: 'June', Jul: 'July', Aug: 'August', Sep: 'September', Oct: 'October', Nov: 'November', Dec: 'December' })[a] || a;
function xcStep(t) { // the number the step lands on stands out: "31 is the 11th prime", "the 13th composite is 22"
  const m = /^(\d+ is the )(\d+\w\w)( .+)$/.exec(t) || /^(.+ )(\d+)()$/.exec(t); return m ? [[cap(m[1]), 'ink'], [m[2], 'num', 1], [m[3], 'ink']] : [[cap(t), 'ink']];
}
// links that stand on the same source share one card: [{ key, src, steps, results }]
function xcGroups(matches, names, date) {
  const L = [];
  for (const m of matches) {
    const H = m.sc?.hits || [], id = h => h.t + '|' + (h.chain || []).join(); if (!H.length) continue;
    const res = xcResult(m.e.t, names), old = L.find(c => H.some(h => id(h) === c.key));
    if (old) { if (old.results.length < 3 && !old.results.some(r => String(r) === String(res))) old.results.push(res); continue; }
    L.push({ key: id(H[0]), src: xcSource(H[0].t, names, date), steps: (H[0].chain || []).map(xcStep), results: [res] });
  }
  return L;
}

/* ---- drawing, 1600 wide ---- */
const xcFont = (px, b) => `${b ? 700 : 400} ${px}px Calibri, Carlito, "Instrument Sans", sans-serif`;
function xcLine(size, parts, h = size + 14) { // one centred line, made smaller when it would not fit
  return { h, draw(c, y) {
    const w = k => parts.reduce((s, [t, , b, px]) => { c.font = xcFont((px || size) * k, b); return s + c.measureText(t).width; }, 0), k = Math.min(1, 1440 / w(1)); let x = 800 - w(k) / 2;
    c.textAlign = 'left'; c.textBaseline = 'alphabetic'; for (const [t, col, b, px] of parts) { c.font = xcFont((px || size) * k, b); c.fillStyle = XC_COL[col]; c.fillText(t, x, y + h - 14); x += c.measureText(t).width; }
  } };
}
function xcWord({ word, n, ciph }) { // every letter over its value, each word's sum, the total
  const [key, col] = XC_CIPH[ciph], ws = word.split(' ').map(w => ({ sum: GE.gem(w, key), L: (w.match(/\d+|\D/g) || []).map(ch => [ch, /\d/.test(ch) ? +ch : GE.gem(ch, key) || '']) }));
  return { h: 180, draw(c, y) {
    const mw = (t, px, b) => { c.font = xcFont(px, b); return c.measureText(String(t)).width; };
    const size = k => { const L = ws.map(w => w.L.map(([ch, v]) => Math.max(46 * k, mw(ch, 44 * k, 1) + 14 * k, mw(v, 42 * k) + 16 * k))), S = ws.map(w => ws.length > 1 ? mw(w.sum, 56 * k) + 26 * k : 0), E = mw(n, 84 * k, 1) + 44 * k; return { L, S, E, full: L.flat().reduce((a, b) => a + b, 0) + S.reduce((a, b) => a + b, 0) + E + 16 * k * ws.length }; };
    let k = 1, z = size(1); while (z.full > 1440 && k > .3) z = size(k -= .02);
    const put = (t, px, b, colr, x, yy, base = 'alphabetic') => { c.font = xcFont(px * k, b); c.fillStyle = colr; c.textAlign = 'center'; c.textBaseline = base; c.fillText(String(t), x, yy); };
    let x = 800 - z.full / 2; const h = 108 * k; c.fillStyle = XC_COL.cell2; c.fillRect(x, y, z.full, h);
    ws.forEach((w, i) => {
      const ww = z.L[i].reduce((a, b) => a + b, 0) + 16 * k; c.fillStyle = XC_COL.cell; c.fillRect(x, y, ww, h); x += 8 * k;
      w.L.forEach(([ch, v], j) => { const lw = z.L[i][j]; put(ch, 44, 1, XC_COL.let, x + lw / 2, y + 46 * k); put(v, 42, 0, XC_COL.ink, x + lw / 2, y + 94 * k); x += lw; });
      x += 8 * k; if (z.S[i]) { put(w.sum, 56, 0, col, x + z.S[i] / 2, y + h / 2, 'middle'); x += z.S[i]; }
    });
    c.fillStyle = XC_COL.cell; c.fillRect(x, y, z.E, h); put(n, 84, 1, col, x + z.E / 2, y + h / 2, 'middle');
    k = 1; put(ciph.replace('Rev ', 'Reverse '), 44, 1, col, 800, y + h + 42);
  } };
}
function xcBlocks(g) {
  const s = g.src, top = s.word ? [xcWord(s)] : s.span ? [xcLine(44, s.top), xcLine(92, s.span.flatMap(([n, u], i) => [[n, 'num', 1], [` ${u}${i < s.span.length - 1 ? ',  ' : ''}`, 'ink', 0, 50]]))] : [xcLine(44, s.line)];
  return [...top, ...g.steps.map(p => xcLine(44, p)), ...g.results.map(r => xcLine(50, r))];
}
function xcDraw(cards) {
  const gap = 26, hs = cards.map(b => b.reduce((s, x) => s + x.h, 0) + 14 * (b.length - 1) + 52), cv = document.createElement('canvas'); cv.width = 1600; cv.height = Math.round(hs.reduce((a, b) => a + b, 0) + gap * (cards.length + 1));
  const c = cv.getContext('2d'); c.fillStyle = XC_COL.page; c.fillRect(0, 0, cv.width, cv.height); let y = gap;
  cards.forEach((b, i) => {
    c.beginPath(); c.roundRect(gap + 2, y + 2, 1600 - 2 * gap - 4, hs[i] - 4, 24); c.fillStyle = XC_COL.card; c.fill(); c.lineWidth = 4; c.strokeStyle = XC_COL.edge; c.stroke();
    let yy = y + 26; for (const x of b) { x.draw(c, yy); yy += x.h + 14; } y += hs[i] + gap;
  });
  return cv;
}

/* ---- the view in the tools menu ---- */
function xcRead({ g, X }) {
  const name = sd => { const n = g[sd].name, f = teamFind(n, g.sport); return [n, !isFootball(g.sport) && f?.t[1] ? f.t[1].split(',')[0].trim() : n]; };
  const h = name('home'), a = name('away'), o = X.lean || X.ranked[0], d = new Date(g.date + 'T12:00'), day = d.toLocaleDateString('en-US', { month: 'long', day: 'numeric' });
  const L = xcGroups(mShow(X.outcomes[o].matches || []).filter(m => mPts(m) > 0), [h, a], day).slice(0, 8);
  return { L, head: [xcLine(84, [[`${h[1]} vs ${a[1]}`, 'ink', 1]]), xcLine(56, [[o === 'draw' ? 'Draw' : `${(o === 'home' ? h : a)[1]} Win`, 'gold', 1]])],
    title: `${XC_ICON[g.sport] || '⚽'} ${h[0]} vs ${a[0]} | ${day}, ${d.getFullYear()}` };
}
const xcSay = c => { const s = c.src; return `${s.word ? `${s.word} = ${s.n}` : s.span ? `${s.top[0][0].replace(/, $/, '')}, ${s.span.map(p => p.join(' ')).join(', ')}` : s.line.map(p => p[0]).join('')}: ${c.results.map(r => r.map(p => p[0]).join('')).join(', ')}`; };
function xcView(el, src) {
  XC.src = src; const { L, title } = xcRead(src); XC.off = new Set(L.slice(4).map((c, i) => i + 4));
  el.innerHTML = `<div class="tm-scroll tm-pad xc"><p class="tm-note" id="xcSay" aria-live="polite">Title for the post. Tap it to copy.</p><p class="xc-title" role="button" tabindex="0">${esc(title)}</p>
    <div class="xc-in"><img id="xcImg" alt="${esc(title)}"><div><p class="tm-note">Hold the picture, or right-click it, to save it. Choose what goes on it:</p>
    ${L.map((c, i) => `<label class="xc-l"><input type="checkbox" data-xc="${i}"${XC.off.has(i) ? '' : ' checked'}><span>${esc(xcSay(c))}</span></label>`).join('')}</div></div></div>`;
  el.querySelector('.xc').addEventListener('change', e => { const i = e.target.dataset.xc; if (i == null) return; e.target.checked ? XC.off.delete(+i) : XC.off.add(+i); xcPaint(); });
  const t = el.querySelector('.xc-title'); t.addEventListener('click', () => xcCopy(title)); t.addEventListener('keydown', e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); xcCopy(title); } });
  xcPaint();
}
async function xcCopy(t) {
  let ok = true; try { await navigator.clipboard.writeText(t); } catch (e) { ok = false; }
  const s = $('xcSay'); if (s) s.textContent = ok ? 'Title copied.' : 'Your browser blocked copying. Select the title and copy it yourself.';
}
async function xcPaint() {
  const src = XC.src, n = ++XC.n; try { await Promise.all([document.fonts.load('400 50px "Instrument Sans"'), document.fonts.load('700 50px "Instrument Sans"')]); } catch (e) {}
  if (n !== XC.n || !$('xcImg')) return; const { L, head } = xcRead(src);
  xcDraw([head, ...L.filter((c, i) => !XC.off.has(i)).map(xcBlocks)]).toBlob(b => { const im = $('xcImg'); if (!im || !b || n !== XC.n) return; if (XC.url) URL.revokeObjectURL(XC.url); im.src = XC.url = URL.createObjectURL(b); }, 'image/png');
}
function xcOpen(g, X) { if (!$('lkMenu')?.open) tmToggle(); tmShow('card', { g, X }); }

/* ---- the private link ---- */
async function xcUnlock() {
  const m = /^#card\/([\w-]+)$/.exec(location.hash); let k = m?.[1]; try { k ||= localStorage.getItem(XC_LS); } catch (e) {} if (!k || !crypto.subtle) return;
  const h = [...new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(k)))].map(b => b.toString(16).padStart(2, '0')).join(''); if (h !== XC_HASH) return;
  XC.on = true; if (m) { try { localStorage.setItem(XC_LS, k); } catch (e) {} history.replaceState(null, '', '#today'); showView(); toast('X cards are on in this browser'); }
  if (view === 'today') dkMain();
}
BOOT.push(xcUnlock); addEventListener('hashchange', () => { if (location.hash.startsWith('#card/')) xcUnlock(); });
;
/* js/app/tools-menu.js */
/* ---------- Tools menu (hidden): Left Shift three times opens it, three times again closes it ----------
   Choose a tool with a button: Links (link-menu.js), Why this pick, What if, Repeated codes, Tonight's board.
   They read the decode; What if runs trials beside it. No pick, setting or record is ever changed from here. */
const TM_TOOLS = [
  ['links', 'Links', 'Every link, filtered by points, record or OT/SO'],
  ['why', 'Why this pick', 'The sum behind the percentages'],
  ['whatif', 'What if', 'Switch sources off and see the pick move'],
  ['codes', 'Repeated codes', 'One code behind several links'],
  ['cosmos', 'Cosmos', 'Watch how the pick is made, step by step'],
  ['card', 'X card', 'This match as a picture for a post'],
  ['board', 'Tonight’s board', 'The day’s games in one table']];
const tmTools = () => TM_TOOLS.filter(t => t[0] !== 'card' || XC.on); // the X card shows only in the owner's browser (x-card.js)
let TM = { view: 'home', off: new Set(), day: '', lg: 'all', sort: 'time', dir: 1 }, tmGen = 0, tmMatch = null;
const tmHas = () => !!(R && !decNow().error && decNow().outs && ready());
const tmN = v => (Math.round(v * 10) / 10).toFixed(1), tmPlural = (n, w) => `${n} ${w}${n === 1 ? '' : 's'}`;

/* ---- why this pick ---- */
function tmWhy(el) {
  const O = decNow().ranked.map(o => [o, decNow().outcomes[o]]), val = O.map(([, x]) => mByPts(x.matches || []).map(mPts).filter(v => v > 0));
  const sum = (a, i, j) => a.slice(i, j).reduce((p, q) => p + q, 0), cell = f => O.map(([o, x], i) => `<td class="r">${f(x, val[i], o)}</td>`).join(''), row = (t, f, c = '') => `<tr class="${c}"><th scope="row">${t}</th>${cell(f)}</tr>`;
  const mix = val.map((v, i) => sum(v, 0) + (O[i][1].web || 0) + (O[i][1].peak || 0)), k = O.map(([o]) => o);
  el.innerHTML = `<div class="tm-scroll tm-pad"><div class="tm-tw"><table class="tm-t"><thead><tr><th></th>${O.map(([o, x]) => `<th class="r" style="color:${OC[o]}">${esc(x.label)}</th>`).join('')}</tr></thead><tbody>
    ${row('Top 7 links', (x, v) => tmN(sum(v, 0, 7)))}${row('Next 10 links', (x, v) => tmN(sum(v, 7, 17)))}${row('The rest', (x, v) => tmN(sum(v, 17)))}
    ${row('One source on several numbers', x => tmN(x.web || 0))}${O.some(([, x]) => x.peak) ? row('Peak links, counted again', x => tmN(x.peak || 0)) : ''}
    ${row('Total strength', (x, v, o) => tmN(mix[k.indexOf(o)]), 'sum')}${row('What chance alone gives', x => tmN(x.mu))}${row('Above chance', x => `${x.C >= x.mu ? '+' : ''}${x.mu > 0 ? Math.round((x.C / x.mu - 1) * 100) : 0}%`)}
    ${row('Share', x => pc(x.proj), 'sum')}</tbody></table></div>
    <h3>${decNow().lean ? `Pick: ${esc(decNow().outcomes[decNow().lean].label)}` : 'Pass'}</h3><p class="tm-note">${decNow().doubts?.length ? `${decNow().moved ? '' : 'Close call: '}${esc(decNow().doubts.join(', '))}.` : 'It is ahead on every check the decode makes.'}</p>
    ${O.map(([o, x]) => `<h3 style="color:${OC[o]}">${esc(x.label)}: top 7 links</h3><div class="tm-tw"><table class="tm-t"><tbody>${mByPts(x.matches || []).filter(m => mPts(m) > 0).slice(0, 7).map(m => `<tr><td class="r">${tmN(mPts(m))}</td><td><b>${esc(m.e.t)}</b><small>${mHits(m).slice(0, 2).map(dxHit).join('<br>')}</small></td></tr>`).join('')}</tbody></table></div>`).join('')}</div>`;
}

/* ---- repeated codes: one source (a word, a date, a span) that several links stand on. A link's strength is split between its sources ---- */
const tmSplit = m => { const v = mPts(m), H = mHits(m), W = H.reduce((s, h) => s + h.wt + (h.cw || 0), 0); return v > 0 && W ? H.map(h => [h, v * (h.wt + (h.cw || 0)) / W]) : []; };
function tmCodes() {
  const M = new Map();
  for (const o of decNow().outs) for (const m of decNow().outcomes[o].matches || []) {
    for (const [h, p] of tmSplit(m)) {
      const c = M.get(h.key) || M.set(h.key, { key: h.key, pts: 0, by: {}, links: new Map(), forms: new Set() }).get(h.key);
      c.pts += p; c.by[o] = (c.by[o] || 0) + p; c.forms.add(cap(h.t)); c.links.set(o + '|' + m.e.key + m.e.t, { o, t: m.e.t, p: p + (c.links.get(o + '|' + m.e.key + m.e.t)?.p || 0) });
    }
  }
  return [...M.values()].filter(c => c.links.size > 1).sort((a, b) => b.pts - a.pts);
}
function tmCodesView(el) {
  const L = tmCodes().slice(0, 30);
  el.innerHTML = `<div class="tm-scroll tm-pad"><p class="tm-note">Each link’s strength is split between the sources it stands on. A code that helps both sides about equally says little about the winner.</p>${L.map(c => {
    const top = Object.entries(c.by).sort((a, b) => b[1] - a[1])[0], lead = top[1] / c.pts, one = lead >= 0.6;
    return `<div class="tm-code"><b>${esc(cap(c.key))}</b><span class="r num">${tmN(c.pts)}</span><span class="who">${tmPlural(c.links.size, 'link')}. ${one ? `${lead > 0.995 ? 'Only' : 'Mostly'} for <b style="color:${OC[top[0]]}">${esc(decNow().outcomes[top[0]].label)}</b>` : 'Split between the results'}: ${decNow().ranked.filter(o => c.by[o]).map(o => `${esc(decNow().outcomes[o].label)} ${tmN(c.by[o])}`).join(', ')}</span>
      <details><summary>Show the links</summary><ul>${[...c.links.values()].sort((a, b) => b.p - a.p).map(x => `<li><span style="color:${OC[x.o]}">${esc(x.t)}</span> ${tmN(x.p)}</li>`).join('')}</ul><div>${[...c.forms].slice(0, 6).map(esc).join('<br>')}</div></details>
      <button type="button" data-tm-try="${esc(c.key)}">See the pick without it</button></div>`; }).join('') || '<p class="tm-note">No code stands behind more than one link here.</p>'}</div>`;
}

/* ---- what if: the same match decoded again with some sources switched off ---- */
const TM_SRC = [['team', 'Team names', ['team']], ['late', 'Coach and arena', []], ['date', 'Match date', ['datec', 'num', 'doy']], ['lib', 'Phrase library', ['lib']],
  ['td', 'Last wins and losses', ['teamdate']], ['season', 'Season start', ['season']], ['club', 'Club history', ['club']], ['custom', 'Standings', ['custom']], ['ahead', 'Next match', ['ahead']]];
const TM_REC = [['pts', 'Points'], ['ot', 'OT/SO'], ['all', 'All-time records']];
function tmTrial(off) { // the match and settings of one trial
  const g = clone(S.game), st = { ...engineSettings() }; st.cats = { ...(st.cats || {}) }; st.dropKeys = [];
  for (const k of off) {
    if (k.startsWith('key:')) st.dropKeys.push(k.slice(4));
    else if (k === 'late') st.dropLate = true;
    else if (k === 'pts') g.records = (g.records || []).map(r => ({ ...r, noPts: true }));
    else if (k === 'ot') st.otl = false;
    else if (k === 'all') g.records = (g.records || []).filter(r => !/all-time/i.test(r.split || ''));
    else for (const c of TM_SRC.find(x => x[0] === k)?.[2] || []) st.cats[c] = false;
  }
  return { g, st };
}
function tmGroups() { // the sources and records this match has
  const H = decNow().outs.flatMap(o => (decNow().outcomes[o].matches || []).flatMap(mHits)), hasCat = c => H.some(h => h.cat === c), E = decNow().outs.flatMap(o => decNow().outcomes[o].entries);
  const src = TM_SRC.filter(([k, , c]) => k === 'late' ? H.some(h => h.late) : c.some(hasCat)), rec = TM_REC.filter(([k]) => k === 'pts' ? E.some(e => e.key.split('|')[1] === 'p') : k === 'ot' ? cfg().otl && E.some(e => e.key.split('|')[1] === 'o') : (S.game.records || []).some(r => /all-time/i.test(r.split || '')));
  return { src, rec };
}
function tmWhatIf(el) {
  const { src, rec } = tmGroups();
  const codes = [...new Set([...tmCodes().slice(0, 8).map(c => c.key), ...[...TM.off].filter(k => k.startsWith('key:')).map(k => k.slice(4))])];
  const chips = (t, L) => L.length ? `<div class="lm-f"><span>${t}</span><div class="pk-chips" role="group" aria-label="${t}">${L.map(([k, l]) => `<button type="button" class="pk-chip" data-tm-off="${esc(k)}" aria-pressed="${!TM.off.has(k)}">${esc(l)}</button>`).join('')}</div></div>` : '';
  el.innerHTML = `<div class="tm-bars" aria-live="polite"></div><div class="tm-scroll tm-pad"><p class="tm-note">Everything lit is counted. Click one to switch it off. Your settings stay as they are.</p><div class="lm-filters" style="padding:0">${chips('Sources', src)}${chips('Records', rec)}${chips('Codes', codes.map(k => ['key:' + k, cap(k)]))}</div><p style="margin:18px 0 0"><button type="button" data-tm-reset>Switch everything on</button></p></div>`;
  tmBars(null); if (TM.off.size) tmRunTrial();
}
function tmBars(X, busy) {
  const el = $('lkMenu')?.querySelector('.tm-bars'); if (!el) return; const Y = X || decNow(), top = Y.outs.slice().sort((a, b) => Y.outcomes[b].proj - Y.outcomes[a].proj)[0];
  if (!el.children.length || el.dataset.n !== decNow().outs.join()) { el.dataset.n = decNow().outs.join(); el.innerHTML = decNow().outs.map(o => `<div class="tm-bar" data-o="${o}" style="--c:${OC[o]};--w:${decNow().outcomes[o].proj}"><span>${esc(decNow().outcomes[o].label)}</span><span><b></b><em></em></span><i></i></div>`).join('') + '<p></p>'; }
  if (busy) { el.querySelector('p').textContent = 'Decoding again…'; return; }
  for (const o of decNow().outs) { const b = el.querySelector(`[data-o="${o}"]`), was = decNow().outcomes[o].proj, now = Y.outcomes[o].proj, d = Math.round(now * 100) - Math.round(was * 100); b.style.setProperty('--w', now); b.querySelector('b').textContent = pc(now); b.querySelector('em').textContent = X ? (d ? `${d > 0 ? '+' : ''}${d}, was ${pc(was)}` : 'no change') : ''; }
  el.querySelector('p').textContent = `Pick: ${decNow().outcomes[Y.lean || top].label}${Y.doubts?.length ? `. ${Y.moved ? '' : 'Close call: '}${Y.doubts.join(', ')}` : ''}`;
}
function tmRunTrial() {
  const gen = ++tmGen, r0 = R; if (!TM.off.size) { tmBars(null); return; }
  tmBars(null, true);
  setTimeout(() => { if (gen !== tmGen) return; const { g, st } = tmTrial(TM.off); // a short wait gathers quick clicks into one run
    analyzeAsync(g, st, true).then(X => { if (gen === tmGen && R === r0 && TM.view === 'whatif' && X?.outs) tmBars(X); }).catch(() => { if (gen === tmGen) { const p = $('lkMenu')?.querySelector('.tm-bars p'); if (p) p.textContent = 'This trial could not be decoded.'; } }); }, 160);
}

/* ---- tonight's board ---- */
const tmBest = new Map(); // strongest link per game, for the settings it was decoded with
const tmLocal = t => { const d = new Date(t); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
function tmDays(all) { // three days with games before today, today, and two after
  const T = tmLocal(Date.now()), D = [...new Set(all.map(x => tmLocal(x.t)))].sort(); return [...D.filter(d => d < T).slice(-3), ...D.filter(d => d >= T).slice(0, 3)];
}
function tmBoardRows() {
  const { all } = todayGames(), days = tmDays(all); if (!days.includes(TM.day)) TM.day = days.find(d => d >= tmLocal(Date.now())) || days[days.length - 1] || '';
  const L = all.filter(x => tmLocal(x.t) === TM.day), lgs = [...new Set(L.map(x => x.p.game.sport || 'epl'))]; if (TM.lg !== 'all' && !lgs.includes(TM.lg)) TM.lg = 'all';
  const sig = mySig(), rows = L.filter(x => TM.lg === 'all' || (x.p.game.sport || 'epl') === TM.lg).map(x => {
    const g = x.p.game, pk = todayPick(x), sw = typeof swRead === 'function' ? swRead(x.p.id) : null, r = gmResult(x.p.id), won = r ? (r.h > r.a ? 'home' : r.a > r.h ? 'away' : 'draw') : null;
    return { x, g, pk, sw, r, won, best: tmBest.get(x.p.id + sig) };
  });
  const key = { time: a => a.x.t, match: a => a.g.home.name, pick: a => a.pk?.label || '~', share: a => -(a.pk?.share || 0), sw: a => -(a.sw?.share || 0), best: a => -(a.best?.v || 0), res: a => a.won ? (a.pk?.top === a.won ? 0 : 1) : 2 }[TM.sort];
  rows.sort((a, b) => { const p = key(a), q = key(b); return (p < q ? -1 : p > q ? 1 : 0) * TM.dir || a.x.t - b.x.t; });
  return { days, lgs, rows, sig };
}
function tmBoard(el) {
  const { days, lgs, rows } = tmBoardRows(), T = tmLocal(Date.now()), dl = d => d === T ? 'Today' : GE.fmt(GE.pd(d)).replace(/ \d{4}$/, '');
  const th = (k, t, c = '') => `<th class="${c}" aria-sort="${TM.sort === k ? (TM.dir > 0 ? 'ascending' : 'descending') : 'none'}"><button type="button" data-tm-sort="${k}" aria-pressed="${TM.sort === k}">${t}</button></th>`;
  const graded = rows.filter(a => a.won && a.pk), hit = graded.filter(a => a.pk.top === a.won).length;
  const pos = el.querySelector('.tm-scroll')?.scrollTop || 0, f = document.activeElement?.closest?.('#lkMenu [data-tm-sort]')?.dataset.tmSort;
  el.innerHTML = `<div class="lm-filters"><div class="lm-f"><span>Day</span><div class="pk-chips" role="group" aria-label="Day">${days.map(d => `<button type="button" class="pk-chip" data-tm-day="${d}" aria-pressed="${TM.day === d}">${esc(dl(d))}</button>`).join('')}</div></div>
    ${lgs.length > 1 ? `<div class="lm-f"><span>League</span><div class="pk-chips" role="group" aria-label="League">${['all', ...lgs].map(l => `<button type="button" class="pk-chip" data-tm-lg="${l}" aria-pressed="${TM.lg === l}">${esc(l === 'all' ? 'All' : SPORTS[l]?.label || l)}</button>`).join('')}</div></div>` : ''}</div>
    <div class="tm-scroll tm-pad">${graded.length ? `<p class="tm-note">Closest result was right in ${hit} of ${graded.length} finished games.</p>` : ''}${rows.length ? `<div class="tm-tw"><table class="tm-t"><thead><tr>${th('time', 'Time')}${th('match', 'Match')}${th('pick', 'Pick')}${th('share', 'Share', 'r')}${rows.some(a => a.sw) ? th('sw', 'Strong winner') : ''}${th('best', 'Strongest link')}${graded.length || rows.some(a => a.r) ? th('res', 'Result') : ''}</tr></thead><tbody>${rows.map(a => `<tr>
      <td>${todayTime(a.x.t)}</td><td><button type="button" class="open" data-today="${esc(a.x.p.id)}">${esc(a.g.home.name)} vs ${esc(a.g.away.name)}</button>${a.g.sport === 'nhl' ? ['home', 'away'].filter(s => GE.playedYesterday(a.g)[s]).map(s => `<small>${esc(a.g[s].name)} played the day before</small>`).join('') : ''}</td>
      <td>${a.pk ? `${esc(a.pk.label)}<small>${a.pk.lean ? 'Pick' : 'Pass'}</small>` : 'Not decoded'}</td><td class="r">${a.pk ? pc(a.pk.share) : ''}</td>
      ${rows.some(b => b.sw) ? `<td>${a.sw ? `${esc(a.sw.top === 'draw' ? 'Draw' : a.g[a.sw.top].name)}<small>${pc(a.sw.share)}${a.sw.sure ? ', strong' : ''}</small>` : ''}</td>` : ''}
      <td class="lk">${a.best ? `${esc(a.best.t)}<small>${esc(cap(a.best.hit))}</small>` : '<small>Reading…</small>'}</td>
      ${graded.length || rows.some(b => b.r) ? `<td>${a.r ? `${a.r.h}-${a.r.a}${a.pk ? `<small class="${a.pk.top === a.won ? 'tm-ok">Right' : 'tm-no">Wrong'}</small>` : ''}` : ''}</td>` : ''}</tr>`).join('')}</tbody></table></div>` : '<p class="tm-note">No games on this day.</p>'}</div>`;
  el.querySelector('.tm-scroll').scrollTop = pos; if (f) el.querySelector(`[data-tm-sort="${f}"]`)?.focus({ preventScroll: true });
}
function tmFillBoard() { // the strongest link of each game's closest result, one game at a time in the background
  const gen = ++tmGen, { rows, sig } = tmBoardRows(), todo = rows.filter(a => !a.best); let drawn = 0;
  const step = () => {
    if (gen !== tmGen || TM.view !== 'board' || !$('lkMenu')?.open) return;
    const a = todo.shift(); if (!a) return;
    const { g, st } = myPrep(a.x.p);
    analyzeAsync(g, { ...st, scoresOn: false, trials: 60 }, true).then(X => { const o = a.pk && X?.outcomes?.[a.pk.top] ? a.pk.top : X?.outs?.slice().sort((p, q) => X.outcomes[q].proj - X.outcomes[p].proj)[0]; tmBest.set(a.x.p.id + sig, X?.outcomes?.[o]?.best || { t: 'No link', hit: '', v: 0 }); },
      () => tmBest.set(a.x.p.id + sig, { t: 'No link', hit: '', v: 0 })).then(() => { if (gen !== tmGen || TM.view !== 'board') return; if (!todo.length || performance.now() - drawn > 600) { drawn = performance.now(); tmBoard($('lkMenu').querySelector('.tm-body')); } step(); });
  };
  step();
}

/* ---- the menu ---- */
function tmShow(v, src) {
  const d = $('lkMenu'), t = TM_TOOLS.find(x => x[0] === v), el = d.querySelector('.tm-body'), has = tmHas(); tmGen++; TM.view = v; d.classList.toggle('tm-full', v === 'cosmos');
  if (has && tmMatch !== S.game) { tmMatch = S.game; TM.off.clear(); } // another match: What if starts from everything on
  d.querySelector('.lm-top').innerHTML = `<h2 tabindex="-1">${t ? t[1] : 'Tools'}</h2>${v === 'board' || v === 'card' || !has ? '' : `<p>${esc(nm('home'))} vs ${esc(nm('away'))}${R.saved && ['why', 'whatif', 'cosmos'].includes(v) ? '. Worked out with today’s rules; the saved pick stays as it was' : ''}</p>`}`;
  d.querySelector('[data-tm-home]').hidden = !t;
  if (!t) el.innerHTML = `<div class="tm-scroll"><div class="tm-grid">${tmTools().map(([k, l, s]) => `<button type="button" data-tm="${k}"${has || k === 'board' ? '' : ' disabled'}><b>${l}</b><span>${has || k === 'board' ? s : 'Open a match first'}</span></button>`).join('')}</div></div>`;
  else if (v === 'links') lmView(el); else if (v === 'why') tmWhy(el); else if (v === 'whatif') tmWhatIf(el); else if (v === 'codes') tmCodesView(el); else if (v === 'cosmos') csView(el); else if (v === 'card') xcView(el, src || { g: S.game, X: R }); else { tmBoard(el); tmFillBoard(); }
  (v === 'cosmos' ? d.querySelector('[data-cs="1"]') : t ? d.querySelector('.lm-top h2') : d.querySelector('.tm-grid button:not(:disabled)'))?.focus({ preventScroll: true });
}
function tmClick(e) {
  const d = $('lkMenu'), b = e.target.closest('button'); if (e.target === d || b?.hasAttribute('data-lm-close') || b?.dataset.today) { d.close(); return; }
  if (!b) return; const s = b.dataset, body = d.querySelector('.tm-body');
  if (s.tm) tmShow(s.tm); else if (s.tmHome != null) tmShow('home'); else if (s.cs) csNext(+s.cs); else if (s.csGo) csGo(+s.csGo);
  else if (s.tmOff) { TM.off.has(s.tmOff) ? TM.off.delete(s.tmOff) : TM.off.add(s.tmOff); b.setAttribute('aria-pressed', !TM.off.has(s.tmOff)); tmRunTrial(); }
  else if (s.tmReset != null) { TM.off.clear(); d.querySelectorAll('[data-tm-off]').forEach(x => x.setAttribute('aria-pressed', 'true')); tmRunTrial(); }
  else if (s.tmTry) { TM.off = new Set(['key:' + s.tmTry]); tmShow('whatif'); }
  else if (s.tmDay) { TM.day = s.tmDay; tmBoard(body); body.querySelector(`[data-tm-day="${s.tmDay}"]`)?.focus(); tmFillBoard(); }
  else if (s.tmLg) { TM.lg = s.tmLg; tmBoard(body); body.querySelector(`[data-tm-lg="${s.tmLg}"]`)?.focus(); tmFillBoard(); }
  else if (s.tmSort) { TM.dir = TM.sort === s.tmSort ? -TM.dir : 1; TM.sort = s.tmSort; tmBoard(body); }
  else lmClick(e);
}
function tmToggle() {
  let d = $('lkMenu'); if (d?.open) { d.close(); return; }
  if (document.querySelector('dialog[open]')) return;
  if (!d) {
    d = document.createElement('dialog'); d.id = 'lkMenu'; d.className = 'lm'; d.setAttribute('aria-label', 'Tools');
    d.innerHTML = '<header class="lm-hd"><div class="lm-top"></div><div class="tm-hd2"><button type="button" data-tm-home>All tools</button><button type="button" data-lm-close>Close</button></div></header><div class="tm-body"></div>';
    document.body.appendChild(d);
    d.addEventListener('click', tmClick);
    d.addEventListener('cancel', e => { if (!$('drawer').hidden) e.preventDefault(); }); // Esc closes the number drawer first
    d.addEventListener('close', () => { tmGen++; if (d.contains($('drawer'))) { $('drawer').hidden = true; $('drawer').classList.remove('on'); document.body.appendChild($('drawer')); } });
  }
  d.showModal(); tmShow('home');
}
// Left Shift pressed and let go three times, each within 0.6 s of the last, with no other key or click in between
{
  let n = 0, last = 0, clean = false;
  addEventListener('keydown', e => { if (e.code !== 'ShiftLeft') { n = 0; clean = false; } else if (!e.repeat) clean = true; }, true);
  addEventListener('pointerdown', () => { n = 0; clean = false; }, true);
  addEventListener('keyup', e => {
    if (e.code !== 'ShiftLeft' || !clean) return; clean = false; const t = performance.now(); n = t - last < 600 ? n + 1 : 1; last = t;
    if (n === 3) { n = 0; tmToggle(); }
  }, true);
}
;
/* js/app/cosmos.js */
/* ---------- Cosmos: one view of the tools menu (tools-menu.js) ----------
   Explains the pick as a small space story, one plain sentence per step. Each result is a planet, each link is a star circling
   the result it supports. Sizes, distances and percentages come from R; only the last step decodes again, as What if does. */
const CS_COL = { home: '#2FC6CF', draw: '#D6DAE2', away: '#FF8A65' }, CS_OK = '#5BD9A4', CS_NO = '#FF7272', CS_INK = '#F2F3F8', CS_INK2 = '#B9BED0';
const CS_KIND = { win: 'wins', loss: 'losses', draw: 'draws', pts: 'points', ot: 'OT losses' };
let CS = null; // the running scene
const csTrials = new WeakMap(); // per decode: [{ l, X }] once every trial is in
const csName = o => o === 'draw' ? 'Draw' : S.game[o].name;
const csHex = (h, a) => { const n = parseInt(h.slice(1), 16); return `rgba(${n >> 16},${n >> 8 & 255},${n & 255},${a})`; };
const csOff = (w, h, f) => { const c = document.createElement('canvas'); c.width = Math.max(1, Math.round(w)); c.height = Math.max(1, Math.round(h)); f(c.getContext('2d'), c.width, c.height); return c; };
const csRnd = seed => () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
const csGlow = col => csOff(128, 128, x => { const g = x.createRadialGradient(64, 64, 0, 64, 64, 64); g.addColorStop(0, '#fff'); g.addColorStop(.13, '#fff'); g.addColorStop(.24, csHex(col, .95)); g.addColorStop(.45, csHex(col, .26)); g.addColorStop(1, csHex(col, 0)); x.fillStyle = g; x.fillRect(0, 0, 128, 128); });
const csPlanet = (col, seed) => csOff(420, 420, x => { // a lit ball with soft bands, light from the upper left
  const r = csRnd(seed), R0 = 150, c = 210, h = x.createRadialGradient(c, c, R0 * .9, c, c, 210); h.addColorStop(0, csHex(col, .5)); h.addColorStop(1, csHex(col, 0)); x.fillStyle = h; x.fillRect(0, 0, 420, 420);
  x.save(); x.beginPath(); x.arc(c, c, R0, 0, 7); x.clip(); x.fillStyle = col; x.fillRect(0, 0, 420, 420);
  x.translate(c, c); x.rotate(-.32); for (let y = -R0; y < R0;) { const w = 8 + r() * 26; x.fillStyle = r() < .5 ? `rgba(8,10,24,${.08 + r() * .24})` : `rgba(255,255,255,${.03 + r() * .1})`; x.beginPath(); x.ellipse(0, y, R0 * 1.2, w / 2 + 3, 0, 0, 7); x.fill(); y += w; } x.setTransform(1, 0, 0, 1, 0, 0);
  const s = x.createRadialGradient(c - 62, c - 70, 12, c - 10, c - 10, R0 * 1.25); s.addColorStop(0, 'rgba(255,255,255,.4)'); s.addColorStop(.35, 'rgba(255,255,255,0)'); s.addColorStop(.62, 'rgba(5,6,18,.4)'); s.addColorStop(1, 'rgba(5,6,18,.94)'); x.fillStyle = s; x.fillRect(0, 0, 420, 420); x.restore();
});
const csDust = () => csOff(480, 480, x => { const r = csRnd(77); for (let i = 0; i < 900; i++) { const a = r() * 6.283, d = 200 + (r() + r() + r() - 1.5) * 13; x.fillStyle = `rgba(226,221,205,${.2 + r() * .6})`; x.beginPath(); x.arc(240 + Math.cos(a) * d, 240 + Math.sin(a) * d, .5 + r() * 1.1, 0, 7); x.fill(); } });

/* the checks that tell a clear pick from a close call, in plain words */
function csGates() {
  const s = engineSettings(), t = decNow().outcomes[decNow().ranked[0]], f = v => (Math.round(v * 10) / 10).toFixed(1), L = [
    ['Clear lead', decNow().gap >= (s.leanGap ?? 10), `${f(decNow().gap)} points ahead|needs ${s.leanGap ?? 10}`],
    ['Beats luck', t.z >= (s.minZ ?? 1), `${f(t.z)} steps above luck|needs ${s.minZ ?? 1}`],
    ['More light', decNow().margin >= (s.passMargin ?? 10), `${f(decNow().margin)}% more than the next|needs ${s.passMargin ?? 10}%`]];
  if (s.twoCiphers !== false) L.push(['Two ciphers agree', !!t.confluence, t.confluence ? `both give ${t.confluence.n}` : 'no number found']);
  if (s.tiredPass !== false && S.game.sport === 'nhl') L.push(['Rested team', !decNow().tired, decNow().tired ? 'the leader played yesterday' : 'no extra tiredness']);
  return L.map(([l, ok, t]) => ({ l, ok, t }));
}
const csTrialRows = () => { // the changes that hurt the leading result most
  const T = csTrials.get(R), top = decNow().ranked[0]; if (!T) return null;
  return T.filter(x => x.X?.outcomes).map(x => ({ l: x.l, p: x.X.outcomes[top].proj, lean: x.X.lean, lead: x.X.outs.slice().sort((a, b) => x.X.outcomes[b].proj - x.X.outcomes[a].proj)[0] })).filter(x => x.p < decNow().outcomes[top].proj).sort((a, b) => a.p - b.p).slice(0, 5);
};
const CS_STEPS = [
  ['Every link is a star', () => `Each star is a number in this match. It circles the result it points to. ${decNow().ranked.map(o => `${csName(o)} has ${CS.stars.filter(s => s.o === o).length}`).join(', ')}.`],
  ['Big stars pull harder', () => 'The more codes hit a number, the bigger its star. These are the strongest ones for each result.'],
  ['Luck is taken away', () => 'The dust ring is what random numbers would give. Only the light that reaches past the ring counts.'],
  ['The brighter side pulls the comet', () => 'More light past the ring means more pull. The closer the comet, the higher the percentage.'],
  ['The leader is the pick', () => { const g = CS.gates.find(x => !x.ok), n = csName(decNow().ranked[0]); return decNow().long ? `${decNow().doubts[0].charAt(0).toUpperCase()}${decNow().doubts[0].slice(1)}.` : decNow().tired ? `${csName(decNow().tired)} is ahead but played yesterday. ${n} is rested, so the pick goes to ${n}.` : decNow().moved ? `${csName(decNow().moved)} is ahead, but the patterns point to ${n}, so the pick goes to ${n}.` : g ? `${n} is ahead, so that is the pick. But the comet stops at “${g.l}”, which makes it a close call.` : `The comet gets through every gate, so the pick is a clear one: ${decNow().lean === 'draw' ? 'a draw' : `${n} to win`}.`; }],
  ['What holds it up', () => { const T = csTrialRows(), n = csName(decNow().ranked[0]); if (!T) return 'Decoding the match again, leaving out one thing at a time.'; if (!T.length) return `Nothing here weakens ${n} when it is left out.`; const b = T.find(x => decNow().lean && x.lean !== decNow().lean); return b ? `Leave out ${b.l.toLowerCase().replace('ot/so', 'OT/SO')} and the pick changes. These are the things ${n} leans on most.` : `These are the things ${n} leans on most.${decNow().lean ? ' Without any one of them it is still the pick.' : ''}`; }]];

function csView(el) {
  csStop();
  el.innerHTML = `<div class="cs"><canvas class="cs-c" role="img" aria-label="The two sides as planets with their links as stars"></canvas><div class="cs-tip" hidden></div>
    <div class="cs-cap"><div class="cs-say" aria-live="polite"><h3></h3><p></p></div><div class="cs-nav"><button type="button" data-cs="-1">Back</button><div class="cs-dots">${CS_STEPS.map(([t], i) => `<button type="button" data-cs-go="${i}" aria-label="Step ${i + 1}: ${esc(t)}"></button>`).join('')}</div><button type="button" class="pri" data-cs="1">Next</button></div></div></div>`;
  const cv = el.querySelector('canvas'), still = matchMedia('(prefers-reduced-motion:reduce)').matches;
  const max = Math.max(1, ...R.outs.flatMap(o => (decNow().outcomes[o].matches || []).map(mPts)));
  const stars = decNow().outs.flatMap(o => mBy(o).map((m, i, a) => { const k = lmKinds1(m)[0]; return { o, i, n: m.e.n, t: m.e.t, codes: mHits(m).length, lab: k === 'run' ? `${m.e.n}-game run` : k === 'rec' ? `${m.e.n} record` : `${m.e.n} ${CS_KIND[k]}`, size: 5 + 15 * Math.sqrt(mPts(m) / max), ph: i * 2.39996 + (o === 'away' ? 1 : 0), f: a.length > 1 ? i / (a.length - 1) : 0, x: null, y: 0, a: 0, s: 0 }; }));
  CS = { el, cv, x: cv.getContext('2d'), still, step: 0, stars, gates: csGates(), planets: Object.fromEntries(decNow().outs.map(o => [o, { x: null, y: 0, r: 0, a: 0 }])), lay: CS_STEPS.map(() => 0), comet: null, tail: [], t0: 0, last: 0, raf: 0, r0: R,
    glow: Object.fromEntries(decNow().outs.map(o => [o, csGlow(CS_COL[o])])), white: csGlow('#CFE0FF'), ball: Object.fromEntries(decNow().outs.map((o, i) => [o, csPlanet(CS_COL[o], 91 + i * 37)])), dust: csDust(), logo: {}, font: getComputedStyle(document.body).fontFamily };
  for (const o of decNow().outs) if (o !== 'draw') { const u = teamLogo(S.game.sport, S.game[o].name); if (u) { const im = new Image(); im.onload = () => { if (CS?.logo && CS.r0 === R) { CS.logo[o] = im; if (still) csFrame(performance.now()); } }; im.src = u; } }
  CS.ro = new ResizeObserver(() => { csSize(); if (still) csFrame(performance.now()); }); CS.ro.observe(cv);
  const at = e => { const b = cv.getBoundingClientRect(), px = e.clientX - b.left, py = e.clientY - b.top; if (!CS || CS.step > 1) return null; let best = null, bd = 18; for (const s of CS.stars) { const d = Math.hypot(s.x - px, s.y - py); if (s.a > .4 && d < Math.max(bd, 0)) { bd = d; best = s; } } return best && { s: best, px, py, b }; };
  const tip = el.querySelector('.cs-tip');
  cv.addEventListener('pointermove', e => { const h = at(e); cv.style.cursor = h ? 'pointer' : ''; tip.hidden = !h; if (h) { tip.textContent = `${h.s.t}. ${tmPlural(h.s.codes, 'code')}.`; tip.style.transform = `translate(${Math.max(8, Math.min(h.px + 16, h.b.width - tip.offsetWidth - 8))}px,${Math.max(8, h.py - tip.offsetHeight - 10)}px)`; } });
  cv.addEventListener('pointerleave', () => { tip.hidden = true; });
  cv.addEventListener('click', e => { const h = at(e); if (h) { e.stopPropagation(); openProps(h.s.n); } });
  csSize(); csGo(0); csRunTrials(); if (!still) CS.raf = requestAnimationFrame(csLoop);
}
const mBy = o => [...(decNow().outcomes[o].matches || [])].filter(m => mPts(m) > 0).sort((a, b) => mPts(b) - mPts(a));
function csStop() { if (!CS) return; cancelAnimationFrame(CS.raf); CS.ro?.disconnect(); CS = null; }
function csGo(i) {
  if (!CS) return; CS.step = Math.max(0, Math.min(CS_STEPS.length - 1, i)); CS.t0 = performance.now(); csSay(); CS.el.querySelector('.cs-tip').hidden = true;
  CS.el.querySelectorAll('[data-cs-go]').forEach((b, k) => b.setAttribute('aria-current', k === CS.step ? 'step' : 'false'));
  CS.el.querySelector('[data-cs="-1"]').disabled = CS.step === 0; CS.el.querySelector('[data-cs="1"]').textContent = CS.step === CS_STEPS.length - 1 ? 'Start again' : 'Next';
  if (CS.still) csFrame(performance.now());
}
const csNext = d => csGo(d > 0 && CS.step === CS_STEPS.length - 1 ? 0 : CS.step + d);
function csSay() { const [h, p] = CS_STEPS[CS.step]; CS.el.querySelector('.cs-say h3').textContent = h; CS.el.querySelector('.cs-say p').textContent = p(); }
function csSize() {
  const c = CS.cv, W = c.clientWidth || 900, H = c.clientHeight || 500, d = Math.min(devicePixelRatio || 1, W * H > 1.2e6 ? 1.25 : 2); CS.W = W; CS.H = H; CS.d = d; c.width = W * d; c.height = H * d; CS.tall = W < 640;
  const r = csRnd(4242); // the sky, drawn once per size
  CS.sky = csOff(W * d, H * d, (x, w, h) => { x.fillStyle = '#05060F'; x.fillRect(0, 0, w, h); const M = Math.max(w, h);
    for (const [u, v, k, col] of [[.16, .3, .5, csHex(CS_COL.home, .13)], [.86, .62, .52, csHex(CS_COL.away, .11)], [.52, .1, .46, 'rgba(112,92,220,.18)'], [.44, .95, .4, 'rgba(60,90,200,.14)']]) { const g = x.createRadialGradient(u * w, v * h, 0, u * w, v * h, k * M); g.addColorStop(0, col); g.addColorStop(1, 'rgba(5,6,15,0)'); x.fillStyle = g; x.fillRect(0, 0, w, h); }
    for (let i = 0, n = W * H / 1900; i < n; i++) { x.fillStyle = `rgba(${r() < .3 ? '190,208,255' : '255,255,255'},${.12 + r() * r() * .7})`; x.beginPath(); x.arc(r() * w, r() * h, (.35 + r() * r() * 1.1) * d, 0, 7); x.fill(); } });
  CS.tw = Array.from({ length: 34 }, () => ({ x: r() * W, y: r() * H, p: r() * 6, v: .6 + r() * 1.6, s: 5 + r() * 8 }));
}
/* where each planet sits and how big it is, per step */
function csSpot(o) {
  const { W, H, tall, step } = CS, n = decNow().outs.length, i = decNow().outs.indexOf(o), top = decNow().ranked[0], C = decNow().outcomes, big = Math.min(W * (n > 2 ? .075 : .095), H * .15) * Math.sqrt(C[o].C / Math.max(...R.outs.map(k => C[k].C), 1));
  const u = n > 2 ? [.18, .5, .82][i] : [.27, .73][i]; let x = W * u, y = H * .47, r = big, a = 1;
  if (tall) { x = W / 2; y = H * (n > 2 ? [.18, .5, .82][i] : [.27, .73][i]); r = Math.min(W * .14, H * .075); }
  if (step === 1) { if (tall) { x = W * .17; r *= .8; } else { y = H * .2; r = Math.min(r, H * .105); } }
  if (step === 2) { y = tall ? y : H * .45; r = tall ? Math.min(W * .1, H * .052) : Math.min(W * (n > 2 ? .046 : .06), H * .09); }
  if (step === 3 && (!tall || n > 2)) { x = W * (tall ? [.22, .46, .78][i] : u); y = H * (n < 3 ? .46 : o === 'draw' ? .2 : .58); if (n > 2) r = Math.min(r, H * .12); }
  if (step === 4) { a = o === top ? 1 : 0; if (o === top) { x = tall ? W * .2 : W * .88; y = tall ? H * .9 : H * .42; r = tall ? H * .06 : Math.min(W * .06, H * .14); } }
  if (step === 5) { a = o === top ? 1 : 0; if (o === top) { x = tall ? W / 2 : W * .24; y = tall ? H * .17 : H * .46; r = tall ? H * .08 : Math.min(W * .1, H * .2); } }
  return { x, y, r, a };
}
const csLoop = t => { if (!CS) return; if (TM.view !== 'cosmos' || !$('lkMenu')?.open || CS.r0 !== R) return csStop(); if (!document.hidden) csFrame(t); CS.raf = requestAnimationFrame(csLoop); };
function csFrame(t) {
  const { x, W, H, d, step, still, tall, lay } = CS, dt = Math.max(0, Math.min(.1, (t - (CS.last || t)) / 1000)); CS.last = t; const sec = still ? 0 : t / 1000, k = still ? 1 : 1 - Math.exp(-dt * 4.6), age = still ? 99 : (t - CS.t0) / 1000, to = (o, p, v) => { o[p] += (v - o[p]) * k; };
  lay.forEach((v, i) => { const on = i === step && age > .35; lay[i] += ((on ? 1 : 0) - v) * (still ? 1 : 1 - Math.exp(-dt * (on ? 4.5 : 16))); /* the old words leave before the new ones come */ });
  x.setTransform(1, 0, 0, 1, 0, 0); x.globalAlpha = 1; x.globalCompositeOperation = 'source-over'; x.drawImage(CS.sky, 0, 0); x.setTransform(d, 0, 0, d, 0, 0);
  const spr = (im, px, py, s, a) => { if (a < .01) return; x.globalAlpha = Math.min(1, a); x.drawImage(im, px - s, py - s, s * 2, s * 2); };
  const text = (s, px, py, size, o = {}) => { x.globalAlpha = o.a ?? 1; if (x.globalAlpha < .02) return; x.font = `${o.w || 600} ${size}px ${CS.font}`; x.textAlign = o.al || 'center'; x.fillStyle = o.c || CS_INK; x.shadowColor = 'rgba(3,4,12,.9)'; x.shadowBlur = 8; x.fillText(s, px, py); x.shadowBlur = 0; };
  const wrap = (s, w, size, wt = 500) => { x.font = `${wt} ${size}px ${CS.font}`; const L = ['']; for (const q of s.split(' ')) { const n = L[L.length - 1]; if (n && x.measureText(n + ' ' + q).width > w) L.push(q); else L[L.length - 1] = n ? n + ' ' + q : q; } return L; };
  x.globalCompositeOperation = 'lighter'; for (const s of CS.tw) spr(CS.white, s.x, s.y, s.s * (.75 + .25 * Math.sin(sec * s.v + s.p)), .22 + .2 * Math.sin(sec * s.v + s.p));
  // planets glide to their places
  const P = CS.planets; for (const o of decNow().outs) { const g = csSpot(o), p = P[o]; if (p.x == null) Object.assign(p, g, still ? {} : { r: g.r * .4, a: 0 }); to(p, 'x', g.x); to(p, 'y', g.y); to(p, 'r', g.r); to(p, 'a', g.a); }
  // step 3: light against the dust ring. The light's radius is the ring's radius times total ÷ chance
  const ring = tall ? Math.min(W * .21, H * .1) : Math.min(W * (decNow().outs.length > 2 ? .095 : .125), H * .235);
  if (lay[2] > .01) for (const o of decNow().outs) { const p = P[o], q = decNow().outcomes[o].mu > 0 ? decNow().outcomes[o].C / decNow().outcomes[o].mu : 1, rl = ring * q * (still ? 1 : .985 + .015 * Math.sin(sec * 1.4)), g = x.createRadialGradient(p.x, p.y, p.r * .6, p.x, p.y, rl); g.addColorStop(0, csHex(CS_COL[o], .5)); g.addColorStop(.8, csHex(CS_COL[o], .34)); g.addColorStop(.985, csHex(CS_COL[o], .5)); g.addColorStop(1, csHex(CS_COL[o], 0)); x.globalAlpha = lay[2] * p.a; x.fillStyle = g; x.beginPath(); x.arc(p.x, p.y, rl, 0, 7); x.fill(); }
  // step 4: pull lines from the comet to each planet, thicker with a larger share
  const ctr = { x: 0, y: 0 }; for (const o of decNow().outs) { const g = P[o], w = decNow().outcomes[o].proj; ctr.x += g.x * w; ctr.y += g.y * w; }
  const gN = CS.gates.length, stop = CS.gates.findIndex(g => !g.ok), gAt = i => tall ? { x: W * .2, y: H * (.06 + .74 * (i + .5) / gN) } : { x: W * (.13 + .66 * (i + .5) / gN), y: H * .42 };
  if (lay[3] > .01) for (const o of decNow().outs) { const p = P[o], c = CS.comet || ctr; x.globalAlpha = lay[3] * .6; x.strokeStyle = CS_COL[o]; x.lineWidth = 1 + 9 * decNow().outcomes[o].proj; const g = x.createLinearGradient(p.x, p.y, c.x, c.y); g.addColorStop(0, csHex(CS_COL[o], .75)); g.addColorStop(1, csHex(CS_COL[o], .05)); x.strokeStyle = g; x.beginPath(); x.moveTo(p.x, p.y); x.lineTo(c.x, c.y); x.stroke(); }
  // stars: far half behind the planet, near half in front
  const n4 = tall ? (decNow().outs.length > 2 ? 3 : 4) : 4, drawStars = front => { x.globalCompositeOperation = 'lighter'; for (const s of CS.stars) if (s.front === front) spr(CS.glow[s.o], s.x, s.y, s.s * 1.7, s.a); x.globalCompositeOperation = 'source-over'; };
  const listAt = (o, i) => { const g = csSpot(o), cw = W / decNow().outs.length; return tall ? { x: W * .4, y: g.y - H * .1 * (decNow().outs.length > 2 ? .8 : 1.2) + i * Math.min(64, H * (decNow().outs.length > 2 ? .085 : .1)) } : { x: decNow().outs.indexOf(o) * cw + cw / 2 - Math.min(150, cw * .36), y: H * .46 + i * Math.min(76, H * .145) }; };
  for (const s of CS.stars) {
    const p = P[s.o], span = tall ? Math.min(W * .4, H * .17) : W / decNow().outs.length * .44, or = p.r * 1.45 + s.f * Math.max(20, span - p.r * 1.45), an = s.ph + sec * .32 / (1 + s.f * 1.6), sn = Math.sin(an);
    let tx = p.x + Math.cos(an) * or, ty = p.y + sn * or * (tall ? .5 : Math.min(.56, H * .36 / span)), a = step === 0 ? 1 : 0, sz = s.size; s.front = sn > 0;
    if (step === 1) { if (s.i < n4) { const q = listAt(s.o, s.i); tx = q.x; ty = q.y; a = 1; sz = s.size * 1.25; s.front = true; } else a = .1; }
    if (s.x == null) { s.x = still ? tx : W / 2; s.y = still ? ty : H / 2; } to(s, 'x', tx); to(s, 'y', ty); to(s, 'a', a); to(s, 's', sz);
  }
  drawStars(false);
  for (const o of decNow().outs) { const p = P[o]; if (p.a < .01) continue; x.globalAlpha = p.a; const b = p.r * 1.4; x.drawImage(CS.ball[o], p.x - b, p.y - b, b * 2, b * 2); const im = CS.logo[o]; if (im) { const m = p.r * 1.25, f = m / Math.max(im.naturalWidth, im.naturalHeight); x.shadowColor = 'rgba(4,5,14,.75)'; x.shadowBlur = 14; x.drawImage(im, p.x - im.naturalWidth * f / 2, p.y - im.naturalHeight * f / 2, im.naturalWidth * f, im.naturalHeight * f); x.shadowBlur = 0; } }
  drawStars(true);
  // names (the draw's stand beside it in step 4, so the comet has room below)
  const side = o => step === 3 && o === 'draw', nm0 = tall ? 14 : 18, below = o => P[o].y + (step === 2 ? Math.max(ring * Math.max(1, decNow().outcomes[o].C / (decNow().outcomes[o].mu || 1)), P[o].r) + 30 : step === 0 && !tall ? Math.max(P[o].r + 34, H * .36 + 26) : P[o].r + (tall ? 20 : 34));
  for (const o of decNow().outs) { const p = P[o]; if (step === 1 && tall) continue; if (side(o)) { text(csName(o), p.x + p.r + 26, p.y - 12, nm0, { al: 'left', w: 700 }); continue; } text(csName(o), p.x, below(o), nm0, { a: p.a * (step === 4 && tall ? 0 : 1), w: 700 }); }
  // step 2: the strongest stars by name
  if (lay[1] > .02) for (const s of CS.stars) if (s.i < n4) { const q = listAt(s.o, s.i), wd = tall ? W * .5 : W / decNow().outs.length / 2 + Math.min(150, W / decNow().outs.length * .36) - 46; text(s.lab, q.x + 30, q.y - 3, tall ? 15 : 19, { al: 'left', w: 700, a: lay[1] }); wrap(tall ? tmPlural(s.codes, 'code') : `${s.t}, hit by ${tmPlural(s.codes, 'code')}`, wd, 13).slice(0, 2).forEach((l, i) => text(l, q.x + 30, q.y + 16 + i * 16, 13, { al: 'left', w: 500, c: CS_INK2, a: lay[1] })); }
  // step 3: the ring and what is left past it
  if (lay[2] > .01) for (const o of decNow().outs) { const p = P[o], q = Math.round((decNow().outcomes[o].C / (decNow().outcomes[o].mu || 1) - 1) * 100), e = ring * 1.2; x.save(); x.translate(p.x, p.y); x.rotate(sec * .05); x.globalAlpha = lay[2] * p.a; x.drawImage(CS.dust, -e, -e, e * 2, e * 2); x.restore(); text(q > 0 ? `${q}% brighter than luck` : q < 0 ? `${-q}% dimmer than luck` : 'Same as luck', p.x, below(o) + (tall ? 20 : 30), tall ? 15 : 21, { w: 700, a: lay[2] }); if (o === decNow().ranked[0]) text('luck', p.x, p.y - ring + (ring > 90 ? 26 : 18), 13, { c: '#E6E0CE', a: lay[2] }); }
  if (lay[3] > .01) for (const o of decNow().outs) side(o) ? text(pc(decNow().outcomes[o].proj), P[o].x + P[o].r + 24, P[o].y + (tall ? 22 : 40), tall ? 32 : 52, { al: 'left', w: 750, a: lay[3] }) : text(pc(decNow().outcomes[o].proj), P[o].x, below(o) + (tall ? 36 : 58), tall ? 32 : 52, { w: 750, a: lay[3] });
  // step 5: gates
  if (lay[4] > .01) {
    const prog = Math.min(1, Math.max(0, (age - .5) / 2.8)) * (stop < 0 ? gN : stop + .5); x.globalCompositeOperation = 'source-over';
    CS.gates.forEach((g, i) => { const q = gAt(i), seen = prog > i + .42, col = !seen ? '#7A819B' : g.ok ? CS_OK : CS_NO, gx = tall ? H * .05 : Math.min(26, W * .02), gy = tall ? 11 : H * .14;
      x.globalAlpha = lay[4]; x.strokeStyle = col; x.shadowColor = col; x.shadowBlur = seen ? 18 : 0; x.lineWidth = seen ? 4 : 2; x.beginPath(); x.ellipse(q.x, q.y, gx, gy, 0, 0, 7); x.stroke(); x.shadowBlur = 0;
      if (tall) { text(`${seen ? (g.ok ? '✓ ' : '✕ ') : ''}${g.l}`, q.x + H * .05 + 18, q.y - 2, 15, { al: 'left', w: 700, a: lay[4] }); wrap(g.t.replace('|', ', '), W * .55, 12).forEach((l, j) => text(l, q.x + H * .05 + 18, q.y + 15 + j * 14, 12, { al: 'left', w: 500, c: CS_INK2, a: lay[4] })); }
      else { const cw = W * .66 / gN - 22; if (seen) text(g.ok ? '✓' : '✕', q.x, q.y - gy - 16, 26, { w: 800, c: col, a: lay[4] }); const L1 = wrap(g.l, cw, 17, 700); L1.forEach((l, j) => text(l, q.x, q.y + gy + 32 + j * 20, 17, { w: 700, a: lay[4] })); g.t.split('|').flatMap(q => wrap(q, cw, 14)).forEach((l, j) => text(l, q.x, q.y + gy + 34 + L1.length * 20 + j * 18, 14, { w: 500, c: CS_INK2, a: lay[4] })); } });
    CS.goal = prog;
  }
  // the comet: between the planets in step 4, through the gates in step 5
  if (step === 3 || step === 4) {
    let g = ctr; if (step === 4) { const p = CS.goal || 0, a = gAt(p - .5), L = P[decNow().ranked[0]]; g = stop < 0 && p >= gN - .01 ? { x: L.x - (tall ? 0 : L.r * 1.25), y: L.y - (tall ? L.r * 1.3 : 0) } : a; }
    if (!CS.comet) CS.comet = still ? { ...g } : { x: W / 2, y: H * .47 }; const kk = still ? 1 : 1 - Math.exp(-dt * (step === 4 ? 9 : 1.9)); CS.comet.x += (g.x - CS.comet.x) * kk; CS.comet.y += (g.y - CS.comet.y) * kk;
    const c = { x: CS.comet.x, y: CS.comet.y + (still || step === 4 ? 0 : Math.sin(sec * 1.7) * 4) }; CS.tail.unshift(c); CS.tail.length = Math.min(CS.tail.length, 34); x.globalCompositeOperation = 'lighter';
    CS.tail.forEach((q, i) => spr(CS.white, q.x, q.y, 25 * (1 - i / 36), .5 * (1 - i / 34))); spr(CS.white, c.x, c.y, 40, 1); x.globalCompositeOperation = 'source-over';
  } else { CS.comet = null; CS.tail = []; CS.goal = 0; }
  // step 6: what it leans on
  if (lay[5] > .01) {
    const T = csTrialRows(), top = decNow().ranked[0], p = P[top], base = decNow().outcomes[top].proj; text(pc(base), p.x, below(top) + (tall ? 34 : 56), tall ? 30 : 50, { w: 750, a: lay[5] });
    if (!T) text('Decoding again…', tall ? W / 2 : W * .66, H * .5, 17, { a: lay[5] * (.6 + .3 * Math.sin(sec * 3)) });
    else T.forEach((r, i) => { const y = tall ? H * (.46 + i * .11) : H * (.5 + (i - (T.length - 1) / 2) * .155), sx = tall ? W * .12 : W * .47, lost = decNow().lean && r.lean !== decNow().lean, on = Math.min(1, Math.max(0, age * 2.4 - i * .5)), a = lay[5] * on;
      const g = x.createLinearGradient(p.x, 0, sx, 0); x.globalAlpha = a * .5; g.addColorStop(0, csHex(CS_COL[top], .7)); g.addColorStop(1, csHex(CS_COL[top], .12)); x.strokeStyle = g; x.lineWidth = 1 + (base - r.p) * 40; if (!tall) { x.beginPath(); x.moveTo(p.x + p.r, p.y); x.quadraticCurveTo((p.x + p.r + sx) / 2, y, sx - 14, y); x.stroke(); }
      x.globalCompositeOperation = 'lighter'; spr(CS.glow[top], sx, y, 16 + (base - r.p) * 130, a); x.globalCompositeOperation = 'source-over';
      text(`Without ${r.l.charAt(0).toLowerCase() + r.l.slice(1)}`.replace('oT/SO', 'OT/SO'), sx + (tall ? 28 : 48), y - 3, tall ? 15 : 20, { al: 'left', w: 700, a }); text(`${pc(base)} drops to ${pc(r.p)}${decNow().lean ? (lost ? ', no longer the pick' : ', still the pick') : ''}`, sx + (tall ? 28 : 48), y + 19, tall ? 13 : 15, { al: 'left', w: 500, c: lost ? '#FFB3A8' : CS_INK2, a }); });
  }
  x.globalAlpha = 1;
}
function csRunTrials() {
  if (csTrials.has(R)) return; const gen = ++tmGen, r0 = R, { src, rec } = tmGroups(), todo = [...src, ...rec], out = [];
  const step = () => {
    if (gen !== tmGen || R !== r0 || TM.view !== 'cosmos' || !$('lkMenu')?.open) return; const j = todo.shift();
    if (!j) { csTrials.set(r0, out); if (CS?.step === 5) { CS.t0 = performance.now(); csSay(); if (CS.still) csFrame(performance.now()); } return; }
    const { g, st } = tmTrial([j[0]]); analyzeAsync(g, st, true).then(X => out.push({ l: j[1], X }), () => {}).then(step);
  };
  step();
}
document.addEventListener('keydown', e => { if (!CS || TM.view !== 'cosmos' || !$('lkMenu')?.open || !$('drawer').hidden) return; if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') { e.preventDefault(); csNext(e.key === 'ArrowRight' ? 1 : -1); } });
;
/* js/app/plot.js */
/* ---------- Plot: story links that are tied to the teams (shown on its own; never changes the pick) ---------- */
function plotLinks() {
  const g = S.game, seen = new Set(), out = [];
  const coaches = (g.people || []).filter(p => p.role === 'coach' && p.name).map(p => ({ p, last: p.name.trim().split(/\s+/).slice(-1)[0] }));
  for (const k of R.ranked) for (const m of R.outcomes[k]?.matches || []) for (const h of m.sc.hits || []) {
    if (h.hop) continue; // only exact links
    const c = coaches.find(c => h.t.includes(c.p.name) || h.t.includes(`"${c.last}"`)); let kind = '', why = '';
    if (c) { kind = 'coach'; why = `${c.p.name}, ${nm(c.p.side)} coach`; }
    else if (h.cat === 'team' && /^"/.test(h.t) && h.owner) { kind = 'name'; why = `${nm(h.owner)}'s name`; }
    else continue;
    const key = m.e.t + '|' + h.t; if (seen.has(key)) continue; seen.add(key);
    out.push({ o: k, kind, n: m.e.n, rec: m.e.t, link: h.t, why });
  }
  return out;
}
let plotOpen = false, plTab = 'teams';
function plotHTML() {
  const L = plotLinks(), K = { coach: 'Coach', name: 'Name' }, order = { name: 0, coach: 1 };
  const by = R.ranked.map(o => ({ o, rows: L.filter(x => x.o === o).sort((a, b) => order[a.kind] - order[b.kind]) })).filter(x => x.rows.length);
  const pk = (() => { try { return pagePeaks().length; } catch (e) { return 0; } })(); const ot = (() => { try { return otPoints().length; } catch (e) { return 0; } })();
  return `<details class="plot" id="plotBox"${plotOpen ? ' open' : ''}>
    <summary><span class="pl-t">Plot</span><span class="pl-c">${L.length + pk + ot ? '' : '<i>none found</i>'}</span></summary>
    <div class="pl-body">${plotOpen ? plotBodyHTML(L, by, K) : ''}</div></details>`;
}
// the body (in tabs: teams, the people around the match, numbers and, once it is played, the result) is only built when the box is opened
function plotBodyHTML(L, by, K) {
  const teams = () => `${peakHTML()}${otHTML()}<h3 class="pl-h">Team stories</h3><p class="muted small">Shown on its own. It does not change the pick or the shares.</p>
    ${by.map(({ o, rows }) => `<h3 style="--c:${OC[o]}">If ${esc(R.outcomes[o].label)}</h3><ul class="pl-list">${rows.map(x => `<li class="pk-${x.kind}">
      <span class="pl-k">${K[x.kind]}</span><div><b>${esc(x.rec)}</b><span class="pl-l">${esc(x.link)}</span><small>${esc(x.why)}</small></div></li>`).join('')}</ul>`).join('') || '<p class="muted">No story links for this match yet.</p>'}
    ${anchorsHTML()}${doublesHTML()}`;
  const after = gmAfterHTML(), tabs = [['teams', 'Teams', teams], ['people', 'People', gmPeopleHTML], ['numbers', 'Numbers', gmNumbersHTML], ...(after ? [['after', 'After the match', () => after]] : [])];
  const on = tabs.find(t => t[0] === plTab) || tabs[0];
  return `<div class="pl-tabs" role="tablist" aria-label="Plot">${tabs.map(t => `<button type="button" role="tab" data-pltab="${t[0]}" aria-selected="${t === on}">${t[1]}</button>`).join('')}</div><div role="tabpanel">${on[2]()}</div>`;
}
document.addEventListener('click', e => { const b = e.target.closest('[data-pltab]'); if (!b) return; plTab = b.dataset.pltab; const box = $('plotBox'), tmp = document.createElement('div'); tmp.innerHTML = plotHTML(); box.replaceWith(tmp.firstElementChild); $('plotBox').querySelector(`[data-pltab="${plTab}"]`)?.focus({ preventScroll: true }); });
document.addEventListener('toggle', e => { if (e.target.id !== 'plotBox') return; plotOpen = e.target.open; const b = e.target.querySelector('.pl-body');
  if (plotOpen && b && !b.childElementCount && R) { const tmp = document.createElement('div'); tmp.innerHTML = plotHTML(); e.target.replaceWith(tmp.firstElementChild); } }, true);

/* ---------- helpers for the Plot pages and the number search ---------- */
const ST_DAY = 864e5, stD = s => new Date(s + 'T12:00:00Z');
function storyCiphers() { const on = Object.keys(CIPHERS).filter(k => (S.set.ciphers || {})[k]); return on.length ? on : ['ord', 'red', 'rev', 'rred']; }
// every value of a phrase in the chosen ciphers: [{n, k}]
const vals = (p, ks) => ks.map(k => ({ n: gem(p, k), k })).filter(x => x.n > 0);
const cn = k => CIPHERS[k]?.short || k;
// the numbers a person brings to the game: next milestone, current total, next season number, a coach's age, jersey
function personNumbers(p, sport) {
  const N = [], add = (n, what, main, rec) => { n = +n; if (Number.isInteger(n) && n > 0) N.push({ n, what, main: !!main, rec: !!rec, unit }); };
  const unit = p.role === 'coach' ? 'win' : p.gw != null && p.gw !== '' ? 'win' : sport === 'mlb' ? 'home run' : sport === 'nba' ? 'point' : 'goal';
  const total = p.role === 'coach' ? p.cw : p.gw != null && p.gw !== '' ? p.gw : p.ga;
  if (total !== '' && total != null && +total >= 0 && !(p.role === 'player' && +p.ga === 0 && (p.gw == null || p.gw === ''))) {
    add(+total + 1, `next career ${unit} is his ${ord(+total + 1)}`, true, true); N[N.length - 1].goalNo = true; add(+total, `on ${total} career ${unit}s`, false, true);
  }
  if (p.role === 'player' && +p.gs >= 0 && p.gs !== '' && p.gs != null && !(p.gw != null && p.gw !== '')) { const nba = sport === 'nba'; add(+p.gs + 1, `next ${unit} is his ${ord(+p.gs + 1)} of the season`, nba, true); if (nba) { N[N.length - 1].goalNo = true; N[N.length - 1].season = true; } }
  if (p.born && p.role === 'coach') { const b = stD(p.born), g = stD(S.game.date); let a = g.getUTCFullYear() - b.getUTCFullYear(); if (g < new Date(Date.UTC(g.getUTCFullYear(), b.getUTCMonth(), b.getUTCDate(), 12))) a--; add(a, `${a} years old`); }
  if (p.jersey) add(p.jersey, `wears ${p.jersey}`);
  // which game this is for him: career, against this opponent, at home / on the road (counts are games before this one)
  const opp = nm(p.side === 'home' ? 'away' : 'home'), venue = p.side === 'home' ? 'home' : 'road', gm = (v, what) => { if (v !== '' && v != null && +v >= 0) { add(+v + 1, what(+v + 1), false, true); N[N.length - 1] && (N[N.length - 1].game = true); } };
  gm(p.cg, n => `${ord(n)} career game${p.role === 'coach' ? ' as head coach' : ''}`);
  gm(p.cgVs, n => `${ord(n)} game vs ${opp}`);
  gm(p.cgVenue, n => `${ord(n)} ${venue} game`);
  // career goals at home / on the road (Plot-only field gaHR, so the scorer decode is unchanged)
  if (p.role === 'player' && p.gaHR !== '' && p.gaHR != null && +p.gaHR >= 0) { const n = +p.gaHR + 1; add(n, `next ${venue} goal is his ${ord(n)} career ${venue} goal`, false, true); N[N.length - 1].goalNo = true; }
  return N;
}
const big = k => !/red/i.test(k) && !/red/i.test(CIPHERS[k]?.name || ''); // the ciphers with big numbers (codes.js)

/* ---------- Peak links: the rule lives in the engine (js/engine/analyze.js) and counts in the decode ---------- */
function pagePeaks(RR = R) { if (!RR || !RR.outcomes) return []; return RR.peaks || GE.peakLinks(RR, S.game); }

/* ---------- overtime / shootout (rule from the 12 Dec results; marked only, never weighted) ----------
   In hockey a team's losses count regulation only, so "stay on N losses" also comes true when it loses
   in overtime or a shootout. When that is a team's strongest record, a point for it is decoded. */
function otPoints(RR = R) {
  if (!RR || !RR.outcomes || !cfg().otl) return [];
  const out = [];
  for (const side of ['home', 'away']) {
    const top = (RR.outcomes[side]?.matches || [])[0];
    if (top && /can stay on \d+ losses$/.test(top.e.t)) out.push({ side, m: top, ot: (RR.outcomes[side === 'home' ? 'away' : 'home']?.matches || []).filter(m => m.e.t.startsWith(nm(side)) && /OT loss/.test(m.e.t)) });
  }
  return out;
}
function otHTML() {
  let L = []; try { L = otPoints(); } catch (e) {}
  if (!L.length) return '';
  return `<h3 class="pl-h">Overtime / shootout</h3><p class="muted small">Losses here count regulation only, so a team that loses in overtime or a shootout also stays on its losses and gets a point. When that is a team's strongest record, the decode reads a point for it. Marked only: it doesn't change the pick or the shares.</p>
  <ul class="pl-list">${L.map(p => `<li class="pk-ot"><span class="pl-k">OT/SO</span><div><b>Leans to a point for ${esc(nm(p.side))}</b><span class="pl-l">Strongest record: ${esc(p.m.e.t)}. It comes true with a ${esc(nm(p.side))} win or an overtime/shootout loss.</span>${p.ot.length ? `<small>Also decoded: ${esc(p.ot.map(m => m.e.t).join('; '))}</small>` : ''}</div></li>`).join('')}</ul>`;
}
let pkCache = { R: null, v: [] };
const isPeak = (o, h) => { if (pkCache.R !== R) pkCache = { R, v: pagePeaks() }; return !!(pkCache.v.pkKeys && pkCache.v.pkKeys.has(o + '|' + h.key)); };
function peakHTML() {
  let L = []; try { L = pagePeaks(); } catch (e) {}
  if (!L.length) return '';
  return `<h3 class="pl-h">Peak links</h3><p class="muted small">Two forms. A team's season record equals the time since a past meeting of the two teams, pointing to the same winner as that meeting (11 Dec: 3 of 4 games, right each time). Or the date of a past meeting, read as a number, lands on the records of one result only (12 Dec). If meeting dates point to different results, none counts. The record a Peak link lands on counts again in the decode (Settings → Picks).</p>
  <ul class="pl-list">${L.map(p => `<li class="pk-peak"><span class="pl-k">Peak</span><div><b>${esc(p.m.e.t)}</b><span class="pl-l">${esc(p.h.t)}</span><small>Points to: ${esc(R.outcomes[p.o].label)} · ${esc(p.why)}</small></div></li>`).join('')}</ul>`;
}
;
/* js/app/number-find.js */
/* ---------- Find a number in the loaded match (Decode page) ----------
   Reads only what the decode already holds: each result's numbers, the names and words, the match facts and dates, the players.
   Exact matches only. It never changes the pick. */
let nfQ = '';
const nfNum = q => { const s = String(q).trim().replace(/(?<=\d)[\s,.:/–-]+(?=\d)/g, ''); return /^\d{1,7}$/.test(s) && +s > 0 ? +s : null; }; // 1,457 is 1457 and 14-3 is 143
function nfFind(n) {
  const g = S.game, seen = new Set(), out = [], fresh = t => { const k = String(t).toLowerCase(); return !seen.has(k) && !!seen.add(k); };
  const sec = (h, L) => { L = L.filter(x => fresh(x.t)); if (L.length) out.push({ h, L }); };
  for (const o of R.ranked) sec(`If ${R.outcomes[o].label}`, R.outcomes[o].entries.filter(e => e.n === n).map(e => { const m = R.outcomes[o].matches.find(m => m.e === e || m.e.n === n && m.e.t === e.t), h = m && mHits(m)[0]; return { t: e.t, c: OC[o], s: h ? cap(npDates(h.t)) : '' }; }));
  const W = matchPhrases().flatMap(([p, src]) => onCiphers().filter(([k]) => GE.gem(p, k) === n).map(([k, x]) => ({ src, t: `"${p}" = ${n} (${x.short})` })));
  sec('Teams', W.filter(x => x.src === 'team' || x.src === 'city'));
  sec('Players and coaches', [...(g.people || []).filter(p => p.name).flatMap(p => personNumbers(p, g.sport).filter(x => x.n === n).map(x => ({ t: `${p.name}: ${x.what}` }))),
    ...(g.people || []).filter(p => p.role === 'coach' && g[p.side]).flatMap(p => sgCounts(p, g).filter(x => x.n === n && !personNumbers(p, g.sport).some(y => y.n === n)).map(x => ({ t: `${p.name}: ${x.t}${x.when === 'any' ? '' : x.when === 'win' ? ' (if his team wins)' : ' (if his team loses)'}` }))), ...W.filter(x => x.src === 'player')]);
  sec('Match day and history', R.base.filter(b => b.n === n && b.cat !== 'jersey').map(b => ({ t: cap(npDates(b.t)) })));
  sec('Words', W.filter(x => !['team', 'city', 'player'].includes(x.src)));
  return out;
}
function nfResultHTML() {
  if (!nfQ.trim()) return '';
  const n = nfNum(nfQ); if (n == null) return '<p class="nf-none">Type a whole number, like 33 or 14-3.</p>';
  const F = nfFind(n), li = x => `<li${x.c ? ` style="--c:${x.c}"` : ''}>${esc(x.t)}${x.s ? `<small>${esc(x.s)}</small>` : ''}</li>`;
  return `${F.length ? `<div class="nf-secs">${F.map(({ h, L }) => `<section><h3>${esc(h)}</h3><ul>${L.slice(0, 5).map(li).join('')}</ul>${L.length > 5 ? `<details><summary>Show the rest</summary><ul>${L.slice(5).map(li).join('')}</ul></details>` : ''}</section>`).join('')}</div>` : `<p class="nf-none"><b>${n}</b> is not in this match.</p>`}
    <button type="button" class="link" data-num="${n}">Everything about ${n}</button>`;
}
function nfHTML() {
  return `<section class="nf" role="search"><label for="nfIn">Find a number in this match</label>
    <input id="nfIn" type="search" inputmode="text" autocomplete="off" maxlength="12" placeholder="Number or record" value="${esc(nfQ)}">
    <div id="nfOut" aria-live="polite">${nfResultHTML()}</div></section>`;
}
document.addEventListener('input', e => { if (e.target.id !== 'nfIn') return; nfQ = e.target.value; $('nfOut').innerHTML = nfResultHTML(); });
;
/* js/data/patterns.js */
/* Patterns in past games, made by tools/patterns.py: pattern -> [times seen, times it came true, 1: that team won, -1: the other team won]. Do not edit by hand. */
const PATTERNS = {"nhl":{"dW.oW + xL.oW":[48,27,-1],"dW.oL":[136,76,-1],"fG.own + ~nW.oW":[94,55,1],"nW.oW + ~fG.own":[94,55,-1],"dW.oW + nW.oW":[51,31,-1],"dL.oW":[207,115,1],"xL.oL + ~fG.own":[47,26,1],"fG.own + xL.oL":[47,26,-1],"fG.own + ~xL.oL":[47,26,-1],"sW.oW":[349,201,1],"nL.oL":[514,287,-1],"nL.oL + nL.oW":[66,38,-1],"dW.oW + ~nW.oW":[48,27,-1],"nW.oW + ~dW.oW":[48,27,1],"xL.oL + xL.oW":[126,75,1],"xL.oL + ~nW.oL":[63,35,1],"xL.oL + ~xL.oW":[126,75,-1],"xL.oW + ~xL.oL":[126,75,1],"nW.oL + xL.oL":[63,35,-1],"nW.oL + ~xL.oL":[63,35,-1],"nW.oW + ~dL.oW":[44,25,-1],"xL.oW + ~nL.oL":[87,51,1],"dL.oW + ~nW.oW":[44,25,1],"nL.oL + nW.oW":[144,83,-1],"nL.oL + ~xL.oW":[87,51,-1],"xL.oW + ~dW.oW":[42,24,1],"dW.oW + ~xL.oW":[42,24,-1],"fG.own + xL.oW":[65,38,1],"xL.oW + ~sW.oW":[63,41,-1],"dL.oW + sW.oW":[42,25,1],"sW.oW + ~xL.oW":[63,41,1],"dW.oW + nL.oW":[44,25,-1],"xL.oW + ~fG.own":[63,37,1],"fG.own + ~xL.oW":[63,37,-1],"fG.opp + nL.oW":[58,32,-1],"fG.own + nL.oW":[48,27,1],"nL.oL + xL.oW":[76,47,-1],"vL.oW":[61,34,1],"nL.oW + ~nL.oL":[53,33,1],"nL.oL + ~nL.oW":[53,33,-1],"sW.oW + xL.oW":[83,48,1],"sW.oW + ~nW.oL":[43,24,1],"nW.oL + ~sW.oW":[43,24,-1],"sW.oW + ~nL.oW":[50,31,1],"nL.oW + ~sW.oW":[50,31,-1],"vW.own":[191,112,1],"gp.own + nL.oW":[59,33,1],"gp.own + xL.oW":[73,49,1],"vW.own + ~vL.opp":[191,112,1],"vL.opp":[191,112,-1],"vL.opp + ~vW.own":[191,112,-1],"gp.opp + ~nW.opp":[45,27,-1],"nW.oW + ~gp.own":[92,51,-1],"gp.own + nW.opp":[51,30,1],"gp.own + ~nW.oW":[92,51,1],"nW.opp + ~gp.opp":[45,27,1],"fG.opp + nW.oW":[85,48,-1],"fG.own + gp.own":[42,28,1],"nW.oW + nW.opp":[49,29,-1],"gp.opp + xL.oL":[44,25,1],"gp.opp + ~xL.oL":[44,25,1],"xL.oL + ~gp.opp":[44,25,-1],"xL.oW + ~gp.opp":[59,35,1],"gp.opp + ~xL.oW":[59,35,-1],"nW.own + ~gp.own":[44,30,1],"gp.own + ~nW.own":[44,30,-1],"gp.opp + xL.oW":[63,37,1],"gp.opp + gp.own":[54,39,1],"gp.own + nW.own":[49,29,1],"vL.dom":[49,29,1],"vL.dom + ~vW.dom":[49,29,1],"vW.dom":[49,29,-1],"vW.dom + ~vL.dom":[49,29,-1],"nW.opp + ~gp.own":[49,28,1],"gp.own + ~nW.opp":[49,28,-1],"nL.own + nW.oW":[43,25,1],"nW.own + ~gp.opp":[44,29,1],"gp.opp + ~nW.own":[44,29,-1],"gp.own + ~nL.oL":[41,23,1],"nL.oL + ~gp.own":[41,23,-1],"fG.dom":[59,37,-1]},"since":"2026-12-23"};
;
/* js/data/number-learn.js */
/* Which numbers hit and missed in each finished match: [date, how many results, hit, missed]. Written by tools/build_misses.py. */
const NUMBER_LEARN = [
["2026-11-27",3,[12,36,204],[14,19,26,55,237,303]],
["2026-11-28",3,[12,15,21,33,36],[14,34,37,43,46]],
["2026-11-28",3,[12,30,33,48,52],[10,14,18,21,42,43,47,57,114,204]],
["2026-11-28",3,[13,16,20,52,123,141,156],[9,12,15,18,22,43,51,63,73,222,255]],
["2026-11-29",3,[11,14,22,31,43,62,79],[19,21,32,44,51,63,69,72]],
["2026-12-01",3,[43,58,115,337],[10,13,24,33,46,48,124,214]],
["2026-12-02",3,[11,25,36,43],[12,14,17,29,33,44,46,53,223]],
["2026-12-02",3,[11,30,31,52,91],[13,20,23,29,32,42,51,53,92,312]],
["2026-12-02",3,[13],[14,16,29,32,39,57,124,517,526]],
["2026-12-02",3,[19,34,54],[11,13,43,44,45,133,142,166]],
["2026-12-02",3,[23,33,63,74],[21,24,41,75,322,403,634]],
["2026-12-02",3,[44,454],[12,20,34]],
["2026-12-02",3,[51,53],[12,13,21,24,32,41,42,62,73,74]],
["2026-12-02",3,[72,312],[14,34,37,62,63,124]],
["2026-12-05",3,[15,19,22,125,473],[12,21,23,25,32,44,53,215,332,2111]],
["2026-12-05",3,[21,33,53,64,313],[8,14,19,24,43,44,63]],
["2026-12-05",3,[8,23,43,63],[21,30,31,47,53,54,125]],
["2026-12-11",2,[11,16,31,67],[13,27,32,58]],
["2026-12-11",2,[14,18,59],[15,33]],
["2026-12-11",2,[28,75],[8,30,84]],
["2026-12-11",2,[8,19,20,35,51],[11,15,36,49,93,113]],
["2026-12-12",2,[10,12,15,24,47,52,152],[9,23,28,30,49,51]],
["2026-12-12",2,[12,16,28],[30]],
["2026-12-12",2,[12,19,39],[14,28,37,97]],
["2026-12-12",2,[12,29,30,78,104],[21,31,95]],
["2026-12-12",2,[12,43],[14,19,42,107,610]],
["2026-12-12",2,[13,21,28],[12,19,23,39]],
["2026-12-12",2,[19],[21,33,39,40,107]],
["2026-12-12",2,[22,23,25,37],[19,21,48,49]],
["2026-12-12",2,[38,50],[21,48,49]],
["2026-12-12",2,[8,12,33],[11,59]],
["2026-12-12",2,[9,10,13,43,44],[21,24,33,45,111]],
["2026-12-12",2,[9,13,58,126],[14,19,39,40,41,67]],
["2026-12-12",2,[9,16,29,95,199],[27,28,104]],
["2026-12-12",3,[12,39,42,223],[10,15,19,38,48,55,56]],
["2026-12-12",3,[23,24,28,51,76],[15,22,84,86,93]],
["2026-12-12",3,[31],[16,21,22,53]],
["2026-12-12",3,[63,322],[8,10,13,28,33,42,64]],
["2026-12-13",2,[13,15,16,37,53,75],[8,19,51,52,84,123]],
["2026-12-13",2,[14,25,78,125],[23]],
["2026-12-13",2,[14,25],[11,13,39,76]],
["2026-12-13",2,[29,35],[13,18,33]],
["2026-12-13",3,[12,31],[8,13,16,18,19,20,21,43,69]],
["2026-12-14",2,[10,22,43,44],[9,14,24,39]],
["2026-12-14",2,[12,24,33,52,78],[25,34,39,54,69]],
["2026-12-14",2,[12,27,48,49],[14,21,34,86]],
["2026-12-14",2,[16,17,27,35],[14,20,34]],
["2026-12-14",2,[17,25,30,43,77],[27,29,68]],
["2026-12-14",3,[8,14,24,35,55],[9,11,12,53,64,322]],
["2026-12-15",2,[11,14,18,30,40],[13,15,16,42,79,95]],
["2026-12-15",2,[11,15,19,22,42,94],[10,12,13,35,43,1412]],
["2026-12-15",2,[11,16,19,30,31],[12,17,36]],
["2026-12-15",2,[12,24,36,42,43],[14,16,17,1714]],
["2026-12-15",2,[15,19],[9,12,33,43,57,95]],
["2026-12-15",2,[16,27,76],[18,30,85,1018]],
["2026-12-15",2,[19,27,44,128],[21,22,23,37,38,2110]],
["2026-12-15",2,[25,29,51,69,259],[8,11,15,26,37,52]],
["2026-12-15",2,[26,30],[12,25,53,123]],
["2026-12-15",2,[8,25],[9,16,27]],
["2026-12-15",2,[9,16,21,23,29,52,92],[13,19,51,75]],
["2026-12-16",2,[32,39,87],[31,40,78,194,1914]],
["2026-12-16",2,[37,212],[78]],
["2026-12-16",2,[9,12,21,94,112],[16,39,44,103,1611]],
["2026-12-16",2,[9,18,84,199],[20,25,35,83]],
["2026-12-17",2,[11,14,17,24,31],[15,41,106]],
["2026-12-17",2,[14,18,129],[15,17,59]],
["2026-12-17",2,[14,30],[13,17,28,77]],
["2026-12-17",2,[14,37,98,215,1217],[18,27,38,214]],
["2026-12-17",2,[17,204,209],[18,29,36,48]],
["2026-12-17",2,[19,54,84],[44,52]],
["2026-12-17",2,[56,77,133,214],[14,22,29,42,43,100]],
["2026-12-17",2,[9,16,26,52],[13,14,29,32,51]],
["2026-12-18",2,[10,16,19,199,1612],[13,15,38,95,1513]],
["2026-12-18",2,[10,21,46,113,143],[13,55,56]],
["2026-12-18",2,[11,28,1320],[27,30,51,3011]],
["2026-12-18",2,[17,24,38,54,1012],[8,21,39,52,109]],
["2026-12-18",2,[18,25,26,39,43,208],[13,27,42,135,3129]],
["2026-12-18",2,[21,29,34,1218],[13,31,32,77]],
["2026-12-18",2,[36,50,191],[13,19,203,217]],
["2026-12-18",2,[8,13],[11,12,18,24,1812]],
["2026-12-18",3,[13,27,70,612],[9,39,71,120]],
["2026-12-18",3,[17,19,29,55,81,124],[13,20,26,27,43,54,71,133]],
["2026-12-18",3,[17,37,41,107,111],[14,26,32,34,101]],
["2026-12-19",2,[12,14,19,41,42,194],[9,17,21,40,97]],
["2026-12-19",2,[12,54,114,1012,1812],[25,41,42,56,112,206]],
["2026-12-19",2,[14,24,56,78],[9,54,102,106]],
["2026-12-19",2,[14,31,44,96,1219],[16,42,43,1912]],
["2026-12-19",2,[19,30,33,99],[15,96]],
["2026-12-19",2,[19,32,54],[26,30,52,53,85,155]],
["2026-12-19",2,[21,33,47],[9,15,34,242]],
["2026-12-19",2,[36,42,78],[40,69]],
["2026-12-19",2,[39,215],[12,19,28,38,1219]],
["2026-12-19",3,[13,18,27,53],[9,12,14,22,24,25,36,41,63,431]],
["2026-12-19",3,[15,20,29,42,56],[12,13,21,26,33,74,233]],
["2026-12-19",3,[16,23,65],[12,15,17,18,26,33,42,66,107,206,333]],
["2026-12-19",3,[24,31,34,64,93],[17,28,33,43,51,52,63,73,84]],
["2026-12-19",3,[25,63,75,512],[13,14,22,23,28,41,51,66]],
["2026-12-20",2,[11,38,78],[19,69]],
["2026-12-20",2,[12,19],[11,20,34,35]],
["2026-12-20",2,[12,28,37,67],[10,11,21,26,38,50,113]],
["2026-12-20",2,[13,17,28,51],[20,21,30,49]],
["2026-12-20",2,[13,19,20,98],[16,21,33,40,96]],
["2026-12-20",2,[19,20,37,58],[21,39,57,116,269]],
["2026-12-20",2,[20,31,44,45,191,2012],[11,16,21,190,1219]],
["2026-12-20",2,[26,32,33,55,208],[28,43,44,105]],
["2026-12-20",2,[9,21,41],[8,11,13,14]],
["2026-12-20",3,[10,14,66,210],[11,13,15,20,21,54,56,57,135]],
["2026-12-20",3,[11,18,33,135],[14,21,23,36,37,45,55,151]],
["2026-12-20",3,[12,16,25,75,310],[22,39,43,65,66]],
["2026-12-20",3,[12],[15,27,39,65,67,84,512]],
["2026-12-20",3,[14,23,43,46,72],[11,20,32,40,41,45,63]],
["2026-12-20",3,[14,27,124],[10,15,17,21,22,33,35,72]],
["2026-12-20",3,[15,21],[11,14,17,20,22,33,43,52,56,66,75]],
["2026-12-20",3,[15,23,38,310],[11,13,16,24,33,126,171,224]],
["2026-12-20",3,[15,28,42,49,449],[32,33,37,54]],
["2026-12-20",3,[16,110],[8,11,15,25,27,29,43,125]],
["2026-12-20",3,[17,22,26,33,52,75,103],[11,13,14,21,30,42,84,94]],
["2026-12-20",3,[17,23,41,72],[11,20,21,32,38,57,63,252]],
["2026-12-20",3,[17,24,34],[20,33,43]],
["2026-12-20",3,[17,30,51,57,215],[14,15,20,27,41,56,83]],
["2026-12-20",3,[18,21,36,56,101],[11,14,20,35,57,60,102]],
["2026-12-20",3,[19,25,58,66],[11,21,67]],
["2026-12-20",3,[19,35,69],[13,44]],
["2026-12-20",3,[21,68,512],[18,44,58,59]],
["2026-12-20",3,[37,70,71,2625],[12,14,15,19,20,34,35,38,60,61,62,101,102]],
["2026-12-20",3,[67],[10,15,16,17,28,57,124,143]],
["2026-12-20",3,[9,12,24,52,269],[11,13,14,21,22,42,43,55]],
["2026-12-20",3,[9,34,57],[16,20,35,47,58,68,224]],
["2026-12-21",2,[10,12],[9,16,36,37,226]],
["2026-12-21",2,[14,15,18,22,29,45],[16,21,47]],
["2026-12-21",2,[14,21,44,47],[17,19,43,241]],
["2026-12-21",2,[21,35,37],[10,14,38]],
["2026-12-21",2,[8,27,30,58,144],[10,15,199]],
["2026-12-21",3,[15,27,31,74],[10,12,13,24,32,33,65,333]],
["2026-12-21",3,[16,307,335],[11,17,22,24,26,31,62,76]],
["2026-12-22",2,[10,12,16,30,1221],[13]],
["2026-12-22",2,[12,15,19,39,43,77],[9,42,79]],
["2026-12-22",2,[13,14,24,25,116],[12,15,125,2112]],
["2026-12-22",2,[13,25,26,109,115],[12,35,1912]],
["2026-12-22",2,[14,20,22,2212],[15,34,128]],
["2026-12-22",2,[15,19,25,34,105],[18,22,23,35,42]],
["2026-12-22",2,[15,46],[96,208]],
["2026-12-22",2,[22,23,55,195],[12,25,26,39,40,127]],
["2026-12-22",2,[39,95],[21,37,38,51,88]],
["2026-12-22",2,[9,14,15,20,41],[12,13,16,107,192,812]],
["2026-12-22",2,[9,15,21,24,1012],[19,26,57,1013]],
["2026-12-23",2,[16,23,106],[9,13,246]],
["2026-12-23",2,[18,21],[2012]],
["2026-12-23",2,[23,77],[14,16,86]],
["2026-12-23",2,[8,12,23,59,623],[10,11,14,16,24,410]],
["2026-12-23",2,[8,16,24,89],[10,23]],
["2026-12-23",2,[8,20,78],[9,12,18,69,143,1218]],
["2026-12-23",2,[8,22,107],[9,116]],
["2026-12-23",2,[8,22,86,1911],[9,77,219]],
["2026-12-23",2,[8,86,1811],[77,115]],
["2026-12-23",2,[8,86],[12,13,24,1712]],
["2026-12-23",2,[9,13,17,79,2012],[8,10,14]],
["2026-12-23",2,[9,14,39],[8,13,16,1019]],
["2026-12-23",2,[9,21,113],[8,12]],
["2026-12-23",2,[9,59,69],[8,78]],
["2026-12-23",2,[],[13,25,1218]],
["2026-12-25",2,[12,104,1516],[]],
["2026-12-25",2,[20,77,2011],[22]],
["2026-12-25",2,[23,95],[24,114,247]],
["2026-12-25",2,[27,78],[26]],
["2026-12-25",2,[99,108],[16]],
["2026-12-26",2,[10,13,43,226],[11,19,39,114]],
["2026-12-26",2,[11,13,22],[21,69,723,2112,2612]],
["2026-12-26",2,[11,30,59,213],[19,58,133]],
["2026-12-26",2,[11,610],[107]],
["2026-12-26",2,[12,18,30,34,88],[16,21,614,1980]],
["2026-12-26",2,[12,30,46,88,1222,1912],[21,45,238]],
["2026-12-26",2,[13,115],[47,107,2112]],
["2026-12-26",2,[14],[18,23,2012]],
["2026-12-26",2,[15,109,210],[39,215,1974]],
["2026-12-26",2,[16],[18]],
["2026-12-26",2,[18,20,22,1222],[21,41,1221]],
["2026-12-26",2,[22,23,27,55,117],[14,19,28,43,56,126,2811]],
["2026-12-26",2,[22,25,226,227],[21,24,34,78]],
["2026-12-26",2,[24,104],[11,21,26,1013]],
["2026-12-26",2,[25],[20,24,59]],
["2026-12-26",2,[33,48,69,209,236],[11,21,78]],
["2026-12-26",2,[87],[10]],
["2026-12-26",2,[],[21]],
["2026-12-26",2,[],[9,10,12]],
["2026-12-26",3,[13,15,28,43,125],[24,27,30,31,94,95,134,224]],
["2026-12-26",3,[14,24,25,34,42],[26,28,31,75,85,93]],
["2026-12-26",3,[15,36,55,64,360],[24,29,42,45,84,93,106,293]],
["2026-12-26",3,[18,32,171],[14,16,21,31,126,135]],
["2026-12-26",3,[21,26,57,63],[12,25,28,31,56,66,77,127,261]],
["2026-12-26",3,[23,34,42,66],[20,21,24,26,43,56,75,93]],
["2026-12-26",3,[9,24,27,74],[22,25,26,30,33,63,64]],
["2026-12-27",2,[10,12,21,27,43,47],[13,14,19,215]],
["2026-12-27",2,[10,50,107],[9,39,51]],
["2026-12-27",2,[11,21],[724]],
["2026-12-27",2,[12,21],[9]],
["2026-12-27",2,[12],[13]],
["2026-12-27",2,[13,18,20,59],[11,14,19,21,1219]],
["2026-12-27",2,[13,22],[14,106]],
["2026-12-27",2,[15],[11,78]],
["2026-12-27",2,[16,21,22,28,37,1972],[15,27,33,39,119]],
["2026-12-27",2,[18,28,3101],[12,27,1912]],
["2026-12-27",2,[21,23,51,212],[12,89,2712]],
["2026-12-27",2,[21,27,32,33,43,87],[15,42,56,78]],
["2026-12-27",2,[21],[10,105,123]],
["2026-12-27",2,[28],[16,27,214]],
["2026-12-27",2,[8,10,66],[17,57]],
["2026-12-27",2,[8,46,1912],[44,79]],
["2026-12-27",2,[9,14,21,30,37,225],[17,28,29]],
["2026-12-27",2,[9,24,26],[12,14,25]],
["2026-12-27",2,[],[17]],
["2026-12-27",3,[11,12,16,26,45],[15,23,24,44,78,114,215,224,414,428]],
["2026-12-27",3,[14,18,33,39],[19,21,23,29,46,113,224,250,439]],
["2026-12-27",3,[25,38,41,111,181,215],[35,37,51,112,121,410]],
["2026-12-28",2,[10,142],[9,13,69]],
["2026-12-28",2,[19,45,46],[22,47]],
["2026-12-28",2,[26,27,48,51,115],[22,28,116,124,2212]],
["2026-12-28",2,[37,229],[21,22,30]],
["2026-12-28",2,[67],[1912]],
["2026-12-28",2,[8,11,26],[20,79,1220]],
["2026-12-28",2,[8,21,22,224],[9,19,43,912]],
["2026-12-28",2,[8,9,13],[10,12]],
["2026-12-28",2,[9,11,26],[21,52,1012]],
["2026-12-28",2,[9,15,32,45,152],[13,28,30,31,47,143]],
["2026-12-28",2,[9,28,34,35,119],[36,41,173,215]],
["2026-12-29",2,[10,15,1221],[13,77]],
["2026-12-29",2,[10],[23,96]],
["2026-12-29",2,[11,14,21,30,53],[12,15,51,96,929]],
["2026-12-29",2,[11,16,22,115,216],[10,15,26]],
["2026-12-29",2,[11,16,29,95],[8,10,15,28]],
["2026-12-29",2,[12,14,19,435],[9,11,52]],
["2026-12-29",2,[13,20,125],[1881,2112]],
["2026-12-29",2,[13,23,33,77,227],[12,17,32,43,68,117]],
["2026-12-29",2,[13,23,40,48,1975],[12,17,24,38]],
["2026-12-29",2,[14,15,22,47,113,228],[10,12,13,46,56]],
["2026-12-29",2,[15,154,217],[14,29,216,297]],
["2026-12-29",2,[15,26,77,2014],[14]],
["2026-12-29",2,[15,29,45],[9,13,18,27,37,89,137]],
["2026-12-29",2,[15,99],[10,13,135]],
["2026-12-29",2,[16,22,29],[10,15,23,28,153]],
["2026-12-29",2,[20,23,1222],[15,34,35,89]],
["2026-12-29",2,[9,13,21,23,47],[10,12,15,29,50,123,215]],
["2026-12-29",2,[9,13,24,30,47,2712],[12,23,49,51,105]],
["2026-12-29",2,[9,15,25,26,51,116],[14,27,28,47,125]],
["2026-12-29",2,[97],[]],
["2026-12-29",3,[13,32,47],[11,17,18,21,34,37,43,48,52,57,104,113]],
["2026-12-29",3,[15,65,84,106,864],[10,18,24,25,27,40,46,48,64]],
["2026-12-29",3,[24,34,42,66,315],[23,33,43,76,2018]],
["2026-12-30",2,[10,13,16,33],[35,37]],
["2026-12-30",2,[11,116],[10,12,24,249]],
["2026-12-30",2,[11,14,19,22,46],[13,43]],
["2026-12-30",2,[11,21,29,36,43,44,208],[22,35]],
["2026-12-30",2,[1222],[89]],
["2026-12-30",2,[12],[10,16]],
["2026-12-30",2,[14,25,925],[10]],
["2026-12-30",2,[20],[26]],
["2026-12-30",2,[24,46],[12,21,27,115,126]],
["2026-12-30",2,[9,31,39,40,67],[19,41,212]],
["2026-12-30",2,[],[10,23,2526]],
["2026-12-30",3,[13,44,115,216],[14,16,23,24,34,35,67,324]],
["2026-12-30",3,[14,16,29,31,73],[13,26,58,63,64,77,114,252]],
["2026-12-30",3,[14,19,47,76,105],[18,21,25,34,48,77,86,104,113,145,439]],
["2026-12-30",3,[17,49,226,317],[10,18,25,35,48,235]],
["2026-12-30",3,[28,33,51,74],[30,41,73,352]],
["2026-12-30",3,[29,126],[17,25,38,135,222,225]],
["2026-12-30",3,[9,13,24,234],[14,26,35,87,310]],
["2026-12-31",2,[10,109,126,1267],[14,23,1989]],
["2026-12-31",2,[10,20,79],[13,19,88]],
["2026-12-31",2,[11,14,32,34],[16,24,30,54,2712]],
["2026-12-31",2,[12,15,46,126,211],[45,117,119,215,2018]],
["2026-12-31",2,[13,15,46,47,116],[14,115,125,192]],
["2026-12-31",2,[13,28,217],[16]],
["2026-12-31",2,[14],[15,16]],
["2026-12-31",2,[16,26,28],[25,134]],
["2026-12-31",2,[17,107],[11,29]],
["2026-12-31",2,[22,103,184,230],[10,26,48,118,228]],
["2026-12-31",2,[26,27],[11,45,46,49,212]],
["2026-12-31",2,[27,54,115],[29,47,229]],
["2026-12-31",2,[38,45,46],[36,37,99,118]],
["2026-12-31",2,[8,11,16,27,116,118],[9,10,26]],
["2026-12-31",2,[8,31,35,36,65],[10,30,32,37,63,64]],
["2026-12-31",2,[99],[]],
["2026-12-31",2,[],[12,16,87]],
["2027-01-01",2,[11,15,21,23,33,59],[14,22,31,32,35,58]],
["2027-01-01",2,[11,27,43,54,119,230],[22,23,28,109]],
["2027-01-01",2,[11,39,46],[15,22,613]],
["2027-01-01",2,[12,26],[11,13,25]],
["2027-01-01",2,[13,16,18],[9,98]],
["2027-01-01",2,[15,17,21,32,3012],[11,18,19,30,31,97]],
["2027-01-01",2,[18,31,316],[13,89]],
["2027-01-01",2,[23,31],[11,30]],
["2027-01-01",2,[27,28,53,54,106],[29,51,55]],
["2027-01-01",2,[28,117],[9,14,16,27,99]],
["2027-01-01",2,[9,21,22,144],[15,87]],
["2027-01-01",3,[33,48,60,63,94],[9,18,20,22,30,31,47,54,84,226]]
];
;
/* js/app/patterns.js */
/* ---------- Pattern recognition: every match is read as a set of signs, and signs that came together before are recognised ----------
   A sign is one exact match between a number of a team (its next win, its losses, days since its last win and so on) and a number
   of the match (its name, the opponent's name, the date, the day of the year, the opponent's record). A pattern is one sign or two
   signs together. It counts when it came true in most of its games, not in all of them, so many matches have none. tools/patterns.py reads the same signs from thousands of finished games and writes js/data/patterns.js. */
const PT_NUM = {
  nW: 'win number tonight', sW: 'home or road win number tonight', nL: 'losses, if it wins', xL: 'loss number, if it loses', gp: 'game number of the season',
  dW: 'days since its last win', dL: 'days since its last loss', vW: 'days since it last beat this opponent', vL: 'days since it last lost to this opponent', fG: 'days since its season began'
};
const PT_AIM = { own: 'its own name', opp: "the opponent's name", dom: 'the day of the month', doy: 'the day of the year, or the days left', oW: "the opponent's win number", oL: "the opponent's loss number" };
const PT_VAL = new Map();
function ptNames(t, us) { // full name; American teams also by nickname and city
  const k = t.name + us; if (PT_VAL.has(k)) return PT_VAL.get(k);
  const nick = us ? String(t.aliases || '').split(',')[0].trim() : '', city = nick && t.name.endsWith(nick) ? t.name.slice(0, -nick.length).trim() : '';
  const v = new Set([t.name, nick, city].filter(Boolean).flatMap(n => ['ord', 'red', 'rev', 'rred'].map(c => GE.gem(n, c)))); PT_VAL.set(k, v); return v;
}
const ptDays = (a, b) => a && b ? Math.round((GE.pd(b) - GE.pd(a)) / 864e5) : null;
// the signs of one team: Map of sign -> its number
function ptSigns(g, side) {
  const other = side === 'home' ? 'away' : 'home', me = g[side], op = g[other], us = ['nhl', 'nba', 'nfl', 'mlb'].includes(g.sport), out = new Map();
  const rec = (s, all) => (g.records || []).find(r => r.side === s && (all ? r.split === 'season' : /^(at home|on the road)$/.test(r.split))), n = v => +v || 0;
  const A = rec(side, true), B = rec(side, false), O = rec(other, true), K = {}, T = {}; if (!A || !me?.name || !op?.name || !g.date) return out;
  K.nW = n(A.w) + 1; K.nL = n(A.l); K.xL = n(A.l) + 1; K.gp = n(A.w) + n(A.l) + n(A.d) + n(A.o) + n(A.t) + 1; if (B) K.sW = n(B.w) + 1;
  for (const [k, f] of [['dW', 'lastWin'], ['dL', 'lastLoss'], ['vW', 'lastWinVs'], ['vL', 'lastLossVs'], ['fG', 'firstGame']]) { const d = ptDays(me[f], g.date); if (d > 0) K[k] = d; }
  const [y, m, d] = g.date.split('-').map(Number), doy = ptDays(`${y - 1}-12-31`, g.date), len = ptDays(`${y - 1}-12-31`, `${y}-12-31`);
  T.own = ptNames(me, us); T.opp = ptNames(op, us); T.dom = new Set([d]); T.doy = new Set([doy, len - doy]);
  if (O) { T.oW = new Set([n(O.w), n(O.w) + 1]); T.oL = new Set([n(O.l) + 1]); }
  for (const k in K) for (const t in T) {
    if (K[k] < 5 || (k === 'gp' && (t === 'oW' || t === 'oL')) || (k[0] === 'd' && t === 'dom')) continue;
    if (T[t].has(K[k])) out.set(`${k}.${t}`, K[k]);
  }
  return out;
}
const ptSignText = s => { const [k, t] = s.split('.'); return `${PT_NUM[k]} is ${PT_AIM[t]}`; };

// the patterns of this match that usually came true, each with the team it points to. The same pair seen from both teams counts once
function ptFind(g) {
  const D = typeof PATTERNS === 'object' && PATTERNS[g?.sport], out = []; if (!D || !g.home?.name || !g.away?.name || !g.date) return out;
  const X = { home: ptSigns(g, 'home'), away: ptSigns(g, 'away') }, done = new Set();
  for (const side of ['home', 'away']) {
    const other = side === 'home' ? 'away' : 'home', S = [...X[side].keys(), ...[...X[other].keys()].map(k => '~' + k)].sort((a, b) => a < b ? -1 : 1);
    const put = k => {
      const r = D[k.join(' + ')], signs = k.map(x => [x[0] === '~' ? other : side, x.replace('~', '')]), id = signs.map(x => x.join()).sort().join('|'); if (!r || done.has(id)) return;
      done.add(id); out.push({ to: r[2] > 0 ? side : other, n: r[0], k: r[1], t: signs.map(([s, x]) => ({ who: g[s].name, n: X[s].get(x), t: ptSignText(x) })) });
    };
    S.forEach((a, i) => { if (a[0] !== '~') put([a]); S.slice(i + 1).forEach(b => { if (a[0] !== '~' || b[0] !== '~') put([a, b]); }); });
  }
  return out.sort((a, b) => b.k / b.n - a.k / a.n);
}
// the side most of them point to ('' when they are split)
const ptSide = L => { const d = L.reduce((s, x) => s + (x.to === 'home' ? 1 : -1), 0); return d > 0 ? 'home' : d < 0 ? 'away' : ''; };
// the side that leads the pick. Only for matches after the patterns were learnt: earlier ones taught them, so there they would "predict" what they saw
const ptLead = g => typeof PATTERNS === 'object' && g?.date > PATTERNS.since ? ptSide(ptFind(g)) : '';
// the live record: finished games after the patterns were learnt
let PT_TRIAL = null;
function ptTrial() {
  if (PT_TRIAL) return PT_TRIAL; const res = new Map((typeof TRACK_RESULTS !== 'undefined' ? TRACK_RESULTS : []).map(r => [r.id, r])); let n = 0, k = 0;
  for (const p of PRESETS) { const r = res.get(p.id), g = p.game; if (!r || g.date <= PATTERNS.since || !PATTERNS[g.sport]) continue; const s = ptSide(ptFind(g)); if (s) { n++; k += s === (r.h > r.a ? 'home' : 'away'); } }
  return PT_TRIAL = { n, k };
}
function ptNote(to) {
  const g = S.game, y = GE.playedYesterday(g), o = to === 'home' ? 'away' : 'home';
  if (g.date <= PATTERNS.since) return 'This match helped teach the pattern, so it proves nothing here.';
  return R.long && R.lean !== to ? 'The pick avoids the long shot, whatever the patterns say.' : !to ? 'They are split, so the pick stays with the links.' : R.lean === to ? 'The pick follows the patterns.' : y[to] && !y[o] ? 'The pick stays with the rested team, which comes first.' : R.saved ? 'The pick was saved before patterns counted.' : 'Patterns are off in Settings.';
}
function patternsHTML() {
  const g = S.game, L = ptFind(g); if (!L.length) return ''; const to = ptSide(L), T = ptTrial();
  return `<section class="pt" aria-label="Patterns"><h2>Pattern recognised</h2><p>${to ? `Points to <b style="--c:${OC[to]}">${esc(g[to].name)}</b>` : 'Points both ways'}</p>
    <ul>${L.slice(0, 3).map(x => `<li>${x.t.map(s => `<div><span class="sg-n num">${s.n}</span><b>${esc(s.who)}: ${esc(s.t)}</b></div>`).join('')}<small>Came true in ${x.k} of ${x.n} past games.</small></li>`).join('')}</ul>
    <p>${ptNote(to)}${T.n ? ` Right in ${T.k} of ${T.n} games so far.` : ''}</p></section>`;
}
;
/* js/app/anchors.js */
/* ---------- Team counts (Plot; display only, never changes the pick) ----------
   All-time wins and losses, days without a new win and wins against this opponent, when the number is a famous one,
   a name in the match or the match day. */
const anSeason = (g, side) => (g.records || []).find(r => r.side === side && r.split === 'season' && r.w !== '' && r.w != null);
// counts of a team: each number, the result it needs and what it lands on
function anCounts(g, side) {
  const op = side === 'home' ? 'away' : 'home', me = g[side], ks = storyCiphers(), R0 = (g.records || []).filter(r => r.side === side && (!r.who || r.who === me.name) && r.w !== '' && r.w != null), C = [], num = v => v !== '' && v != null;
  const all = R0.find(r => r.split === 'all-time'), vs = R0.find(r => /^vs .+(all-time|\()/.test(r.split || '')), sea = anSeason(g, side);
  if (all) { C.push([+all.w + 1, `a win is all-time number ${+all.w + 1}`]); if (num(all.l)) C.push([+all.l + 1, `a loss is all-time number ${+all.l + 1}`]); }
  if (vs) C.push([+vs.w + 1, `a win is number ${+vs.w + 1} against ${g[op].name}`]);
  if (sea && num(sea.l)) C.push([+sea.l + 1, `a loss is number ${+sea.l + 1} of the season`]);
  const d = me.lastWin ? Math.round((stD(g.date) - stD(me.lastWin)) / ST_DAY) : 0; if (d >= 12) C.push([d, `${d} days ${all ? `on ${+all.w} all-time wins` : 'without a new win'}`]);
  const day = gmDay(g.date), V = gmVals([...gcTeam(g, side), ...gcTeam(g, op)], ks);
  return C.filter(([n]) => n >= 12).flatMap(([n, t]) => { const h = sgFamous(n) || day.get(n) || (n >= 20 && V.find(v => v.n === n)?.t); return h ? [`${cap1(t)}: ${h}`] : []; });
}
function anchorsHTML() { // Plot, Teams
  const g = S.game, C = ['home', 'away'].map(sd => [sd, anCounts(g, sd).slice(0, 4)]).filter(([, L]) => L.length);
  return C.length ? `<h3 class="pl-h">Team counts</h3><ul class="pl-list">${C.map(([sd, L]) => gmLi('Count', nm(sd), L, 4)).join('')}</ul>` : '';
}
;
/* js/app/signs.js */
/* ---------- Rare signs (Decode and Today; display only, never changes the pick) ----------
   A coach's career counts tonight: his game number, wins and losses, with this team and including playoffs, each as it stands
   after a win or a loss. A count is a sign when it is a repeating number (444), his own birthday, the exact span to a coach's birthday,
   a number of the day, or the exact value of a name in this match. Counts of 100 and up only, and every hit is exact.
   Shown only when it is rare: a repeating number, his birthday, or two of his counts that hit for the same result. It points to a
   team only when two or more counts agree (one count alone picked the winner in 4 of 9 finished games). */
const sgFamous = n => /^(\d)\1\1+$/.test(n) ? `repeating ${String(n)[0]}s` : '';
// every count with the results it holds for: any, win or loss (of his own team)
function sgCounts(p, g) {
  const cg = +p.cg, cw = +p.cw; if (p.cg == null || p.cg === '' || p.cw == null || p.cw === '') return [];
  const K = typeof COACH_COUNTS === 'object' ? COACH_COUNTS[p.name] : null, team = g[p.side].name, x = K && K.t === team ? K : null, out = [], put = (n, when, t) => { if (n >= 100) out.push({ n, when, t }); };
  put(cg + 1, 'any', `${ord(cg + 1)} career game`);
  put(cw + 1, 'win', `career win ${cw + 1}`); put(cw, 'loss', `stays on ${cw} career wins`);
  if (g.sport === 'nba') { const cl = cg - cw; put(cl, 'win', `stays on ${cl} career losses`); put(cl + 1, 'loss', `career loss ${cl + 1}`); } // hockey counts overtime losses apart
  if (x?.pg) { put(cg + 1 + x.pg, 'any', `${ord(cg + 1 + x.pg)} game including playoffs`); put(cw + 1 + x.pw, 'win', `win ${cw + 1 + x.pw} including playoffs`); }
  if (x?.g0) { put(cg + 1 - x.g0, 'any', `${ord(cg + 1 - x.g0)} game with ${team}`); put(cw + 1 - x.w0, 'win', `win ${cw + 1 - x.w0} with ${team}`); put(cw - x.w0, 'loss', `stays on ${cw - x.w0} wins with ${team}`); }
  return out;
}
// exact spans from the match to a birthday, read as numbers: days, weeks and days, months and days
function sgSpans(born, date) {
  const G = stD(date), out = [], at = y => stD(`${y}${born.slice(4)}`), Y = G.getUTCFullYear(), last = at(Y) > G ? at(Y - 1) : at(Y), next = at(Y) > G ? at(Y) : at(Y + 1);
  const months = (a, b) => { let m = (b.getUTCFullYear() - a.getUTCFullYear()) * 12 + b.getUTCMonth() - a.getUTCMonth(), c = new Date(a); c.setUTCMonth(a.getUTCMonth() + m); if (c > b) { m--; c = new Date(a); c.setUTCMonth(a.getUTCMonth() + m); } return [m, Math.round((b - c) / ST_DAY)]; };
  for (const [a, b, w] of [[last, G, 'after'], [G, next, 'before']]) {
    const d = Math.round((b - a) / ST_DAY), wk = Math.floor(d / 7), r = d % 7, [m, md] = months(a, b); if (!d) continue;
    out.push({ n: d, t: `${d} days ${w}` }); if (wk && r) out.push({ n: +`${wk}${r}`, t: `${wk} weeks, ${r} day${r > 1 ? 's' : ''} ${w}` }); if (m && md) out.push({ n: +`${m}${md}`, t: `${m} month${m > 1 ? 's' : ''}, ${md} day${md > 1 ? 's' : ''} ${w}` });
  }
  return out;
}
const SG_MEMO = new Map();
function rareSigns(g) {
  if (!g?.home?.name || !g.date) return [];
  const ks = storyCiphers(), P = (g.people || []).filter(p => p.role === 'coach' && p.name && g[p.side]), key = JSON.stringify([g.date, g.home.name, g.away.name, P, ks]);
  if (SG_MEMO.has(key)) return SG_MEMO.get(key);
  const day = gmDay(g.date), Y = +g.date.slice(0, 4), xm = Math.round((stD(g.date) - stD(`${g.date.slice(5) > '12-25' ? Y : Y - 1}-12-25`)) / ST_DAY), born = P.filter(p => /^\d{4}-\d\d-\d\d$/.test(p.born || ''));
  const spans = born.flatMap(q => sgSpans(q.born, g.date).map(s => ({ n: s.n, t: `${s.t} ${q.name}'s birthday` }))), out = [];
  for (const p of P) {
    const C = sgCounts(p, g), words = [g.home.name, g.away.name, ...P.map(q => q.name)], V = gmVals(words.map(ph => ({ ph })), ks), L = [];
    const [, bm, bd] = (p.born || '').split('-').map(Number);
    for (const c of C) {
      const H = [], f = sgFamous(c.n); let big = false;
      if (f) { H.push(f); big = true; }
      if (bm && (c.n === +`${bm}${bd}` || c.n === +`${bd}${bm}`)) { H.push(`he was born on ${c.n === +`${bm}${bd}` ? `${bm}/${bd}` : `${bd}/${bm}`}`); big = true; }
      if (day.has(c.n)) H.push(day.get(c.n)); if (c.n === xm) H.push(`${xm} days after Christmas`);
      for (const s of spans) if (s.n === c.n) H.push(s.t);
      for (const v of V) if (v.n === c.n) H.push(v.t);
      if (H.length) L.push({ ...c, H: [...new Set(H)], big });
    }
    if (!L.length) continue;
    const w = L.filter(x => x.when === 'win').length, l = L.filter(x => x.when === 'loss').length, any = L.length - w - l, big = L.filter(x => x.big).length;
    if (!big && Math.max(w, l) < 2) continue;
    const other = p.side === 'home' ? 'away' : 'home', to = w > l && w > 1 ? p.side : l > w && l > 1 ? other : null;
    out.push({ p, to, score: big * 3 + Math.max(w, l) * 2 + any, L: L.sort((a, b) => !!b.big - !!a.big || (a.when === 'any' ? 0 : 1) - (b.when === 'any' ? 0 : 1)) });
  }
  out.sort((a, b) => b.score - a.score); SG_MEMO.set(key, out); return out;
}
const sgLine = (x, g, p) => { const me = g[p.side].name, op = g[p.side === 'home' ? 'away' : 'home'].name; return `<li>${x.n != null ? `<span class="sg-n num">${nb(x.n)}</span>` : '<span class="sg-n"></span>'}<div><b>${esc(cap(x.t))}</b><small>${x.H.slice(0, 3).map(h => esc(cap(h))).join('. ')}</small>${x.when === 'any' ? '' : `<em>Only if ${esc(x.when === 'win' ? me : op)} win</em>`}</div></li>`; };
function signsHTML() {
  const g = S.game, X = rareSigns(g); if (!X.length) return '';
  return `<section class="sg" aria-label="Rare signs"><h2>Rare sign${X.length > 1 ? 's' : ''}</h2>${X.map(s => `<div class="sg-one"><h3>${esc(s.p.name)}, ${esc(g[s.p.side].name)} coach</h3><ul>${s.L.map(x => sgLine(x, g, s.p)).join('')}</ul>${s.to ? `<p class="sg-to" style="--c:${OC[s.to]}">Points to <b>${esc(g[s.to].name)}</b></p>` : ''}</div>`).join('')}</section>`;
}
// Today: the games of the day that carry one, strongest first
function signsTodayHTML(list) {
  const L = list.filter(x => x.t > Date.now()).map(x => ({ x, s: rareSigns(x.p.game)[0] })).filter(o => o.s).sort((a, b) => b.s.score - a.s.score).slice(0, 3); if (!L.length) return '';
  return `<section class="sg-day"><h2 class="td-h">Rare signs</h2><div class="sg-list">${L.map(({ x, s }) => { const g = x.p.game, t = s.L[0]; return `<button type="button" class="sg-row" data-today="${esc(x.p.id)}"><span class="sg-n num">${t.n}</span><span><b>${esc(g.home.name)} vs ${esc(g.away.name)}</b><small>${esc(s.p.name)}: ${esc(t.t)}. ${esc(cap(t.H[0]))}.${s.to ? ` Points to ${esc(g[s.to].name)}.` : ''}</small></span></button>`; }).join('')}</div></section>`;
}
;
/* js/app/polish.js */
/* ---------- polish: hero entrance, no doubled title, background depth ---------- */
// The match hero comes in piece by piece, pausing after the headline. Only once per match, not on every re-render.
let heroKey = '', heroT0 = 0;
function heroIn(root) {
  const g = S.game, k = `${g.date}|${nm('home')}|${nm('away')}`, now = performance.now();
  if (k !== heroKey) { heroKey = k; heroT0 = now; }
  const gone = now - heroT0; // a re-render mid-entrance picks up where it was instead of starting over
  if (gone > 1500 || motionOff()) return;
  const seq = [['.h-date', 0], ['h1', 70], ['.dx-past', 760], ['.dx-stats', 840]];
  for (const [sel, t, step = 0] of seq) root.querySelectorAll('.hero2 ' + sel).forEach((el, i) => {
    el.style.setProperty('--hd', Math.round(t + i * step - gone) + 'ms'); el.classList.add('hin');
  });
}

// The bar under the header repeats the match title. Hide it while the hero's own headline is on screen.
let headIO = null;
function watchHeadline() {
  const ctx = $('ctx'), h = document.querySelector('.hero2 h1'); headIO?.disconnect();
  if (!ctx) return; if (!h || !('IntersectionObserver' in window)) { ctx.classList.remove('dup'); return; }
  headIO = new IntersectionObserver(([e]) => ctx.classList.toggle('dup', e.isIntersecting), { rootMargin: '-120px 0px 0px 0px' });
  headIO.observe(h);
}
;
/* js/app/strong.js */
/* ---------- Strong winner (NHL and football): a plain reading next to the decode, with no gematria in it ----------
   tools/strong.py rates every team from final scores (team strength, goal difference, record, who played yesterday,
   home ice) and saves the home team's share of each prepared match before the start (js/data/strong.js). A winner is
   named only from 65%. It never touches the decode, its shares, its picks or its record.
   Football works the same way from tools/strong_football.py (js/data/strong-football.js: home, draw and away shares). */
const SW_SURE = 0.65, SW_TEST = { k: 347, n: 495 }; // 2023-24 to 2025-26, each season tested with weights learned from the other two
const SWF_TEST = { k: 1355, n: 1863 }; // football, six leagues, 2021-22 to 2025-26, each season tested with weights learned from the other four
function swRead(id) {
  const f = typeof SWF_DATA === 'object' ? SWF_DATA.games[id] : null;
  if (f) { const share = Math.max(...f.p); return { top: ['home', 'draw', 'away'][f.p.indexOf(share)], share, sure: share >= SW_SURE, saved: !!f.at }; }
  const x = typeof SW_DATA === 'object' ? SW_DATA.games[id] : null; if (!x) return null;
  const top = x.p >= 0.5 ? 'home' : 'away', share = Math.max(x.p, 1 - x.p);
  return { top, share, sure: share >= SW_SURE, saved: !!x.at };
}
// NHL teams that played the day before are marked by their name
const tiredMark = (g, side) => GE.playedYesterday(g)[side] ? '<small class="tired">Played yesterday</small>' : '';
// a card shows it only when there is one
function swCardHTML(x, pk) {
  const r = swRead(x.p.id), g = x.p.game; if (!r?.sure) return '';
  return `<div class="td-sr td-sw"><span class="td-k">Strong winner</span><b>${esc(g[r.top]?.name || g[r.top])}</b><span class="td-pc">${Math.round(r.share * 100)}%</span></div>`;
}
function swDecodeHTML(R, g) {
  if (g.sport !== 'nhl' && !isFootball(g.sport)) return '';
  const p = PRESETS.find(p => p.game?.date === g.date && p.game.home?.name === g.home?.name && p.game.away?.name === g.away?.name), r = p && swRead(p.id); if (!r?.sure) return '';
  const name = esc(g[r.top].name), pct = Math.floor(r.share * 100 + (r.sure ? 0.5 : 0));
  return `<div class="h-stat sr-stat"><dt>Strong winner</dt><dd>${name} <span class="num">${pct}%</span></dd></div>`;
}
// its own track record: picks saved before the start, then the season so far and the test seasons
function swRecordHTML(sport) {
  const all = !sport || sport === 'all', out = [];
  if ((all || sport === 'nhl') && typeof SW_DATA === 'object') out.push(swTable('NHL', SW_DATA, SW_TEST, '22 Dec 2026', 'Seasons 2023-24 to 2025-26'));
  if ((all || isFootball(sport)) && typeof SWF_DATA === 'object') out.push(swTable('football', SWF_DATA, SWF_TEST, '24 Dec 2026', 'Seasons 2021-22 to 2025-26'));
  return out.join('');
}
function swTable(name, data, test, from, seasons) {
  const res = new Map((typeof TRACK_RESULTS !== 'undefined' ? TRACK_RESULTS : []).map(r => [r.id, r])); let n = 0, k = 0;
  for (const id of Object.keys(data.games)) {
    const r = swRead(id); if (!r.sure || !r.saved) continue;
    let t = res.get(id); const L = typeof LIVE === 'object' && LIVE[id]; if (!t && L?.state === 'post') t = { h: L.hs, a: L.as };
    if (!t || (name === 'NHL' && t.h === t.a)) continue; n++; if ((t.h > t.a ? 'home' : t.a > t.h ? 'away' : 'draw') === r.top) k++;
  }
  const s = data.season, row = (l, k, n) => `<tr><td>${l}</td><td class="num"><b>${n ? `${k} of ${n}` : 'None yet'}</b></td><td class="num">${n ? Math.round(k / n * 100) + '%' : ''}</td></tr>`;
  return `<details class="more"><summary>Strong winner, ${name}</summary><div class="more-in">
    <div class="scroll"><table class="my-t"><thead><tr><th>Picks at 65% or more</th><th>Right</th><th></th></tr></thead><tbody>
      ${row(`Saved before the start, from ${from}`, k, n)}${row(name === 'NHL' ? 'This season, every NHL game' : 'This season, all six leagues', s.k, s.n)}${row(seasons, test.k, test.n)}</tbody></table></div></div></details>`;
}
// the official picks counted apart for each set of rules (js/data/rules.js), so a rule change never hides in one total
function rulesRecordHTML(sport) {
  if (typeof RULES !== 'object' || typeof OFFICIAL !== 'object') return '';
  const by = new Map(); for (const r of TRACK_RESULTS) {
    const o = OFFICIAL[r.id], p = o?.proj && PRESETS.find(p => p.id === r.id); if (!p || (sport && sport !== 'all' && sectionOf(p.game.sport) !== sport)) continue;
    const v = o.v || 0, x = by.get(v) || by.set(v, [0, 0]).get(v), won = r.h > r.a ? 'home' : r.a > r.h ? 'away' : 'draw'; x[1]++; x[0] += pickTop(o, 10) === won;
  }
  const rows = [...new Set([RULES.v, ...by.keys()])].sort((a, b) => b - a).map(v => { const [k, n] = by.get(v) || [0, 0], w = RULES.log.find(x => x.v === v);
    return `<tr><td>${v ? `Version ${v}${w ? `, from ${new Date(w.date + 'T12:00').toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' })}` : ''}` : 'Before versions, rules changed often'}</td><td class="num"><b>${n ? `${k} of ${n}` : 'None yet'}</b></td><td class="num">${n ? Math.round(k / n * 100) + '%' : ''}</td></tr>`; });
  return `<details class="more"><summary>Official picks by rules version</summary><div class="more-in"><div class="scroll"><table class="my-t"><thead><tr><th>Rules</th><th>Top pick right</th><th></th></tr></thead><tbody>${rows.join('')}</tbody></table></div></div></details>`;
}
;
/* js/app/today.js */
/* ---------- Today's games and their picks (the page itself is js/app/desk.js). Picks come from OFFICIAL (frozen with the
   default settings) or your own settings (mypicks.js). ---------- */
function todayKick(p) {
  const F = typeof OFFICIAL === 'object' && OFFICIAL[p.id]; if (F?.kick) return Date.parse(F.kick);
  const g = p.game || {}, m = /^(\d{1,2}):(\d{2})$/.exec(g.time || ''); if (!g.date) return NaN;
  return Date.UTC(+g.date.slice(0, 4), +g.date.slice(5, 7) - 1, +g.date.slice(8, 10), (m ? +m[1] : 12) - (+g.tz || 0), m ? +m[2] : 0);
}
const todayTime = t => new Date(t).toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' });
const todayDay = t => { const d = new Date(t), n = new Date(), dd = Math.round((new Date(d.toDateString()) - new Date(n.toDateString())) / 864e5);
  return dd === 0 ? 'Today' : dd === 1 ? 'Tomorrow' : dd === -1 ? 'Yesterday' : d.toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short' }); };
function todayGames() {
  const now = Date.now();
  const all = allPresets().filter(p => !p.game?.custom?.league && (SECTIONS[p.game?.sport || 'epl'] || isFootball(p.game?.sport))).map(p => ({ p, t: todayKick(p), F: typeof OFFICIAL === 'object' ? OFFICIAL[p.id] : null })).filter(x => !isNaN(x.t));
  // games from 3 h ago (still being played) up to the end of the next 36 h; if none, the next day that has games
  let list = all.filter(x => x.t > now - 4 * 3600e3 && x.t < now + 36 * 3600e3); // from 4 h ago, so a finished game stays a while with its final score
  if (!list.length) { const next = all.filter(x => x.t > now).sort((a, b) => a.t - b.t)[0]; if (next) list = all.filter(x => new Date(x.t).toDateString() === new Date(next.t).toDateString()); }
  return { list: list.sort((a, b) => a.t - b.t), all };
}
function todayPick(x) { // your settings' pick (mypicks.js) when there is one, else the official one
  const O = x.F?.proj ? x.F : null, M = typeof MY === 'object' && MY[x.p.id]?.proj && !(O && MY[x.p.id].late) ? MY[x.p.id] : null, F = M || O; if (!F) return null;
  const top = pickTop(F, M ? S.set.drawGap ?? 10 : 10), otop = O && pickTop(O, 10);
  return { top, label: F.labels[top].replace(/ win$/, ''), share: F.proj[top], lean: F.lean, score: F.scorePick, scorer: F.scorer, F, mine: !!M,
    offLabel: M && O && otop !== top ? O.labels[otop].replace(/ win$/, '') : '' };
}
function todayLogo(sp, n, cls) { const u = teamLogo(sp, n); return u ? `<img class="${cls}" src="${u}" alt="" decoding="async" onerror="this.remove()">` : `<span class="${cls} td-mono">${esc((n || '?').slice(0, 1))}</span>`; }
;
/* js/app/desk.js */
/* ---------- Today, the game desk: every game of the coming day in one strip, the chosen game below it.
   The chosen game is decoded in the background and kept apart from the loaded match (S.game), so opening Today never
   replaces a match you are working on. Tapping a game in the strip loads it (setup.js pkLoad) and comes back here. ---------- */
const DK = { id: null, g: null, X: null, sig: '', gen: 0, lg: 'all', q: '' };
const dkPreset = id => allPresets().find(p => p.id === id) || null;
const presetOf = g => g && allPresets().find(p => p.game?.date === g.date && p.game.home?.name === g.home?.name && p.game.away?.name === g.away?.name) || null;
// a match's start in your own time; the match date is added when your clock is already on another day
function kickLabel(g) {
  const p = presetOf(g), t = p ? todayKick(p) : NaN; if (isNaN(t)) return [R?.dateLabel || g.date, g.time].filter(Boolean).join(', ');
  const d = new Date(t), iso = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  return `${todayDay(t)}, ${todayTime(t)}${iso !== g.date ? ` (match date ${new Date(g.date + 'T12:00').toLocaleDateString('en-GB', { day: 'numeric', month: 'short' })})` : ''}`;
}
// one colour rule on every match page: gold is the pick; a pass has a leader in plain ink; the other results are slate
function pickInk(X) {
  const st = document.documentElement.style, top = X?.outs && (X.lean || X.ranked[0]); let i = 0;
  for (const o of ['home', 'away', 'draw']) top ? st.setProperty('--' + o, `var(--${o === top ? (X.lean ? 'pick' : 'lead') : i++ ? 'side-2' : 'side-1'})`) : st.removeProperty('--' + o);
}
// the page helpers read S.game and R, so they are pointed at the desk's game while its panel is drawn
function dkWith(f) { const g = S.game, r = R; S.game = DK.g; R = DK.X; try { return f(); } finally { S.game = g; R = r; } }

function dkSelect(id) { DK.id = id; DK.g = DK.X = null; DK.sig = ''; try { history.replaceState(null, '', '#today/' + id); } catch (e) {} }
function dkTake(id, g, X) { DK.id = id; DK.g = g; DK.X = X; DK.sig = mySig(); DK.gen++; } // the loaded match's decode, straight from pkLoad
function dkDecode() {
  const p = dkPreset(DK.id), sig = mySig(); if (!p || (DK.X && DK.sig === sig) || DK.busy === DK.id + sig) return;
  const own = presetOf(S.game); if (own?.id === DK.id && R?.outs && !dirty) return dkTake(DK.id, S.game, R);
  const n = ++DK.gen, { g, st } = myPrep(p); DK.busy = DK.id + sig;
  analyzeAsync(g, st).then(X => { DK.busy = ''; if (n !== DK.gen) return dkDecode(); DK.g = g; DK.X = lockR(X, g); DK.sig = sig; dkPaint(); }, () => { DK.busy = ''; });
}
// hand the desk's game to the match pages without decoding it again
function dkOpenMatch(hash) {
  if (!DK.X) return; if (S.game !== DK.g) { S.game = DK.g; R = DK.X; whyTab = null; setOpen = null; applyTheme(); persist(); }
  location.hash = hash;
}

/* ---- the strip ---- */
function dkResult(x) { // the score of a started game: live from ESPN, else the saved result
  const L = LIVE[x.p.id]; if (L && L.state !== 'pre') return { hs: L.hs, as: L.as, fin: L.state === 'post', txt: L.detail || (L.state === 'post' ? 'Final' : 'Live') };
  const r = (typeof TRACK_RESULTS !== 'undefined' ? TRACK_RESULTS : []).find(q => q.id === x.p.id); return r ? { hs: r.h, as: r.a, fin: true, txt: 'Final' } : null;
}
const dkWon = (r, F) => { const w = r.hs > r.as ? 'home' : r.as > r.hs ? 'away' : 'draw'; return w === 'draw' && !F.outs.includes('draw') ? null : w; };
function dkGame(x) {
  const g = x.p.game, sp = g.sport || 'epl', pk = todayPick(x), r = dkResult(x), on = x.p.id === DK.id, pass = pk && mixedOf(pk.F);
  const row = (t, s) => `<span class="dk-t">${todayLogo(sp, t, 'dk-lg')}<span>${esc(t)}</span>${r ? `<b class="num">${s}</b>` : ''}</span>`;
  const won = r?.fin && pk ? dkWon(r, pk.F) : null, when = r ? r.txt : x.t <= Date.now() ? 'Started' : `${todayDay(x.t) === 'Today' ? '' : todayDay(x.t) + ' '}${todayTime(x.t)}`;
  const say = !pk ? '' : won && !pass ? (won === pk.top ? '<b class="ok">Right</b>' : '<b class="no">Missed</b>') : pass ? 'Pass' : `<b>${Math.round(pk.share * 100)}%</b>`;
  return `<button type="button" class="dk-g" data-today="${esc(x.p.id)}" aria-pressed="${on}">${row(g.home?.name || g.home, r?.hs)}${row(g.away?.name || g.away, r?.as)}
    <span class="dk-f"><span class="${r && !r.fin ? 'dk-on' : ''}">${esc(when)}</span><span>${say}</span></span></button>`;
}
function dkStrip(list) {
  const el = $('dkStrip'); if (!el) return; const sps = [...new Set(list.map(x => x.p.game.sport || 'epl'))]; if (!sps.includes(DK.lg)) DK.lg = 'all';
  const left = el.scrollLeft, had = el.childElementCount, L = DK.lg === 'all' ? list : list.filter(x => (x.p.game.sport || 'epl') === DK.lg);
  $('dkLg').innerHTML = sps.length > 1 ? [['all', 'All'], ...sps.map(s => [s, SPORTS[s]?.label || s])].map(([k, l]) => `<button type="button" data-dk-lg="${k}" aria-pressed="${k === DK.lg}">${esc(l)}</button>`).join('') : '';
  el.innerHTML = L.length ? L.map(dkGame).join('') : '<p class="muted">No games in the next day and a half.</p>';
  if (had) el.scrollLeft = left; else { const on = el.querySelector('[aria-pressed=true]'); if (on) el.scrollLeft = on.offsetLeft - (el.clientWidth - on.offsetWidth) / 2; }
}

/* ---- the chosen game ---- */
const dkNum = m => `<li><span class="num">${nb(m.e.n)}</span><div>${esc(m.e.t)}${mHits(m)[0] ? `<small>${dxHit(mHits(m)[0])}</small>` : ''}</div></li>`;
const dkLinks = (o, n) => { const seen = new Set(); return mShow(DK.X.outcomes[o].matches || []).filter(m => mPts(m) > 0 && !seen.has(m.e.t) && seen.add(m.e.t)).slice(0, n).map(dkNum).join(''); };
function dkMain() {
  const el = $('dkMain'), p = dkPreset(DK.id); if (!el) return; if (!p) { el.innerHTML = ''; return; }
  const g = p.game, sp = g.sport || 'epl', x = { p, t: todayKick(p), F: typeof OFFICIAL === 'object' ? OFFICIAL[p.id] : null }, X = DK.X, pk = todayPick(x), r = dkResult(x);
  const outs = X?.outs || pk?.F.outs || ['home', 'away'], proj = o => X ? X.outcomes[o].proj : pk?.F.proj[o], top = X ? X.lean || X.ranked[0] : pk?.top, lean = X ? X.lean : pk && !mixedOf(pk.F) ? pk.top : null;
  pickInk(X || (pk && { outs, lean, ranked: [top] }));
  const pct = o => proj(o) == null ? '' : `<b class="num" style="color:var(--${o})">${pc(proj(o))}</b>`;
  const tm = sd => `<div class="dk-tm">${todayLogo(sp, g[sd].name, 'dk-logo')}<div><span>${teamA(g[sd].name, sp)}${tiredMark(g, sd)}</span>${pct(sd)}</div></div>`;
  const mid = r ? `<span>${esc(r.txt)}</span><b class="num">${r.hs}–${r.as}</b>` : `<span>${todayDay(x.t)}</span><b class="num">${todayTime(x.t)}</b>`;
  const order = ['home', 'draw', 'away'].filter(o => outs.includes(o)), name = o => o === 'draw' ? 'Draw' : g[o].name;
  const bar = proj('home') == null ? '' : `<div class="dk-bar" role="img" aria-label="${esc(order.map(o => `${name(o)} ${pc(proj(o))}`).join(', '))}">${order.map(o => `<i style="flex:${proj(o)};background:var(--${o})"></i>`).join('')}</div>${outs.includes('draw') ? `<p class="dk-draw">Draw ${pc(proj('draw'))}</p>` : ''}`;
  const won = r?.fin && pk ? dkWon(r, pk.F) : null, over = won && lean ? (won === lean ? '<span class="ok">Right</span>' : '<span class="no">Missed</span>') : '';
  const head = !top ? '' : lean ? `Pick: ${esc(name(lean))} ${over}` : 'Pass';
  const why = [lean && outs.includes('draw') && lean !== 'draw' && proj('draw') > proj(lean) ? `Close call: the draw has ${pc(proj('draw'))}, but needs a 10-point lead to be the pick.` : X?.moved ? `${cap(X.doubts[0])}.` : X?.doubts?.length && (lean ? `Close call: ${X.doubts[0]}.` : cap(X.doubts.join(', ')) + '.'),
    lean && isFootball(sp) && 'Football picks are on trial: they have not beaten guessing yet.'].filter(Boolean).join(' ');
  const main = `<div class="dk-vs">${tm('home')}<div class="dk-mid">${mid}</div>${tm('away')}</div>${bar}${lineHTML(DK.id, g)}<div class="dk-pick"><h2>${head}</h2>${why ? `<p>${esc(why)}</p>` : ''}</div>`;
  if (!X) { el.innerHTML = `<section class="dk-p">${main}<div class="skel" aria-label="Decoding"><i></i><i></i><i></i></div></section><aside class="dk-p"><div class="skel" aria-hidden="true"><i></i><i></i><i></i></div></aside>`; return; }
  el.innerHTML = dkWith(() => {
    const c = cfg(), s = X.scorerPick, opp = X.ranked.find(o => o !== top), past = X.moved ? null : dxPastStat(X), sw = isFootball(sp) || sp === 'nhl' ? swRead(p.id) : null, mn = moneyOn(top);
    const kv = [X.scorePick && ['Predicted score', esc(X.scorePick.label)], past?.top.n && ['Similar games won', `${pc(past.top.k / past.top.n)} of ${past.top.n.toLocaleString()}`], mn != null && [`Money on ${esc(name(top))}`, mn + '%'],
      sw?.sure && ['Strong winner', `${esc(name(sw.top))}, ${Math.round(sw.share * 100)}%`]].filter(Boolean);
    const L = dkLinks(top, 4), A = opp && dkLinks(opp, 2);
    const side = sd => { const ps = (X.scorers || []).filter(q => q.side === sd).sort((a, b) => b.pct - a.pct).slice(0, 5); return ps.length ? `<div><h2>${esc(g[sd].name)} scorers</h2>${ps.map(q => `<button type="button" class="dk-pl" data-dk-pl="${esc(q.name)}" style="--c:${s === q ? 'var(--pick)' : 'var(--side-1)'}"><span class="num">${esc((DK.g.people || []).find(z => z.name === q.name)?.jersey ?? '')}</span><span>${esc(q.name)}</span><i><u style="width:${Math.round(q.pct * 100)}%"></u></i><span class="num">${Math.round(q.pct * 100)}</span></button>`).join('')}</div>` : ''; };
    const H = side('home'), W = side('away');
    return `<section class="dk-p">${main}${L ? `<h3>Why ${esc(name(top))}${lean ? '' : ' leads'}</h3><ul class="dk-l">${L}</ul><button type="button" class="link" data-dk-go="why">All links</button>` : ''}</section>
      <aside class="dk-p">${c.stat ? `<h3>${sp === 'nba' ? 'Top scorer' : 'Likely scorer'}</h3>${s ? `<button type="button" class="dk-sc" data-dk-pl="${esc(s.name)}">${esc(s.name)}</button><p>${esc(g[s.side]?.name || '')}</p>` : '<p>No clear pick</p>'}` : ''}
        ${kv.length ? `<dl>${kv.map(([k, v]) => `<div><dt>${k}</dt><dd class="num">${v}</dd></div>`).join('')}</dl>` : ''}
        ${A ? `<h3>For ${esc(name(opp))}</h3><ul class="dk-l">${A}</ul>` : ''}
        <button type="button" class="pri dk-cta" data-dk-go="story">Read the full story</button>${XC.on ? '<button type="button" class="dk-cta" data-dk-go="card">X card</button>' : ''}</aside>
      ${H || W ? `<section class="dk-p dk-w">${H}${W}</section>` : ''}`;
  });
}

function renderToday() {
  const el = $('todayBody'); if (!el) return; const { list, all } = todayGames(), now = Date.now();
  if (!$('dkStrip')) el.innerHTML = `<header class="dk-hd"><h1 id="dkDay"></h1><div class="dk-find"><input id="dkQ" type="search" placeholder="Search a team, player or number" aria-label="Search a team, player or number" autocomplete="off"><div id="dkRes" hidden></div></div><a class="btn" href="#setup">Add a match</a></header>
    <div class="dk-lgs" id="dkLg" role="group" aria-label="League"></div><div class="dk-strip" id="dkStrip"></div><div class="dk-main" id="dkMain"></div>
    <details class="more dk-more" id="dkMore"><summary>Today's numbers</summary><div class="more-in" id="dkMoreIn"></div></details>`;
  $('dkDay').textContent = new Date().toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long' });
  const want = decodeURIComponent(location.hash.split('/')[1] || ''), own = presetOf(S.game)?.id;
  if (view === 'today' && want && want !== DK.id && dkPreset(want)) dkSelect(want);
  if (!DK.id || !(list.some(x => x.p.id === DK.id) || dkPreset(DK.id))) { const d = list.find(x => x.p.id === own && x.t > now - 4 * 3600e3) || list.find(x => x.t > now) || list[0] || all[0]; DK.id = d ? d.p.id : null; }
  dkStrip(list); dkMain();
  if ($('dkMore').open) dkMoreFill();
  if (view !== 'today') return;
  dkDecode(); if (DK.X) dkMain();
  liveTick(); myRefresh(list, () => { if (view === 'today') { dkStrip(todayGames().list); if (!DK.X) dkMain(); } });
}
function dkPaint() { if (view === 'today') { dkStrip(todayGames().list); dkMain(); } }
function dkMoreFill() { const { list } = todayGames(); $('dkMoreIn').innerHTML = npHTML() + signsTodayHTML(list) + gmDayHTML(list) || '<p class="muted">Nothing special today.</p>'; npFill(); }

/* ---- search: teams and players of the prepared games, or a number in the chosen game ---- */
function dkFind() {
  const box = $('dkRes'), q = liveFold(DK.q), n = nfNum(DK.q); if (!q && n == null) { box.hidden = true; return; }
  const out = [], now = Date.now(), all = todayGames().all.slice().sort((a, b) => Math.abs(a.t - now) - Math.abs(b.t - now));
  if (n != null && DK.X) out.push(`<button type="button" data-dk-n="${esc(DK.q)}">Find ${n} in this match</button><button type="button" data-num="${n}">Everything about ${n}</button>`);
  else if (q.length > 1) for (const x of all) {
    const g = x.p.game, t = [g.home?.name, g.away?.name].some(s => liveFold(s).includes(q)), who = !t && (g.people || []).find(z => z.name && liveFold(z.name).includes(q)); if (!t && !who) continue;
    out.push(`<button type="button" data-today="${esc(x.p.id)}">${who ? `${esc(who.name)}: ` : ''}${esc(g.home.name)} vs ${esc(g.away.name)}<small>${todayDay(x.t)}</small></button>`); if (out.length > 7) break;
  }
  box.innerHTML = out.join('') || '<p>No team or player found.</p>'; box.hidden = false;
}
document.addEventListener('input', e => { if (e.target.id === 'dkQ') { DK.q = e.target.value.trim(); dkFind(); } });
document.addEventListener('keydown', e => { if (e.target.id !== 'dkQ') return; if (e.key === 'Enter') $('dkRes').querySelector('button')?.click(); if (e.key === 'Escape') $('dkRes').hidden = true; });
document.addEventListener('toggle', e => { if (e.target.id === 'dkMore' && e.target.open) dkMoreFill(); }, true);
document.addEventListener('click', e => {
  const t = e.target, box = $('dkRes'); if (box && !t.closest('.dk-find')) box.hidden = true;
  const lg = t.closest('[data-dk-lg]'); if (lg) { DK.lg = lg.dataset.dkLg; $('dkStrip').scrollLeft = 0; return dkStrip(todayGames().list); }
  const go = t.closest('[data-dk-go]'); if (go) { const w = go.dataset.dkGo; if (w === 'card') return DK.X && xcOpen(DK.g, DK.X); vDrawn.prediction = null; dkOpenMatch('decode'); return setTimeout(() => ptGo(w), 60); }
  const n = t.closest('[data-dk-n]'); if (n) { nfQ = n.dataset.dkN; vDrawn.prediction = null; box.hidden = true; dkOpenMatch('decode'); return setTimeout(() => $('nfIn')?.scrollIntoView({ block: 'center' }), 60); }
  const pl = t.closest('[data-dk-pl]'); if (pl) { dkOpenMatch('players'); return setTimeout(() => openPlayer(pl.dataset.dkPl), 60); }
  const c = t.closest('[data-today]'); if (!c) return; if (box) box.hidden = true;
  if (c.dataset.today === DK.id && view === 'today') return; // already on the desk
  pkLoad(c.dataset.today);
});
;
/* js/app/mypicks.js */
/* ---------- Your-settings picks: Today decodes each game with the settings you use (not the official ones),
   keeps the latest decode of every game until kickoff, then never changes it. Those frozen picks are scored
   against the results, so you can see how your settings do next to the official decode. Stored in this browser. ---------- */
const MY_KEY = 'gp-my-picks';
let MY = (() => { try { return JSON.parse(localStorage.getItem(MY_KEY) || '{}'); } catch (e) { return {}; } })();
const mySave = () => { try { localStorage.setItem(MY_KEY, JSON.stringify(MY)); } catch (e) {} };
function mySig() { // a short fingerprint of your settings and of the site's engine and match data: a change in either
  // means games still to play are decoded again (games already started keep the pick frozen before kickoff)
  const s = {}; for (const [k, v] of Object.entries(S.set || {})) if (!/^seeded/.test(k)) s[k] = v;
  const ver = [...document.querySelectorAll('script[src*="js/build/"]')].map(x => (x.getAttribute('src') || '').split('?v=')[1] || '').join('.');
  const t = JSON.stringify(s) + ver; let h = 0; for (let i = 0; i < t.length; i++) h = (h * 31 + t.charCodeAt(i)) | 0; return (h >>> 0).toString(36);
}
function myPrep(p) { // the match and your engine settings for it (cfg() reads the match's sport, so S.game is swapped briefly)
  const g = loadGame(clone(p.game)), keep = S.game; let st;
  S.game = g; try { st = engineSettings(); } finally { S.game = keep; }
  return { g, st };
}
function myShape(X, st, exact) {
  if (!X || X.error || !X.outs) return null;
  const f = k => Object.fromEntries(X.outs.map(o => [o, k(X.outcomes[o])]));
  return { outs: X.outs, labels: f(x => x.label), proj: f(x => exact ? x.proj : +x.proj.toFixed(3)), gap: st.drawGap ?? 10, z: f(x => +x.z.toFixed(2)), lean: X.lean || null, pass: !!X.pass, scorer: X.scorerPick?.name || null, scorePick: X.scorePick?.label || null };
}
function myDecode(p) { const { g, st } = myPrep(p); return myShape(GE.analyze(g, st), st); }
// decoded in the background worker (analyzing.js), so the page never stalls; falls back to the page itself
function myDecodeAsync(p, exact) { const { g, st } = myPrep(p); return (typeof analyzeAsync === 'function' ? analyzeAsync(g, st, true) : Promise.resolve().then(() => GE.analyze(g, st))).then(X => myShape(X, st, exact)); }
// decodes Today's games that haven't started and whose stored pick is missing or from other settings. A settings change
// starts a new run at once (the old one stops); the cards are redrawn as games finish
let myBusy = null, myGen = 0;
function myRefresh(list, done, prog) {
  const sig = mySig(), now = Date.now(); if (myBusy === sig) return;
  // games to play: (re)decode when missing or made with other settings. Games already started: never touch a pick frozen
  // before kickoff; one that started before Today could decode it gets a late pick, shown but not counted in your record
  const todo = list.filter(x => { const e = MY[x.p.id]; return x.t > now ? (!e || e.sig !== sig) : (!e || (e.late && e.sig !== sig)); });
  const gen = ++myGen; myBusy = null; if (!todo.length) { prog && prog(0, 0); return; }
  myBusy = sig; const total = todo.length; let n = 0, last = Date.now();
  const step = () => {
    if (gen !== myGen) return;
    const x = todo.shift();
    if (!x) { myBusy = null; mySave(); prog && prog(total, total); done && done(); return; }
    myDecodeAsync(x.p).then(d => { if (gen !== myGen) return; if (d) MY[x.p.id] = { ...d, sig, late: x.t <= Date.now(), at: new Date().toISOString(), kick: new Date(x.t).toISOString(), sport: x.p.game.sport || 'epl', title: `${x.p.game.home?.name || x.p.game.home} vs ${x.p.game.away?.name || x.p.game.away}` }; },
      () => {}).then(() => { if (gen !== myGen) return; n++; prog && prog(n, total);
      if (todo.length && Date.now() - last > 700) { last = Date.now(); mySave(); done && done(); } step(); });
  };
  step();
}
// a settings change: recalculate your picks now, wherever you are, and redraw the page's cards
let myKickT = 0;
function myKick() {
  clearTimeout(myKickT);
  myKickT = setTimeout(() => {
    if (typeof todayGames !== 'function') return;
    const redraw = () => { if (view === 'today') renderToday(); else if (view === 'live' && typeof renderLive === 'function') renderLive(); };
    myRefresh(todayGames().list, redraw, (n, t) => {
      const el = document.getElementById('myProg') || Object.assign(document.createElement('div'), { id: 'myProg', className: 'myprog' });
      if (!el.isConnected) document.body.appendChild(el);
      if (!t || n >= t) { el.textContent = t ? `Your picks updated · ${t} games` : 'Your picks are up to date'; el.classList.add('on', 'done'); clearTimeout(el._t); el._t = setTimeout(() => el.classList.remove('on'), 1800); }
      else { el.textContent = `Recalculating your picks · ${n} of ${t}`; el.classList.add('on'); el.classList.remove('done'); clearTimeout(el._t); }
    });
    if (view === 'setup' && typeof renderSetup === 'function') renderSetup();
  }, 350);
}
const myTop = e => pickTop(e, S.set.drawGap ?? 10); // your picks: your draw gap (older entries carry none)
// your frozen picks with a final result: from the Track results file, or from a live final on Today
function myScored() {
  const fold = x => String(x).normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim();
  const res = new Map((typeof TRACK_RESULTS !== 'undefined' ? TRACK_RESULTS : []).map(r => [r.id, r]));
  const out = [];
  for (const [id, e] of Object.entries(MY)) {
    let r = res.get(id); const L = typeof LIVE === 'object' && LIVE[id];
    if (!r && L?.state === 'post') r = { h: L.hs, a: L.as, scorers: null };
    if (!r || e.late || Date.parse(e.kick) > Date.now()) continue;
    let result = r.h > r.a ? 'home' : r.a > r.h ? 'away' : 'draw'; if (!e.outs.includes(result)) result = r.h > r.a ? 'home' : 'away';
    const F = typeof OFFICIAL === 'object' ? OFFICIAL[id] : null;
    out.push({ id, e, result, score: `${r.h}-${r.a}`, scored: e.scorer && r.scorers ? r.scorers.some(x => fold(x) === fold(e.scorer)) : null,
      off: F?.proj ? { top: pickTop(F, 10), lean: F.lean, scorer: F.scorer, scored: F.scorer && r.scorers ? r.scorers.some(x => fold(x) === fold(F.scorer)) : null } : null });
  }
  return out.sort((a, b) => b.e.kick.localeCompare(a.e.kick));
}
function myRecordHTML(sport) {
  const all = myScored().filter(x => !sport || sport === 'all' || x.e.sport === sport); if (!all.length) return '';
  const n = all.length, top = all.filter(x => myTop(x.e) === x.result).length, ln = all.filter(x => x.e.lean), lh = ln.filter(x => x.e.lean === x.result).length;
  const sc = all.filter(x => x.scored != null), sh = sc.filter(x => x.scored).length;
  const both = all.filter(x => x.off), otop = both.filter(x => x.off.top === x.result).length, oln = both.filter(x => x.off.lean), olh = oln.filter(x => x.off.lean === x.result).length;
  const osc = both.filter(x => x.off.scored != null), osh = osc.filter(x => x.off.scored).length;
  const diff = all.filter(x => x.off && myTop(x.e) !== x.off.top);
  const row = (l, a, b) => `<tr><td>${l}</td><td class="num"><b>${a}</b></td><td class="num muted">${b}</td></tr>`;
  const of = (k, m) => m ? `${k} of ${m}` : '–';
  return `<details class="more"><summary>Your settings against the official picks</summary><div class="more-in">
    <p class="muted small">Today's picks made with your settings, frozen at kickoff, on ${n} finished game${n === 1 ? '' : 's'} in this browser.</p>
    <div class="scroll"><table class="my-t"><thead><tr><th></th><th>Your settings</th><th>Official</th></tr></thead><tbody>
      ${row('Top pick won', of(top, n), of(otop, both.length))}${row('Clear leans won', of(lh, ln.length), of(olh, oln.length))}${row('Scorer pick scored', of(sh, sc.length), of(osh, osc.length))}</tbody></table></div>
    ${diff.length ? `<details class="more"><summary>Where yours differed from the official pick <span class="num muted">${diff.length}</span></summary><div class="more-in">${diff.map(x => `<div class="my-d"><span>${esc(x.e.title)} <span class="muted small">${esc(x.score)}</span></span><span>${myTop(x.e) === x.result ? '✓' : '✗'} yours ${esc(x.e.labels[myTop(x.e)].replace(/ win$/, ''))} · ${x.off.top === x.result ? '✓' : '✗'} official ${esc(x.e.labels[x.off.top].replace(/ win$/, ''))}</span></div>`).join('')}</div></details>` : ''}</div></details>`;
}
;
/* js/app/saved-pick-lock.js */
/* ---------- Finished games keep their pick ----------
   Once a game has started, every page shows the pick saved before kickoff: yours if this browser made one in time, else the
   official one. The links are still read with today's rules; R.now keeps today's own percentages for the tools menu. */
function savedPick(p) {
  if (!p || !(todayKick(p) <= Date.now())) return null;
  const M = typeof MY === 'object' ? MY[p.id] : null, O = typeof OFFICIAL === 'object' ? OFFICIAL[p.id] : null;
  if (M?.proj && !M.late) return { ...M, gap: M.gap ?? S.set.drawGap ?? 10 };
  return O?.proj ? { ...O, gap: O.gap ?? 10 } : null;
}
const savedFor = g => savedPick(allPresets().find(p => p.game?.date === g.date && p.game.home?.name === g.home?.name && p.game.away?.name === g.away?.name));
function lockR(X, g) { // the decode of g with its saved pick in place of a new one
  const v = X && !X.error && X.outs ? savedFor(g) : null; if (!v || !X.outs.every(o => v.proj[o] != null)) return X;
  const outcomes = {}; for (const o of X.outs) outcomes[o] = { ...X.outcomes[o], proj: v.proj[o], z: v.z?.[o] ?? X.outcomes[o].z };
  const top = pickTop(v, 10), ranked = [top, ...X.outs.filter(o => o !== top).sort((a, b) => v.proj[b] - v.proj[a])];
  const gap = ranked.length > 1 ? (v.proj[top] - v.proj[ranked[1]]) * 100 : 0, lean = v.lean || null;
  const odds = pickOdds(g), long = lean && odds ? X.outs.find(o => o !== lean && v.proj[o] > v.proj[lean] && odds[o] >= GE.LONG_ODDS) || null : null;
  const moved = long || (lean && v.pass === false && g.sport === 'nhl' ? X.outs.find(o => o !== lean && v.proj[o] > v.proj[lean]) || null : null); // the pick went to the rested team, to the patterns' side or away from a long shot
  const y = GE.playedYesterday(g), tired = !long && moved && y[moved] && !y[lean] ? moved : null;
  const doubts = long ? [GE.longText(g, long, lean, odds)] : tired ? [`${g[tired].name} played yesterday, so the pick goes to the rested team`] : moved ? [`the patterns point to ${g[lean].name}, so the pick goes there`] : lean ? [] : [gap < 10 ? 'share lead under 10 points' : 'it did not pass every check before kickoff']; // saved as a Pass before 27 Dec 2026: stays one
  return { ...X, outcomes, ranked, gap, lean, clear: null, tired, long, moved, pass: !lean, doubts, saved: true, now: X,
    scorePick: v.scorePick ? (X.scoresAll || []).find(s => s.label === v.scorePick) || { label: v.scorePick } : null,
    scorerPick: v.scorer ? (X.scorers || []).find(s => s.name === v.scorer) || null : null };
}
const decNow = () => R?.now || R;
;
/* js/app/live.js */
/* ---------- Live scores on Today: ESPN's public scoreboards (open to browsers), read every minute while a game on
   the page is being played. Only adds the score and status to the cards; picks and the decode never change. ---------- */
const LIVE = {};
const LIVE_PATHS = { nhl: ['hockey/nhl'], nba: ['basketball/nba'], nfl: ['football/nfl'], mlb: ['baseball/mlb'],
  laliga: ['soccer/esp.1', 'soccer/esp.copa_del_rey', 'soccer/uefa.champions', 'soccer/uefa.europa'], bundesliga: ['soccer/ger.1', 'soccer/ger.dfb_pokal', 'soccer/uefa.champions', 'soccer/uefa.europa'],
  seriea: ['soccer/ita.1', 'soccer/ita.coppa_italia', 'soccer/uefa.champions', 'soccer/uefa.europa'], ligue1: ['soccer/fra.1', 'soccer/uefa.champions', 'soccer/uefa.europa'], eredivisie: ['soccer/ned.1', 'soccer/uefa.champions', 'soccer/uefa.europa'],
  epl: ['soccer/eng.1', 'soccer/eng.fa', 'soccer/eng.league_cup', 'soccer/ita.1', 'soccer/ger.1', 'soccer/esp.1', 'soccer/fra.1', 'soccer/uefa.champions', 'soccer/uefa.europa'] };
let liveT = null, liveBusy = false;
const liveFold = s => String(s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/\b(a?fc|cf|ac|sc)\b/g, '').replace(/[^a-z0-9]+/g, ' ').trim();
const liveSame = (a, b) => { a = liveFold(a); b = liveFold(b); return !!a && !!b && (a === b || a.includes(b) || b.includes(a)); };
const liveDay = t => new Date(t - 5 * 3600e3).toISOString().slice(0, 10).replace(/-/g, ''); // ESPN files games by US Eastern date
function liveWanted() { // games from 15 min before to 4 h after kickoff
  const now = Date.now(); return todayGames().list.filter(x => x.t < now + 15 * 60e3 && x.t > now - 4 * 3600e3);
}
async function liveFetch() {
  const want = liveWanted(); if (!want.length || liveBusy) return false; liveBusy = true;
  const jobs = new Map();
  for (const x of want) for (const p of LIVE_PATHS[x.p.game.sport || 'epl'] || []) jobs.set(p + '|' + liveDay(x.t), [p, liveDay(x.t)]);
  const evs = [];
  await Promise.all([...jobs.values()].map(([p, d]) => fetch(`https://site.api.espn.com/apis/site/v2/sports/${p}/scoreboard?dates=${d}`).then(r => r.ok ? r.json() : null).then(j => { for (const e of j?.events || []) evs.push(e); }).catch(() => {})));
  let changed = false;
  for (const x of want) {
    const g = x.p.game, h = g.home?.name || g.home, a = g.away?.name || g.away;
    for (const e of evs) {
      const c = e.competitions?.[0], H = c?.competitors?.find(t => t.homeAway === 'home'), A = c?.competitors?.find(t => t.homeAway === 'away'); if (!H || !A) continue;
      const nm = t => [t.team?.displayName, t.team?.shortDisplayName, t.team?.name];
      if (!nm(H).some(n => liveSame(n, h)) || !nm(A).some(n => liveSame(n, a))) continue;
      const st = c.status?.type || {}, v = { state: st.state, detail: st.shortDetail || '', hs: +H.score || 0, as: +A.score || 0 };
      if (JSON.stringify(LIVE[x.p.id]) !== JSON.stringify(v)) { LIVE[x.p.id] = v; changed = true; }
      break;
    }
  }
  liveBusy = false; return changed;
}
async function liveTick() {
  clearTimeout(liveT);
  if (view === 'today' && !document.hidden) { if (await liveFetch()) dkPaint(); }
  liveT = setTimeout(liveTick, liveWanted().length ? 60e3 : 5 * 60e3);
}
document.addEventListener('visibilitychange', () => { if (!document.hidden && view === 'today') liveTick(); });
;
/* js/app/money.js */
/* ---------- "Follow the money": DraftKings bet and money splits for the match on screen ----------
   data/splits.json is written every 30 minutes by tools/splits.py (the add-games job) */
let MONEY_DATA = null;
async function moneyLoad() {
  try { const r = await fetch('data/splits.json?t=' + Math.floor(Date.now() / 6e5), { cache: 'no-cache' }); if (r.ok) MONEY_DATA = await r.json(); } catch (e) {}
  const el = document.getElementById('moneyCard'); if (el) el.outerHTML = moneyHTML(); if (view === 'today') dkPaint();
}

// DraftKings writes "EDM Oilers", "Man Utd", "Brighton"; our names are "Edmonton Oilers", "Manchester United", "Brighton & Hove Albion"
const MONEY_ALIAS = { utd: 'united', spurs: 'tottenham', wolves: 'wolverhampton', 'nott\'m': 'nottingham', forest: 'forest' };
function moneyTokens(n) { return String(n).toLowerCase().replace(/&/g, ' ').replace(/[^a-z0-9' ]/g, ' ').split(/\s+/).filter(Boolean); }
function moneySame(dk, ours) {
  const d = String(dk).replace(/^[A-Z]{2,3}\s+(?=[A-Z][a-z])/, ''), want = moneyTokens(d).map(w => S.game.sport !== 'nba' && MONEY_ALIAS[w] || w), have = moneyTokens(ours);
  return want.length > 0 && want.every(w => have.some(h => h.startsWith(w) || w.startsWith(h) && h.length > 2));
}
function moneyFind() {
  const g = S.game, list = MONEY_DATA?.sports?.[g.sport]; if (!list || !g.home?.name || !g.away?.name) return null;
  const [, mo, dd] = String(g.date || '').split('-').map(Number), day = `${mo}/${dd}`;
  return list.find(e => moneySame(e.home, g.home.name) && moneySame(e.away, g.away.name) && (e.when.includes(' ' + day + ' ') || e.when.includes(' ' + day)))
    || list.find(e => moneySame(e.home, g.away.name) && moneySame(e.away, g.home.name) && e.when.includes(' ' + day)) || null;
}

const moneyDec = o => { const n = parseFloat(String(o).replace('+', '')); return !isFinite(n) || !n ? null : n > 0 ? 1 + n / 100 : 1 + 100 / -n; };
const moneyShort = s => String(s).replace(/^[A-Z]{2,3}\s+(?=[A-Z][a-z])/, '');
// which result costs the book least: each side's payout = its share of the money × its decimal odds
function moneyBest(m) {
  const r = m.rows.map(x => ({ x, pay: moneyDec(x.odds) == null ? null : x.money / 100 * moneyDec(x.odds) }));
  if (r.some(v => v.pay == null) || !m.rows.some(x => x.money > 0)) return null;
  return r.sort((a, b) => a.pay - b.pay)[0].x;
}

// the share of the money on one side's win, or null
function moneyOn(side) {
  const n = S.game[side]?.name, m = n && MONEY_DATA && moneyFind()?.markets.find(m => m.name === 'Moneyline'), r = m?.rows.find(x => moneySame(moneyShort(x.sel), n)); return r ? r.money : null;
}
function moneyHTML() {
  const e = MONEY_DATA && moneyFind();
  if (!e) return '<div id="moneyCard"></div>';
  const g = S.game, sideCol = sel => moneySame(moneyShort(sel).replace(/\s[-+]?\d.*$/, ''), g.home.name) ? 'var(--home)' : moneySame(moneyShort(sel).replace(/\s[-+]?\d.*$/, ''), g.away.name) ? 'var(--away)' : /^over/i.test(sel) ? 'var(--accent)' : 'var(--ink-3)';
  const bar = (lab, k, m) => { const [a, b] = m.rows, sum = (a[k] + b[k]) || 1, w = a[k] / sum * 100;
    return `<div class="mn-row"><span class="mn-k">${lab}</span><span class="mn-v">${a[k]}%</span><span class="mn-bar"><i style="width:${w.toFixed(1)}%;background:${sideCol(a.sel)}"></i><i style="width:${(100 - w).toFixed(1)}%;background:${sideCol(b.sel)}"></i></span><span class="mn-v">${b[k]}%</span></div>`; };
  const ml = e.markets.find(m => m.name === 'Moneyline'), tot = e.markets.find(m => m.name === 'Total');
  const bestML = !isFootball(g.sport) && ml ? moneyBest(ml) : null, bestT = tot ? moneyBest(tot) : null; // soccer has no draw split, so no estimate there
  const best = bestML || bestT ? `By our estimate, the sportsbook does best if ${[bestML && `${moneyShort(bestML.sel)} win${/s$/.test(moneyShort(bestML.sel)) ? '' : 's'}`, bestT && `the game goes ${/^over/i.test(bestT.sel) ? 'over' : 'under'} ${bestT.sel.replace(/^\D+/, '')}`].filter(Boolean).join(' and ')}.` : '';
  const upd = MONEY_DATA.updated ? new Date(MONEY_DATA.updated).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) : '';
  const lead = ml || e.markets[0], big = lead && (lead.rows[0].money >= lead.rows[1].money ? lead.rows[0] : lead.rows[1]);
  return `<details id="moneyCard" class="mn"${moneyOpen ? ' open' : ''}>
    <summary><b>Follow the money</b>${big ? `<span>${big.money}% on ${esc(moneyShort(big.sel))}</span>` : ''}</summary>
    ${e.closed ? '<p class="mn-src">Last splits before the game</p>' : ''}
    ${e.markets.map(m => `<div class="mn-m"><div class="mn-h"><b>${esc(m.name)}</b><span><em style="color:${sideCol(m.rows[0].sel)}">${esc(moneyShort(m.rows[0].sel))}</em> <small>${esc(m.rows[0].odds)}</small> vs <em style="color:${sideCol(m.rows[1].sel)}">${esc(moneyShort(m.rows[1].sel))}</em> <small>${esc(m.rows[1].odds)}</small></span></div>
      ${bar('Bets', 'bets', m)}${bar('Money', 'money', m)}</div>`).join('')}
    ${best ? `<p class="mn-best">${esc(best)}</p>` : ''}
    <p class="mn-src">Bets: share of bets placed. Money: share of money wagered. DraftKings${upd ? `, updated ${upd}` : ''}.${best ? ' The estimate uses the money shares and the odds, not sportsbook figures.' : ''}</p>
  </details>`;
}
let moneyOpen = false; // stays as you left it when the splits refresh or you open another match
document.addEventListener('toggle', e => { if (e.target.id === 'moneyCard') moneyOpen = e.target.open; }, true);
BOOT.push(moneyLoad);
setInterval(() => { if (!document.hidden) moneyLoad(); }, 10 * 60 * 1000);
;
/* js/app/nightplot.js */
/* ---------- Plot of the night: the day's strongest official pick (highest share among clear leans still to play),
   decoded once in the background and told in a few sentences from its own top links. Nothing here changes a pick. ---------- */
const NP_CACHE = {};
function npChoose() {
  const now = Date.now();
  const E = x => (typeof MY === 'object' && MY[x.p.id]?.proj) ? MY[x.p.id] : x.F; // your settings' pick when Today has made it
  return todayGames().list.filter(x => x.t > now && E(x)?.lean && E(x).proj).sort((a, b) => E(b).proj[E(b).lean] - E(a).proj[E(a).lean])[0] || null;
}
const npDates = t => String(t || '').replace(/\s*\([A-Z][a-z]{2} [A-Z][a-z]{2} \d{1,2} \d{4} → [A-Z][a-z]{2} [A-Z][a-z]{2} \d{1,2} \d{4}\)/g, '');
function npHit(h) { // '"Jesuit" = 21 (Reduction)' → and “Jesuit” sums to 21 in Reduction; a span → matching exactly 32 weeks before …
  const gm = /^"(.+)" = (\d+) \((.+)\)$/.exec(h.t || '');
  if (gm) return `and “${esc(gm[1])}” sums to <b class="num">${gm[2]}</b> in ${esc(gm[3])}`;
  const t = npDates(h.t); return `matching ${esc(t.charAt(0).toLowerCase() + t.slice(1))}`;
}
function npStory(x) { // decoded in the background worker; a Promise of the story (cached per game and settings)
  const key = x.p.id + '|' + mySig(); if (NP_CACHE[key]) return Promise.resolve(NP_CACHE[key]);
  const g = loadGame(clone(x.p.game)), keep = S.game; let st; S.game = g; try { st = engineSettings(); } finally { S.game = keep; }
  return (typeof analyzeAsync === 'function' ? analyzeAsync(g, st) : Promise.resolve().then(() => GE.analyze(g, st))).then(R2 => npBuild(R2, g, key));
}
function npBuild(R2, g, key) {
  const o = R2.lean || R2.ranked[0], O = R2.outcomes[o]; if (!O) return null;
  const ms = [], used = new Set(); // the two strongest links that rest on different sources
  for (const m of mByPts(O.matches || []).filter(m => mPts(m) > 0)) { const k = mHits(m)[0]?.t || m.e.t; if (used.has(k)) continue; used.add(k); ms.push(m); if (ms.length === 2) break; }
  const h = g.home?.name || g.home, a = g.away?.name || g.away, lab = O.label.replace(/ win$/, '');
  const s = [`<p><b>${esc(h)}</b> host <b>${esc(a)}</b> on ${esc(R2.weekday)}.</p>`];
  ms.forEach(m => { const hh = mHits(m)[0]; s.push(`<p>${esc(m.e.t)}${hh ? `, ${npHit(hh)}` : ''}.</p>`); });
  s.push(`<p class="np-end">The decode picks <b>${esc(lab)}</b>, <b class="num">${Math.round(O.proj * 100)}%</b>.</p>`);
  return (NP_CACHE[key] = { lab, html: s.join('') });
}
function npHTML() { return '<section class="np" id="npBox" hidden></section>'; }
function npFill() {
  const box = $('npBox'), x = npChoose(); if (!box || !x) return;
  const go = () => npStory(x).catch(() => null).then(st => { if (!st || !box.isConnected) return;
    box.innerHTML = `<h2 class="td-h">Plot of the night</h2><div class="np-card"><svg class="np-mark" viewBox="0 0 100 100" aria-hidden="true">${[[50, 50], ...[0, 1, 2, 3, 4, 5].map(i => [50 + 16 * Math.cos(i * Math.PI / 3), 50 + 16 * Math.sin(i * Math.PI / 3)])].map(([cx, cy]) => `<circle cx="${cx.toFixed(1)}" cy="${cy.toFixed(1)}" r="16"/>`).join('')}<circle cx="50" cy="50" r="32"/></svg><div class="np-body">${st.html}</div>
      <button type="button" class="np-open" data-today="${esc(x.p.id)}">Open the decode →</button></div>`;
    box.hidden = false; });
  (window.requestIdleCallback || (f => setTimeout(f, 300)))(go, { timeout: 1500 });
}
;
/* js/app/sound.js */
/* ---------- sound: all synthesized live with Web Audio (no audio files). Off by default; the speaker button turns it
   on and the choice is remembered. Tab switches, the analyzing stages, the decode reveal, plus a background music
   style and a click sound chosen in Settings → Sound (both "None" until picked). ---------- */
const SND = { ctx: null, out: null, fx: null, music: null, on: false, rev: null, force: false, musicK: 'none', clickK: 'none', vol: 35, stopMusic: null, playingK: '', prevT: 0 };
try { const L = localStorage; SND.on = L.getItem('gp-sound') === 'on'; SND.musicK = L.getItem('gp-sound-music') || 'none'; SND.clickK = L.getItem('gp-sound-click') || 'none'; SND.vol = +(L.getItem('gp-sound-vol') ?? 35); } catch (e) {}
const sndSave = () => { try { const L = localStorage; L.setItem('gp-sound-music', SND.musicK); L.setItem('gp-sound-click', SND.clickK); L.setItem('gp-sound-vol', SND.vol); } catch (e) {} };

function sndInit() {
  if (SND.ctx) return SND.ctx;
  const C = window.AudioContext || window.webkitAudioContext; if (!C) return null;
  const ctx = SND.ctx = new C(), out = SND.out = ctx.createGain(); out.gain.value = 0.9;
  const comp = ctx.createDynamicsCompressor(); comp.threshold.value = -18; comp.ratio.value = 4; out.connect(comp).connect(ctx.destination);
  const len = ctx.sampleRate * 2.4, ir = ctx.createBuffer(2, len, ctx.sampleRate);
  for (let ch = 0; ch < 2; ch++) { const d = ir.getChannelData(ch); for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 2.6); }
  const rev = SND.rev = ctx.createConvolver(); rev.buffer = ir; const rg = ctx.createGain(); rg.gain.value = 0.28; rev.connect(rg).connect(out);
  SND.fx = ctx.createGain(); SND.fx.gain.value = 0.55; SND.fx.connect(out); SND.fx.connect(rev);
  SND.music = ctx.createGain(); SND.music.gain.value = 0; SND.music.connect(out); SND.music.connect(rev);
  return ctx;
}
const sndOk = () => (SND.on || SND.force) && sndInit();
// one enveloped voice: start/end frequency, length, volume, wave, delay, optional filter, destination
function sndTone(f0, f1, dur, vol = .2, type = 'sine', delay = 0, q, dest) {
  if (!sndOk()) return; const ctx = SND.ctx, t = ctx.currentTime + delay;
  const o = ctx.createOscillator(), g = ctx.createGain(); o.type = type; o.frequency.setValueAtTime(f0, t); if (f1 !== f0) o.frequency.exponentialRampToValueAtTime(f1, t + dur);
  g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + Math.min(.012, dur / 4)); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  let node = o; if (q) { const bf = ctx.createBiquadFilter(); bf.type = q.type || 'lowpass'; bf.frequency.value = q.f; bf.Q.value = q.q || 1; node.connect(bf); node = bf; }
  if (q?.pan !== undefined && ctx.createStereoPanner) { const p = ctx.createStereoPanner(); p.pan.value = q.pan; node.connect(p); node = p; }
  node.connect(g).connect(dest || SND.fx); o.start(t); o.stop(t + dur + .05);
}
function sndNoise(dur, f0, f1, vol = .08, delay = 0, type = 'bandpass', dest) {
  if (!sndOk()) return; const ctx = SND.ctx, t = ctx.currentTime + delay, n = Math.ceil(ctx.sampleRate * dur), b = ctx.createBuffer(1, n, ctx.sampleRate), d = b.getChannelData(0);
  for (let i = 0; i < n; i++) d[i] = Math.random() * 2 - 1;
  const s = ctx.createBufferSource(), bf = ctx.createBiquadFilter(), g = ctx.createGain(); s.buffer = b; bf.type = type; bf.Q.value = 3;
  bf.frequency.setValueAtTime(f0, t); bf.frequency.exponentialRampToValueAtTime(f1, t + dur);
  g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + dur * .3); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  s.connect(bf).connect(g).connect(dest || SND.fx); s.start(t); s.stop(t + dur);
}
const SFX = {
  tab: () => { sndTone(660, 990, .09, .09, 'triangle'); sndTone(1320, 1980, .07, .04, 'sine', .04); },
  // the analysing panel opens: a low note and a tick, held under the names while the decode runs
  open: () => { sndTone(73.4, 73.4, .9, .16, 'sine'); sndTone(146.8, 146.8, .7, .05, 'triangle', 0, { f: 600 }); sndNoise(.03, 3200, 2200, .06, 0, 'bandpass'); },
  // then one short piece, timed from FXT (k = seconds per timeline second): the thirteen-note climb,
  // plucked clean and dry, one note per step up to the cut; a soft tick as each stage opens; the blade, then the chord it lands on
  score: (k, side) => {
    if (!sndOk()) return; const ctx = SND.ctx; SFX.scoreStop(); const T = ms => ms / 1000 * k, hit = T(FXT.hit), end = T(FXT.end), t = ctx.currentTime;
    const bus = ctx.createGain(), wet = ctx.createGain(); bus.gain.setValueAtTime(.8, t); bus.gain.setValueAtTime(.8, t + T(FXT.out)); bus.gain.linearRampToValueAtTime(0, t + end); wet.gain.value = .22; bus.connect(SND.out); bus.connect(wet).connect(SND.rev); SND.score = bus;
    const pluck = (f, d, len, v, pan = 0) => { sndTone(f, f, len, v, 'triangle', d, { f: Math.min(5000, f * 4), pan }, bus); sndTone(f * 2, f * 2, len * .4, v * .25, 'sine', d, { f: 8000, pan }, bus); };
    // D G A Bb D Eb G A Bb D Eb G A, three octaves up; the last lands with the blade
    [146.8, 196, 220, 233.1, 293.7, 311.1, 392, 440, 466.2, 587.3, 622.3, 784, 880].forEach((f, i) => pluck(f, i / 12 * hit, i < 12 ? .34 : .7, .09 + .035 * i / 12, i < 12 ? [-.25, .25][i % 2] * (1 - i / 12) : 0));
    for (const z of [FXT.num, FXT.link]) { sndNoise(.03, 3200, 2200, .07, T(z[0]), 'bandpass', bus); sndTone(98, 98, .16, .07, 'sine', T(z[0]), null, bus); }
    sndNoise((hit - T(FXT.cut)) + .06, 900, 7000, .2, T(FXT.cut), 'bandpass', bus); // the cut
    sndTone(130, 49, .4, .38, 'sine', hit, null, bus); sndNoise(.05, 1600, 500, .16, hit, 'lowpass', bus); // it lands
    if (side) sndTone(2637, 2620, .45, .028, 'sine', hit, { f: 9000, pan: side * .4 }, bus); // a ring of steel, from the picked team's side
    for (const [f, pan] of [[146.8, 0], [220, -.3], [293.7, .3], [440, 0]]) pluck(f, hit, .72, .06, pan);
    setTimeout(() => { if (SND.score === bus) SND.score = null; }, (end + .1) * 1000);
  },
  scoreStop: () => { const b = SND.score; if (!b || !SND.ctx) return; SND.score = null; const t = SND.ctx.currentTime; b.gain.cancelScheduledValues(t); b.gain.setValueAtTime(b.gain.value, t); b.gain.linearRampToValueAtTime(0, t + .25); setTimeout(() => { try { b.disconnect(); } catch (e) {} }, 400); },
};

/* ---- click sounds ---- */
const SND_CLICKS = {
  none: ['None', () => {}],
  glass: ['Glass tap', () => { sndTone(2093, 2093, .12, .045, 'sine'); sndTone(4186, 4186, .07, .018, 'sine', .005); }],
  pop: ['Soft pop', () => sndTone(420, 140, .07, .12, 'sine')],
  chirp: ['Holo chirp', () => sndTone(1200, 2600, .05, .04, 'triangle', 0, { f: 4000 })],
  key: ['Muted key', () => sndNoise(.035, 2600, 1700, .08, 0, 'bandpass')],
  sonar: ['Sonar ping', () => { sndTone(1318.5, 1318.5, .3, .04, 'sine'); sndTone(1318.5, 1318.5, .25, .015, 'sine', .18); }],
};

/* ---- background music styles: each starts its voices on SND.music and returns a stop function ---- */
function sndLoop(fn, min, max) { let id = 0, alive = true; const go = () => { if (!alive) return; fn(); id = setTimeout(go, min + Math.random() * (max - min)); }; go(); return () => { alive = false; clearTimeout(id); }; }
function sndOsc(type, f, gain, dest) { const ctx = SND.ctx, o = ctx.createOscillator(), g = ctx.createGain(); o.type = type; o.frequency.value = f; g.gain.value = gain; o.connect(g).connect(dest); o.start(); return { o, g }; }
function sndLfo(rate, depth, param) { const ctx = SND.ctx, o = ctx.createOscillator(), g = ctx.createGain(); o.frequency.value = rate; g.gain.value = depth; o.connect(g).connect(param); o.start(); return o; }
const SND_MUSIC = {
  none: ['None', null],
  space: ['Deep space', () => { // low sub swell and a slow filtered wind
    const ctx = SND.ctx, lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 180; lp.connect(SND.music);
    const a = sndOsc('sine', 41.2, .22, lp), b = sndOsc('sine', 61.7, .12, lp), l1 = sndLfo(.05, .1, a.g.gain), l2 = sndLfo(.037, .07, b.g.gain);
    const n = ctx.sampleRate * 4, buf = ctx.createBuffer(1, n, ctx.sampleRate), d = buf.getChannelData(0); let last = 0;
    for (let i = 0; i < n; i++) { last = (last + .02 * (Math.random() * 2 - 1)) / 1.02; d[i] = last * 3.5; }
    const src = ctx.createBufferSource(), wf = ctx.createBiquadFilter(), wg = ctx.createGain(); src.buffer = buf; src.loop = true; wf.type = 'bandpass'; wf.frequency.value = 400; wf.Q.value = .8; wg.gain.value = .35;
    src.connect(wf).connect(wg).connect(SND.music); src.start(); const l3 = sndLfo(.03, 260, wf.frequency);
    return () => [a.o, b.o, l1, l2, l3, src].forEach(x => x.stop()); }],
  bells: ['Crystal bells', () => { // sparse pentatonic bells with a long tail
    const notes = [523.3, 587.3, 659.3, 784, 880, 1046.5, 1174.7];
    return sndLoop(() => { const f = notes[(Math.random() * notes.length) | 0], pan = Math.random() * 1.4 - .7;
      [[1, .05, 3], [2.76, .018, 1.6], [5.4, .008, .9]].forEach(([m, v, dur]) => sndTone(f * m, f * m, dur, v, 'sine', 0, { f: 9000, pan }, SND.music)); }, 1800, 4800); }],
  pulse: ['Pulse grid', () => { // soft muted arpeggio over a low note, like an interface idling
    const seq = [220, 261.6, 329.6, 392, 329.6, 261.6, 196, 246.9]; let i = 0;
    const stop1 = sndLoop(() => { const f = seq[i++ % seq.length]; sndTone(f, f, .22, .045, 'triangle', 0, { f: 900 }, SND.music); if (i % 8 === 1) sndTone(55, 55, 2.2, .1, 'sine', 0, null, SND.music); }, 300, 300);
    return stop1; }],
  choir: ['Airy choir', () => { // breathy vowel pad that slowly changes from "ah" to "oo"
    const ctx = SND.ctx, f1 = ctx.createBiquadFilter(), f2 = ctx.createBiquadFilter(), g = ctx.createGain(); f1.type = f2.type = 'bandpass'; f1.Q.value = f2.Q.value = 6; f1.frequency.value = 650; f2.frequency.value = 1100; g.gain.value = .9;
    f1.connect(g); f2.connect(g); g.connect(SND.music);
    const vs = [110, 164.8, 220, 277.2].flatMap(f => [-7, 7].map(det => { const o = ctx.createOscillator(), og = ctx.createGain(); o.type = 'sawtooth'; o.frequency.value = f; o.detune.value = det; og.gain.value = .03; o.connect(og); og.connect(f1); og.connect(f2); o.start(); return o; }));
    const l1 = sndLfo(.04, 260, f1.frequency), l2 = sndLfo(.04, 300, f2.frequency), vib = vs.map(o => sndLfo(4.5, 3, o.detune));
    return () => [...vs, l1, l2, ...vib].forEach(x => x.stop()); }],
  stream: ['Data stream', () => // quiet high blips spread left and right, like a computer thinking
    sndLoop(() => { const f = 1200 + Math.random() * 1800; sndTone(f, f * (Math.random() < .5 ? 1 : 1.5), .06, .02, 'sine', 0, { f: 6000, pan: Math.random() * 1.6 - .8 }, SND.music); }, 120, 420)],
};
function sndMusicStart(k, preview) {
  sndMusicStop(true); if (!SND_MUSIC[k]?.[1] || !sndInit()) return; const ctx = SND.ctx; ctx.resume();
  SND.force = true; SND.stopMusic = SND_MUSIC[k][1](); SND.force = false; SND.playingK = k;
  // timed voices check SND.on/force when they fire, so a preview keeps force on until it stops
  if (preview) SND.force = true;
  const t = ctx.currentTime; SND.music.gain.cancelScheduledValues(t); SND.music.gain.setValueAtTime(SND.music.gain.value, t); SND.music.gain.linearRampToValueAtTime(SND.vol / 100, t + 2.5);
}
function sndMusicStop(now) {
  if (!SND.stopMusic) return; const stop = SND.stopMusic; SND.stopMusic = null; SND.playingK = '';
  if (!SND.ctx) return stop(); const t = SND.ctx.currentTime; SND.music.gain.cancelScheduledValues(t); SND.music.gain.setValueAtTime(SND.music.gain.value, t);
  if (now) { SND.music.gain.setValueAtTime(0, t); stop(); } else { SND.music.gain.linearRampToValueAtTime(0, t + 1.2); setTimeout(stop, 1300); }
}
const sndMusicSync = () => { if (SND.on && SND.musicK !== 'none') { if (SND.playingK !== SND.musicK) sndMusicStart(SND.musicK); } else sndMusicStop(); };

/* ---- the speaker button ---- */
function sndButton() {
  let b = $('soundBtn'); const at = $('sportSw'); if (!at) return;
  if (!b) { b = document.createElement('button'); b.className = 'iconbtn'; b.id = 'soundBtn'; b.type = 'button'; at.after(b); b.addEventListener('click', () => sndSet(!SND.on)); }
  b.setAttribute('aria-pressed', SND.on); b.setAttribute('aria-label', SND.on ? 'Turn sound off' : 'Turn sound on');
  b.innerHTML = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 9.5h3.5L12 5.5v13l-4.5-4H4z"/>${SND.on ? '<path d="M15.5 9a4 4 0 0 1 0 6M18 6.5a7.5 7.5 0 0 1 0 11"/>' : '<path d="M16 9.5l5 5M21 9.5l-5 5"/>'}</svg>`;
}
function sndSet(on) {
  SND.on = on; SND.force = false; try { localStorage.setItem('gp-sound', on ? 'on' : 'off'); } catch (e) {}
  if (on) { sndInit(); SND.ctx.resume(); SFX.tab(); }
  sndMusicSync(); sndButton(); sndPanelSync();
}
document.addEventListener('pointerdown', () => { if (SND.on && (!SND.ctx || SND.ctx.state !== 'running')) { sndInit(); SND.ctx.resume(); sndMusicSync(); } }, { capture: true });
document.addEventListener('visibilitychange', () => { if (!SND.ctx) return; if (document.hidden) SND.ctx.suspend(); else if (SND.on || SND.force) SND.ctx.resume(); });

/* ---- Settings → Sound: listen to each option and pick one ---- */
function sndSettingsHTML() {
  const row = (kind, k, label, cur) => `<div class="snd-opt${cur === k ? ' on' : ''}"><label><input type="radio" name="snd-${kind}" data-snd-pick="${kind}" value="${k}"${cur === k ? ' checked' : ''}>${label}</label>${k === 'none' ? '' : `<button type="button" class="snd-play" data-snd-play="${kind}" data-k="${k}" aria-label="Play ${label}">Play</button>`}</div>`;
  return `<section class="setgroup" id="sndGroup"><header><h3>Sound</h3><p>Play to listen, then pick. The speaker button turns sound on or off.</p></header><div>
    <div class="snd-cols"><div><b class="snd-h">Background music</b>${Object.entries(SND_MUSIC).map(([k, [l]]) => row('music', k, l, SND.musicK)).join('')}
      <label class="snd-vol">Music volume<input type="range" min="5" max="100" step="5" data-snd-vol value="${SND.vol}"></label></div>
    <div><b class="snd-h">Click sound</b>${Object.entries(SND_CLICKS).map(([k, [l]]) => row('click', k, l, SND.clickK)).join('')}</div></div>
    <p class="small muted snd-state">${SND.on ? 'Sound is on.' : 'Sound is off: your pick plays once you turn the speaker on.'}</p></div></section>`;
}
function sndPanelSync() { const g = $('sndGroup'); if (g) g.outerHTML = sndSettingsHTML(); }
let sndPrevStop = 0;
document.addEventListener('click', e => {
  const p = e.target.closest('[data-snd-play]'); if (!p) return; sndInit(); SND.ctx.resume();
  const k = p.dataset.k;
  if (p.dataset.sndPlay === 'click') { SND.force = true; SND_CLICKS[k][1](); setTimeout(() => SND_CLICKS[k][1](), 350); setTimeout(() => { SND.force = false; }, 900); return; }
  const was = p.classList.contains('playing'); document.querySelectorAll('.snd-play.playing').forEach(x => { x.classList.remove('playing'); x.textContent = 'Play'; }); clearTimeout(sndPrevStop);
  if (was) { sndMusicStop(); SND.force = false; return sndMusicSync(); }
  sndMusicStart(k, true); p.classList.add('playing'); p.textContent = 'Stop';
  sndPrevStop = setTimeout(() => { p.classList.remove('playing'); p.textContent = 'Play'; sndMusicStop(); SND.force = false; setTimeout(sndMusicSync, 1400); }, 12000);
});
document.addEventListener('change', e => {
  const r = e.target.closest('[data-snd-pick]'), v = e.target.closest('[data-snd-vol]');
  if (r) { if (r.dataset.sndPick === 'music') SND.musicK = r.value; else SND.clickK = r.value; sndSave(); sndMusicSync();
    r.closest('div').querySelectorAll('.snd-opt').forEach(o => o.classList.toggle('on', o.querySelector('input').checked)); }
  if (v) { SND.vol = +v.value; sndSave(); if (SND.ctx && SND.playingK) SND.music.gain.setTargetAtTime(SND.vol / 100, SND.ctx.currentTime, .2); }
});
document.addEventListener('input', e => { const v = e.target.closest('[data-snd-vol]'); if (v && SND.ctx && SND.playingK) { SND.vol = +v.value; SND.music.gain.setTargetAtTime(SND.vol / 100, SND.ctx.currentTime, .1); } });

/* ---- hooks ---- */
document.addEventListener('click', e => {
  if (!SND.on) return; const el = e.target.closest('button, a, [role=tab], select, summary, input[type=checkbox], input[type=radio]'); if (!el || el.id === 'soundBtn' || el.matches('[data-snd-play]')) return;
  if (el.matches('[role=tab], .seg > a, .seg > button, [data-sub], [data-dtab], .nav a, [data-group]')) SFX.tab(); else SND_CLICKS[SND.clickK]?.[1]();
}, { capture: true });
BOOT.push(sndButton);
;
/* js/app/motion.js */
/* ---------- motion: the sliding markers of the tab rows and of the Decode / Players / Setup switch.
   Drawing only: nothing here changes a decode. ---------- */

/* ===== sliding markers for the Setup/Decode/Players switch and pill tab rows ===== */
const moGlPos = {};
function moGlide() {
  for (const box of document.querySelectorAll('.pills[role=tablist],.webbar .seg')) {
    const on = box.querySelector('[aria-current=page],[aria-selected=true],[aria-pressed=true]'), pill = box.classList.contains('pills'), key = box.getAttribute('aria-label') || '';
    if (!on || !on.offsetWidth) { const m0 = box.querySelector(':scope > .mo-gl'); if (m0) m0.style.opacity = '0'; continue; }
    const x = on.offsetLeft, y = pill ? 0 : on.offsetTop, w = on.offsetWidth, hgt = pill ? '' : on.offsetHeight + 'px';
    let m = box.querySelector(':scope > .mo-gl');
    if (!m) { // a fresh marker starts where this row's marker last was, so re-rendered rows still slide
      m = document.createElement('span'); m.className = 'mo-gl'; m.setAttribute('aria-hidden', 'true'); box.prepend(m); box.classList.add('mo-glbox');
      const old = moGlPos[key] || { x, y, w }; m.style.transition = 'none'; m.style.width = old.w + 'px'; m.style.height = hgt; m.style.transform = `translate(${old.x}px,${old.y}px)`; m.style.opacity = '1';
      void m.offsetWidth; m.style.transition = '';
    }
    m.style.opacity = '1'; m.style.width = w + 'px'; m.style.height = hgt; m.style.transform = `translate(${x}px,${y}px)`; moGlPos[key] = { x, y, w };
  }
}

/* ===== wiring ===== */
let moQ = 0;
new MutationObserver(() => { if (!moQ) moQ = requestAnimationFrame(() => { moQ = 0; moGlide(); }); }).observe(document.body, { childList: true, subtree: true, attributes: true, attributeFilter: ['aria-current', 'aria-selected', 'hidden'] });
addEventListener('resize', () => requestAnimationFrame(moGlide));
BOOT.push(moGlide);

/* ===== Setup / Decode / Players slider: drag the thumb (or tap an option); it snaps to the nearest page. ===== */
let mswDrag = null, mswMoved = false;
function mswThumbTo(a, instant) {
  const nav = $('matchSw'), th = nav?.querySelector('.msw-thumb'); if (!th || !a || !a.offsetWidth) return;
  if (instant) th.style.transition = 'none';
  th.style.width = a.offsetWidth + 'px'; th.style.transform = `translateX(${a.offsetLeft}px)`;
  nav.style.setProperty('--mx', (a.offsetLeft + a.offsetWidth / 2) + 'px');
  nav.querySelectorAll('a').forEach(x => x.classList.toggle('near', x === a));
  if (instant) { void th.offsetWidth; th.style.transition = ''; }
}
let mswFirst = true;
function mswSync() {
  const nav = $('matchSw'); if (!nav || $('mswRow').hidden) return;
  requestAnimationFrame(() => { mswThumbTo(nav.querySelector('[aria-current=page]') || nav.querySelector('a'), mswFirst); mswFirst = false; });
}
(() => {
  const nav = $('matchSw'); if (!nav) return; const th = nav.querySelector('.msw-thumb'), opts = [...nav.querySelectorAll('a')];
  const nearest = cx => opts.reduce((b, a) => Math.abs(a.offsetLeft + a.offsetWidth / 2 - cx) < Math.abs(b.offsetLeft + b.offsetWidth / 2 - cx) ? a : b);
  nav.addEventListener('pointerdown', e => {
    if (e.button) return; const r = nav.getBoundingClientRect(), cur = nav.querySelector('[aria-current=page]') || opts[0];
    mswDrag = { id: e.pointerId, x0: e.clientX, left: r.left, w: cur.offsetWidth, off: e.clientX - r.left - (cur.offsetLeft + cur.offsetWidth / 2) }; mswMoved = false;
  });
  nav.addEventListener('pointermove', e => {
    if (!mswDrag || e.pointerId !== mswDrag.id) return;
    if (!mswMoved && Math.abs(e.clientX - mswDrag.x0) < 5) return;
    if (!mswMoved) { mswMoved = true; nav.classList.add('drag'); try { nav.setPointerCapture(e.pointerId); } catch (er) {} }
    const a0 = opts[0], aN = opts[opts.length - 1], half = mswDrag.w / 2;
    const cx = Math.max(a0.offsetLeft + half, Math.min(aN.offsetLeft + aN.offsetWidth - half, e.clientX - mswDrag.left - mswDrag.off));
    th.style.transform = `translateX(${cx - half}px)`; nav.style.setProperty('--mx', cx + 'px');
    const n = nearest(cx); opts.forEach(x => x.classList.toggle('near', x === n));
  });
  const end = e => {
    if (!mswDrag || e.pointerId !== mswDrag.id) return; const was = mswMoved; mswDrag = null; nav.classList.remove('drag');
    if (!was) return;
    const n = nav.querySelector('a.near') || opts[0];
    if (n.getAttribute('aria-current') === 'page') mswThumbTo(n); else { mswThumbTo(n); location.hash = n.getAttribute('href'); }
  };
  nav.addEventListener('pointerup', end); nav.addEventListener('pointercancel', e => { if (mswDrag) { mswDrag = null; nav.classList.remove('drag'); mswSync(); } });
  nav.addEventListener('click', e => { if (mswMoved) { e.preventDefault(); e.stopPropagation(); mswMoved = false; } }, true);
  nav.addEventListener('keydown', e => {
    if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') return; const i = opts.findIndex(a => a.getAttribute('aria-current') === 'page');
    const n = opts[Math.max(0, Math.min(opts.length - 1, i + (e.key === 'ArrowRight' ? 1 : -1)))]; e.preventDefault(); n.focus(); location.hash = n.getAttribute('href');
  });
  addEventListener('resize', () => mswSync());
})();

document.addEventListener('pointermove', e => {
  const box = e.target.closest && e.target.closest('.dtabs,.pills,.webbar .seg'); if (!box) return;
  box.style.setProperty('--mx', (e.clientX - box.getBoundingClientRect().left + box.scrollLeft) + 'px');
}, { passive: true });
;
/* js/app/main.js */
/* Start: decode the current match and show the page (loads last) */
{ const rp = renderPrediction, rl = renderPlayers; // remember what each page was last drawn from (views.js vKey)
  renderPrediction = function () { const r = rp.apply(this, arguments); vDrawn.prediction = vKey(); return r; };
  { const rs = renderSetup; renderSetup = function () { const r = rs.apply(this, arguments); vDrawn.setup = vKeyS(); return r; }; }
  renderPlayers = function () { const r = rl.apply(this, arguments); vDrawn.players = vKey(); return r; }; }
for (const job of BOOT) job();
LW = ruleWeightsOf(learn()); calibrate(); R = lockR(GE.analyze(S.game, engineSettings()), S.game); showView();
// the "Analyzing" animation: once per session when the site opens on a match; with no match open it is skipped, so a sport switch never starts it
if (fxWant) { fxWant = false; if (ready() && view === 'prediction') playAnalyzing(); }
// warm up the pages you are not on (first renders are the slow ones), one per idle moment
(() => { const idle = window.requestIdleCallback || (f => setTimeout(f, 200)); const todo = [['setup', renderSetup], ['prediction', renderPrediction], ['players', renderPlayers], ['today', renderToday]].filter(([v]) => v !== view);
  const step = () => { const t = todo.shift(); if (!t) return; if (t[0] !== view) { try { t[1](); } catch (e) {} } idle(step, { timeout: 1500 }); }; setTimeout(() => idle(step, { timeout: 1500 }), 900); })();
setTimeout(() => { try { if (seedTrack()) { renderTracker(); run(); } } catch (e) {} }, 400);
;
