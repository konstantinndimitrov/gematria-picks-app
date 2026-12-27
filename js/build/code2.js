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
  {"id": "san-jose-sharks-vegas-golden-knights-2026-12-26", "h": 4, "a": 3, "scorers": ["William Karlsson", "Jack Eichel", "Jacob Trouba", "Will Smith", "Shea Theodore", "Tyler Toffoli"]}
];
;
/* js/data/strong.js */
/* Strong winner (NHL), written by tools/strong.py: p = the home team's share, at = when it was saved (null: worked out later). */
const SW_DATA = {
 "season": {
  "n": 80,
  "k": 61,
  "games": 611
 },
 "games": {
  "anaheim-ducks-colorado-avalanche-2026-12-27": {
   "p": 0.3888,
   "at": "2026-12-27T06:00:46Z"
  },
  "anaheim-ducks-vancouver-canucks-2026-12-16": {
   "p": 0.6952,
   "at": null
  },
  "anaheim-ducks-vegas-golden-knights-2026-12-22": {
   "p": 0.5437,
   "at": "2026-12-22T14:49:49Z"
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
  "calgary-flames-vancouver-canucks-2026-12-26": {
   "p": 0.6216,
   "at": "2026-12-26T00:01:38Z"
  },
  "carolina-hurricanes-boston-bruins-2026-12-13": {
   "p": 0.721,
   "at": null
  },
  "carolina-hurricanes-new-york-islanders-2026-12-11": {
   "p": 0.7665,
   "at": null
  },
  "carolina-hurricanes-pittsburgh-penguins-2026-12-26": {
   "p": 0.7188,
   "at": "2026-12-26T00:01:38Z"
  },
  "chicago-blackhawks-ottawa-senators-2026-12-20": {
   "p": 0.3558,
   "at": null
  },
  "chicago-blackhawks-philadelphia-flyers-2026-12-27": {
   "p": 0.4291,
   "at": "2026-12-27T06:00:46Z"
  },
  "chicago-blackhawks-utah-mammoth-2026-12-12": {
   "p": 0.4086,
   "at": null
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
  "colorado-avalanche-utah-mammoth-2026-12-14": {
   "p": 0.6559,
   "at": null
  },
  "colorado-avalanche-washington-capitals-2026-12-12": {
   "p": 0.635,
   "at": null
  },
  "columbus-blue-jackets-carolina-hurricanes-2026-12-15": {
   "p": 0.3416,
   "at": null
  },
  "columbus-blue-jackets-edmonton-oilers-2026-12-27": {
   "p": 0.344,
   "at": "2026-12-27T06:00:46Z"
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
  "dallas-stars-calgary-flames-2026-12-22": {
   "p": 0.6944,
   "at": "2026-12-22T14:49:49Z"
  },
  "dallas-stars-st-louis-blues-2026-12-12": {
   "p": 0.5917,
   "at": null
  },
  "dallas-stars-washington-capitals-2026-12-15": {
   "p": 0.5802,
   "at": null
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
  "florida-panthers-calgary-flames-2026-12-19": {
   "p": 0.6576,
   "at": null
  },
  "florida-panthers-st-louis-blues-2026-12-21": {
   "p": 0.562,
   "at": null
  },
  "florida-panthers-tampa-bay-lightning-2026-12-26": {
   "p": 0.5276,
   "at": "2026-12-26T00:01:38Z"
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
  "minnesota-wild-toronto-maple-leafs-2026-12-15": {
   "p": 0.6804,
   "at": null
  },
  "minnesota-wild-winnipeg-jets-2026-12-12": {
   "p": 0.6236,
   "at": null
  },
  "minnesota-wild-winnipeg-jets-2026-12-26": {
   "p": 0.6103,
   "at": "2026-12-26T00:01:38Z"
  },
  "montreal-canadiens-dallas-stars-2026-12-27": {
   "p": 0.4057,
   "at": "2026-12-27T06:00:46Z"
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
   "p": 0.6084,
   "at": "2026-12-27T06:00:46Z"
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
   "p": 0.3866,
   "at": "2026-12-27T06:00:46Z"
  },
  "new-york-rangers-columbus-blue-jackets-2026-12-13": {
   "p": 0.6122,
   "at": null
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
  "ottawa-senators-edmonton-oilers-2026-12-12": {
   "p": 0.5247,
   "at": null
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
  "pittsburgh-penguins-los-angeles-kings-2026-12-17": {
   "p": 0.546,
   "at": null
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
  "seattle-kraken-san-jose-sharks-2026-12-22": {
   "p": 0.5619,
   "at": "2026-12-22T14:49:49Z"
  },
  "st-louis-blues-new-york-rangers-2026-12-27": {
   "p": 0.5864,
   "at": "2026-12-27T06:00:46Z"
  },
  "st-louis-blues-tampa-bay-lightning-2026-12-13": {
   "p": 0.5056,
   "at": null
  },
  "st-louis-blues-winnipeg-jets-2026-12-15": {
   "p": 0.5471,
   "at": null
  },
  "tampa-bay-lightning-calgary-flames-2026-12-17": {
   "p": 0.6645,
   "at": null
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
  "utah-mammoth-new-york-islanders-2026-12-15": {
   "p": 0.4938,
   "at": null
  },
  "vancouver-canucks-san-jose-sharks-2026-12-19": {
   "p": 0.4238,
   "at": null
  },
  "vancouver-canucks-utah-mammoth-2026-12-21": {
   "p": 0.3315,
   "at": null
  },
  "vegas-golden-knights-carolina-hurricanes-2026-12-21": {
   "p": 0.3873,
   "at": null
  },
  "vegas-golden-knights-new-york-islanders-2026-12-18": {
   "p": 0.5909,
   "at": null
  },
  "vegas-golden-knights-san-jose-sharks-2026-12-16": {
   "p": 0.6641,
   "at": null
  },
  "washington-capitals-columbus-blue-jackets-2026-12-26": {
   "p": 0.5929,
   "at": "2026-12-26T00:01:38Z"
  },
  "washington-capitals-detroit-red-wings-2026-12-17": {
   "p": 0.6423,
   "at": null
  },
  "washington-capitals-st-louis-blues-2026-12-19": {
   "p": 0.5706,
   "at": null
  },
  "winnipeg-jets-dallas-stars-2026-12-19": {
   "p": 0.4611,
   "at": null
  },
  "winnipeg-jets-dallas-stars-2026-12-20": {
   "p": 0.474,
   "at": null
  }
 }
};
;
/* js/data/strong-football.js */
/* Strong winner (football), written by tools/strong_football.py: p = home, draw and away shares, at = when it was saved (null: worked out later). */
const SWF_DATA = {
 "season": {
  "n": 119,
  "k": 95,
  "games": 902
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
  "arsenal-manchester-united-2026-12-20": {
   "p": [
    0.6866,
    0.2089,
    0.1045
   ],
   "at": null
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
  "brentford-newcastle-2026-12-19": {
   "p": [
    0.5392,
    0.2598,
    0.201
   ],
   "at": null
  },
  "brighton-ipswich-2026-12-20": {
   "p": [
    0.71,
    0.1992,
    0.0908
   ],
   "at": null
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
  "deportivo-real-madrid-2026-12-20": {
   "p": [
    0.1011,
    0.2084,
    0.6905
   ],
   "at": null
  },
  "everton-liverpool-2026-11-29": {
   "p": [
    0.2648,
    0.2744,
    0.4608
   ],
   "at": null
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
  "forest-chelsea-2026-11-27": {
   "p": [
    0.3999,
    0.2796,
    0.3206
   ],
   "at": null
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
  "nottingham-forest-everton-2026-12-20": {
   "p": [
    0.4448,
    0.2752,
    0.2801
   ],
   "at": null
  },
  "psv-eindhoven-pec-zwolle-2026-12-20": {
   "p": [
    0.8222,
    0.1391,
    0.0388
   ],
   "at": null
  },
  "rayo-vallecano-malaga-2026-12-20": {
   "p": [
    0.5957,
    0.2415,
    0.1628
   ],
   "at": null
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
  "torino-cagliari-2026-12-20": {
   "p": [
    0.4927,
    0.269,
    0.2383
   ],
   "at": null
  },
  "tottenham-bournemouth-2026-12-26": {
   "p": [
    0.3214,
    0.2825,
    0.3961
   ],
   "at": "2026-12-26T00:01:38Z"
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
"anaheim-ducks-vancouver-canucks-2026-12-16": [["Jordan Samuels Thomas", "Referee", 37], ["Peter MacDougall", "Referee", 38], ["Ryan Gibbons", "Linesman", 58], ["Tommy Hughes", "Linesman", 65]],
"anaheim-ducks-vegas-golden-knights-2026-12-22": [["Trevor Hanson", "Referee", 14], ["Ben Betker", "Referee", 42], ["Ryan Gibbons", "Linesman", 58], ["Brandon Gawryletz", "Linesman", 64]],
"boston-bruins-florida-panthers-2026-12-15": [["Frederick L'Ecuyer", "Referee", 17], ["Jake Brenk", "Referee", 26], ["Jonathan Deschamps", "Linesman", 80], ["Mark Shewchyk", "Linesman", 92]],
"boston-bruins-new-jersey-devils-2026-12-12": [["Jean Hebert", "Referee", 15], ["Riley Brace", "Referee", 49], ["Scott Cherrey", "Linesman", 50], ["Shawn Oliver", "Linesman", 66]],
"boston-bruins-new-york-islanders-2026-12-26": [["Chris Rooney", "Referee", 5], ["Jake Brenk", "Referee", 26], ["Matt MacPherson", "Linesman", 83], ["Dan Kelly", "Linesman", 98]],
"boston-bruins-philadelphia-flyers-2026-12-20": [["Garrett Rank", "Referee", 7], ["Jordan Samuels Thomas", "Referee", 37], ["Bevan Mills", "Linesman", 53], ["Shawn Oliver", "Linesman", 66]],
"boston-bruins-st-louis-blues-2026-12-17": [["Garrett Rank", "Referee", 7], ["Justin Kea", "Referee", 36], ["Scott Cherrey", "Linesman", 50], ["Chris Martenet", "Linesman", 78]],
"buffalo-sabres-anaheim-ducks-2026-12-12": [["Thomas John Luxmore", "Referee", 21], ["Stephen Hiff", "Referee", 33], ["Brandon Grillo", "Linesman", 75], ["Mark Shewchyk", "Linesman", 92]],
"buffalo-sabres-calgary-flames-2026-12-15": [["Kyle Rehman", "Referee", 10], ["Liam Maaskant", "Referee", 45], ["Kilian McNamara", "Linesman", 93], ["David Brisebois", "Linesman", 96]],
"buffalo-sabres-los-angeles-kings-2026-12-20": [["Jon McIsaac", "Referee", 2], ["Morgan MacPhee", "Referee", 43], ["CJ Murray", "Linesman", 68], ["Jeremy Faucher", "Linesman", 97]],
"buffalo-sabres-montreal-canadiens-2026-12-18": [["Frederick L'Ecuyer", "Referee", 17], ["Brandon Blandina", "Referee", 39], ["CJ Murray", "Linesman", 68], ["Jeremy Faucher", "Linesman", 97]],
"buffalo-sabres-new-jersey-devils-2026-12-26": [["Peter MacDougall", "Referee", 38], ["Alex Lepkowski", "Referee", 44], ["Dylan Blujus", "Linesman", 57], ["James Tobias", "Linesman", 61]],
"calgary-flames-vancouver-canucks-2026-12-26": [["Chris Schlenker", "Referee", 3], ["Cody Beach", "Referee", 12], ["Caleb Apperson", "Linesman", 77], ["Travis Toomey", "Linesman", 90]],
"carolina-hurricanes-boston-bruins-2026-12-13": [["Jon McIsaac", "Referee", 2], ["Michael Markovic", "Referee", 31], ["Shandor Alphonso", "Linesman", 52], ["Ryan Jackson", "Linesman", 84]],
"carolina-hurricanes-new-york-islanders-2026-12-11": [["Tom Chmielewski", "Referee", 18], ["Ben Betker", "Referee", 42], ["Andrew Smith", "Linesman", 51], ["Julien Fournier", "Linesman", 56]],
"carolina-hurricanes-pittsburgh-penguins-2026-12-26": [["Frederick L'Ecuyer", "Referee", 17], ["Beau Halkidis", "Referee", 22], ["Onni Hautamaeki", "Linesman", 62], ["Tommy Hughes", "Linesman", 65]],
"chicago-blackhawks-ottawa-senators-2026-12-20": [["Chris Schlenker", "Referee", 3], ["Kelly Sutherland", "Referee", 11], ["Andrew Smith", "Linesman", 51], ["Jesse Marquis", "Linesman", 86]],
"chicago-blackhawks-utah-mammoth-2026-12-12": [["Furman South", "Referee", 13], ["Brandon Blandina", "Referee", 39], ["CJ Murray", "Linesman", 68], ["Chris Martenet", "Linesman", 78]],
"colorado-avalanche-carolina-hurricanes-2026-12-18": [["Peter MacDougall", "Referee", 38], ["Ben Betker", "Referee", 42], ["Brandon Gawryletz", "Linesman", 64], ["Caleb Apperson", "Linesman", 77]],
"colorado-avalanche-new-york-islanders-2026-12-16": [["Trevor Hanson", "Referee", 14], ["Corey Syvret", "Referee", 23], ["Travis Gawryletz", "Linesman", 67], ["Caleb Apperson", "Linesman", 77]],
"colorado-avalanche-seattle-kraken-2026-12-20": [["Tom Chmielewski", "Referee", 18], ["Peter MacDougall", "Referee", 38], ["Kiel Murchison", "Linesman", 79], ["Ryan Jackson", "Linesman", 84]],
"colorado-avalanche-utah-mammoth-2026-12-14": [["Francis Charron", "Referee", 6], ["Mike Sullivan", "Referee", 47], ["Trent Knorr", "Linesman", 74], ["Jeremy Faucher", "Linesman", 97]],
"colorado-avalanche-washington-capitals-2026-12-12": [["Graham Skilliter", "Referee", 24], ["Jordan Samuels Thomas", "Referee", 37], ["Bevan Mills", "Linesman", 53], ["Ryan Gibbons", "Linesman", 58]],
"columbus-blue-jackets-carolina-hurricanes-2026-12-15": [["Furman South", "Referee", 13], ["Brandon Schrader", "Referee", 34], ["Bevan Mills", "Linesman", 53], ["Onni Hautamaeki", "Linesman", 62]],
"columbus-blue-jackets-los-angeles-kings-2026-12-19": [["Kendrick Nicholson", "Referee", 30], ["Mike Sullivan", "Referee", 47], ["Shandor Alphonso", "Linesman", 52], ["Dylan Blujus", "Linesman", 57]],
"columbus-blue-jackets-montreal-canadiens-2026-12-12": [["Carter Sandlak", "Referee", 29], ["Corey Syvret", "Referee", 35], ["James Tobias", "Linesman", 61], ["Tyson Baker", "Linesman", 88]],
"columbus-blue-jackets-montreal-canadiens-2026-12-22": [["Kyle Rehman", "Referee", 10], ["Brandon Blandina", "Referee", 39], ["CJ Murray", "Linesman", 68], ["Chris Martenet", "Linesman", 78]],
"columbus-blue-jackets-seattle-kraken-2026-12-17": [["Jean Hebert", "Referee", 15], ["Brandon Schrader", "Referee", 34], ["Dylan Blujus", "Linesman", 57], ["Kilian McNamara", "Linesman", 93]],
"dallas-stars-calgary-flames-2026-12-22": [["Wes McCauley", "Referee", 4], ["Riley Brace", "Referee", 49], ["Ryan Jackson", "Linesman", 84], ["Ben O'Quinn", "Linesman", 91]],
"dallas-stars-st-louis-blues-2026-12-12": [["Kendrick Nicholson", "Referee", 30], ["Liam Maaskant", "Referee", 45], ["Travis Toomey", "Linesman", 90], ["Jeremy Faucher", "Linesman", 97]],
"dallas-stars-washington-capitals-2026-12-15": [["Michael Markovic", "Referee", 31], ["Brandon Blandina", "Referee", 39], ["Kyle Flemington", "Linesman", 55], ["Jeremy Faucher", "Linesman", 97]],
"detroit-red-wings-florida-panthers-2026-12-12": [["Chris Rooney", "Referee", 5], ["Frederick L'Ecuyer", "Referee", 17], ["Dylan Blujus", "Linesman", 57], ["David Brisebois", "Linesman", 96]],
"detroit-red-wings-los-angeles-kings-2026-12-15": [["Garrett Rank", "Referee", 7], ["Justin Kea", "Referee", 36], ["Matt MacPherson", "Linesman", 83], ["Devin Berg", "Linesman", 87]],
"detroit-red-wings-new-york-rangers-2026-12-11": [["Frederick L'Ecuyer", "Referee", 17], ["Stephen Hiff", "Referee", 33], ["Dylan Blujus", "Linesman", 57], ["David Brisebois", "Linesman", 96]],
"detroit-red-wings-tampa-bay-lightning-2026-12-20": [["Kyle Rehman", "Referee", 10], ["Brandon Schrader", "Referee", 34], ["Scott Cherrey", "Linesman", 50], ["Jonathan Deschamps", "Linesman", 80]],
"detroit-red-wings-toronto-maple-leafs-2026-12-22": [["Jon McIsaac", "Referee", 2], ["Justin Kea", "Referee", 36], ["Kyle Flemington", "Linesman", 55], ["Tyson Baker", "Linesman", 88]],
"edmonton-oilers-anaheim-ducks-2026-12-20": [["Eric Furlatt", "Referee", 27], ["Stephen Hiff", "Referee", 33], ["Caleb Apperson", "Linesman", 77], ["Mark Shewchyk", "Linesman", 92]],
"edmonton-oilers-dallas-stars-2026-12-17": [["Cody Beach", "Referee", 12], ["Graham Skilliter", "Referee", 24], ["Trent Knorr", "Linesman", 74], ["Travis Toomey", "Linesman", 90]],
"edmonton-oilers-utah-mammoth-2026-12-19": [["Corey Syvret", "Referee", 23], ["Stephen Hiff", "Referee", 33], ["Trent Knorr", "Linesman", 74], ["Mark Shewchyk", "Linesman", 92]],
"florida-panthers-calgary-flames-2026-12-19": [["Gord Dwyer", "Referee", 19], ["Michael Markovic", "Referee", 31], ["Kyle Flemington", "Linesman", 55], ["Tyson Baker", "Linesman", 88]],
"florida-panthers-st-louis-blues-2026-12-21": [["Francois St-Laurent", "Referee", 8], ["Gord Dwyer", "Referee", 19], ["Julien Fournier", "Linesman", 56], ["Kilian McNamara", "Linesman", 93]],
"florida-panthers-tampa-bay-lightning-2026-12-26": [["Jean Hebert", "Referee", 15], ["Thomas John Luxmore", "Referee", 21], ["Julien Fournier", "Linesman", 56], ["Kilian McNamara", "Linesman", 93]],
"los-angeles-kings-utah-mammoth-2026-12-26": [["Trevor Hanson", "Referee", 14], ["Brandon Schrader", "Referee", 34], ["Ryan Gibbons", "Linesman", 58], ["Brandon Gawryletz", "Linesman", 64]],
"los-angeles-kings-vancouver-canucks-2026-12-12": [["Wes McCauley", "Referee", 4], ["Brandon Schrader", "Referee", 34], ["Travis Gawryletz", "Linesman", 67], ["Joe Mahon", "Linesman", 89]],
"minnesota-wild-anaheim-ducks-2026-12-18": [["Furman South", "Referee", 13], ["Jake Brenk", "Referee", 26], ["Devin Berg", "Linesman", 87], ["Dan Kelly", "Linesman", 98]],
"minnesota-wild-los-angeles-kings-2026-12-22": [["Corey Syvret", "Referee", 23], ["Stephen Hiff", "Referee", 33], ["Jonathan Deschamps", "Linesman", 80], ["Joe Mahon", "Linesman", 89]],
"minnesota-wild-montreal-canadiens-2026-12-19": [["Cody Beach", "Referee", 12], ["Furman South", "Referee", 13], ["Devin Berg", "Linesman", 87], ["Dan Kelly", "Linesman", 98]],
"minnesota-wild-toronto-maple-leafs-2026-12-15": [["Jean Hebert", "Referee", 15], ["Graedy Hamilton", "Referee", 41], ["Kiel Murchison", "Linesman", 79], ["Travis Toomey", "Linesman", 90]],
"minnesota-wild-winnipeg-jets-2026-12-12": [["Gord Dwyer", "Referee", 19], ["Mike Sullivan", "Referee", 47], ["Onni Hautamaeki", "Linesman", 62], ["Jesse Marquis", "Linesman", 86]],
"minnesota-wild-winnipeg-jets-2026-12-26": [["Carter Sandlak", "Referee", 29], ["Morgan MacPhee", "Referee", 43], ["Brandon Grillo", "Linesman", 75], ["Tyson Baker", "Linesman", 88]],
"montreal-canadiens-edmonton-oilers-2026-12-14": [["Frederick L'Ecuyer", "Referee", 17], ["Thomas John Luxmore", "Referee", 21], ["Scott Cherrey", "Linesman", 50], ["Dan Kelly", "Linesman", 98]],
"montreal-canadiens-toronto-maple-leafs-2026-12-26": [["Garrett Rank", "Referee", 7], ["Pierre Lambert", "Referee", 25], ["Anthony Lapointe", "Linesman", 63], ["Jonathan Deschamps", "Linesman", 80]],
"nashville-predators-detroit-red-wings-2026-12-26": [["Wes McCauley", "Referee", 4], ["Stephen Hiff", "Referee", 33], ["Chris Martenet", "Linesman", 78], ["Ben O'Quinn", "Linesman", 91]],
"nashville-predators-seattle-kraken-2026-12-15": [["Jon McIsaac", "Referee", 2], ["Stephen Hiff", "Referee", 33], ["Shandor Alphonso", "Linesman", 52], ["Tyson Baker", "Linesman", 88]],
"nashville-predators-winnipeg-jets-2026-12-22": [["Jean Hebert", "Referee", 15], ["Mike Sullivan", "Referee", 47], ["Scott Cherrey", "Linesman", 50], ["Travis Gawryletz", "Linesman", 67]],
"new-jersey-devils-boston-bruins-2026-12-19": [["Francois St-Laurent", "Referee", 8], ["Thomas John Luxmore", "Referee", 21], ["Bevan Mills", "Linesman", 53], ["Travis Gawryletz", "Linesman", 67]],
"new-jersey-devils-nashville-predators-2026-12-20": [["Frederick L'Ecuyer", "Referee", 17], ["Mitch Dunning", "Referee", 20], ["Travis Gawryletz", "Linesman", 67], ["Chris Martenet", "Linesman", 78]],
"new-jersey-devils-new-york-rangers-2026-12-15": [["Tom Chmielewski", "Referee", 18], ["Morgan MacPhee", "Referee", 43], ["Julien Fournier", "Linesman", 56], ["James Tobias", "Linesman", 61]],
"new-jersey-devils-toronto-maple-leafs-2026-12-17": [["Chris Rooney", "Referee", 5], ["Mike Sullivan", "Referee", 47], ["Bevan Mills", "Linesman", 53], ["Anthony Lapointe", "Linesman", 63]],
"new-york-islanders-boston-bruins-2026-12-22": [["Frederick L'Ecuyer", "Referee", 17], ["Alex Lepkowski", "Referee", 44], ["Anthony Lapointe", "Linesman", 63], ["Dan Kelly", "Linesman", 98]],
"new-york-islanders-new-york-rangers-2026-12-20": [["Thomas John Luxmore", "Referee", 21], ["Mike Sullivan", "Referee", 47], ["Anthony Lapointe", "Linesman", 63], ["Matt MacPherson", "Linesman", 83]],
"new-york-rangers-columbus-blue-jackets-2026-12-13": [["Jean Hebert", "Referee", 15], ["Tom Chmielewski", "Referee", 18], ["Julien Fournier", "Linesman", 56], ["Ben O'Quinn", "Linesman", 91]],
"new-york-rangers-nashville-predators-2026-12-18": [["Garrett Rank", "Referee", 7], ["Carter Sandlak", "Referee", 29], ["Scott Cherrey", "Linesman", 50], ["Shawn Oliver", "Linesman", 66]],
"new-york-rangers-new-jersey-devils-2026-12-22": [["Jake Brenk", "Referee", 26], ["Morgan MacPhee", "Referee", 43], ["Shawn Oliver", "Linesman", 66], ["Matt MacPherson", "Linesman", 83]],
"ottawa-senators-buffalo-sabres-2026-12-14": [["Kyle Rehman", "Referee", 10], ["Pierre Lambert", "Referee", 25], ["Jonathan Deschamps", "Linesman", 80], ["Jonny Murray", "Linesman", 95]],
"ottawa-senators-chicago-blackhawks-2026-12-18": [["Chris Schlenker", "Referee", 3], ["Kelly Sutherland", "Referee", 11], ["Andrew Smith", "Linesman", 51], ["Jesse Marquis", "Linesman", 86]],
"ottawa-senators-edmonton-oilers-2026-12-12": [["Eric Furlatt", "Referee", 27], ["Justin Kea", "Referee", 36], ["Jonny Murray", "Linesman", 95], ["Dan Kelly", "Linesman", 98]],
"philadelphia-flyers-calgary-flames-2026-12-11": [["Jon McIsaac", "Referee", 2], ["Morgan MacPhee", "Referee", 43], ["Ryan Jackson", "Linesman", 84], ["Ben O'Quinn", "Linesman", 91]],
"philadelphia-flyers-columbus-blue-jackets-2026-12-21": [["Francis Charron", "Referee", 6], ["Jordan Samuels Thomas", "Referee", 37], ["Libor Suchanek", "Linesman", 60], ["Shawn Oliver", "Linesman", 66]],
"philadelphia-flyers-detroit-red-wings-2026-12-18": [["Chris Rooney", "Referee", 5], ["Brandon Schrader", "Referee", 34], ["James Tobias", "Linesman", 61], ["Anthony Lapointe", "Linesman", 63]],
"philadelphia-flyers-florida-panthers-2026-12-14": [["Tom Chmielewski", "Referee", 18], ["Riley Brace", "Referee", 49], ["Julien Fournier", "Linesman", 56], ["Mark Shewchyk", "Linesman", 92]],
"philadelphia-flyers-new-york-rangers-2026-12-16": [["Jake Brenk", "Referee", 26], ["Kendrick Nicholson", "Referee", 30], ["Bevan Mills", "Linesman", 53], ["James Tobias", "Linesman", 61]],
"pittsburgh-penguins-buffalo-sabres-2026-12-22": [["Francis Charron", "Referee", 6], ["Furman South", "Referee", 13], ["Dylan Blujus", "Linesman", 57], ["Tommy Hughes", "Linesman", 65]],
"pittsburgh-penguins-los-angeles-kings-2026-12-17": [["Kendrick Nicholson", "Referee", 30], ["Brandon Blandina", "Referee", 39], ["Shandor Alphonso", "Linesman", 52], ["Onni Hautamaeki", "Linesman", 62]],
"pittsburgh-penguins-seattle-kraken-2026-12-18": [["Jean Hebert", "Referee", 15], ["Jordan Samuels Thomas", "Referee", 37], ["Shandor Alphonso", "Linesman", 52], ["Onni Hautamaeki", "Linesman", 62]],
"pittsburgh-penguins-tampa-bay-lightning-2026-12-15": [["Gord Dwyer", "Referee", 19], ["Alex Lepkowski", "Referee", 44], ["Dylan Blujus", "Linesman", 57], ["CJ Murray", "Linesman", 68]],
"san-jose-sharks-los-angeles-kings-2026-12-11": [["Francis Charron", "Referee", 6], ["Francois St-Laurent", "Referee", 8], ["Travis Gawryletz", "Linesman", 67], ["Kiel Murchison", "Linesman", 79]],
"san-jose-sharks-vancouver-canucks-2026-12-14": [["Wes McCauley", "Referee", 4], ["Ben Betker", "Referee", 42], ["Brandon Gawryletz", "Linesman", 64], ["Joe Mahon", "Linesman", 89]],
"san-jose-sharks-vegas-golden-knights-2026-12-26": [["Kyle Rehman", "Referee", 10], ["Jordan Samuels Thomas", "Referee", 37], ["Ryan Jackson", "Linesman", 84], ["Joe Mahon", "Linesman", 89]],
"seattle-kraken-nashville-predators-2026-12-12": [["Francis Charron", "Referee", 6], ["Francois St-Laurent", "Referee", 8], ["Brandon Gawryletz", "Linesman", 64], ["Kiel Murchison", "Linesman", 79]],
"seattle-kraken-san-jose-sharks-2026-12-22": [["Graham Skilliter", "Referee", 24], ["Graedy Hamilton", "Referee", 41], ["Trent Knorr", "Linesman", 74], ["Kiel Murchison", "Linesman", 79]],
"st-louis-blues-tampa-bay-lightning-2026-12-13": [["Gord Dwyer", "Referee", 19], ["Brandon Blandina", "Referee", 39], ["Onni Hautamaeki", "Linesman", 62], ["Travis Toomey", "Linesman", 90]],
"st-louis-blues-winnipeg-jets-2026-12-15": [["Chris Rooney", "Referee", 5], ["Carter Sandlak", "Referee", 29], ["Anthony Lapointe", "Linesman", 63], ["Ben O'Quinn", "Linesman", 91]],
"tampa-bay-lightning-calgary-flames-2026-12-17": [["Thomas John Luxmore", "Referee", 21], ["Michael Markovic", "Referee", 31], ["Kyle Flemington", "Linesman", 55], ["Tyson Baker", "Linesman", 88]],
"tampa-bay-lightning-pittsburgh-penguins-2026-12-12": [["Garrett Rank", "Referee", 7], ["Pierre Lambert", "Referee", 25], ["Tommy Hughes", "Linesman", 65], ["Trent Knorr", "Linesman", 74]],
"tampa-bay-lightning-st-louis-blues-2026-12-22": [["Francois St-Laurent", "Referee", 8], ["Liam Maaskant", "Referee", 45], ["Julien Fournier", "Linesman", 56], ["Kilian McNamara", "Linesman", 93]],
"toronto-maple-leafs-anaheim-ducks-2026-12-13": [["Thomas John Luxmore", "Referee", 21], ["Justin Kea", "Referee", 36], ["Matt MacPherson", "Linesman", 83], ["Kilian McNamara", "Linesman", 93]],
"toronto-maple-leafs-tampa-bay-lightning-2026-12-19": [["Jon McIsaac", "Referee", 2], ["Brandon Blandina", "Referee", 39], ["CJ Murray", "Linesman", 68], ["Jeremy Faucher", "Linesman", 97]],
"toronto-maple-leafs-vegas-golden-knights-2026-12-12": [["Kyle Rehman", "Referee", 10], ["Kelly Sutherland", "Referee", 11], ["Matt MacPherson", "Linesman", 83], ["Kilian McNamara", "Linesman", 93]],
"toronto-maple-leafs-washington-capitals-2026-12-21": [["Kendrick Nicholson", "Referee", 30], ["Michael Markovic", "Referee", 31], ["Shandor Alphonso", "Linesman", 52], ["Devin Berg", "Linesman", 87]],
"utah-mammoth-carolina-hurricanes-2026-12-17": [["Trevor Hanson", "Referee", 14], ["Eric Furlatt", "Referee", 27], ["Tommy Hughes", "Linesman", 65], ["Kiel Murchison", "Linesman", 79]],
"utah-mammoth-new-york-islanders-2026-12-15": [["Francis Charron", "Referee", 6], ["Peter MacDougall", "Referee", 38], ["Libor Suchanek", "Linesman", 60], ["Caleb Apperson", "Linesman", 77]],
"vancouver-canucks-san-jose-sharks-2026-12-19": [["Eric Furlatt", "Referee", 27], ["Graedy Hamilton", "Referee", 41], ["Brandon Grillo", "Linesman", 75], ["Travis Toomey", "Linesman", 90]],
"vancouver-canucks-utah-mammoth-2026-12-21": [["Cody Beach", "Referee", 12], ["Eric Furlatt", "Referee", 27], ["Brandon Grillo", "Linesman", 75], ["Mark Shewchyk", "Linesman", 92]],
"vegas-golden-knights-carolina-hurricanes-2026-12-21": [["Tom Chmielewski", "Referee", 18], ["Graham Skilliter", "Referee", 24], ["Brandon Gawryletz", "Linesman", 64], ["Kiel Murchison", "Linesman", 79]],
"vegas-golden-knights-new-york-islanders-2026-12-18": [["Trevor Hanson", "Referee", 14], ["Riley Brace", "Referee", 49], ["Libor Suchanek", "Linesman", 60], ["Ryan Jackson", "Linesman", 84]],
"vegas-golden-knights-san-jose-sharks-2026-12-16": [["Wes McCauley", "Referee", 4], ["Eric Furlatt", "Referee", 27], ["Libor Suchanek", "Linesman", 60], ["Brandon Gawryletz", "Linesman", 64]],
"washington-capitals-columbus-blue-jackets-2026-12-26": [["Jon McIsaac", "Referee", 2], ["Kelly Sutherland", "Referee", 11], ["Libor Suchanek", "Linesman", 60], ["Jeremy Faucher", "Linesman", 97]],
"washington-capitals-detroit-red-wings-2026-12-17": [["Tom Chmielewski", "Referee", 18], ["Carter Sandlak", "Referee", 29], ["Julien Fournier", "Linesman", 56], ["Shawn Oliver", "Linesman", 66]],
"washington-capitals-st-louis-blues-2026-12-19": [["Chris Rooney", "Referee", 5], ["Justin Kea", "Referee", 36], ["James Tobias", "Linesman", 61], ["Matt MacPherson", "Linesman", 83]],
"winnipeg-jets-dallas-stars-2026-12-19": [["Pierre Lambert", "Referee", 25], ["Alex Lepkowski", "Referee", 44], ["Joe Mahon", "Linesman", 89], ["David Brisebois", "Linesman", 96]],
"winnipeg-jets-dallas-stars-2026-12-20": [["Corey Syvret", "Referee", 23], ["Pierre Lambert", "Referee", 25], ["Joe Mahon", "Linesman", 89], ["David Brisebois", "Linesman", 96]]
};
;
/* js/data/match-facts.js */
/* Written by tools/match_facts.py (what each field means is explained there) */
const MATCH_FACTS = {
"1-fc-union-berlin-tsg-hoffenheim-2026-12-20": {"goals": [["6", "away", "Adam Daghim", 14, null], ["14", "away", "Adam Hlozek", 10, null], ["43", "away", "Adam Daghim", 14, null], ["64", "away", "Vladimir Coufal", 34, null], ["79", "home", "Leopold Querfeld", 14, null], ["90", "away", "Valentin Lassig", 47, null]]},
"alaves-elche-2026-12-20": {"goals": [["59", "home", "Toni Martinez", 11, null], ["71", "home", "Lucas Boye", 15, null]]},
"anaheim-ducks-colorado-avalanche-2026-12-27": {"no": 618},
"anaheim-ducks-vancouver-canucks-2026-12-16": {"no": 549, "goals": [["1 05:43", "home", "Nikita Nesterenko", 13, 7], ["1 09:42", "away", "Luke Schenn", 2, 2], ["2 01:41", "home", "Beckett Sennecke", 45, 18], ["2 07:22", "away", "Brendan Gallagher", 7, 1], ["3 02:54", "home", "Cutter Gauthier", 61, 29], ["3 18:24", "home", "Alex Killorn", 17, 7]]},
"anaheim-ducks-vegas-golden-knights-2026-12-22": {"no": 600, "goals": [["1 08:11", "home", "Cutter Gauthier", 61, 30], ["1 15:54", "home", "Cutter Gauthier", 61, 31], ["1 16:54", "away", "Tomas Hertl", 48, 14], ["3 18:12", "home", "Leo Carlsson", 91, 11]]},
"arsenal-manchester-united-2026-12-20": {"goals": [["7", "home", "Christos Tzolis", 17, null], ["32", "home", "Piero Hincapie", 5, null], ["45'+4", "away", "Bruno Fernandes", 8, null], ["49", "home", "Kai Havertz", 29, null], ["52", "away", "Bruno Fernandes", 8, null]]},
"aston-villa-crystal-palace-2026-12-05": {"goals": [["13", "away", "Jean-Philippe Mateta", 14, null], ["35", "away", "Yeremy Pino", 10, null], ["42", "away", "Jean-Philippe Mateta", 14, null], ["79", "home", "Alysson", 47, null], ["84", "home", "Brian Madjo", 39, null], ["90'+5", "home", "Ibrahim Mbaye", 19, null]]},
"aston-villa-everton-2026-12-02": {"goals": [["7", "away", "Jake O'Brien", 15, null], ["60", "home", "Joao Gomes", 35, null], ["75", "home", "Brian Madjo", 39, null]]},
"aston-villa-leeds-2026-12-26": {"goals": [["16", "home", "Nicolas Jackson", 11, null], ["28", "home", "Ilia Gruev (own goal)", 44, null]]},
"atalanta-napoli-2026-12-20": {"goals": [["15", "away", "Rasmus Hjlund", 19, null], ["40", "home", "Franck Kessie", 19, null], ["45'+1", "away", "Scott McTominay", 8, null], ["65", "home", "Nikola Krstovic", 90, null]]},
"athletic-club-real-betis-2026-12-21": {"goals": [["10", "away", "Nelson Deossa", 18, null], ["49", "home", "Robert Navarro", 23, null], ["66", "home", "Nico Williams", 10, null]]},
"boston-bruins-florida-panthers-2026-12-15": {"no": 536, "goals": [["1 02:02", "away", "Sam Reinhart", 13, 15], ["1 10:20", "home", "Matthew Poitras", 51, 7], ["1 18:58", "away", "Sandis Vilmanis", 95, 5], ["3 01:16", "away", "Brady Tkachuk", 8, 17], ["3 06:44", "home", "Charlie McAvoy", 73, 3], ["3 13:48", "home", "Jonathan Aspirot", 45, 1], ["4 04:57", "home", "JJ Peterka", 10, 10]]},
"boston-bruins-new-jersey-devils-2026-12-12": {"no": 514, "goals": [["1 02:56", "away", "Marc McLaughlin", 21, 1], ["1 07:19", "home", "Charlie McAvoy", 73, 2], ["1 18:46", "away", "Timo Meier", 28, 13], ["2 04:59", "away", "Jack Hughes", 86, 16], ["2 05:35", "away", "Luke Hughes", 43, 13], ["2 12:46", "home", "Casey Mittelstadt", 11, 12], ["2 16:41", "away", "Timo Meier", 28, 14], ["3 03:34", "home", "Morgan Geekie", 39, 11]]},
"boston-bruins-new-york-islanders-2026-12-26": {"no": 602, "goals": [["1 01:35", "home", "Pavel Zacha", 18, 9], ["1 11:30", "away", "Simon Holmstrom", 92, 13], ["1 13:17", "home", "James Hagens", 44, 9], ["2 08:27", "home", "Pavel Zacha", 18, 10], ["3 03:07", "home", "Fraser Minten", 93, 12], ["3 16:27", "away", "Adam Pelech", 3, 3], ["3 16:49", "home", "Jonathan Aspirot", 45, 3]]},
"boston-bruins-philadelphia-flyers-2026-12-20": {"no": 576, "goals": [["1 07:57", "away", "Noah Cates", 27, 6], ["1 12:36", "away", "Noah Cates", 27, 7], ["1 16:44", "home", "Charlie McAvoy", 73, 4], ["2 14:37", "away", "Christian Dvorak", 22, 8], ["3 15:54", "away", "Michael Bunting", 58, 3]]},
"boston-bruins-st-louis-blues-2026-12-17": {"no": 551, "goals": [["1 02:56", "away", "Jake Neighbours", 63, 9], ["1 04:11", "away", "Mason McTavish", 83, 11], ["1 08:20", "away", "Alexey Toropchenko", 13, 1], ["2 04:22", "home", "Marat Khusnutdinov", 92, 6], ["2 10:30", "away", "Ross Johnston", 49, 1], ["2 12:28", "away", "Mason McTavish", 83, 12], ["2 16:47", "home", "Morgan Geekie", 39, 12], ["3 14:44", "home", "Sean Kuraly", 52, 2]]},
"bournemouth-brighton-2026-12-02": {"goals": []},
"bournemouth-coventry-2026-12-19": {"goals": [["45'+1", "home", "Antonio Silva", 14, null], ["89", "away", "Tatsuhiro Sakamoto", 7, null]]},
"bournemouth-hull-2026-12-05": {"goals": [["29", "away", "Lucas Gourna-Douath", 29, null], ["67", "away", "Mohamed Belloumi", 10, null]]},
"brentford-arsenal-2026-12-02": {"goals": [["29", "away", "Eberechi Eze", 10, null], ["88", "home", "Dango Ouattara", 11, null]]},
"brentford-newcastle-2026-12-19": {"goals": [["4", "home", "Dango Ouattara", 11, null], ["34", "away", "Harvey Barnes", 11, null], ["47", "away", "Joelinton", 7, null], ["51", "away", "Harvey Barnes", 11, null], ["57", "away", "Matias Fernandez-Pardo", 20, null]]},
"brighton-ipswich-2026-12-20": {"goals": [["36", "home", "Diego Gomez", 25, null], ["59", "home", "Diego Gomez", 25, null], ["68", "home", "Pascal Gross", 13, null], ["82", "home", "Yankuba Minteh", 11, null]]},
"buffalo-sabres-anaheim-ducks-2026-12-12": {"no": 518, "goals": [["1 12:54", "home", "Peyton Krebs", 19, 2], ["1 14:14", "away", "Cutter Gauthier", 61, 27], ["3 03:21", "away", "Ryan Poehling", 25, 5], ["3 05:53", "home", "Tage Thompson", 72, 19], ["4 00:48", "home", "Owen Power", 25, 5]]},
"buffalo-sabres-calgary-flames-2026-12-15": {"no": 537, "goals": [["1 07:08", "home", "Jason Zucker", 17, 3], ["2 16:51", "home", "Josh Norris", 9, 9], ["3 09:23", "away", "Yegor Sharangovich", 17, 8], ["3 13:36", "home", "Jason Zucker", 17, 4], ["3 16:04", "away", "Joel Farabee", 86, 12], ["3 19:56", "away", "Aydar Suniev", 61, 5], ["4 03:04", "home", "Tage Thompson", 72, 20]]},
"buffalo-sabres-los-angeles-kings-2026-12-20": {"no": 579, "goals": [["1 03:43", "home", "Josh Doan", 91, 6], ["1 08:17", "away", "Mats Zuccarello", 36, 6], ["2 12:45", "home", "Rasmus Dahlin", 26, 9], ["3 05:17", "home", "Zach Benson", 6, 11], ["3 05:34", "away", "Kevin Fiala", 22, 4], ["3 18:55", "home", "Zach Benson", 6, 12], ["3 19:44", "home", "Josh Doan", 91, 7]]},
"buffalo-sabres-montreal-canadiens-2026-12-18": {"no": 559, "goals": [["2 01:08", "away", "Nick Suzuki", 14, 13], ["2 04:24", "away", "Cole Caufield", 13, 14], ["2 17:40", "home", "Jack Quinn", 22, 18], ["3 08:01", "away", "Oliver Kapanen", 91, 7], ["3 10:29", "home", "Zach Metsa", 73, 1], ["3 19:00", "home", "Tage Thompson", 72, 21], ["4 00:13", "home", "Zach Benson", 6, 10]]},
"buffalo-sabres-new-jersey-devils-2026-12-26": {"no": 603, "goals": [["1 15:19", "home", "Tage Thompson", 72, 22], ["1 15:30", "home", "Josh Doan", 91, 9], ["2 05:19", "away", "Arseny Gritsyuk", 81, 16], ["3 02:57", "home", "Josh Doan", 91, 10], ["3 12:41", "home", "Beck Malenstyn", 29, 3], ["3 14:53", "home", "Tage Thompson", 72, 23]]},
"calgary-flames-vancouver-canucks-2026-12-26": {"no": 609, "goals": [["2 11:19", "away", "Brock Boeser", 6, 10], ["2 16:22", "home", "Simon Nemec", 71, 4], ["3 13:35", "home", "Jake Middleton", 55, 5]]},
"carolina-hurricanes-boston-bruins-2026-12-13": {"no": 527, "goals": [["1 01:45", "home", "Jordan Staal", 11, 2], ["1 15:49", "away", "Marat Khusnutdinov", 92, 5], ["2 06:03", "home", "William Carrier", 28, 3], ["2 18:17", "home", "Jackson Blake", 53, 12], ["3 11:13", "home", "Logan Stankoven", 22, 12]]},
"carolina-hurricanes-new-york-islanders-2026-12-11": {"no": 512, "goals": [["1 01:31", "home", "Andrei Svechnikov", 37, 15], ["1 08:01", "away", "Bo Horvat", 14, 11], ["2 19:17", "away", "Ondrej Palat", 81, 5], ["3 01:28", "home", "Seth Jarvis", 24, 4], ["4 00:56", "home", "Sebastian Aho", 20, 17]]},
"carolina-hurricanes-pittsburgh-penguins-2026-12-26": {"no": 606, "goals": [["1 13:38", "away", "Elmer Soderblom", 25, 2], ["1 17:54", "home", "Nikolaj Ehlers", 27, 8], ["2 10:58", "home", "Andrei Svechnikov", 37, 16], ["2 12:59", "away", "Rutger McGroarty", 2, 6], ["2 16:38", "home", "Eric Robinson", 50, 6], ["3 07:16", "home", "Logan Stankoven", 22, 14], ["3 07:36", "home", "Jordan Martinook", 48, 8], ["3 12:38", "home", "Seth Jarvis", 24, 7], ["3 15:48", "home", "Shayne Gostisbehere", 4, 6], ["3 18:29", "home", "Jackson Blake", 53, 15]]},
"celta-vigo-atletico-madrid-2026-12-20": {"goals": [["45'+2", "away", "Marcos Llorente", 14, null], ["84", "away", "David Hancko", 17, null]]},
"chelsea-aston-villa-2026-12-21": {"goals": [["9", "away", "Alysson", 47, null], ["37", "away", "Alysson", 47, null]]},
"chelsea-crystal-palace-2026-12-02": {"goals": [["49", "away", "Jean-Philippe Mateta", 14, null], ["90'+4", "home", "Levi Colwill", 6, null], ["90'+6", "home", "Estevao", 41, null]]},
"chicago-blackhawks-ottawa-senators-2026-12-20": {"no": 577, "goals": [["1 05:18", "away", "Jordan Spence", 10, 2], ["1 07:14", "away", "Drake Batherson", 19, 14], ["2 18:15", "away", "Michael Amadio", 22, 13], ["3 05:39", "away", "Drake Batherson", 19, 15], ["3 07:57", "home", "Sam Rinzel", 6, 4], ["3 17:55", "home", "Oliver Moore", 11, 6], ["3 18:53", "away", "Tim Stutzle", 18, 20]]},
"chicago-blackhawks-philadelphia-flyers-2026-12-27": {"no": 612},
"chicago-blackhawks-utah-mammoth-2026-12-12": {"no": 522, "goals": [["1 06:10", "home", "Teuvo Teravainen", 86, 5], ["1 10:20", "away", "Dmitri Simashev", 26, 7], ["1 18:40", "away", "Lawson Crouse", 67, 6], ["2 07:45", "away", "Lawson Crouse", 67, 7], ["2 08:44", "away", "Kevin Stenlund", 82, 3], ["3 03:34", "away", "Dylan Guenther", 11, 9], ["3 07:44", "away", "Barrett Hayton", 27, 5], ["3 12:40", "away", "Vincent Trocheck", 16, 10]]},
"colorado-avalanche-carolina-hurricanes-2026-12-18": {"no": 565, "goals": [["2 01:19", "home", "Devon Toews", 7, 12], ["2 10:34", "away", "Jordan Staal", 11, 3], ["2 16:13", "home", "T.J. Hughes", 13, 6], ["3 00:52", "away", "Sean Walker", 26, 8], ["3 03:15", "away", "Sebastian Aho", 20, 19], ["3 19:43", "home", "Cale Makar", 8, 8], ["4 04:47", "away", "Shayne Gostisbehere", 4, 5]]},
"colorado-avalanche-new-york-islanders-2026-12-16": {"no": 548, "goals": [["1 10:29", "away", "Matias Maccelli", 63, 4], ["1 16:19", "home", "Nicolas Roy", 10, 5], ["2 09:14", "home", "Nicolas Roy", 10, 6], ["2 13:47", "home", "Parker Kelly", 17, 7], ["3 02:30", "away", "Jean-Gabriel Pageau", 44, 3], ["3 10:01", "home", "Nicolas Roy", 10, 7], ["3 13:59", "away", "Matthew Kessel", 4, 1], ["3 19:28", "home", "Artturi Lehkonen", 62, 21]]},
"colorado-avalanche-seattle-kraken-2026-12-20": {"no": 584, "goals": [["1 10:16", "home", "Nathan MacKinnon", 29, 11], ["1 13:43", "away", "Matthew Wood", 71, 7], ["1 15:06", "away", "Brandon Montour", 62, 9], ["2 08:03", "home", "Zachary L'Heureux", 68, 1], ["2 10:42", "home", "Sam Malinski", 70, 1], ["3 00:23", "away", "Jared McCann", 19, 4], ["3 06:27", "away", "Matty Beniers", 10, 13], ["3 19:36", "home", "Nathan MacKinnon", 29, 12], ["4 02:03", "home", "Nazem Kadri", 91, 10]]},
"colorado-avalanche-utah-mammoth-2026-12-14": {"no": 534, "goals": [["1 06:27", "away", "Dmitri Simashev", 26, 8], ["2 13:21", "away", "Dmitri Simashev", 26, 9], ["2 15:54", "home", "Devon Toews", 7, 11], ["3 14:10", "home", "Brock Nelson", 11, 13], ["4 01:39", "away", "Dylan Guenther", 11, 10]]},
"colorado-avalanche-washington-capitals-2026-12-12": {"no": 524, "goals": [["2 03:58", "away", "Ilya Protas", 62, 5], ["3 11:35", "away", "Tom Wilson", 43, 5]]},
"columbus-blue-jackets-carolina-hurricanes-2026-12-15": {"no": 541, "goals": [["1 03:11", "away", "Jackson Blake", 53, 13], ["1 07:02", "away", "Nikolaj Ehlers", 27, 7], ["1 08:31", "home", "Damon Severson", 78, 4], ["1 08:53", "away", "Jaccob Slavin", 74, 3], ["1 16:04", "away", "Logan Stankoven", 22, 13], ["1 17:57", "home", "Luca Del Bel Belluz", 93, 5], ["2 02:53", "away", "K'Andre Miller", 19, 2], ["2 11:53", "away", "Seth Jarvis", 24, 5], ["3 00:58", "away", "Sebastian Aho", 20, 18], ["3 19:03", "away", "Jackson Blake", 53, 14]]},
"columbus-blue-jackets-edmonton-oilers-2026-12-27": {"no": 613},
"columbus-blue-jackets-los-angeles-kings-2026-12-19": {"no": 572, "goals": [["1 03:28", "away", "Alex Laferriere", 14, 12], ["1 10:03", "away", "Alex Laferriere", 14, 13], ["1 19:57", "home", "Denton Mateychuk", 5, 5], ["2 16:14", "away", "Alex Laferriere", 14, 14], ["3 01:46", "home", "Adam Fantilli", 19, 10], ["3 03:05", "away", "Alex Turcotte", 15, 3], ["3 03:46", "home", "Damon Severson", 78, 5], ["3 09:08", "home", "Charlie Coyle", 3, 10], ["3 13:01", "away", "Mikey Anderson", 44, 3], ["3 15:01", "home", "Cole Sillinger", 4, 7]]},
"columbus-blue-jackets-montreal-canadiens-2026-12-12": {"no": 515, "goals": [["1 05:37", "away", "Cole Caufield", 13, 13], ["1 09:06", "home", "Matthew Knies", 89, 9], ["1 11:01", "away", "Juraj Slafkovsky", 20, 6], ["3 04:50", "away", "Zachary Bolduc", 76, 8], ["3 09:22", "away", "Dylan Larkin", 89, 5], ["3 17:16", "away", "Phillip Danault", 24, 4], ["3 19:23", "home", "Isac Lundestrom", 21, 2]]},
"columbus-blue-jackets-montreal-canadiens-2026-12-22": {"no": 594, "goals": [["1 19:35", "away", "Dylan Larkin", 89, 8], ["2 01:04", "home", "Cole Sillinger", 4, 8], ["2 02:25", "away", "Jake Evans", 71, 5], ["2 08:39", "home", "Ivan Provorov", 9, 3], ["2 12:52", "home", "Matthew Knies", 89, 11], ["3 02:20", "away", "Zachary Bolduc", 76, 9], ["4 02:11", "home", "Charlie Coyle", 3, 11]]},
"columbus-blue-jackets-seattle-kraken-2026-12-17": {"no": 556, "goals": [["1 05:29", "home", "Luca Del Bel Belluz", 93, 6], ["1 15:11", "away", "Ryan Winterton", 26, 7], ["2 05:54", "away", "Ryan Winterton", 26, 8], ["2 09:07", "home", "Cole Sillinger", 4, 6], ["2 11:04", "home", "Zach Werenski", 8, 9], ["3 18:12", "away", "Kaapo Kakko", 84, 7], ["4 03:55", "home", "Matthew Knies", 89, 10]]},
"coventry-aston-villa-2026-12-13": {"goals": [["13", "away", "Nicolas Jackson", 11, null], ["18", "away", "Johan Manzambi", 44, null], ["49", "away", "Nicolas Jackson", 11, null], ["78", "away", "Alysson", 47, null], ["80", "away", "Alysson", 47, null], ["89", "away", "Nicolas Jackson", 11, null]]},
"coventry-ipswich-2026-12-01": {"goals": [["42", "home", "Brandon Thomas-Asante", 23, null], ["88", "home", "Brandon Thomas-Asante", 23, null]]},
"dallas-stars-calgary-flames-2026-12-22": {"no": 597, "goals": [["1 07:47", "home", "Wyatt Johnston", 53, 17], ["1 14:36", "home", "Jason Robertson", 21, 19], ["2 09:51", "home", "Joel Kiviranta", 22, 4], ["2 13:59", "away", "Jake Middleton", 55, 4], ["2 19:07", "home", "Jamie Benn", 14, 9], ["3 02:12", "home", "Oskar Back", 10, 1], ["3 08:51", "away", "Matvei Gridin", 92, 8]]},
"dallas-stars-st-louis-blues-2026-12-12": {"no": 523, "goals": [["1 04:48", "home", "Justin Hryckowian", 49, 4], ["1 05:55", "home", "Tyler Myers", 57, 1], ["1 09:38", "away", "Mason McTavish", 83, 10], ["2 05:29", "home", "Esa Lindell", 23, 1], ["2 11:16", "away", "Jake Neighbours", 63, 8], ["2 12:06", "away", "Dylan Holloway", 81, 10], ["2 13:51", "home", "Wyatt Johnston", 53, 12], ["3 06:18", "home", "Arttu Hyry", 25, 7], ["3 07:58", "home", "Mikko Rantanen", 96, 16], ["3 10:22", "home", "Jason Robertson", 21, 17], ["3 10:57", "away", "Jimmy Snuggerud", 21, 19], ["3 12:31", "home", "Wyatt Johnston", 53, 13]]},
"dallas-stars-washington-capitals-2026-12-15": {"no": 546, "goals": [["1 12:07", "home", "Mikko Rantanen", 96, 17], ["2 02:04", "away", "Aliaksei Protas", 21, 4], ["2 09:40", "away", "Alex Ovechkin", 8, 3], ["3 08:31", "away", "Cole Hutson", 44, 14]]},
"deportivo-real-madrid-2026-12-20": {"goals": [["20", "away", "Kylian Mbappe", 10, null], ["65", "away", "Kylian Mbappe", 10, null], ["78", "away", "Jude Bellingham", 5, null]]},
"detroit-red-wings-florida-panthers-2026-12-12": {"no": 521, "goals": [["1 00:32", "home", "Michael Brandsegg-Nygard", 28, 5], ["1 10:12", "away", "Sam Reinhart", 13, 14], ["2 10:45", "away", "Seth Jones", 3, 5], ["2 13:25", "away", "Anton Lundell", 15, 10], ["3 04:05", "away", "Gustav Forsling", 42, 3], ["3 04:20", "home", "Carter Mazur", 34, 2], ["3 08:16", "home", "Alex DeBrincat", 93, 11], ["3 18:11", "home", "Andrew Copp", 18, 7]]},
"detroit-red-wings-los-angeles-kings-2026-12-15": {"no": 538, "goals": [["2 06:41", "home", "Viktor Arvidsson", 33, 10], ["2 10:19", "home", "Emmitt Finnie", 58, 12], ["2 13:06", "home", "Justin Faulk", 72, 5]]},
"detroit-red-wings-new-york-rangers-2026-12-11": {"no": 510, "goals": [["1 03:10", "away", "Adam Fox", 23, 3], ["1 12:45", "away", "Will Cuylle", 50, 11], ["1 17:49", "away", "Vladislav Gavrikov", 44, 3], ["2 08:15", "away", "Mika Zibanejad", 93, 10], ["2 08:48", "home", "Lucas Raymond", 23, 12], ["2 09:34", "home", "J.T. Compher", 37, 6], ["2 13:35", "home", "Alex DeBrincat", 93, 10], ["3 19:21", "home", "Justin Faulk", 72, 4], ["4 01:25", "away", "Will Cuylle", 50, 12]]},
"detroit-red-wings-tampa-bay-lightning-2026-12-20": {"no": 578, "goals": [["2 09:41", "away", "Nikita Kucherov", 86, 13], ["2 11:42", "home", "Justin Faulk", 72, 6], ["2 16:37", "home", "Simon Edvinsson", 77, 1], ["3 13:46", "home", "J.T. Compher", 37, 8], ["3 18:13", "home", "Alex DeBrincat", 93, 13]]},
"detroit-red-wings-toronto-maple-leafs-2026-12-22": {"no": 595, "goals": [["1 00:35", "away", "Jack Roslovic", 96, 12], ["1 01:49", "home", "Kirby Dach", 17, 3], ["1 13:15", "home", "Albert Johansson", 20, 1], ["2 15:43", "home", "Marco Kasper", 92, 3], ["3 11:00", "home", "Andrew Copp", 18, 8], ["3 15:03", "away", "Auston Matthews", 34, 17], ["3 17:30", "away", "John Tavares", 91, 8], ["3 19:08", "home", "Alex DeBrincat", 93, 14], ["3 19:48", "home", "Lucas Raymond", 23, 14]]},
"edmonton-oilers-anaheim-ducks-2026-12-20": {"no": 583, "goals": [["2 09:52", "home", "Leon Draisaitl", 29, 32], ["2 14:10", "away", "Mikael Granlund", 64, 10], ["3 03:50", "home", "Connor McDavid", 97, 26], ["3 11:34", "home", "Kasperi Kapanen", 42, 8], ["3 19:18", "away", "Judd Caulfield", 28, 8]]},
"edmonton-oilers-dallas-stars-2026-12-17": {"no": 557, "goals": [["1 06:41", "home", "Leon Draisaitl", 29, 30], ["1 16:25", "home", "Owen Michaels", 43, 4], ["2 00:49", "home", "Leon Draisaitl", 29, 31], ["3 02:05", "home", "Connor McDavid", 97, 23], ["3 03:54", "away", "Jason Robertson", 21, 18], ["3 16:20", "home", "Connor McDavid", 97, 24]]},
"edmonton-oilers-utah-mammoth-2026-12-19": {"no": 569, "goals": [["1 08:25", "home", "Mathieu Joseph", 21, 7], ["2 17:16", "home", "Evan Bouchard", 2, 14], ["3 04:20", "away", "John Marino", 6, 3], ["3 12:36", "away", "John Marino", 6, 4], ["4 00:47", "home", "Connor McDavid", 97, 25]]},
"everton-liverpool-2026-11-29": {"goals": [["5", "away", "Dominik Szoboszlai", 8, null], ["25", "home", "Jeremie Frimpong (own goal)", 30, null]]},
"everton-sunderland-2026-12-26": {"goals": [["41", "away", "Nilson Angulo", 10, null], ["70", "away", "Noah Sadiki", 27, null]]},
"feyenoord-rotterdam-fc-twente-2026-12-20": {"goals": [["9", "home", "Gjivai Zechiel", 8, null], ["55", "away", "Daouda Weidmann", 8, null], ["65", "away", "Daouda Weidmann", 8, null], ["71", "away", "Younes Taha", 10, null], ["77", "away", "Kristian Hlynsson", 14, null]]},
"fiorentina-bologna-2026-12-20": {"goals": [["12", "home", "Mateo Pellegrino", 32, null], ["51", "away", "Matteo Darmian", 36, null], ["66", "away", "Roberto Piccoli", 91, null], ["87", "away", "Jens Odgaard", 21, null]]},
"florida-panthers-calgary-flames-2026-12-19": {"no": 568, "goals": [["1 04:18", "home", "Matthew Tkachuk", 19, 9], ["1 15:21", "home", "Carter Verhaeghe", 23, 14], ["1 17:13", "home", "Sam Reinhart", 13, 16], ["2 01:59", "away", "Matvei Gridin", 92, 7], ["2 13:17", "home", "Seth Jones", 3, 7]]},
"florida-panthers-st-louis-blues-2026-12-21": {"no": 586, "goals": [["1 06:07", "away", "Pavel Buchnevich", 89, 8], ["1 08:13", "home", "Matthew Tkachuk", 19, 10], ["1 16:37", "home", "Gustav Forsling", 42, 4], ["1 18:05", "away", "Dylan Holloway", 81, 13], ["1 19:14", "away", "Jake Neighbours", 63, 10], ["2 08:09", "away", "Jimmy Snuggerud", 21, 21], ["2 13:13", "home", "Sam Reinhart", 13, 17], ["2 19:18", "home", "Aleksander Barkov", 16, 4], ["3 02:06", "home", "Carter Verhaeghe", 23, 15], ["3 05:01", "away", "Robert Thomas", 18, 8], ["3 15:52", "away", "Connor McMichael", 77, 5], ["3 17:56", "away", "Colton Parayko", 55, 5]]},
"florida-panthers-tampa-bay-lightning-2026-12-26": {"no": 601, "goals": [["1 18:18", "home", "Sam Reinhart", 13, 18], ["2 00:37", "home", "Brady Tkachuk", 8, 18], ["2 11:40", "home", "Carter Verhaeghe", 23, 16], ["2 17:52", "away", "John Carlson", 74, 9], ["3 05:41", "home", "Brad Marchand", 63, 3]]},
"forest-chelsea-2026-11-27": {"goals": [["5", "home", "Igor Jesus", 11, null], ["51", "home", "Morgan Gibbs-White", 10, null], ["54", "away", "Emmanuel Emegha", 22, null], ["72", "home", "Morgan Gibbs-White", 10, null], ["89", "away", "Emmanuel Emegha", 22, null]]},
"fulham-brentford-2026-12-12": {"goals": [["5", "away", "Jaidon Anthony", 19, null], ["12", "away", "Keane Lewis-Potter", 23, null]]},
"fulham-brighton-2026-12-26": {"goals": [["6", "away", "Jack Hinshelwood", 8, null], ["50", "away", "Jack Hinshelwood", 8, null], ["57", "away", "Charalambos Kostoulas", 19, null], ["90", "away", "Yasin Ayari", 26, null]]},
"genoa-udinese-2026-12-20": {"goals": [["68", "away", "Oier Zarraga", 6, null], ["77", "away", "Idrissa Gueye", 7, null]]},
"getafe-levante-2026-12-20": {"goals": [["90'+1", "home", "Enes Unal", 19, null]]},
"go-ahead-eagles-ajax-amsterdam-2026-12-20": {"goals": []},
"hull-liverpool-2026-12-26": {"goals": [["45'+1", "away", "Alexis Mac Allister", 10, null], ["60", "home", "John Egan", 15, null]]},
"hull-nottingham-forest-2026-12-02": {"goals": [["43", "away", "Ryan Yates", 22, null], ["45'+10", "home", "Oliver McBurnie", 9, null]]},
"hull-tottenham-2026-12-14": {"goals": [["10", "home", "Antonin Kinsky (own goal)", 31, null], ["21", "home", "Oliver McBurnie", 9, null]]},
"ipswich-aston-villa-2026-11-28": {"goals": [["16", "away", "Alysson", 47, null], ["18", "home", "Emersonn", 19, null], ["26", "away", "Joao Gomes", 35, null], ["56", "home", "Leif Davis", 3, null]]},
"ipswich-brentford-2026-12-26": {"goals": []},
"ipswich-newcastle-2026-12-12": {"goals": [["1", "away", "Matias Fernandez-Pardo", 20, null], ["7", "away", "Matias Fernandez-Pardo", 20, null], ["9", "away", "Dara O'Shea (own goal)", 26, null]]},
"leeds-coventry-2026-11-28": {"goals": [["40", "home", "Dominic Calvert-Lewin", 9, null], ["45", "home", "Sean Longstaff", 8, null], ["66", "home", "Sean Longstaff", 8, null]]},
"leeds-fulham-2026-12-19": {"goals": [["78", "home", "Dominic Calvert-Lewin", 9, null], ["86", "home", "Daniel James", 7, null], ["90'+2", "home", "Dominic Calvert-Lewin", 9, null]]},
"leeds-ipswich-2026-12-05": {"goals": [["4", "home", "Dominic Calvert-Lewin", 9, null], ["68", "away", "Florentino", 12, null], ["90'+1", "home", "Dominic Calvert-Lewin", 9, null]]},
"liverpool-leeds-2026-12-12": {"goals": []},
"liverpool-sunderland-2026-12-02": {"goals": [["9", "home", "Florian Wirtz", 7, null], ["33", "away", "Wilson Isidor", 18, null], ["90'+5", "home", "Bradley Barcola", 29, null]]},
"liverpool-tottenham-2026-12-19": {"goals": [["37", "home", "Cody Gakpo", 18, null], ["55", "away", "James Maddison", 10, null], ["83", "home", "Cody Gakpo", 18, null]]},
"los-angeles-kings-utah-mammoth-2026-12-26": {"no": 610, "goals": [["1 19:04", "home", "Kevin Fiala", 22, 5], ["2 15:56", "home", "Kevin Fiala", 22, 6], ["3 07:54", "home", "Adrian Kempe", 9, 14], ["3 16:28", "home", "Adrian Kempe", 9, 15]]},
"los-angeles-kings-vancouver-canucks-2026-12-12": {"no": 525, "goals": [["1 05:28", "away", "Drew O'Connor", 18, 5], ["2 00:42", "home", "Alex Laferriere", 14, 11], ["2 06:28", "away", "Elias Pettersson", 25, 4], ["2 16:59", "home", "Adrian Kempe", 9, 9], ["3 14:22", "away", "Marco Rossi", 23, 8]]},
"man-city-chelsea-2026-12-12": {"goals": [["20", "away", "Levi Colwill", 6, null], ["52", "home", "Erling Haaland", 9, null], ["62", "home", "Iliman Ndiaye", 7, null], ["74", "away", "Morgan Rogers", 17, null], ["78", "away", "Cole Palmer", 10, null], ["84", "home", "Levi Colwill (own goal)", 6, null]]},
"man-city-leeds-2026-12-02": {"goals": [["28", "home", "Enzo Fernandez", 17, null], ["40", "home", "Erling Haaland", 9, null]]},
"man-utd-brentford-2026-11-28": {"goals": [["19", "away", "Callum Wilson", 13, null], ["32", "away", "Callum Wilson", 13, null], ["82", "away", "Kristoffer Ajer", 20, null], ["90'+1", "away", "Kevin Schade", 7, null]]},
"manchester-city-hull-2026-12-19": {"goals": [["42", "home", "Erling Haaland", 9, null], ["76", "home", "Erling Haaland", 9, null], ["86", "away", "Ilyas Ansah", 28, null]]},
"minnesota-wild-anaheim-ducks-2026-12-18": {"no": 564, "goals": [["1 09:16", "away", "Leo Carlsson", 91, 10], ["1 16:36", "home", "Ryan Hartman", 38, 7], ["1 19:22", "away", "Nico Myatovic", 48, 1], ["2 10:32", "home", "Matt Boldy", 12, 17], ["3 02:56", "home", "Joel Eriksson Ek", 14, 14]]},
"minnesota-wild-los-angeles-kings-2026-12-22": {"no": 598, "goals": [["1 04:21", "away", "Adrian Kempe", 9, 11], ["1 07:19", "home", "Quinn Hughes", 43, 9], ["1 09:12", "away", "Andre Lee", 47, 5], ["1 13:00", "away", "Joel Armia", 40, 5], ["1 13:20", "home", "Marcus Foligno", 17, 2], ["1 17:14", "away", "Alex Laferriere", 14, 15], ["1 17:24", "home", "Zach Bogosian", 24, 3], ["2 00:34", "away", "Adrian Kempe", 9, 12], ["2 06:11", "away", "Quinton Byfield", 55, 10], ["2 14:51", "away", "Corey Perry", 90, 3], ["2 19:15", "away", "Artemi Panarin", 10, 14], ["3 03:34", "away", "Adrian Kempe", 9, 13]]},
"minnesota-wild-montreal-canadiens-2026-12-19": {"no": 573, "goals": [["1 05:24", "away", "Cole Caufield", 13, 15], ["1 13:06", "away", "Nick Suzuki", 14, 14], ["2 16:40", "home", "Kirill Kaprizov", 97, 22], ["3 05:11", "home", "Bobby Brink", 10, 8], ["3 06:33", "away", "Alex Newhook", 15, 8], ["3 08:25", "home", "Kirill Kaprizov", 97, 23], ["4 00:36", "away", "Dylan Larkin", 89, 7]]},
"minnesota-wild-toronto-maple-leafs-2026-12-15": {"no": 544, "goals": [["1 01:23", "home", "Ryan Hartman", 38, 5], ["1 09:05", "away", "John Tavares", 91, 7], ["1 17:20", "away", "Easton Cowan", 53, 10], ["3 18:33", "home", "Ryan Hartman", 38, 6], ["4 04:18", "home", "Blake Coleman", 20, 14]]},
"minnesota-wild-winnipeg-jets-2026-12-12": {"no": 517, "goals": [["1 02:36", "away", "Mark Scheifele", 55, 13], ["1 11:44", "home", "Maxim Shabanov", 49, 12], ["1 12:23", "home", "Joel Eriksson Ek", 14, 13], ["3 14:48", "home", "Michael McCarron", 47, 7]]},
"minnesota-wild-winnipeg-jets-2026-12-26": {"no": 608, "goals": [["1 02:23", "away", "Noah Gregor", 73, 1], ["1 03:43", "away", "Dawson Mercer", 19, 7], ["2 15:30", "home", "Quinn Hughes", 43, 10], ["2 19:44", "home", "Matt Boldy", 12, 18], ["3 15:41", "away", "Morgan Barron", 36, 12]]},
"montreal-canadiens-dallas-stars-2026-12-27": {"no": 615},
"montreal-canadiens-edmonton-oilers-2026-12-14": {"no": 533, "goals": [["1 10:42", "home", "Noah Dobson", 53, 2], ["1 12:43", "away", "Connor McDavid", 97, 22], ["1 14:26", "home", "Dylan Larkin", 89, 6], ["1 16:43", "home", "Juraj Slafkovsky", 20, 7], ["2 08:18", "home", "Oliver Kapanen", 91, 6]]},
"montreal-canadiens-toronto-maple-leafs-2026-12-26": {"no": 604, "goals": [["1 08:06", "home", "Oliver Kapanen", 91, 8], ["1 08:38", "away", "Brandon Duhaime", 24, 3], ["2 13:36", "home", "Nick Suzuki", 14, 15], ["3 18:00", "away", "Auston Matthews", 34, 18], ["4 02:44", "home", "Zachary Bolduc", 76, 10]]},
"nashville-predators-detroit-red-wings-2026-12-26": {"no": 607, "goals": [["3 10:38", "home", "Mavrik Bourque", 22, 5], ["3 11:31", "away", "Albert Johansson", 20, 2], ["3 12:26", "home", "Filip Forsberg", 9, 14], ["3 18:52", "home", "Ross Colton", 79, 10]]},
"nashville-predators-seattle-kraken-2026-12-15": {"no": 543, "goals": [["1 01:08", "home", "Ryan O'Reilly", 90, 12], ["1 02:30", "away", "Adam Larsson", 6, 1], ["1 14:51", "away", "Vince Dunn", 29, 8], ["2 01:20", "away", "Jordan Eberle", 7, 11], ["2 13:48", "away", "Jordan Eberle", 7, 12], ["2 16:21", "home", "Jonathan Marchessault", 81, 10], ["3 06:35", "away", "Bobby McMann", 74, 5], ["3 07:16", "away", "Matthew Wood", 71, 6], ["3 09:50", "away", "Matty Beniers", 10, 10], ["3 14:24", "away", "Matty Beniers", 10, 11]]},
"nashville-predators-winnipeg-jets-2026-12-22": {"no": 596, "goals": [["1 03:55", "away", "Kyle Connor", 81, 27], ["2 18:32", "away", "Morgan Barron", 36, 11], ["2 19:31", "home", "Ryan O'Reilly", 90, 13], ["3 03:35", "home", "Nino Niederreiter", 28, 1]]},
"nec-nijmegen-ado-den-haag-2026-12-20": {"goals": [["18", "home", "Dusan Tadic", 10, null], ["73", "home", "Jamiro Monteiro", 35, null], ["76", "home", "Bryan Linssen", 30, null]]},
"new-jersey-devils-boston-bruins-2026-12-19": {"no": 567, "goals": [["1 04:24", "away", "JJ Peterka", 10, 11], ["1 09:20", "home", "Arseny Gritsyuk", 81, 15], ["1 12:35", "home", "Nico Hischier", 13, 19], ["2 07:24", "home", "Anthony Mantha", 39, 6], ["2 16:42", "home", "Luke Hughes", 43, 14], ["3 16:39", "away", "Jonathan Aspirot", 45, 2], ["3 19:51", "home", "Jack Hughes", 86, 17]]},
"new-jersey-devils-boston-bruins-2026-12-27": {"no": 616},
"new-jersey-devils-nashville-predators-2026-12-20": {"no": 581, "goals": [["1 04:10", "home", "Timo Meier", 28, 15], ["2 07:23", "away", "Adam Wilsby", 2, 3], ["2 11:06", "home", "Timo Meier", 28, 16], ["3 09:17", "away", "Nils Hoglander", 21, 7], ["3 12:09", "away", "Shane Wright", 15, 6]]},
"new-jersey-devils-new-york-rangers-2026-12-15": {"no": 539, "goals": [["1 05:11", "home", "Declan Chisholm", 47, 4], ["1 06:12", "home", "Arseny Gritsyuk", 81, 14], ["3 04:26", "away", "Alexis Lafreniere", 13, 12], ["3 12:14", "away", "Tye Kartye", 24, 10], ["3 19:47", "away", "Mika Zibanejad", 93, 11]]},
"new-jersey-devils-toronto-maple-leafs-2026-12-17": {"no": 553, "goals": [["1 03:22", "home", "Nico Hischier", 13, 18], ["2 08:57", "home", "Connor Brown", 16, 14], ["3 19:56", "away", "Kirill Marchenko", 86, 7]]},
"new-york-islanders-boston-bruins-2026-12-22": {"no": 591, "goals": [["1 00:54", "home", "Matthew Schaefer", 48, 12], ["1 02:32", "home", "Matthew Schaefer", 48, 13], ["2 00:07", "away", "JJ Peterka", 10, 12], ["2 13:14", "home", "Kyle MacLean", 32, 1], ["2 15:44", "home", "Quinn Finley", 12, 3], ["3 06:13", "away", "Pavel Zacha", 18, 8], ["3 16:52", "home", "Simon Holmstrom", 92, 12]]},
"new-york-islanders-new-york-rangers-2026-12-20": {"no": 582, "goals": [["1 04:11", "away", "Gabe Perreault", 94, 8], ["2 03:53", "away", "Alexis Lafreniere", 13, 15], ["2 06:06", "home", "Matthew Schaefer", 48, 10], ["2 09:24", "home", "Quinn Finley", 12, 2], ["3 00:36", "home", "Jean-Gabriel Pageau", 44, 4], ["3 18:15", "away", "Alexis Lafreniere", 13, 16], ["4 01:47", "home", "Matthew Schaefer", 48, 11]]},
"new-york-islanders-ottawa-senators-2026-12-27": {"no": 617},
"new-york-rangers-columbus-blue-jackets-2026-12-13": {"no": 528, "goals": [["1 04:36", "away", "Luca Del Bel Belluz", 93, 4], ["2 17:13", "home", "Will Cuylle", 50, 13], ["3 13:18", "home", "Vladimir Tarasenko", 91, 1]]},
"new-york-rangers-nashville-predators-2026-12-18": {"no": 561, "goals": [["2 06:02", "away", "Adam Wilsby", 2, 2], ["2 11:16", "home", "Mika Zibanejad", 93, 12], ["2 18:10", "away", "Filip Forsberg", 9, 13], ["3 00:27", "away", "Jack Drury", 18, 4], ["3 10:05", "away", "Mavrik Bourque", 22, 4], ["3 17:10", "away", "Steven Stamkos", 91, 19]]},
"new-york-rangers-new-jersey-devils-2026-12-22": {"no": 592, "goals": [["2 04:41", "home", "Vladimir Tarasenko", 91, 2], ["2 10:28", "home", "Pavel Dorofeyev", 16, 7], ["2 10:58", "away", "Jack Hughes", 86, 18], ["2 15:19", "home", "Mika Zibanejad", 93, 13], ["3 06:42", "away", "Anton Silaev", 52, 1]]},
"newcastle-man-utd-2026-12-02": {"goals": [["30", "home", "Harvey Barnes", 11, null], ["85", "home", "Harvey Barnes", 11, null], ["88", "away", "Luke Shaw", 23, null]]},
"newcastle-manchester-city-2026-12-26": {"goals": [["17", "away", "Erling Haaland", 9, null], ["41", "home", "Jacob Murphy", 23, null], ["44", "away", "Jeremy Doku", 11, null]]},
"nottingham-forest-everton-2026-12-20": {"goals": [["42", "home", "Dan Ndoye", 14, null], ["60", "home", "Liam Delap", 19, null], ["75", "away", "Harrison Armstrong", 45, null]]},
"ottawa-senators-buffalo-sabres-2026-12-14": {"no": 531, "goals": [["1 06:31", "home", "Claude Giroux", 28, 7], ["1 06:46", "home", "Tim Stutzle", 18, 18], ["2 03:22", "away", "Rasmus Dahlin", 26, 8], ["2 15:46", "home", "Tim Stutzle", 18, 19], ["2 18:34", "away", "Zach Benson", 6, 9], ["3 13:02", "away", "Jack Quinn", 22, 17], ["4 02:02", "away", "Konsta Helenius", 94, 4]]},
"ottawa-senators-chicago-blackhawks-2026-12-18": {"no": 560, "goals": [["1 15:56", "away", "Tyler Bertuzzi", 59, 8], ["3 01:30", "away", "Oliver Moore", 11, 4], ["3 11:33", "away", "Artyom Levshunov", 55, 2], ["3 12:43", "home", "Andre Burakovsky", 95, 2], ["3 17:16", "away", "Oliver Moore", 11, 5], ["3 19:59", "away", "Teuvo Teravainen", 86, 6]]},
"ottawa-senators-edmonton-oilers-2026-12-12": {"no": 520, "goals": [["4 01:07", "away", "Ryan Nugent-Hopkins", 93, 5]]},
"philadelphia-flyers-calgary-flames-2026-12-11": {"no": 511, "goals": [["1 05:00", "home", "Owen Tippett", 74, 6], ["1 09:19", "home", "Tyson Foerster", 71, 7], ["2 14:45", "home", "Tyson Foerster", 71, 8], ["3 07:25", "home", "Tyson Foerster", 71, 9]]},
"philadelphia-flyers-columbus-blue-jackets-2026-12-21": {"no": 587, "goals": [["1 03:53", "home", "Christian Dvorak", 22, 9], ["2 06:09", "home", "Cole Knuble", 54, 7], ["2 08:33", "away", "Adam Fantilli", 19, 11], ["2 18:12", "home", "Travis Konecny", 11, 8], ["3 08:38", "away", "Kent Johnson", 91, 11], ["3 19:23", "away", "Sean Monahan", 23, 2], ["4 02:18", "away", "Adam Fantilli", 19, 12]]},
"philadelphia-flyers-detroit-red-wings-2026-12-18": {"no": 562, "goals": [["1 01:57", "away", "J.T. Compher", 37, 7], ["1 17:14", "home", "Christian Dvorak", 22, 7], ["2 03:22", "home", "Denver Barkey", 86, 7], ["2 11:52", "home", "Denver Barkey", 86, 8], ["2 14:58", "away", "Keegan Kolesar", 55, 3], ["3 00:25", "home", "Tyson Foerster", 71, 10], ["3 15:55", "home", "Trevor Zegras", 46, 7]]},
"philadelphia-flyers-florida-panthers-2026-12-14": {"no": 532, "goals": [["1 15:24", "home", "Matvei Michkov", 39, 15], ["2 03:19", "home", "Trevor Zegras", 46, 6], ["2 09:28", "home", "Owen Tippett", 74, 7], ["2 10:21", "away", "Lars Eller", 20, 5], ["3 07:51", "away", "Sam Bennett", 9, 14], ["3 10:04", "away", "Seth Jones", 3, 6]]},
"philadelphia-flyers-new-york-rangers-2026-12-16": {"no": 547, "goals": [["1 02:22", "home", "Matvei Michkov", 39, 16], ["1 19:49", "home", "Sean Couturier", 14, 3], ["2 02:19", "home", "Denver Barkey", 86, 6], ["3 11:23", "away", "Alexis Lafreniere", 13, 13], ["3 13:06", "away", "Alexis Lafreniere", 13, 14], ["3 19:43", "home", "Christian Dvorak", 22, 6]]},
"pittsburgh-penguins-buffalo-sabres-2026-12-22": {"no": 593, "goals": [["1 01:29", "home", "Rutger McGroarty", 2, 5], ["1 05:24", "away", "Olen Zellweger", 8, 4], ["2 03:02", "away", "Jason Polin", 41, 1], ["2 04:31", "home", "Elmer Soderblom", 25, 1], ["2 14:39", "home", "Nick Blankenburg", 77, 2], ["2 19:50", "away", "Josh Doan", 91, 8], ["3 12:59", "away", "Zach Benson", 6, 13]]},
"pittsburgh-penguins-los-angeles-kings-2026-12-17": {"no": 554, "goals": [["1 05:04", "home", "Atley Calvert", 84, 3], ["1 12:08", "away", "Adrian Kempe", 9, 10], ["1 14:13", "home", "Sidney Crosby", 87, 11], ["3 12:59", "away", "Kevin Fiala", 22, 3], ["4 04:45", "away", "Erik Haula", 56, 6]]},
"pittsburgh-penguins-seattle-kraken-2026-12-18": {"no": 563, "goals": [["1 02:41", "home", "Hendrix Lapierre", 22, 6], ["1 11:03", "away", "Jordan Eberle", 7, 13], ["1 14:00", "home", "Tommy Novak", 18, 13], ["2 07:23", "away", "Jordan Eberle", 7, 14], ["2 16:46", "away", "Matty Beniers", 10, 12], ["2 18:36", "home", "Rutger McGroarty", 2, 4], ["3 02:57", "away", "Jacob Melanson", 63, 3], ["3 05:07", "home", "Erik Karlsson", 65, 5], ["4 01:52", "home", "Erik Karlsson", 65, 6]]},
"pittsburgh-penguins-tampa-bay-lightning-2026-12-15": {"no": 540, "goals": [["1 09:41", "home", "Samuel Girard", 49, 5], ["1 17:02", "home", "Bryan Rust", 17, 4], ["2 08:42", "away", "Charle-Edouard D'Astous", 51, 5], ["2 11:28", "home", "Rickard Rakell", 67, 11], ["2 17:26", "home", "Ben Kindel", 81, 7], ["3 00:52", "home", "Erik Karlsson", 65, 4], ["3 01:30", "away", "Gage Goncalves", 93, 4], ["3 16:31", "home", "Tommy Novak", 18, 12]]},
"psv-eindhoven-pec-zwolle-2026-12-20": {"goals": [["52", "home", "Ricardo Pepi", 9, null]]},
"rayo-vallecano-malaga-2026-12-20": {"goals": [["3", "away", "Adrian Nino", 21, null], ["23", "home", "Alfonso Herrero (own goal)", 1, null], ["50", "home", "Adria Pedrosa", 17, null], ["52", "home", "Jorge de Frutos", 19, null], ["82", "away", "Adrian Nino", 21, null]]},
"san-jose-sharks-los-angeles-kings-2026-12-11": {"no": 513, "goals": [["1 03:49", "home", "Sam Dickinson", 6, 2], ["1 11:06", "away", "Alex Laferriere", 14, 10], ["2 07:57", "home", "Will Smith", 2, 12], ["2 08:08", "away", "Artemi Panarin", 10, 13], ["2 19:09", "home", "Michael Misa", 77, 7], ["3 11:00", "home", "Jacob Trouba", 65, 3], ["3 18:08", "home", "Ivar Stenberg", 41, 13]]},
"san-jose-sharks-vancouver-canucks-2026-12-14": {"no": 535, "goals": [["1 01:50", "home", "Luca Cagnoni", 42, 2], ["1 15:20", "away", "Luke Schenn", 2, 1], ["1 19:13", "home", "Will Smith", 2, 13], ["2 03:57", "home", "Ivar Stenberg", 41, 14], ["3 04:23", "home", "Will Smith", 2, 14], ["3 17:09", "away", "Elias Pettersson", 40, 7], ["3 19:20", "home", "Kiefer Sherwood", 44, 4]]},
"san-jose-sharks-vegas-golden-knights-2026-12-26": {"no": 611, "goals": [["1 00:32", "away", "William Karlsson", 71, 13], ["1 17:55", "away", "Jack Eichel", 9, 14], ["2 01:42", "home", "Jacob Trouba", 65, 5], ["2 08:00", "home", "Will Smith", 2, 17], ["2 10:28", "away", "Shea Theodore", 27, 6], ["3 13:07", "home", "Tyler Toffoli", 73, 11]]},
"sc-cambuur-fc-groningen-2026-12-20": {"goals": [["51", "home", "Sami Bouhoudane", 7, null], ["59", "away", "Tika De Jonge", 8, null], ["81", "away", "Thom Van Bergen", 26, null]]},
"sc-freiburg-vfb-stuttgart-2026-12-20": {"goals": [["16", "home", "Yuito Suzuki", 14, null], ["48", "away", "Maximilian Mittelstadt", 7, null], ["90'+4", "home", "Keisuke Goto", 42, null]]},
"schalke-04-borussia-monchengladbach-2026-12-20": {"goals": [["30", "home", "Hwang Hee-Chan", 7, null], ["50", "away", "Tim Kleindienst", 11, null], ["90'+4", "home", "Mert Can Ayhan", 43, null]]},
"seattle-kraken-nashville-predators-2026-12-12": {"no": 526, "goals": [["1 02:53", "home", "Matthew Wood", 71, 5], ["1 06:46", "away", "Mavrik Bourque", 22, 3], ["1 14:58", "home", "Bobby McMann", 74, 4], ["3 16:38", "away", "Shane Wright", 15, 5], ["4 01:10", "away", "Alexander Kerfoot", 14, 4]]},
"seattle-kraken-san-jose-sharks-2026-12-22": {"no": 599, "goals": [["1 07:12", "home", "Chandler Stephenson", 9, 4], ["1 08:24", "away", "Jacob Trouba", 65, 4], ["2 04:28", "home", "Jordan Eberle", 7, 15], ["2 07:58", "away", "Macklin Celebrini", 71, 16], ["2 18:45", "away", "Kiefer Sherwood", 44, 6], ["3 16:57", "away", "Will Smith", 2, 16], ["3 19:30", "away", "Kiefer Sherwood", 44, 7]]},
"st-louis-blues-new-york-rangers-2026-12-27": {"no": 614},
"st-louis-blues-tampa-bay-lightning-2026-12-13": {"no": 530, "goals": [["1 00:58", "away", "Jake Guentzel", 59, 16], ["1 02:25", "home", "Jimmy Snuggerud", 21, 20], ["1 08:17", "home", "Dylan Holloway", 81, 11], ["2 01:03", "away", "Brayden Point", 21, 6], ["2 01:53", "away", "John Carlson", 74, 8], ["2 07:24", "away", "Jakob Pelletier", 22, 1], ["2 19:59", "away", "Gage Goncalves", 93, 3], ["3 04:07", "away", "Brayden Point", 21, 7], ["3 09:57", "away", "Ryan McDonagh", 27, 3]]},
"st-louis-blues-winnipeg-jets-2026-12-15": {"no": 542, "goals": [["2 08:14", "away", "Alex Iafallo", 9, 6], ["2 13:15", "home", "Jonatan Berggren", 29, 6]]},
"sunderland-crystal-palace-2026-12-20": {"goals": [["18", "away", "Dario Osorio", 24, null], ["45'+3", "away", "Dario Osorio", 24, null], ["54", "home", "Nordi Mukiele", 20, null], ["90'+5", "home", "Kevin Danso", 4, null]]},
"tampa-bay-lightning-calgary-flames-2026-12-17": {"no": 552, "goals": [["1 17:52", "home", "Jake Guentzel", 59, 17], ["2 03:29", "away", "Mikael Backlund", 11, 5], ["2 08:17", "away", "Martin Pospisil", 76, 7], ["2 18:46", "away", "Joel Farabee", 86, 13], ["3 11:53", "home", "Sam O'Reilly", 23, 4], ["3 19:04", "home", "Anthony Cirelli", 71, 8], ["4 03:38", "home", "Zemgus Girgensons", 28, 2]]},
"tampa-bay-lightning-pittsburgh-penguins-2026-12-12": {"no": 516, "goals": [["2 14:23", "away", "Sidney Crosby", 87, 10], ["3 10:18", "home", "Jeffrey Viel", 25, 1]]},
"tampa-bay-lightning-st-louis-blues-2026-12-22": {"no": 590, "goals": [["1 07:04", "away", "Pius Suter", 22, 8], ["3 19:09", "home", "Jake Guentzel", 59, 19]]},
"torino-cagliari-2026-12-20": {"goals": [["31", "home", "Rolando Mandragora", 8, null]]},
"toronto-maple-leafs-anaheim-ducks-2026-12-13": {"no": 529, "goals": [["1 19:11", "home", "Auston Matthews", 34, 16], ["1 19:34", "away", "Leo Carlsson", 91, 8], ["2 00:35", "away", "Judd Caulfield", 28, 7], ["2 18:26", "away", "Cutter Gauthier", 61, 28], ["3 07:43", "home", "Gavin McKenna", 92, 9], ["3 09:35", "home", "Jack Roslovic", 96, 11], ["3 13:51", "away", "Leo Carlsson", 91, 9]]},
"toronto-maple-leafs-tampa-bay-lightning-2026-12-19": {"no": 570, "goals": [["1 14:07", "away", "Victor Hedman", 77, 5], ["1 18:53", "away", "Jake Guentzel", 59, 18], ["2 08:10", "home", "Darren Raddysh", 43, 3], ["2 18:32", "away", "Nikita Kucherov", 86, 11], ["3 17:12", "away", "Victor Hedman", 77, 6], ["3 17:57", "away", "Nikita Kucherov", 86, 12]]},
"toronto-maple-leafs-vegas-golden-knights-2026-12-12": {"no": 519, "goals": [["2 00:29", "home", "Colton Sissons", 15, 5], ["2 06:46", "home", "William Nylander", 88, 12], ["2 16:14", "away", "Nic Dowd", 26, 2], ["2 17:28", "away", "Mark Stone", 61, 13], ["3 06:58", "home", "Morgan Rielly", 44, 3], ["3 18:56", "away", "Rasmus Andersson", 4, 4], ["4 03:51", "home", "John Tavares", 91, 6]]},
"toronto-maple-leafs-washington-capitals-2026-12-21": {"no": 585, "goals": [["2 07:31", "away", "Ryan Leonard", 9, 14], ["2 11:37", "away", "Justin Sourdif", 34, 5], ["3 14:01", "away", "Ilya Protas", 62, 6]]},
"tottenham-bournemouth-2026-12-26": {"goals": [["12", "home", "James Maddison", 10, null]]},
"utah-mammoth-carolina-hurricanes-2026-12-17": {"no": 558, "goals": [["2 05:25", "home", "Logan Cooley", 92, 18]]},
"utah-mammoth-new-york-islanders-2026-12-15": {"no": 545, "goals": [["1 01:24", "away", "Brayden Schenn", 10, 8], ["2 02:25", "home", "Anders Lee", 72, 7], ["2 16:50", "home", "Nick Schmaltz", 8, 11], ["3 08:56", "away", "Bo Horvat", 14, 12], ["4 03:05", "away", "Bo Horvat", 14, 13]]},
"vancouver-canucks-san-jose-sharks-2026-12-19": {"no": 575, "goals": [["1 09:59", "away", "Ivar Stenberg", 41, 15], ["2 06:01", "home", "Brendan Gallagher", 7, 2], ["2 19:03", "away", "Cam Lund", 46, 1]]},
"vancouver-canucks-utah-mammoth-2026-12-21": {"no": 588, "goals": [["1 07:52", "home", "Jacob Quillan", 62, 1], ["2 05:46", "home", "Brock Boeser", 6, 9], ["2 18:52", "home", "Linus Karlsson", 94, 7], ["3 04:25", "home", "Jonathan Lekkerimaki", 88, 11], ["3 06:05", "away", "Dylan Guenther", 11, 11], ["3 17:51", "home", "Marco Rossi", 23, 9]]},
"vegas-golden-knights-carolina-hurricanes-2026-12-21": {"no": 589, "goals": [["1 02:06", "home", "Mitch Marner", 93, 8], ["1 07:59", "home", "Mark Stone", 61, 14], ["1 09:53", "home", "Braeden Bowman", 42, 6], ["3 11:06", "away", "Seth Jarvis", 24, 6], ["3 19:47", "home", "Mitch Marner", 93, 9]]},
"vegas-golden-knights-new-york-islanders-2026-12-18": {"no": 566, "goals": [["1 11:03", "away", "Emil Heineman", 51, 5], ["3 00:22", "home", "Tomas Hertl", 48, 13], ["3 10:51", "away", "Quinn Finley", 12, 1], ["3 14:19", "home", "Mitch Marner", 93, 7], ["4 02:41", "away", "Mathew Barzal", 13, 4]]},
"vegas-golden-knights-san-jose-sharks-2026-12-16": {"no": 550, "goals": [["1 02:08", "home", "Jeremy Lauzon", 5, 3], ["1 07:13", "away", "Will Smith", 2, 15], ["1 10:25", "home", "Trevor Connelly", 24, 11], ["2 02:56", "away", "Kiefer Sherwood", 44, 5], ["2 10:01", "home", "Shea Theodore", 27, 5], ["3 00:18", "away", "Tyler Toffoli", 73, 10]]},
"venezia-monza-2026-12-20": {"goals": [["21", "home", "Akor Adams", 45, null], ["28", "away", "Ebenezer Akinsanmiro", 14, null], ["63", "away", "Gustavo Varela", 9, null]]},
"washington-capitals-columbus-blue-jackets-2026-12-26": {"no": 605, "goals": [["1 01:41", "home", "Alex Tuch", 89, 17], ["1 02:39", "away", "Damon Severson", 78, 6], ["1 06:28", "away", "Kent Johnson", 91, 12], ["1 11:23", "away", "Luca Del Bel Belluz", 93, 7], ["2 06:04", "home", "Rasmus Sandin", 38, 1], ["2 08:59", "home", "Alex Tuch", 89, 18], ["2 12:17", "home", "Alex Tuch", 89, 19], ["2 14:53", "home", "Aliaksei Protas", 21, 5], ["3 13:09", "away", "Kent Johnson", 91, 13], ["3 18:26", "home", "Rasmus Sandin", 38, 2]]},
"washington-capitals-detroit-red-wings-2026-12-17": {"no": 555, "goals": [["1 01:18", "away", "Alex DeBrincat", 93, 12], ["1 03:25", "away", "Lucas Raymond", 23, 13], ["2 07:26", "home", "Jordan Kyrou", 25, 6], ["3 07:03", "away", "Michael Brandsegg-Nygard", 28, 6], ["3 16:21", "away", "Marco Kasper", 92, 2]]},
"washington-capitals-st-louis-blues-2026-12-19": {"no": 571, "goals": [["2 02:29", "away", "Connor McMichael", 77, 4], ["2 06:59", "home", "Dylan Strome", 17, 8], ["3 00:49", "away", "Robert Thomas", 18, 7], ["3 13:08", "home", "Ryan Leonard", 9, 13], ["3 16:50", "away", "Dylan Holloway", 81, 12], ["3 18:24", "away", "Aleksanteri Kaskimaki", 41, 3], ["3 18:58", "away", "Alexey Toropchenko", 13, 2]]},
"winnipeg-jets-dallas-stars-2026-12-19": {"no": 574, "goals": [["1 06:04", "away", "Wyatt Johnston", 53, 14], ["1 12:17", "home", "Morgan Barron", 36, 10], ["2 09:20", "home", "Kyle Connor", 81, 26], ["2 10:11", "home", "Alex Iafallo", 9, 7], ["3 06:41", "away", "Wyatt Johnston", 53, 15], ["3 18:26", "home", "Gabriel Vilardi", 13, 8]]},
"winnipeg-jets-dallas-stars-2026-12-20": {"no": 580, "goals": [["1 09:54", "away", "Jamie Benn", 14, 7], ["1 14:15", "away", "Sam Steel", 18, 2], ["2 13:25", "away", "Colin Blackwell", 15, 1], ["2 17:31", "home", "Cole Perfetti", 91, 12], ["3 04:46", "away", "Jamie Benn", 14, 8], ["3 05:47", "home", "Viggo Bjorck", 61, 3], ["3 18:08", "away", "Wyatt Johnston", 53, 16], ["3 19:09", "home", "Adam Lowry", 17, 8]]}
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
 "v": 2,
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
  "v": 2,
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
  "solid": [
   "Martin Necas"
  ],
  "at": "2026-12-27T00:01:18Z",
  "kick": "2026-12-28T01:00:00.000Z"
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
  "v": 2,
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
  "solid": [
   "Frank Nazar"
  ],
  "at": "2026-12-27T00:01:18Z",
  "kick": "2026-12-27T20:00:00.000Z"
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
 "cleveland-cavaliers-washington-wizards-2026-12-27": {
  "v": 2,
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
  "lean": null,
  "pass": true,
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
  "scorer": "Anthony Davis",
  "solid": [],
  "at": "2026-12-27T00:01:18Z",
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
  "v": 2,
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
   "Mathieu Joseph",
   "Vasily Podkolzin"
  ],
  "at": "2026-12-27T04:00:56Z",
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
  "v": 2,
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
  "lean": null,
  "pass": true,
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
  "at": "2026-12-27T00:01:18Z",
  "kick": "2026-12-27T19:00:00.000Z"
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
  "v": 2,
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
  "lean": null,
  "pass": true,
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
  "at": "2026-12-27T01:00:54Z",
  "kick": "2026-12-28T01:00:00.000Z"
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
 "detroit-pistons-portland-trail-blazers-2026-12-27": {
  "v": 2,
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
  "lean": null,
  "pass": true,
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
  "at": "2026-12-27T04:00:56Z",
  "kick": "2026-12-28T00:00:00.000Z"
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
 "golden-state-warriors-minnesota-timberwolves-2026-12-27": {
  "v": 2,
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
  "lean": null,
  "pass": true,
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
  "scorer": null,
  "solid": [],
  "at": "2026-12-27T00:01:18Z",
  "kick": "2026-12-28T01:30:00.000Z"
 },
 "houston-rockets-oklahoma-city-thunder-2026-12-27": {
  "v": 2,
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
  "scorer": "Alperen Sengun",
  "solid": [],
  "at": "2026-12-27T00:01:18Z",
  "kick": "2026-12-27T20:30:00.000Z"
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
  "v": 2,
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
  "lean": null,
  "pass": true,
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
  "at": "2026-12-27T06:00:59Z",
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
 "los-angeles-lakers-memphis-grizzlies-2026-12-27": {
  "v": 2,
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
  "lean": null,
  "pass": true,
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
  "at": "2026-12-27T06:00:59Z",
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
  "v": 2,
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
  "lean": null,
  "pass": true,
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
  "scorer": "Naz Reid",
  "solid": [],
  "at": "2026-12-27T00:01:18Z",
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
 "montreal-canadiens-dallas-stars-2026-12-27": {
  "v": 2,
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
  "lean": null,
  "pass": true,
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
  "scorePick": "4-0",
  "scorer": "Zachary Bolduc",
  "solid": [
   "Wyatt Johnston"
  ],
  "at": "2026-12-27T03:01:03Z",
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
  "v": 2,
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
  "lean": null,
  "pass": true,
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
  "solid": [],
  "at": "2026-12-27T03:01:03Z",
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
  "v": 2,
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
  "lean": null,
  "pass": true,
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
  "scorePick": "2-1",
  "scorer": "Tim Stützle",
  "solid": [
   "Stephen Halliday"
  ],
  "at": "2026-12-27T03:01:03Z",
  "kick": "2026-12-28T00:00:00.000Z"
 },
 "new-york-knicks-brooklyn-nets-2026-12-27": {
  "v": 2,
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
  "lean": null,
  "pass": true,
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
  "scorer": null,
  "solid": [],
  "at": "2026-12-27T02:00:58Z",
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
  "v": 2,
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
  "lean": null,
  "pass": true,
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
  "at": "2026-12-27T02:30:46Z",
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
 "sacramento-kings-utah-jazz-2026-12-27": {
  "v": 2,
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
  "lean": null,
  "pass": true,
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
  "at": "2026-12-27T01:00:54Z",
  "kick": "2026-12-27T23:00:00.000Z"
 },
 "san-antonio-spurs-atlanta-hawks-2026-12-27": {
  "v": 2,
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
  "at": "2026-12-27T00:01:18Z",
  "kick": "2026-12-28T00:00:00.000Z"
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
  "v": 2,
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
  "scorer": "Will Cuylle",
  "solid": [
   "Adam Fox",
   "Tye Kartye"
  ],
  "at": "2026-12-27T00:01:18Z",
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
  if (n) { S.picks.sort((a, b) => String(b.date).localeCompare(String(a.date))); persist(true); try { renderTracker(); } catch (e) {} }
}
;
/* js/app/helpers.js */
/* ---------- helpers ---------- */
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
function ruleWeightsOf(st) {
  const W = {};
  for (const c in st) { const { n, w, base } = st[c], g = base / n; if (n >= RULE_MIN) W[c] = Math.min(RULE_HIGH, Math.max(RULE_LOW, (w + RULE_PULL * g) / (n + RULE_PULL) / g)); }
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
/* ---------- The samurai: an armoured warrior in a wide stance, katana gripped in both fists, drawn as a
   constellation of connected stars (kabuto with crescent horns, menpo mask, shoulder plates, laced chest armour,
   tassets, shin guards). His shape is sampled once into points, each joined to its nearest neighbours.
   guardDraw() runs every frame of the analyzing sequence: a rune ring of the match's numbers summons him star by
   star, he stands behind the stages, and at the verdict he winds up and slashes toward the picked team (stepping
   aside first when the team is too close to the blade). A draw: he drives the blade into the ground. */
const GUARD_W = 200, GUARD_H = 440, GUARD_PIVOT = [100, 200], GUARD_KX = 1.14, GUARD_TIP = [106, 432], GUARD_IDLE = .55;
// left-side paths are mirrored onto the right (every x becomes 200 - x)
const guardMir = d => { let k = 0; return d.replace(/-?\d*\.?\d+/g, v => (d.startsWith('circle') ? v : (k++ % 2 ? v : String(200 - +v)))); };
const GUARD_SIDE = [ // [path, spacing, brightness], drawn on both sides
  ['M84 22C80 34 78 46 78 60', 7, .6],                                            // helmet ridge
  ['M94 54C84 40 74 22 77 4C80 18 88 32 98 46', 5, 1],                             // crescent horn (kuwagata)
  ['M66 62C56 70 48 82 42 96', 6, .9], ['M68 70C60 78 54 88 50 100', 7, .65], ['M70 78C64 86 60 94 58 104', 7, .55], ['M42 96C50 102 54 104 58 104', 6, .7], // neck guard (shikoro)
  ['M70 100L40 108L30 176L66 182Z', 6, .95],                                       // shoulder plate (sode)
  ['M38 122L68 118', 8, .5], ['M36 136L68 134', 8, .5], ['M34 150L67 150', 8, .5], ['M32 164L66 166', 8, .5],
  ['M90 218L84 270', 9, .5],                                                       // tasset panel
  ['M58 270C46 292 40 316 38 334C36 358 34 380 32 398', 7, .9], ['M88 270C76 294 66 316 62 334C58 356 56 378 54 398', 7, .8], // leg
  ['M40 326C46 320 58 322 62 332', 6, .7], ['M36 352L58 356', 8, .5], ['M34 374L56 378', 8, .5], ['M54 284L82 288', 9, .45], ['M48 300L76 304', 9, .45],
  ['M30 398C22 402 16 408 18 412L58 412C60 406 58 400 54 398Z', 5, .9]             // foot
];
const GUARD_MID = [
  ['M66 60C64 36 80 20 100 18C120 20 136 36 134 60', 5, 1], ['M100 18L100 58', 7, .7], // helmet dome
  ['M60 60C80 54 120 54 140 60C122 66 78 66 60 60Z', 5, .9],                       // brim
  ['M92 44C92 34 108 34 108 44C104 38 96 38 92 44Z', 3, 1],                        // crescent moon crest
  ['M80 80C84 96 92 102 100 104C108 102 116 96 120 80', 6, .8], ['M88 90C94 86 106 86 112 90', 6, .55], // menpo mask
  ['M84 104C92 110 108 110 116 104', 6, .7],                                       // throat guard
  ['M74 104C70 140 72 180 78 216L122 216C128 180 130 140 126 104', 6, 1], ['M74 104C90 98 110 98 126 104', 6, .8], // chest armour (do)
  ...[120, 134, 148, 162, 176, 190, 204].map(y => [`M75 ${y}C90 ${y + 3} 110 ${y + 3} 125 ${y}`, 9, .42]),
  ['M76 214C90 220 110 220 124 214', 6, .8], ['M70 210L36 232', 7, .5], ['M72 216L38 238', 7, .5], // belt, scabbard
  ['M78 216L56 270L144 270L122 216Z', 6, .85], ['M70 234L130 234', 9, .45], ['M64 252L136 252', 9, .45], // tassets (kusazuri)
  ['M10 420C10 410 50 404 100 404C150 404 190 410 190 420C190 430 150 436 100 436C50 436 10 430 10 420Z', 7, .9] // ground
];
const GUARD_LINES = [...GUARD_MID, ...GUARD_SIDE, ...GUARD_SIDE.map(([d, st, b]) => [guardMir(d), st, b])];
// the inside of the figure, filled with faint stars (the face stays dark)
const GUARD_FILL = ['M60 60C64 30 80 16 100 16C120 16 136 30 140 60L158 104L42 104Z', 'M74 102L126 102L170 108L168 182L130 180L124 216L76 216L70 180L32 182L30 108Z', 'M78 216L122 216L144 270L56 270Z',
  'M58 270C46 292 40 316 38 334C36 358 34 380 32 398L54 398C56 378 58 356 62 334C66 316 76 294 88 270Z'].flatMap((d, i) => i === 3 ? [d, guardMir(d)] : [d]);
const GUARD_FACE = 'M78 62C78 60 122 60 122 62C124 80 116 98 100 102C84 98 76 80 78 62Z';
// the katana in its own frame: pointing straight down from the hands (the pivot); hilt, guard, slightly curved blade
const GUARD_SWORD = [['circle 100 181 2.5', 3, 1], ['M100 184L100 214', 4, 1], ['circle 100 217 5', 3, 1], ['M98 221C98 300 100 370 106 432', 5, 1.1], ['M102 221C103 300 106 366 106 432', 5, 1.1], ['M100 232C101 300 103 360 105 418', 9, .6]];
// both fists wrapped round the hilt, one above the other, in the sword's frame so they turn with it (gauntlets with
// finger bands and a thumb over the grip); the pivot sits between them
const GUARD_HANDS = [['M88 184C88 180 112 180 112 184L112 195C112 198 88 198 88 195Z', 2.8, 1], ['M88 203C88 200 112 200 112 203L112 214C112 217 88 217 88 214Z', 2.8, 1],
  ['M90 187.5L110 187.5', 3, .8], ['M90 191.5L110 191.5', 3, .8], ['M90 206.5L110 206.5', 3, .8], ['M90 210.5L110 210.5', 3, .8],
  ['M88 185C83 187 83 194 89 196', 2.8, .95], ['M112 204C117 206 117 213 111 215', 2.8, .95]];
// the forearms run live from each elbow to its fist (left arm to the upper fist, right arm to the lower), so the
// arms stay on the grip at every angle of the sword: [elbow x, elbow y, fist x, fist y] in figure units
const GUARD_ARMS = [[64, 178, 89, 190], [136, 178, 111, 209]];
let GUARD = null;

function guardInit() {
  if (GUARD) return GUARD;
  const P = [], S = [];
  let seed = 11; const r = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  // points every `step` units along a path of absolute M / L / C / Z commands (or "circle cx cy r"); our own sampler,
  // because the browser's getPointAtLength took about 70 ms here and froze the page while it loaded
  const along = (d, step, b, out, sword) => {
    const put = (x, y) => out.push({ x, y, b, tw: r() * 6.28, d: r(), sw: sword });
    if (d.startsWith('circle')) { const [cx, cy, rr] = d.split(' ').slice(1).map(Number), n = Math.max(6, Math.round(2 * Math.PI * rr / step)); for (let i = 0; i < n; i++) put(cx + Math.cos(i / n * 6.283) * rr, cy + Math.sin(i / n * 6.283) * rr); return; }
    const tk = d.match(/[MLCZ]|-?\d*\.?\d+/g); let i = 0, x = 0, y = 0, sx = 0, sy = 0, acc = step; const num = () => +tk[i++];
    const seg = f => { let px = x, py = y; for (let k = 1; k <= 24; k++) { const [qx, qy] = f(k / 24), dl = Math.hypot(qx - px, qy - py); acc += dl; while (acc >= step) { acc -= step; const u = 1 - acc / (dl || 1); put(px + (qx - px) * u, py + (qy - py) * u); } px = qx; py = qy; } };
    while (i < tk.length) { const c = tk[i++];
      if (c === 'M') { x = sx = num(); y = sy = num(); acc = step; }
      else if (c === 'L') { const x1 = num(), y1 = num(), x0 = x, y0 = y; seg(t => [x0 + (x1 - x0) * t, y0 + (y1 - y0) * t]); x = x1; y = y1; }
      else if (c === 'C') { const a1 = num(), b1 = num(), a2 = num(), b2 = num(), x1 = num(), y1 = num(), x0 = x, y0 = y; seg(t => { const m = 1 - t; return [m * m * m * x0 + 3 * m * m * t * a1 + 3 * m * t * t * a2 + t * t * t * x1, m * m * m * y0 + 3 * m * m * t * b1 + 3 * m * t * t * b2 + t * t * t * y1]; }); x = x1; y = y1; }
      else if (c === 'Z') { const x0 = x, y0 = y; seg(t => [x0 + (sx - x0) * t, y0 + (sy - y0) * t]); x = sx; y = sy; }
    } // any other token is skipped
  };
  for (const [d, st, b] of GUARD_LINES) along(d, st, b, P, false);
  for (const [d, st, b] of GUARD_SWORD) along(d, st, b, S, true);
  const H = []; for (const [d, st, b] of GUARD_HANDS) along(d, st, b, H, true);
  // stars scattered inside the armour (none on the face)
  try {
    const cx = document.createElement('canvas').getContext('2d'), sil = GUARD_FILL.map(d => new Path2D(d)), face = new Path2D(GUARD_FACE);
    const cell = new Map(), key = (x, y) => ((x / 12) | 0) + ',' + ((y / 12) | 0), near = (x, y) => { for (let gx = -1; gx <= 1; gx++) for (let gy = -1; gy <= 1; gy++) for (const p of cell.get(((x / 12 | 0) + gx) + ',' + ((y / 12 | 0) + gy)) || []) if ((p.x - x) ** 2 + (p.y - y) ** 2 < 150) return true; return false; };
    const add = p => { const k = key(p.x, p.y); (cell.get(k) || cell.set(k, []).get(k)).push(p); }; P.forEach(add);
    for (let i = 0, n = 0; i < 6000 && n < 200; i++) { const x = r() * GUARD_W, y = r() * GUARD_H; if (!sil.some(q => cx.isPointInPath(q, x, y)) || cx.isPointInPath(face, x, y) || near(x, y)) continue; const p = { x, y, b: .35 + r() * .3, tw: r() * 6.28, d: r(), sw: false }; P.push(p); add(p); n++; }
  } catch (e) {}
  const link = (pts, kN, maxD) => { const E = [], m2 = maxD * maxD; for (let i = 0; i < pts.length; i++) { const a = pts[i], near = []; for (let j = i + 1; j < pts.length; j++) { const dx = a.x - pts[j].x; if (dx * dx > m2) continue; const dd = dx * dx + (a.y - pts[j].y) ** 2; if (dd < m2) near.push([j, dd]); } near.sort((u, v) => u[1] - v[1]); for (let k = 0; k < Math.min(kN, near.length); k++) E.push([i, near[k][0]]); } return E; };
  GUARD = { P, S, H, E: link(P, 3, 24), ES: link(S, 2, 9), EH: link(H, 2, 4.5) };
  return GUARD;
}

/* one frame. g: { s, c, t, T (timeline), k (layer alpha), C (colours), dpr, cache (cleared on resize), halo, dot, rgba, layer, nums, hubs, target: [x,y]|null, col }
   fast path: once his body has formed it is painted into a cached layer and only the sword, eyes and a few twinkles are drawn live */
function guardDraw(ctx, g) {
  const G = guardInit(), { s, c, t, T, C } = g, K = g.cache, TAU = Math.PI * 2;
  const k = s * .8 / GUARD_H, kx = k * GUARD_KX, ox = c - GUARD_W * kx / 2, oy = c - s * .46, toX = x => ox + x * kx, toY = y => oy + y * k;
  const baseY = toY(414), ringRx = s * .36, ringRy = s * .07;
  const sum = fxClamp((t - T.sum[0]) / (T.sum[1] - T.sum[0])), solid = fxEase((t - T.sum[1] + 1000) / 1000);
  const pl = g.plunge || 0, ign = g.ignite || 0, vt = t - T.verd[0], HIT = g.hit || 1700, SW = 380; // pl: (a draw) the blade driven into the ground; ign: the ring flaring from it
  const pres = g.k, star = C.glow ? '#eaf6ff' : C.acc;
  const pvx0 = toX(GUARD_PIVOT[0]), pvy = toY(GUARD_PIVOT[1]), bladeL = (GUARD_TIP[1] - GUARD_PIVOT[1]) * k;
  // the pose: blade angle th (0 = straight down, positive = swung toward the screen's left), how far he has stepped aside, foreshortening
  let th, shift = 0, sc = 1, raise = 0, side = 1, thAt = null, flyX = 0, flyY = 0, flyA = 1, flying = 0;
  if (g.target) {
    const [tx, ty] = g.target, dx0 = tx - pvx0, dy = ty - pvy; side = dx0 >= 0 ? 1 : -1;
    // too close to the blade? step away from the team so the slash has room
    const need = bladeL * 1.12, hx = Math.sqrt(Math.max(0, need * need - dy * dy)), far = Math.min(s * .24, Math.max(0, hx - Math.abs(dx0)));
    shift = -side * far * fxInOut(vt / 900);
    // wind up over the far shoulder, then cut over the top and down to the team: the angle keeps turning one way
    const thT = Math.atan2(-(tx - (pvx0 - side * far)), dy), thR = side * 2.75, end = thT + side * 2 * Math.PI;
    thAt = v => { const wind = fxInOut(v / (HIT - SW - 100)), sw = fxClamp((v - (HIT - SW)) / SW), post = fxClamp((v - HIT) / 520);
      if (v <= 0) return [GUARD_IDLE + .03 * Math.sin(t * .002), 1];
      if (v < HIT - SW) return [GUARD_IDLE + (thR - GUARD_IDLE) * wind, 1 - .22 * wind];
      if (v < HIT) return [thR + (end - thR) * sw * sw, 1 - .22 * (1 - sw)];
      return [end + side * .14 * Math.sin(post * Math.PI), 1]; };
    [th, sc] = thAt(vt); raise = fxClamp(vt / (HIT - SW));
  } else {
    // a draw: he lifts the blade straight overhead, then throws it up; it flies through the Draw orb above him and is gone
    raise = fxInOut(vt / (HIT - SW - 80)); th = GUARD_IDLE + (Math.PI - GUARD_IDLE) * raise + (vt <= 0 ? .03 * Math.sin(t * .002) : 0); sc = 1 - .08 * raise;
    if (g.drawAt && vt > HIT - SW) {
      const tipY = pvy - bladeL * sc, dist = Math.max(s * .05, tipY - g.drawAt[1]), q = fxClamp((vt - (HIT - SW)) / SW), v = 2 * dist / SW;
      flyY = vt < HIT ? dist * q * q : dist + v * (vt - HIT); flyX = (g.drawAt[0] - pvx0) * Math.min(1, flyY / dist);
      flyA = 1 - fxClamp((vt - HIT - 40) / 260); flying = 1;
    }
  }
  const pvx = pvx0, cr = Math.cos(th) * sc, sr = Math.sin(th) * sc;
  const swX = p => pvx + (toX(p.x) - pvx) * cr - (toY(p.y) - pvy) * sr, swY = p => pvy + (toX(p.x) - pvx) * sr + (toY(p.y) - pvy) * cr + pl * pl * s * .11;
  if (g.out) { g.out.tip = [swX({ x: GUARD_TIP[0], y: GUARD_TIP[1] }) + shift + flyX, swY({ x: GUARD_TIP[0], y: GUARD_TIP[1] }) - flyY]; g.out.pivot = [pvx + shift, pvy]; g.out.th = th; g.out.side = side; }
  ctx.save(); ctx.translate(shift, 0);
  const lw = Math.max(.6, s * .0012), rOf = p => s * (.0014 + .0018 * p.b);
  // a faint aura behind him
  if (pres * sum > 0) g.halo(c, toY(200), s * .42, C.acc2, .1 * pres * sum + .12 * raise, true);
  // the rune ring: the match's numbers round an ellipse at his feet
  const ringIn = fxEase(sum * 1.6), burst = fxClamp((t - T.link[0]) / 1500), ringA = ringIn * (1 - burst);
  if (ringA > 0) {
    ctx.save(); ctx.translate(c, baseY); ctx.globalAlpha = ringA * .8; ctx.strokeStyle = C.gold; ctx.lineWidth = 1.4;
    ctx.beginPath(); ctx.ellipse(0, 0, ringRx, ringRy, 0, -Math.PI / 2, -Math.PI / 2 + TAU * ringIn); ctx.stroke();
    ctx.globalAlpha = ringA * .4; ctx.lineWidth = 1; ctx.beginPath(); ctx.ellipse(0, 0, ringRx * .84, ringRy * .84, 0, Math.PI / 2, Math.PI / 2 + TAU * ringIn);
    for (let i = 0; i < 48; i++) { if (i / 48 > ringIn) continue; const a = i / 48 * TAU + t * .0002; ctx.moveTo(Math.cos(a) * ringRx * .84, Math.sin(a) * ringRy * .84); ctx.lineTo(Math.cos(a) * ringRx * .92, Math.sin(a) * ringRy * .92); }
    ctx.stroke(); ctx.restore();
  }
  // the strike: the ring at his feet flares gold again, with a second ring of runes turning the other way
  if (ign > 0) {
    ctx.save(); ctx.translate(c, baseY); ctx.strokeStyle = C.gold;
    ctx.globalAlpha = ign; ctx.lineWidth = 2; ctx.beginPath(); ctx.ellipse(0, 0, ringRx, ringRy, 0, 0, TAU); ctx.stroke();
    ctx.globalAlpha = ign * .6; ctx.lineWidth = 1; ctx.beginPath(); ctx.ellipse(0, 0, ringRx * .84, ringRy * .84, 0, 0, TAU);
    for (let i = 0; i < 48; i++) { const a = i / 48 * TAU - t * .0004; ctx.moveTo(Math.cos(a) * ringRx * .84, Math.sin(a) * ringRy * .84); ctx.lineTo(Math.cos(a) * ringRx * (i % 4 ? .92 : 1), Math.sin(a) * ringRy * (i % 4 ? .92 : 1)); }
    ctx.stroke(); ctx.restore(); g.halo(c, baseY, s * .2, C.gold, ign * .5, true);
  }
  const nums = g.nums || [];
  ctx.font = `600 ${(s * .016).toFixed(1)}px "Martian Mono",ui-monospace,monospace`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillStyle = C.gold;
  nums.forEach((n, i) => {
    const f = i / nums.length, on = fxEase((ringIn - f) * 5); if (on <= 0) return;
    const a = f * TAU - Math.PI / 2 + t * .00025, hx = c + Math.cos(a) * ringRx * 1.1, hy = baseY + Math.sin(a) * ringRy * 1.3;
    let x = hx, y = hy, al = on * (1 - burst);
    if (burst > 0 && g.hubs && g.hubs.length) { const [tx, ty] = g.hubs[i % g.hubs.length], q = fxEase(burst * 1.2 - (i % 5) * .04); x = hx + (tx - hx) * q; y = hy + (ty - hy) * q; al = on * (1 - burst * burst); }
    if (al <= .01) return; ctx.globalAlpha = al; ctx.fillText(String(n), x, y);
  });
  if (pres <= 0 || sum <= 0) { ctx.globalAlpha = 1; ctx.restore(); return; }
  // the body, painted once: web, then the stars in three brightness groups
  if (!K.guard) K.guard = g.layer(s, s, x => {
    x.beginPath(); for (const [i, j] of G.E) { const A = G.P[i], B = G.P[j]; x.moveTo(toX(A.x), toY(A.y)); x.lineTo(toX(B.x), toY(B.y)); }
    x.globalAlpha = .32; x.strokeStyle = C.acc2; x.lineWidth = lw; x.stroke();
    for (const [lo, hi, a] of [[0, .5, .55], [.5, .85, .8], [.85, 9, 1]]) { x.beginPath(); for (const p of G.P) { if (p.b < lo || p.b >= hi) continue; const r = rOf(p); x.moveTo(toX(p.x) + r, toY(p.y)); x.arc(toX(p.x), toY(p.y), r, 0, TAU); } x.globalAlpha = a * .8; x.fillStyle = star; x.fill(); }
  });
  if (sum >= 1 && solid >= 1) { ctx.globalAlpha = pres; ctx.drawImage(K.guard, 0, 0, s, s); }
  else {
    // summon: the stars fly up from the ring, all in a few fills
    const pos = (p, i, sw) => {
      const tx = sw ? swX(p) : toX(p.x), ty = sw ? swY(p) : toY(p.y), q = fxEase((sum - p.d * .5) / .5);
      if (q >= 1) return [tx, ty, 1];
      const a = (i * 2.399) % TAU, sx = c + Math.cos(a) * ringRx, sy = baseY + Math.sin(a) * ringRy;
      return [sx + (tx - sx) * q, sy + (ty - sy) * q - Math.sin(q * Math.PI) * s * .06 * p.d, q];
    };
    const PP = G.P.map((p, i) => pos(p, i, false)), fly = new Path2D(), sat = new Path2D(), web = new Path2D();
    G.P.forEach((p, i) => { const [x, y, q] = PP[i]; if (q < 1) { const r = s * .0022; fly.moveTo(x + r, y); fly.arc(x, y, r, 0, TAU); } else { const r = rOf(p); sat.moveTo(x + r, y); sat.arc(x, y, r, 0, TAU); } });
    if (solid > 0) for (const [i, j] of G.E) { const A = PP[i], B = PP[j]; if (A[2] < 1 || B[2] < 1) continue; web.moveTo(A[0], A[1]); web.lineTo(B[0], B[1]); }
    ctx.lineWidth = lw; ctx.strokeStyle = C.acc2; ctx.globalAlpha = solid * pres * .32; ctx.stroke(web);
    ctx.globalAlpha = pres * .9; ctx.fillStyle = C.gold; ctx.fill(fly); ctx.globalAlpha = pres * .7; ctx.fillStyle = star; ctx.fill(sat);
  }
  // a few bright stars twinkle on top
  if (sum >= 1) { if (!K.tw) K.tw = G.P.filter(p => p.b > .85).filter((_, i) => i % 2 === 0).slice(0, 36);
    for (const p of K.tw) { const tw = .5 + .5 * Math.sin(t * .003 + p.tw); g.halo(toX(p.x), toY(p.y), s * .012, C.acc2, pres * tw * .7); } }
  // the forearms (kote): two edges and a row of stars from each elbow to its fist, live
  if (solid > 0) { const aw = new Path2D(), ad = new Path2D();
    for (const [ex, ey, fx, fy] of GUARD_ARMS) {
      const x0 = toX(ex), y0 = toY(ey), x1 = swX({ x: fx, y: fy }), y1 = swY({ x: fx, y: fy }), L = Math.hypot(x1 - x0, y1 - y0) || 1, nx = -(y1 - y0) / L, ny = (x1 - x0) / L, w = 8.5 * k;
      for (const o of [-w, w]) { aw.moveTo(x0 + nx * o, y0 + ny * o); aw.lineTo(x1 + nx * o * .8, y1 + ny * o * .8); }
      const n = Math.max(5, Math.round(L / (3.6 * k))); for (let i = 0; i <= n; i++) { const u = i / n, cx2 = x0 + (x1 - x0) * u, cy2 = y0 + (y1 - y0) * u, r = s * .0032;
        for (const o of [-w, w]) { const x = cx2 + nx * o * (1 - .15 * u), y = cy2 + ny * o * (1 - .15 * u); ad.moveTo(x + r, y); ad.arc(x, y, r, 0, TAU); } }
    }
    ctx.lineWidth = lw * 1.6; ctx.strokeStyle = star; ctx.globalAlpha = solid * pres * .85; ctx.stroke(aw);
    ctx.globalAlpha = solid * pres; ctx.fillStyle = star; ctx.fill(ad); }
  // the sword, live (it turns at the verdict): web + stars in one stroke and one fill
  { const sp = G.S.map((p, i) => { const tx = swX(p) + flyX, ty = swY(p) - flyY, q = fxEase((sum - p.d * .5) / .5); if (q >= 1) return [tx, ty, 1]; const a = ((i + 500) * 2.399) % TAU, sx = c + Math.cos(a) * ringRx, sy = baseY + Math.sin(a) * ringRy; return [sx + (tx - sx) * q, sy + (ty - sy) * q - Math.sin(q * Math.PI) * s * .06 * p.d, q]; });
    const web = new Path2D(), dots = new Path2D(), big = 1 + raise * .6;
    if (solid > 0) for (const [i, j] of G.ES) { const A = sp[i], B = sp[j]; if (A[2] < 1 || B[2] < 1) continue; web.moveTo(A[0], A[1]); web.lineTo(B[0], B[1]); }
    G.S.forEach((p, i) => { const [x, y, q] = sp[i], r = (q < 1 ? s * .0022 : rOf(p)) * big; dots.moveTo(x + r, y); dots.arc(x, y, r, 0, TAU); });
    // in flight: a streak of light trails the blade from his hands
    if (flying && flyA > 0) { const hx = pvx, hy = pvy - 20 * k, bx = swX(G.S[0]) + flyX, by = swY(G.S[0]) - flyY, gr = ctx.createLinearGradient(hx, hy, bx, by);
      gr.addColorStop(0, 'rgba(255,255,255,0)'); gr.addColorStop(1, 'rgba(255,244,214,.9)'); ctx.lineCap = 'round'; ctx.globalCompositeOperation = C.glow ? 'lighter' : 'source-over';
      for (const [w, a] of [[s * .03, .25], [s * .008, .9]]) { ctx.globalAlpha = pres * flyA * a; ctx.strokeStyle = gr; ctx.lineWidth = w; ctx.beginPath(); ctx.moveTo(hx, hy); ctx.lineTo(bx, by); ctx.stroke(); }
      ctx.globalCompositeOperation = 'source-over'; ctx.lineCap = 'butt'; }
    ctx.lineWidth = lw; ctx.strokeStyle = raise > 0 ? '#ffffff' : C.acc2; ctx.globalAlpha = solid * pres * (.5 + .4 * raise) * flyA; ctx.stroke(web);
    ctx.globalAlpha = pres * .9 * flyA; ctx.fillStyle = sum < 1 ? C.gold : star; ctx.fill(dots);
    // the fists over the grip, turning with the sword: drawn after it so they sit on top, in the armour's colour
    const hp = G.H.map((p, i) => { const tx = swX(p), ty = swY(p), q = fxEase((sum - p.d * .5) / .5); if (q >= 1) return [tx, ty, 1]; const a = ((i + 900) * 2.399) % TAU, sx = c + Math.cos(a) * ringRx, sy = baseY + Math.sin(a) * ringRy; return [sx + (tx - sx) * q, sy + (ty - sy) * q, q]; });
    const hw = new Path2D(), hd = new Path2D();
    for (const [i, j] of G.EH) { const A = hp[i], B = hp[j]; if (A[2] < 1 || B[2] < 1) continue; hw.moveTo(A[0], A[1]); hw.lineTo(B[0], B[1]); }
    G.H.forEach((p, i) => { const [x, y] = hp[i], r = rOf(p) * 1.05; hd.moveTo(x + r, y); hd.arc(x, y, r, 0, TAU); });
    ctx.lineWidth = lw * 1.3; ctx.strokeStyle = C.acc2; ctx.globalAlpha = solid * pres * .75; ctx.stroke(hw);
    ctx.globalAlpha = pres; ctx.fillStyle = sum < 1 ? C.gold : star; ctx.fill(hd); }
  // the slash: a bright crescent along the path of the tip
  if (thAt && vt > HIT - SW && vt < HIT + 320) {
    const fade = vt < HIT ? 1 : 1 - (vt - HIT) / 320, th0 = thAt(Math.max(HIT - SW, vt - 120))[0], th1 = Math.min(vt, HIT + 60) === vt ? th : thAt(HIT + 60)[0], r = bladeL * .97 * sc;
    const a0 = th0 + Math.PI / 2, a1 = th1 + Math.PI / 2;
    ctx.lineCap = 'round'; ctx.globalCompositeOperation = C.glow ? 'lighter' : 'source-over';
    for (const [w, al, col] of [[s * .05, .14, C.gold], [s * .022, .35, C.acc2], [s * .006, .95, '#ffffff']]) { ctx.globalAlpha = fade * al * pres; ctx.strokeStyle = col; ctx.lineWidth = w; ctx.beginPath(); ctx.arc(pvx, pvy, r, a0, a1, a1 < a0); ctx.stroke(); }
    ctx.globalCompositeOperation = 'source-over'; ctx.lineCap = 'butt';
  }
  // eyes under the helmet
  if (solid > 0) {
    const ey = toY(74), pulse = .55 + .45 * Math.sin(t * .0022), eyeA = solid * pres * Math.min(1, (.4 + .6 * Math.max(raise, .5 * pulse)) + ign * .6);
    for (const dx of [-9, 9]) { const x = toX(100 + dx); g.halo(x, ey, s * .016, C.gold, eyeA, true); ctx.globalAlpha = eyeA; g.dot(x, ey, s * .0026, '#fff4d6'); }
  }
  ctx.globalAlpha = 1; ctx.restore();
}

/* the same figure on any canvas (the Today page): o = { x: centre, top, h: height, a: alpha, t, rot: sword turn (radians),
   col: rgb string, gold: rgb string, light } -> the sword tip, for the beam */
function guardFigure(ctx, o) {
  const G = guardInit(), k = o.h / GUARD_H, kx = k * GUARD_KX, ox = o.x - GUARD_W * kx / 2, toX = x => ox + x * kx, toY = y => o.top + y * k;
  const pvx = toX(GUARD_PIVOT[0]), pvy = toY(GUARD_PIVOT[1]), cr = Math.cos(o.rot || 0), sr = Math.sin(o.rot || 0);
  const sw = p => { const dx = toX(p.x) - pvx, dy = toY(p.y) - pvy; return [pvx + dx * cr - dy * sr, pvy + dx * sr + dy * cr]; };
  const PP = G.P.map(p => [toX(p.x), toY(p.y)]), SP = G.S.map(sw), C = o.col, L = o.light ? .7 : 1;
  ctx.lineWidth = .7;
  ctx.beginPath(); for (const [i, j] of G.E) { ctx.moveTo(PP[i][0], PP[i][1]); ctx.lineTo(PP[j][0], PP[j][1]); } ctx.strokeStyle = `rgba(${C},${.2 * o.a * L})`; ctx.stroke();
  ctx.beginPath(); for (const [i, j] of G.ES) { ctx.moveTo(SP[i][0], SP[i][1]); ctx.lineTo(SP[j][0], SP[j][1]); } ctx.strokeStyle = `rgba(${C},${.45 * o.a * L})`; ctx.stroke();
  const star = (x, y, b, tw) => { ctx.fillStyle = `rgba(${C},${o.a * L * (.3 + .6 * b) * (.65 + .35 * Math.sin(o.t * 2 + tw))})`; ctx.beginPath(); ctx.arc(x, y, .8 + 1.3 * b, 0, 6.283); ctx.fill(); };
  G.P.forEach((p, i) => star(PP[i][0], PP[i][1], p.b, p.tw)); G.S.forEach((p, i) => star(SP[i][0], SP[i][1], p.b, p.tw));
  ctx.beginPath(); for (const [ex, ey, fx, fy] of GUARD_ARMS) { const [x1, y1] = sw({ x: fx, y: fy }), x0 = toX(ex), y0 = toY(ey), L = Math.hypot(x1 - x0, y1 - y0) || 1, nx = -(y1 - y0) / L * 8 * k, ny = (x1 - x0) / L * 8 * k;
    for (const q of [-1, 1]) { ctx.moveTo(x0 + nx * q, y0 + ny * q); ctx.lineTo(x1 + nx * q * .8, y1 + ny * q * .8); } } ctx.strokeStyle = `rgba(${C},${.55 * o.a * L})`; ctx.stroke(); // forearms to the fists
  const HP = G.H.map(sw); ctx.beginPath(); for (const [i, j] of G.EH) { ctx.moveTo(HP[i][0], HP[i][1]); ctx.lineTo(HP[j][0], HP[j][1]); } ctx.strokeStyle = `rgba(${C},${.6 * o.a * L})`; ctx.stroke();
  G.H.forEach((p, i) => star(HP[i][0], HP[i][1], p.b, p.tw)); // the fists on the grip
  const ey = toY(74), pulse = .55 + .45 * Math.sin(o.t * 1.6);
  for (const dx of [-9, 9]) { const x = toX(100 + dx), r = Math.max(6, o.h * .014), g = ctx.createRadialGradient(x, ey, 0, x, ey, r); g.addColorStop(0, `rgba(${o.gold},${o.a * (.5 + .5 * pulse)})`); g.addColorStop(1, `rgba(${o.gold},0)`); ctx.fillStyle = g; ctx.fillRect(x - r, ey - r, r * 2, r * 2); }
  const tip = sw({ x: GUARD_TIP[0], y: GUARD_TIP[1] }); return { tip, pivot: [pvx, pvy] };
}
;
/* js/app/analyzing.js */
/* ---------- "Analyzing" sequence: gather → ciphers → linking → verdict, drawn on one canvas from the real decode,
   in the site's style: aurora, number rain, the 3D Metatron cube, the constellation guardian (guardian.js), a constellation and the team logos ---------- */
// plays once per browser session when a match first shows, again whenever a match is loaded, and on "Replay"
let fxWant = (() => { try { return !sessionStorage.getItem('gpFxSeen') && !motionOff(); } catch (e) { return false; } })();
let FX = null;

const FX_SPEED = 5.11, FX_HIT = 1700; // the samurai's blade lands this long after the verdict starts (wind-up, then a 380-unit cut)
const FXT = { sum: [0, 3200], scan: [450, 4275], ciph: [4125, 8200], link: [8050, 12025], verd: [11875, 16475], end: 16925 }; // at FX_SPEED 5.11 the whole run lasts about 3.2 s (sword hit at 2.66 s); the music is timed from the same numbers
const fxClamp = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x));
const fxEase = x => 1 - Math.pow(1 - fxClamp(x), 3);
const fxInOut = x => { x = fxClamp(x); return x < .5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2; };
const fxU = (t, [a, b]) => fxClamp((t - a) / (b - a));
const fxAlpha = (t, [a, b], fade = 320) => fxClamp((t - a) / fade) * fxClamp((b - t) / fade);
function fxRng(seed) { let s = seed >>> 0; return () => { s = (s + 0x6D2B79F5) >>> 0; let x = Math.imul(s ^ (s >>> 15), 1 | s); x ^= x + Math.imul(x ^ (x >>> 7), 61 | x); return ((x ^ (x >>> 14)) >>> 0) / 4294967296; }; }

// everything the animation shows comes from the decode that is on screen
function fxData() {
  const g = S.game, rnd = fxRng([...(nm('home') + nm('away') + g.date)].reduce((h, c) => Math.imul(h ^ c.charCodeAt(0), 16777619), 2166136261));
  const nick = n => { const w = String(n).trim().split(/\s+/); return w.length > 1 && /^(city|united|fc|town|albion|rovers|wanderers|county|athletic|hotspur|forest|palace)$/i.test(w[w.length - 1]) ? w[0] : w[w.length - 1]; };
  const outs = R.outs.slice(), lbl = { home: nick(nm('home')), away: nick(nm('away')), draw: 'Draw' };
  const finds = (R.findings || []).filter(f => Number.isInteger(f.n) && f.n > 0);
  const keyNums = [...new Set(finds.map(f => f.n))].slice(0, 6);
  const tagOf = n => { const b = R.base.find(b => b.n === n && /^(datec|doy|num|sky)$/.test(b.cat)); const q = b && /"([^"]{2,16})"/.exec(b.t); return q ? q[1] : b && b.cat === 'doy' ? `day ${R.doy}` : ''; };
  const pool = [...new Set(R.base.map(b => b.n).filter(n => Number.isInteger(n) && n >= 10 && n < 1000))];
  for (let i = pool.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [pool[i], pool[j]] = [pool[j], pool[i]]; }
  // scan field: numbers spread over the disc; the key ones are placed apart so each lock reads clearly
  const blips = pool.filter(n => !keyNums.includes(n)).slice(0, 46).map(n => ({ n, a: rnd() * 360, r: .16 + rnd() * .74 }));
  const locks = keyNums.slice(0, 3).map((n, i) => ({ n, a: 50 + i * 118 + rnd() * 30, r: .46 + rnd() * .2, tag: tagOf(n) }));
  // ciphers: the scorer pick's name (or the home team) through the four standard ciphers
  let who = (R.scorerPick?.name || nm('home')).toUpperCase(); if (who.length > 15) who = who.split(/\s+/).pop();
  const ciphers = ['ord', 'red', 'rev', 'rred'].filter(k => CIPHERS[k]).map(k => ({ k, short: CIPHERS[k].short, v: gem(who, k) }));
  const redOf = ch => { const i = ch.charCodeAt(0) - 65; return i >= 0 && i < 26 ? CIPHERS.red.v(i) : ''; };
  const dateNums = [...new Set(R.base.filter(b => (b.cat === 'num' && /date numerology/.test(b.t) && !/in words/.test(b.t)) || b.cat === 'doy').map(b => b.n))].filter(n => n > 0 && n < 1000);
  const cv = new Set(ciphers.map(c => c.v));
  let chips = [...new Set([...dateNums.slice(0, 10), ...keyNums.slice(0, 3)])].slice(0, 13);
  const goldSet = new Set(chips.filter(n => keyNums.includes(n) || cv.has(n)));
  chips = chips.map((n, i) => ({ n, gold: goldSet.has(n), a: i * 360 / chips.length }));
  // constellation: each result's matched numbers become nodes around its hub
  const hubPos = { home: [-.44, .02], away: [.44, .02], draw: [0, -.42] };
  const nodes = [], hubs = outs.map(o => ({ o, x: hubPos[o][0], y: hubPos[o][1], label: lbl[o], p: R.outcomes[o].proj }));
  for (const h of hubs) {
    const ms = R.outcomes[h.o].matches || [], k = Math.max(9, Math.min(16, ms.length || 9)), peaks = new Set(finds.filter(f => f.o === h.o).map(f => f.n).slice(0, 2)), used = new Set();
    for (let i = 0; i < k; i++) {
      const n = ms[i] ? ms[i].e.n : pool[(i * 7 + nodes.length) % Math.max(1, pool.length)] || i + 10;
      let tx, ty, tries = 0;
      do { const a = rnd() * Math.PI * 2, d = .15 + rnd() * .22; tx = h.x + Math.cos(a) * d; ty = h.y + Math.sin(a) * d; } while ((Math.hypot(tx, ty) > .7 || (h.o !== 'draw' && Math.abs(tx) < .05)) && ++tries < 20);
      const sa = rnd() * Math.PI * 2;
      const peak = peaks.has(n) && !used.has(n); if (peak) used.add(n);
      nodes.push({ o: h.o, n, tx, ty, sx: Math.cos(sa) * .96, sy: Math.sin(sa) * .96, at: .04 + (i / k) * .5 + rnd() * .06, peak });
    }
  }
  const edges = [];
  for (const h of hubs) {
    const mine = nodes.filter(nd => nd.o === h.o);
    mine.forEach((nd, i) => { mine.map((q, j) => [j, Math.hypot(q.tx - nd.tx, q.ty - nd.ty)]).filter(([j]) => j !== i).sort((a, b) => a[1] - b[1]).slice(0, 2).forEach(([j]) => { if (j > i) edges.push([nd, mine[j]]); }); });
    mine.filter((_, i) => i % 3 === 0).forEach(nd => edges.push([nd, { tx: h.x, ty: h.y, at: 0, hub: true }]));
  }
  const pick = R.lean ? R.outcomes[R.lean] : null;
  return { title: `${nm('home')} vs ${nm('away')}`, outs, blips, locks, who, ciphers, redOf, chips, hubs, nodes, edges, lean: R.lean,
    pickLabel: pick ? pick.label : 'No clear lean', pickPct: pick ? pick.proj : null, home: R.outcomes.home?.proj || 0, away: R.outcomes.away?.proj || 0, bars: Array.from({ length: 120 }, () => rnd()) };
}

function fxColors() {
  const cs = getComputedStyle(document.documentElement), v = k => cs.getPropertyValue(k).trim();
  const light = cs.colorScheme === 'light' || v('--bg-0').toUpperCase() === '#F4F4F8';
  return { home: v('--home'), away: v('--away'), draw: v('--draw'), acc: v('--accent'), acc2: v('--accent-2'), ink: v('--ink'), ink2: v('--ink-2'), ink3: v('--ink-3'),
    line: v('--line'), line2: v('--line-2'), bg0: v('--bg-0'), bg1: v('--bg-1'), bg2: v('--bg-2'), gold: light ? v('--warn') : '#F5C76B', glow: light ? 0 : 1 };
}

// soft glow sprites, made once per colour and reused (canvas shadowBlur was the main cause of lag)
const FX_SPR = new Map();
function fxSprite(col) {
  let im = FX_SPR.get(col); if (im) return im;
  im = document.createElement('canvas'); im.width = im.height = 64; const x = im.getContext('2d', { willReadFrequently: true });
  x.fillStyle = col; x.fillRect(0, 0, 64, 64); const d = x.getImageData(0, 0, 64, 64);
  for (let i = 0; i < 64; i++) for (let j = 0; j < 64; j++) { const r = Math.hypot(i - 31.5, j - 31.5) / 32, a = r >= 1 ? 0 : Math.pow(1 - r, 2.2); d.data[(j * 64 + i) * 4 + 3] = Math.round(d.data[(j * 64 + i) * 4 + 3] * a); }
  x.putImageData(d, 0, 0); FX_SPR.set(col, im); return im;
}

/* the moment a match is picked, the overlay opens with a turning seal while the decode runs off the main thread;
   playAnalyzing then takes the same overlay over, so the click answers at once and nothing pops in twice */
let FX_PRE = null;
function fxPrelude(title) {
  if (FX || FX_PRE || motionOff()) return null;
  const size = Math.max(260, Math.min(innerWidth - 24, innerHeight - 150, 700)), el = document.createElement('div');
  const ring = [0, 60, 120, 180, 240, 300].map(a => `<circle cx="${(50 + 14 * Math.cos(a * Math.PI / 180)).toFixed(2)}" cy="${(50 + 14 * Math.sin(a * Math.PI / 180)).toFixed(2)}" r="14"/>`).join('');
  el.className = 'fx fx-pre'; el.setAttribute('role', 'dialog'); el.setAttribute('aria-modal', 'true'); el.setAttribute('aria-label', 'Analyzing the decode');
  el.innerHTML = `<div class="fx-in"><div class="fx-top">${esc(title)}</div><div class="fx-wait" style="width:${size}px;height:${size}px"><svg viewBox="0 0 100 100" aria-hidden="true"><circle cx="50" cy="50" r="14"/>${ring}<circle cx="50" cy="50" r="28"/><circle cx="50" cy="50" r="31"/></svg></div>
    <div class="fx-steps">${['Scan', 'Ciphers', 'Linking'].map((s, i) => `<span data-i="${i}"${i ? '' : ' class="on"'}>${s}</span>`).join('')}</div></div>`;
  el.addEventListener('click', () => { el.dataset.skip = '1'; });
  document.body.appendChild(el); requestAnimationFrame(() => el.classList.add('on'));
  return (FX_PRE = el);
}
function playAnalyzing() {
  if (FX || !R || !R.outs?.length || !S.game.home.name) return;
  try { sessionStorage.setItem('gpFxSeen', '1'); } catch (e) {}
  const pre = FX_PRE; FX_PRE = null;
  if (pre?.dataset.skip) { pre.classList.add('out'); setTimeout(() => pre.remove(), 360); if (view !== 'prediction') location.hash = '#prediction'; return; }
  const D = fxData(), el = pre || document.createElement('div');
  // the team the samurai cuts toward: the clear lean, else the top pick; none for a draw (he drives the blade into the ground)
  const fxTop = D.lean || D.hubs.slice().sort((a, b) => b.p - a.p)[0]?.o, fxHub = fxTop && fxTop !== 'draw' ? D.hubs.find(h => h.o === fxTop) : null;
  const fxTarget = () => fxHub && size ? [size / 2 + fxHub.x * size * .4, size / 2 + fxHub.y * size * .4] : null;
  el.className = 'fx' + (pre ? ' on' : ''); el.setAttribute('role', 'dialog'); el.setAttribute('aria-modal', 'true'); el.setAttribute('aria-label', 'Analyzing the decode');
  el.innerHTML = `<div class="fx-in"><div class="fx-top">${esc(D.title)}</div><canvas class="fx-cv" aria-hidden="true"></canvas>
    <div class="fx-steps">${['Scan', 'Ciphers', 'Linking'].map((s, i) => `<span data-i="${i}">${s}</span>`).join('')}</div></div>`;
  if (!pre) document.body.appendChild(el); setTimeout(() => { if (!el.classList.contains('out')) document.body.classList.add('fx-open'); }, 350);
  const cv = el.querySelector('canvas'), ctx = cv.getContext('2d', { alpha: true, desynchronized: true }), steps = [...el.querySelectorAll('.fx-steps span')];
  let C = fxColors(), size = 0, dpr = 1, raf = 0, t0 = 0, done = false, lastSi = -1, L = {};
  // canvas pixels are capped: about 700 px wide at 1.5x density at most
  const fit = () => { size = Math.max(260, Math.min(innerWidth - 24, innerHeight - 150, 700)); dpr = Math.min(1.5, devicePixelRatio || 1); cv.width = cv.height = Math.round(size * dpr); cv.style.width = cv.style.height = size + 'px'; L = {}; };
  const close = () => { if (done) return; done = true; try { if (typeof SFX !== 'undefined' && !FX.hit) SFX.scoreStop(); } catch (e) {} el.classList.add('out'); document.body.classList.remove('fx-open'); try { if (view !== 'prediction') { location.hash = '#prediction'; scrollTo(0, 0); } } catch (e) {} removeEventListener('resize', fit); removeEventListener('keydown', onKey, true); setTimeout(() => { cancelAnimationFrame(raf); el.remove(); FX = null; document.querySelector('#saveBtn, main')?.focus?.({ preventScroll: true }); }, 380); };
  const onKey = e => { if (e.key === 'Escape' || e.key === 'Enter' || e.key === ' ') { e.preventDefault(); close(); } };
  el.tabIndex = -1; el.addEventListener('dblclick', close); // skip: double-click anywhere (or Esc / Enter / Space) addEventListener('resize', fit); addEventListener('keydown', onKey, true);
  fit(); FX = { close };
  requestAnimationFrame(() => el.classList.add('on'));
  el.focus({ preventScroll: true });
  // the clock (and the music) start only once the page has settled: three smooth frames in a row, or 0.9 s at most.
  // Until then the opening frame holds, so a busy moment right after the click never skips the Scan stage
  let w0 = 0, wl = 0, smooth = 0;
  const frame = now => {
    if (!t0) {
      if (!w0) w0 = now; smooth = wl && now - wl < 34 ? smooth + 1 : 0; wl = now;
      if (smooth < 3 && now - w0 < 900) { if (!done) { draw(0); raf = requestAnimationFrame(frame); } return; }
    }
    if (!t0) { t0 = now; try { if (typeof SND !== 'undefined' && SND.on) SFX.score((FXT.verd[0] + FX_HIT) / FX_SPEED / 1000); } catch (e) {} }
    const t = (now - t0) * FX_SPEED;
    if (!FX.sw && t >= FXT.verd[0] + FX_HIT - 380) { FX.sw = 1; try { if (typeof SND !== 'undefined' && SND.on) SFX.swing(); } catch (e) {} }
    if (!FX.hit && t >= FXT.verd[0] + FX_HIT) { FX.hit = 1; try { if (typeof SND !== 'undefined' && SND.on) SFX.strike(!!fxTarget()); } catch (e) {} }
    if (!done) draw(t);
    const si = t >= FXT.verd[0] ? 3 : t < FXT.ciph[0] + 150 ? 0 : t < FXT.link[0] + 150 ? 1 : 2;
    if (si !== lastSi) { lastSi = si; steps.forEach((s, i) => { s.classList.toggle('on', i === si); s.classList.toggle('done', i < si); }); }
    if (t >= FXT.verd[1] && !done) close();
    if (!done) raf = requestAnimationFrame(frame);
  };
  document.fonts?.ready ? document.fonts.ready.then(() => { raf = requestAnimationFrame(frame); }) : (raf = requestAnimationFrame(frame));

  // ---- scene data: logos (with their glow baked in once), number rain, where each scanned number flies to ----
  const X3 = { logo: {}, rain: [], fly: [] };
  for (const o of ['home', 'away']) { const u = teamLogo(S.game.sport, nm(o)); if (u) { const im = new Image(); im.decoding = 'async'; im.src = u; X3.logo[o] = im; } }
  { const pool = D.blips.map(b => String(b.n)).concat(D.chips.map(q => String(q.n))); const r = fxRng(D.title.length * 7919 + 17);
    for (let i = 0; i < 16; i++) X3.rain.push({ x: (i + .5) / 16 + (r() - .5) * .03, v: .00004 + r() * .00006, o: r(), nums: Array.from({ length: 9 }, () => pool[(r() * pool.length) | 0] || String((r() * 900 + 10) | 0)) });
    D.blips.forEach((b, i) => X3.fly.push({ n: b.n, a: b.a, r0: 1.15 + r() * .25, node: 1 + (i % 26), at: .05 + r() * .62 }));
    X3.dust = Array.from({ length: 60 }, () => ({ a: r() * 360, d: .2 + r() * 1.05, v: (r() - .5) * .004, tw: r() * 6.28, sz: .4 + r() * 1.2 }));
    X3.burst = Array.from({ length: 30 }, () => ({ a: r() * 360, v: .5 + r() * .8, sz: .6 + r() * 1.4 }));
    X3.sparks = Array.from({ length: 42 }, () => ({ a: .15 + r() * 2.84, v: .4 + r() * .9, sz: .6 + r() * 1.6, w: r() }));
    X3.bolt = [0, 1].map(() => Array.from({ length: 9 }, (_, k) => k === 0 || k === 8 ? 0 : (r() - .5) * 2)); }
  const layer = (w, h, paint) => { const k = document.createElement('canvas'); k.width = Math.ceil(w * dpr); k.height = Math.ceil(h * dpr); const x = k.getContext('2d'); x.setTransform(dpr, 0, 0, dpr, 0, 0); paint(x); return k; };
  const rgba = (col, a) => { const h = String(col).trim(); let m = /^#([0-9a-f]{6})$/i.exec(h); if (m) { const n = parseInt(m[1], 16); return `rgba(${n >> 16},${n >> 8 & 255},${n & 255},${a})`; }
    m = /^#([0-9a-f])([0-9a-f])([0-9a-f])$/i.exec(h); if (m) return `rgba(${parseInt(m[1] + m[1], 16)},${parseInt(m[2] + m[2], 16)},${parseInt(m[3] + m[3], 16)},${a})`; return h; };
  const FONT = (px, w, mono) => `${w} ${px.toFixed(1)}px ${mono ? '"Martian Mono",ui-monospace,monospace' : '"Instrument Sans",system-ui,sans-serif'}`;

  // everything that never moves is painted once per size into layers
  function build() {
    const s = size, c = s / 2, R0 = s * .4;
    L.s = s;
    // aurora + flower of life + the progress track
    L.bg = layer(s, s, x => {
      const blob = (bx, by, r, col, a) => { const g = x.createRadialGradient(bx, by, 0, bx, by, r); g.addColorStop(0, rgba(col, a)); g.addColorStop(1, rgba(col, 0)); x.fillStyle = g; x.fillRect(0, 0, s, s); };
      blob(c - s * .26, c - s * .1, s * .5, C.home, C.glow ? .16 : .1); blob(c + s * .26, c + s * .1, s * .5, C.away, C.glow ? .14 : .09); blob(c, c, s * .34, C.acc, C.glow ? .1 : .06);
      x.globalAlpha = .07; x.strokeStyle = C.acc; x.lineWidth = 1; const r = R0 * .34, P = (rr, a) => [c + rr * Math.cos((a - 90) * Math.PI / 180), c + rr * Math.sin((a - 90) * Math.PI / 180)], pts = [[c, c]];
      for (let k = 0; k < 6; k++) { pts.push(P(r, k * 60)); pts.push(P(r * 2, k * 60)); pts.push(P(r * Math.sqrt(3), 30 + k * 60)); }
      x.beginPath(); for (const [px, py] of pts) { x.moveTo(px + r, py); x.arc(px, py, r, 0, Math.PI * 2); } x.stroke();
      x.globalAlpha = .5; x.strokeStyle = C.line2; x.beginPath(); x.arc(c, c, R0 * 1.08, 0, Math.PI * 2); x.stroke();
      // fade the square out to a soft circle, so no edge ever shows
      x.globalAlpha = 1; x.globalCompositeOperation = 'destination-in'; const m = x.createRadialGradient(c, c, s * .3, c, c, s * .5); m.addColorStop(0, '#000'); m.addColorStop(1, 'rgba(0,0,0,0)'); x.fillStyle = m; x.fillRect(0, 0, s, s); x.globalCompositeOperation = 'source-over';
    });
    // one column of falling numbers, faded from tail to head
    const fs = s * .016, step = s * .045;
    L.rain = X3.rain.map(col => layer(s * .08, step * 9 + fs, x => { x.font = FONT(fs, 400, true); x.textAlign = 'center'; x.textBaseline = 'middle';
      col.nums.forEach((n, k) => { const head = k === col.nums.length - 1; x.globalAlpha = head ? .5 : .07 + .02 * k; x.fillStyle = head ? C.acc2 : C.ink3; x.fillText(n, s * .04, fs / 2 + k * step); }); }));
    // team logos with their glow
    L.logo = {};
    for (const o of ['home', 'away']) { const im = X3.logo[o]; if (!(im && im.complete && im.naturalWidth)) continue; const w = s * .06 * 1.3, pad = s * .03, col = o === 'home' ? C.home : C.away;
      L.logo[o] = layer(w + pad * 2, w + pad * 2, x => { x.shadowColor = C.glow ? 'rgba(235,240,255,.9)' : rgba(col, .8); x.shadowBlur = s * .012 * dpr; x.drawImage(im, pad, pad, w, w); x.shadowBlur = s * .005 * dpr; x.drawImage(im, pad, pad, w, w); }); L.logo[o].pad = pad; }
    L.logoN = Object.keys(L.logo).length;
  }

  function draw(t) {
    if (L.s !== size || L.logoN !== Object.values(X3.logo).filter(im => im.complete && im.naturalWidth).length) build();
    const s = size, c = s / 2, R0 = s * .4;
    // the verdict: sword raised, swung down into the ring (impact), the light runs to the pick
    const tg = fxTarget(), vt = t - FXT.verd[0], plunge = 0, imp = vt - FX_HIT, hit = imp >= 0;
    const ignite = 0, dH = D.hubs.find(h => h.o === 'draw'), drawAt = [c, c + (dH ? dH.y : -.42) * R0], bolt = fxEase((imp - 60) / 520), vV = fxEase((imp - 520) / 900), drain = fxEase((imp - 140) / 1300);
    const shake = hit && imp < 300 ? (1 - imp / 300) * s * .007 : 0, shx = shake * Math.sin(imp * .9), shy = shake * Math.cos(imp * 1.3);
    ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.clearRect(0, 0, cv.width, cv.height); ctx.setTransform(dpr, 0, 0, dpr, shx * dpr, shy * dpr);
    const rad = a => (a - 90) * Math.PI / 180, P = (r, a) => [c + r * Math.cos(rad(a)), c + r * Math.sin(rad(a))], TAU = Math.PI * 2;
    let curFont = '';
    const font = (px, w = 500, mono = true) => { const f = FONT(px, w, mono); if (f !== curFont) { ctx.font = f; curFont = f; } };
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    const text = (str, x, y, col, px, w, mono = true, align = 'center', alpha = 1) => { if (alpha <= .01) return; ctx.globalAlpha = alpha; font(px, w, mono); ctx.fillStyle = col; if (align !== 'center') ctx.textAlign = align; ctx.fillText(str, x, y); if (align !== 'center') ctx.textAlign = 'center'; };
    // halo = a glow sprite; skipped in the light theme unless asked for
    const halo = (x, y, r, col, a, force) => { if ((!C.glow && !force) || a <= .01) return; ctx.globalAlpha = Math.min(1, a); ctx.drawImage(fxSprite(col), x - r, y - r, r * 2, r * 2); };
    const dot = (x, y, r, col) => { ctx.beginPath(); ctx.arc(x, y, r, 0, TAU); ctx.fillStyle = col; ctx.fill(); };
    const circ = (x, y, r) => { ctx.beginPath(); ctx.arc(x, y, r, 0, TAU); ctx.stroke(); };
    const colOf = o => o === 'home' ? C.home : o === 'away' ? C.away : C.draw;
    const boot = fxEase(t / 700);

    // 1) still layer: aurora, flower of life, progress track
    ctx.globalAlpha = boot; ctx.drawImage(L.bg, 0, 0, s, s);
    // 2) number rain, kept inside the circle
    ctx.save(); ctx.beginPath(); ctx.arc(c, c, s * .47, 0, TAU); ctx.clip();
    X3.rain.forEach((col, i) => { const im = L.rain[i], h = im.height / dpr, y0 = ((t * col.v + col.o) % 1) * s * 1.4 - s * .4; if (y0 > s || y0 + h < 0) return; ctx.globalAlpha = boot * .8; ctx.drawImage(im, col.x * s - s * .04, y0, s * .08, h); });
    ctx.restore();
    // 3) progress arc with a bright head
    const prog = fxClamp(t / FXT.verd[0]);
    ctx.globalAlpha = boot; ctx.beginPath(); ctx.arc(c, c, R0 * 1.08, rad(0), rad(360 * prog)); ctx.strokeStyle = C.acc2; ctx.lineWidth = 2; ctx.lineCap = 'round'; ctx.stroke(); ctx.lineCap = 'butt';
    { const [hx, hy] = P(R0 * 1.08, 360 * prog); halo(hx, hy, s * .05, C.acc2, boot * .6); ctx.globalAlpha = boot; dot(hx, hy, s * .005, '#fff'); }
    // stardust: three brightness groups, each one path
    { const B = [[], [], []]; for (const d of X3.dust) { const tw = .5 + .5 * Math.sin(t * .003 + d.tw); B[tw > .66 ? 2 : tw > .33 ? 1 : 0].push([...P(R0 * d.d, d.a + t * d.v), d.sz * (s / 900) * (1 + tw * .6)]); }
      B.forEach((pts, k) => { if (!pts.length) return; ctx.globalAlpha = boot * (.14 + .2 * k); ctx.beginPath(); for (const [x, y, r] of pts) { ctx.moveTo(x + r, y); ctx.arc(x, y, r, 0, TAU); } ctx.fillStyle = C.glow ? '#fff' : C.acc2; ctx.fill(); }); }
    // two tilted orbits, each with a small moon
    for (const [k, tilt, sp, col] of [[1.0, -18, .00035, C.acc2], [.82, 24, -.0005, C.gold]]) {
      const tr = tilt * Math.PI / 180; ctx.globalAlpha = boot * .16; ctx.strokeStyle = col; ctx.lineWidth = 1.2; ctx.beginPath(); ctx.ellipse(c, c, R0 * k, R0 * k * .32, tr, 0, TAU); ctx.stroke();
      const th = t * sp, mx = Math.cos(th) * R0 * k, my = Math.sin(th) * R0 * k * .32, ca = Math.cos(tr), sa = Math.sin(tr), front = Math.sin(th) > 0, x = c + mx * ca - my * sa, y = c + mx * sa + my * ca;
      halo(x, y, s * .025, col, boot * (front ? .7 : .25)); ctx.globalAlpha = boot * (front ? .9 : .35); dot(x, y, s * (front ? .006 : .004), col);
    }
    // a soft shockwave each time a new stage starts
    for (const t1 of [FXT.ciph[0], FXT.link[0], FXT.verd[0]]) { const q = (t - t1) / 1400; if (q <= 0 || q >= 1) continue; ctx.globalAlpha = (1 - q) * .5; ctx.strokeStyle = C.acc2; ctx.lineWidth = 2 * (1 - q) + .5; circ(c, c, R0 * (.15 + q * 1.05)); }
    ctx.globalAlpha = 1;

    // ---- the constellation guardian: summoned from the rune ring, raises his sword at the verdict ----
    { const hp = h => [c + h.x * R0, c + h.y * R0];
      const pres = t < FXT.ciph[0] ? .9 : t < FXT.link[0] ? .9 - .55 * fxClamp((t - FXT.ciph[0]) / 600) : t < FXT.verd[0] ? .35 + .15 * fxClamp((t - FXT.link[0]) / 900) : (.5 + .5 * fxEase((t - FXT.verd[0]) / 700)) * (1 - .45 * fxEase((t - FXT.verd[0] - FX_HIT - 300) / 600)); // fades back after the cut, so the pick reads
      guardDraw(ctx, { s, c, t, T: FXT, C, k: pres * boot, dpr, cache: L, halo, dot, rgba, layer, nums: D.blips.slice(0, 22).map(b => b.n), hubs: D.hubs.map(hp), plunge, ignite, target: tg, drawAt, hit: FX_HIT, out: (L.gOut = L.gOut || {}) }); }

    // ---- 3D Metatron's cube, built edge by edge (near and far edges in two strokes) ----
    const cube = (r, spin, built, alpha, flat) => {
      const ay = spin, ax = .45 + Math.sin(spin * .7) * .25, cy = Math.cos(ay), sy = Math.sin(ay), cx = Math.cos(ax), sx = Math.sin(ax);
      const pr = MO_NODES.map(([x, y, z]) => { let X = x * cy + z * sy, Z = -x * sy + z * cy, Y = y * cx - Z * sx; Z = y * sx + Z * cx; Z *= 1 - flat; const k = 3.2 / (3.2 + Z * .5); return [c + X * r * k / 2, c + Y * r * k / 2, Z]; });
      const n = Math.floor(MO_EDGES.length * fxClamp(built)), near = new Path2D(), far = new Path2D();
      for (let i = 0; i < n; i++) { const [a, b] = MO_EDGES[i], A = pr[a], B = pr[b], p = A[2] + B[2] < 0 ? near : far; p.moveTo(A[0], A[1]); p.lineTo(B[0], B[1]); }
      ctx.strokeStyle = C.acc2; ctx.lineWidth = 1; ctx.globalAlpha = alpha * .34; ctx.stroke(near); ctx.globalAlpha = alpha * .2; ctx.stroke(far);
      const dots = new Path2D();
      pr.forEach(([x, y, z], i) => { if (i && fxClamp(built * 1.3) < i / 27) return; const k = (1 - z / 2.4) / 2, r2 = s * (.0035 + .003 * k) * (i ? 1 : 1.6);
        if (i) { dots.moveTo(x + r2, y); dots.arc(x, y, r2, 0, TAU); if (k > .55) halo(x, y, s * .018, C.acc2, alpha * .5); } else { halo(x, y, s * .03, C.home, alpha * .7); ctx.globalAlpha = alpha; dot(x, y, r2, C.home); } });
      ctx.globalAlpha = alpha * .85; ctx.fillStyle = '#fff'; ctx.fill(dots); ctx.globalAlpha = 1; return pr;
    };

    // ---- stage 1: gathering the numbers into the geometry ----
    const kA = fxAlpha(t, FXT.scan), uA = fxU(t, FXT.scan);
    if (kA > 0) {
      const pr = cube(R0 * .78, t * .0006, fxEase(uA * 1.5), kA, 0);
      let landed = 0; const trails = new Path2D(), rings = new Path2D();
      font(s * .015, 400); ctx.fillStyle = C.ink2;
      for (const f of X3.fly) {
        const raw = (uA - f.at) / .28, q = fxEase(raw); if (q <= 0) continue;
        if (q >= 1) { landed++; const lq = (raw - 1) * 4; if (lq < 1) { const [nx, ny] = pr[f.node], rr = s * (.004 + lq * .022); rings.moveTo(nx + rr, ny); rings.arc(nx, ny, rr, 0, TAU); } continue; }
        const [sx0, sy0] = P(R0 * f.r0, f.a), [tx, ty] = pr[f.node], x = sx0 + (tx - sx0) * q, y = sy0 + (ty - sy0) * q;
        ctx.globalAlpha = kA * (1 - q) * .9; ctx.fillText(String(f.n), x, y);
        trails.moveTo(sx0 + (tx - sx0) * Math.max(0, q - .15), sy0 + (ty - sy0) * Math.max(0, q - .15)); trails.lineTo(x, y);
      }
      ctx.strokeStyle = C.acc2; ctx.lineWidth = 1; ctx.globalAlpha = kA * .4; ctx.stroke(trails); ctx.globalAlpha = kA * .5; ctx.stroke(rings);
      // key numbers settle gold around the figure, each with where it came from
      D.locks.forEach((Lk, i) => {
        const lu = fxEase((uA - .3 - i * .18) / .16); if (lu <= 0) return;
        const [x, y] = P(R0 * (.86 + (1 - lu) * .3), Lk.a), pu = .5 + .5 * Math.sin(t * .004 + i);
        halo(x, y, s * .06, C.gold, kA * lu * (.35 * pu + .15), true);
        text(String(Lk.n), x, y, C.gold, s * .036, 650, false, 'center', kA * lu);
        if (Lk.tag) text(Lk.tag, x, y + s * .034, C.ink2, s * .014, 400, true, 'center', kA * lu * .85);
      });
      text(`${landed} numbers`, c, c + R0 * .66, C.ink3, s * .016, 500, true, 'center', kA * .9);
    }

    // ---- stage 2: the name through the ciphers ----
    const kB = fxAlpha(t, FXT.ciph), uB = fxU(t, FXT.ciph);
    if (kB > 0) {
      cube(R0 * .78, t * .0006, 1, kB * .35, fxEase(uB * 2) * .9); // the figure settles flat behind
      const letters = D.who.replace(/\s/g, ''), typed = Math.floor(fxClamp(uB / .3) * letters.length), typedSet = new Set(letters.slice(0, typed));
      // the alphabet ring: dim letters in one pass, the name's letters bright
      font(s * .016, 400); ctx.fillStyle = C.ink3; ctx.globalAlpha = kB * .45;
      for (let i = 0; i < 26; i++) { const ch = String.fromCharCode(65 + i); if (typedSet.has(ch)) continue; const [x, y] = P(R0 * .95, i * 360 / 26 + uB * 30); ctx.fillText(ch, x, y); }
      for (let i = 0; i < 26; i++) { const ch = String.fromCharCode(65 + i); if (!typedSet.has(ch)) continue; const [x, y] = P(R0 * .95, i * 360 / 26 + uB * 30); halo(x, y, s * .03, C.acc2, kB * .6); text(ch, x, y, '#fff', s * .022, 700, true, 'center', kB); }
      ctx.globalAlpha = kB * .14; ctx.strokeStyle = C.gold; ctx.lineWidth = 1; ctx.beginPath();
      for (const off of [0, 60]) { for (let i = 0; i < 3; i++) { const [x, y] = P(R0 * .7, off + i * 120 - uB * 40); i ? ctx.lineTo(x, y) : ctx.moveTo(x, y); } ctx.closePath(); }
      ctx.stroke();
      if (typed > 0 && typed < letters.length + 1) { const ch = letters[Math.min(typed, letters.length) - 1], i = ch.charCodeAt(0) - 65, [lx, ly] = P(R0 * .95, i * 360 / 26 + uB * 30);
        const g = ctx.createLinearGradient(lx, ly, c, c); g.addColorStop(0, rgba(C.acc2, .7)); g.addColorStop(1, rgba(C.acc2, 0)); ctx.globalAlpha = kB; ctx.strokeStyle = g; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.moveTo(lx, ly); ctx.lineTo(c, c); ctx.stroke(); }
      // four ciphers as glowing orbs on a turning square, joined into a star
      const cols = [C.acc2, C.home, C.away, C.gold], orb = D.ciphers.map((cp, i) => { const [x, y] = P(R0 * .52, 45 + i * 90 + uB * 25); return { cp, x, y, col: cols[i], pr: fxEase((uB - .12 - i * .1) / .3) }; });
      ctx.strokeStyle = C.acc2; ctx.lineWidth = 1;
      orb.forEach((a, i) => orb.forEach((b, j) => { if (j <= i || Math.min(a.pr, b.pr) <= 0) return; ctx.globalAlpha = kB * .25 * Math.min(a.pr, b.pr); ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke(); }));
      for (const o of orb) {
        if (o.pr <= 0) continue; const r = s * .052 * (.6 + .4 * o.pr);
        halo(o.x, o.y, r * 2, o.col, kB * o.pr * .45, true);
        ctx.globalAlpha = kB * o.pr; ctx.beginPath(); ctx.arc(o.x, o.y, r, 0, TAU); ctx.fillStyle = rgba(C.bg1, .85); ctx.fill(); ctx.strokeStyle = o.col; ctx.lineWidth = 1.5; ctx.stroke();
        text(String(Math.round(o.cp.v * o.pr)), o.x, o.y - r * .12, '#fff', s * .026, 650, false, 'center', kB * o.pr);
        text(o.cp.short.toUpperCase(), o.x, o.y + r * .45, o.col, s * .011, 500, true, 'center', kB * o.pr);
      }
      // the name, with each letter's value under it
      const cw = Math.min(s * .032, R0 * 1.1 / Math.max(D.who.length, 1)); let k = 0;
      [...D.who].forEach((ch, i) => { const x = c + (i - (D.who.length - 1) / 2) * cw; if (ch === ' ') return; const on = k++ < typed;
        text(ch, x, c - s * .02, on ? '#fff' : C.line2, Math.min(s * .03, cw * 1.05), 700, false, 'center', kB);
        if (on) text(String(D.redOf(ch)), x, c + s * .022, C.gold, Math.min(s * .015, cw * .6), 500, true, 'center', kB); });
      // date numbers drift round the outside; the key ones glow gold
      D.chips.forEach((q, j) => { const [x, y] = P(R0 * .8, q.a - uB * 50), on = q.gold && uB > .45 + j * .02; if (on) halo(x, y, s * .035, C.gold, kB * .5);
        text(String(q.n), x, y, on ? C.gold : C.ink3, s * (on ? .02 : .015), on ? 650 : 400, true, 'center', kB * (on ? 1 : .55)); });
    }

    // ---- stage 3: the constellation forms around each team, then the verdict ----
    const kC = fxClamp((t - FXT.link[0]) / 320), uC = fxU(t, FXT.link);
    if (kC > 0) {
      const X = v => c + v * R0, Y = v => c + v * R0, dim = o => D.lean ? (o === D.lean ? 1 : 1 - .65 * vV) : 1;
      const winH = D.lean && D.hubs.find(h => h.o === D.lean);
      const posOf = nd => { if (nd.hub) return [X(nd.tx), Y(nd.ty), 1]; const q = fxEase((uC - nd.at) / .24); let x = nd.sx + (nd.tx - nd.sx) * q, y = nd.sy + (nd.ty - nd.sy) * q;
        if (winH && nd.o !== D.lean && drain > 0) { const k = drain * .82, sw = Math.sin(drain * Math.PI) * .12; x += (winH.x - x) * k + sw * (nd.ty - winH.y); y += (winH.y - y) * k - sw * (nd.tx - winH.x); } // the other side's stars are pulled in, spiralling
        return [X(x), Y(y), q]; };
      // sri yantra blooms behind the winner
      const win = D.lean && D.hubs.find(h => h.o === D.lean);
      if (win && vV > 0) {
        const x = X(win.x), y = Y(win.y), r = s * .16 * fxEase(vV * 1.2), col = colOf(win.o);
        halo(x, y, r * 1.4, col, vV * .35);
        ctx.save(); ctx.translate(x, y); ctx.rotate(t * .0003); ctx.globalAlpha = vV * .6; ctx.strokeStyle = col; ctx.lineWidth = 1.1; ctx.beginPath();
        for (const [k2, up] of [[1, 1], [.8, -1], [.62, 1], [.66, -1], [.42, 1], [.46, -1], [.24, -1], [.3, 1], [.12, -1]]) { for (let i = 0; i < 3; i++) { const a = (up > 0 ? -90 : 90) + i * 120, px = Math.cos(a * Math.PI / 180) * r * k2, py = Math.sin(a * Math.PI / 180) * r * k2 + (up > 0 ? -1 : 1) * r * k2 * .08; i ? ctx.lineTo(px, py) : ctx.moveTo(px, py); } ctx.closePath(); }
        ctx.moveTo(r * 1.08, 0); ctx.arc(0, 0, r * 1.08, 0, TAU); ctx.moveTo(r * 1.18, 0); ctx.arc(0, 0, r * 1.18, 0, TAU); ctx.stroke(); ctx.restore();
        const bq = fxClamp(fxU(t, FXT.verd) * 1.6);
        if (bq < 1) { const bp = new Path2D(); for (const b of X3.burst) { const d = s * .07 + s * .22 * b.v * fxEase(bq), a = b.a * Math.PI / 180, bx = x + Math.cos(a) * d, by = y + Math.sin(a) * d, br = b.sz * (s / 800) * (1 - bq * .5); bp.moveTo(bx + br, by); bp.arc(bx, by, br, 0, TAU); } ctx.globalAlpha = (1 - bq) * .9; ctx.fillStyle = col; ctx.fill(bp); }
        { const rq = fxClamp(fxU(t, FXT.verd) * 1.3); ctx.globalAlpha = (1 - rq) * .7; ctx.strokeStyle = col; ctx.lineWidth = 2; circ(x, y, s * .06 + s * .2 * fxEase(rq)); }
      }
      // links: finished ones in one stroke per team, growing ones one by one
      const full = {}, pulses = {};
      for (const [a, b] of D.edges) {
        const e = fxEase((uC - Math.max(a.at, b.at || 0) - .24) / .1); if (e <= 0) continue;
        const [x0, y0] = posOf(a), [x1, y1] = posOf(b);
        if (e < 1) { ctx.beginPath(); ctx.moveTo(x0, y0); ctx.lineTo(x0 + (x1 - x0) * e, y0 + (y1 - y0) * e); ctx.strokeStyle = colOf(a.o); ctx.lineWidth = 1; ctx.globalAlpha = kC * .35 * dim(a.o); ctx.stroke(); continue; }
        (full[a.o] || (full[a.o] = new Path2D())).moveTo(x0, y0); full[a.o].lineTo(x1, y1);
        const ph = (t * .0009 + (a.tx + (b.tx || 0)) * 3.7) % 1; if (ph < .55) { const q = ph / .55, px = x0 + (x1 - x0) * q, py = y0 + (y1 - y0) * q, pr2 = s * .0028 * (.5 + Math.sin(q * Math.PI)); (pulses[a.o] || (pulses[a.o] = new Path2D())).moveTo(px + pr2, py); pulses[a.o].arc(px, py, pr2, 0, TAU); }
      }
      ctx.lineWidth = 1;
      for (const o in full) { ctx.strokeStyle = colOf(o); ctx.globalAlpha = kC * .35 * dim(o); ctx.stroke(full[o]); }
      for (const o in pulses) { ctx.fillStyle = '#fff'; ctx.globalAlpha = kC * .8 * dim(o); ctx.fill(pulses[o]); }
      // stars: plain ones in one fill per team, the gold peaks on their own
      const plain = {};
      font(s * .013, 400);
      for (const nd of D.nodes) {
        if (uC < nd.at) continue; const [x, y, q] = posOf(nd);
        if (nd.peak) {
          const pu = .5 + .5 * Math.sin(t * .006 + nd.tx * 9); if (q >= 1) halo(x, y, s * .05, C.gold, kC * (.3 + .3 * pu) * dim(nd.o), true);
          ctx.globalAlpha = kC * dim(nd.o); dot(x, y, s * .007, C.gold);
          if (q >= 1) text(String(nd.n), x + s * .012, y - s * .012, C.gold, s * .019, 700, true, 'left', kC * dim(nd.o));
          continue;
        }
        const r2 = s * .0038; (plain[nd.o] || (plain[nd.o] = new Path2D())).moveTo(x + r2, y); plain[nd.o].arc(x, y, r2, 0, TAU);
        if (q >= 1) { ctx.globalAlpha = kC * dim(nd.o) * .7; font(s * .013, 400); ctx.fillStyle = C.ink2; ctx.textAlign = 'left'; ctx.fillText(String(nd.n), x + s * .012, y - s * .012); ctx.textAlign = 'center'; }
      }
      for (const o in plain) { ctx.globalAlpha = kC * dim(o); ctx.fillStyle = '#fff'; ctx.fill(plain[o]); }
      // the strike: ripples across the ground, a flower of life bursting from the blade, sparks thrown up
      if (hit) {
        // the cut lands on the picked team (a draw: the blade in the ground at his feet); the light runs from the blade tip
        const ix = tg ? tg[0] : drawAt[0], iy = tg ? tg[1] : drawAt[1], sq2 = 1, [ox0, oy0] = tg && L.gOut?.tip ? L.gOut.tip : [ix, iy];
        for (let i = 0; i < 3; i++) { const q = fxEase((imp - i * 130) / 1100); if (q <= 0 || q >= 1) continue; ctx.globalAlpha = (1 - q) * .85; ctx.strokeStyle = i % 2 ? C.acc2 : C.gold; ctx.lineWidth = 2.4 * (1 - q) + .5; ctx.beginPath(); ctx.ellipse(ix, iy, s * (.06 + .3 * q), s * (.06 + .3 * q) * sq2, 0, 0, TAU); ctx.stroke(); }
        const gq = fxEase(imp / 1000);
        if (gq < 1) { const fr = s * (.02 + .12 * gq), fy = iy; halo(ix, fy, fr * 3, C.gold, (1 - gq) * .8, true);
          ctx.save(); ctx.translate(ix, fy); ctx.rotate(gq * 1.2); ctx.globalAlpha = (1 - gq) * .8; ctx.strokeStyle = C.gold; ctx.lineWidth = 1.2; ctx.beginPath();
          for (let k = 0; k < 7; k++) { const px = k ? Math.cos(k * Math.PI / 3) * fr : 0, py = k ? Math.sin(k * Math.PI / 3) * fr : 0; ctx.moveTo(px + fr, py); ctx.arc(px, py, fr, 0, TAU); }
          ctx.moveTo(fr * 2, 0); ctx.arc(0, 0, fr * 2, 0, TAU);
          for (const off of [0, Math.PI]) for (let k = 0; k <= 3; k++) { const a = off - Math.PI / 2 + k * TAU / 3; k ? ctx.lineTo(Math.cos(a) * fr * 2, Math.sin(a) * fr * 2) : ctx.moveTo(Math.cos(a) * fr * 2, Math.sin(a) * fr * 2); }
          ctx.stroke(); ctx.restore(); }
        if (tg && L.gOut) { const cq = fxClamp(imp / 160), cf = 1 - fxClamp((imp - 300) / 700), ang = L.gOut.th + Math.PI, len = s * .2 * fxEase(cq), ux = Math.cos(ang), uy = Math.sin(ang);
          if (cf > 0) { ctx.lineCap = 'round'; ctx.globalCompositeOperation = C.glow ? 'lighter' : 'source-over';
            for (const [w, al, cl] of [[s * .03, .18, colOf(fxTop)], [s * .012, .5, C.gold], [s * .004, 1, '#ffffff']]) { ctx.globalAlpha = cf * al; ctx.strokeStyle = cl; ctx.lineWidth = w; ctx.beginPath(); ctx.moveTo(ix - ux * len, iy - uy * len); ctx.lineTo(ix + ux * len, iy + uy * len); ctx.stroke(); }
            ctx.globalCompositeOperation = 'source-over'; ctx.lineCap = 'butt'; } }
        const sq = imp / 1100;
        if (sq < 1) { const sp = new Path2D(); for (const p of X3.sparks) { const d = s * .34 * p.v * fxEase(sq), x = ix + Math.cos(p.a) * d, y = iy - Math.sin(p.a) * d * .9 + s * .25 * sq * sq, r = p.sz * (s / 800) * (1 - sq * .6); sp.moveTo(x + r, y); sp.arc(x, y, r, 0, TAU); }
          ctx.globalAlpha = (1 - sq) * .95; ctx.fillStyle = C.glow ? '#fff4d6' : C.gold; ctx.fill(sp); }
        // the light runs from the blade through the constellation to the pick (to both teams when there is no clear lean)
        const tos = fxHub ? [fxHub] : D.hubs.filter(h => h.o !== 'draw');
        tos.forEach((h, bi) => {
          const tx = X(h.x), ty = Y(h.y), col = colOf(h.o), off = X3.bolt[bi % 2], dx = tx - ox0, dy = ty - oy0, len = Math.hypot(dx, dy) || 1, nx = -dy / len, ny = dx / len, fade = 1 - fxClamp((imp - 900) / 600);
          if (bolt <= 0 || fade <= 0) return;
          const pts = off.map((o, k) => { const u = k / 8; return [ox0 + dx * u + nx * o * s * (tg ? .02 : .045), oy0 + dy * u + ny * o * s * (tg ? .02 : .045) + Math.sin(u * Math.PI) * s * (tg ? -.03 : .08)]; });
          const n = bolt * 8, path = new Path2D(); path.moveTo(pts[0][0], pts[0][1]); let hx = pts[0][0], hy = pts[0][1];
          for (let k = 1; k <= Math.ceil(n); k++) { const f = Math.min(1, n - (k - 1)), [ax, ay] = pts[k - 1], [bx, by] = pts[k]; hx = ax + (bx - ax) * f; hy = ay + (by - ay) * f; path.lineTo(hx, hy); }
          ctx.lineCap = 'round'; ctx.lineJoin = 'round'; ctx.globalCompositeOperation = C.glow ? 'lighter' : 'source-over';
          for (const [w, a, cl] of [[s * .026, .16, col], [s * .01, .45, col], [s * .0035, 1, '#ffffff']]) { ctx.globalAlpha = fade * a; ctx.strokeStyle = cl; ctx.lineWidth = w; ctx.stroke(path); }
          ctx.globalCompositeOperation = 'source-over'; ctx.lineCap = 'butt'; ctx.lineJoin = 'miter';
          if (bolt < 1) halo(hx, hy, s * .05, '#ffffff', fade, true);
        });
        // a pillar of light rises through the pick
        if (winH && vV > 0) { const px = X(winH.x), col = colOf(winH.o), w = s * .05 * (1 + .6 * (1 - vV)), a = .55 * Math.sin(Math.min(1, vV * 1.3) * Math.PI) + .22 * vV;
          const pg = ctx.createLinearGradient(0, 0, 0, s); pg.addColorStop(0, rgba(col, 0)); pg.addColorStop(.35, rgba(col, .5)); pg.addColorStop(.5, 'rgba(255,255,255,.85)'); pg.addColorStop(.65, rgba(col, .5)); pg.addColorStop(1, rgba(col, 0));
          ctx.globalCompositeOperation = C.glow ? 'lighter' : 'source-over'; ctx.globalAlpha = a; ctx.fillStyle = pg; ctx.fillRect(px - w * .5, 0, w, s); ctx.globalAlpha = a * .35; ctx.fillRect(px - w * 1.6, 0, w * 3.2, s); ctx.globalCompositeOperation = 'source-over'; }
      }
      // the teams: their logos in glowing rings, share counting up under them
      for (const h of D.hubs) {
        const isWin = D.lean === h.o, r = s * .06 * (1 + (isWin ? .18 * vV : D.lean ? -.22 * vV : 0)), x = X(h.x), y = Y(h.y), col = colOf(h.o), shown = h.p * fxEase(uC * 1.4), lg = L.logo[h.o];
        halo(x, y, r * 2.2, col, kC * dim(h.o) * (.5 + (isWin ? .4 * vV : 0)), true);
        ctx.globalAlpha = kC * dim(h.o); ctx.beginPath(); ctx.arc(x, y, r, 0, TAU); ctx.fillStyle = rgba(C.bg1, .92); ctx.fill(); ctx.strokeStyle = col; ctx.lineWidth = 2 + (isWin ? vV : 0); ctx.stroke();
        if (lg) { const w = lg.width / dpr, sc = r / (s * .06); ctx.drawImage(lg, x - w * sc / 2, y - w * sc / 2, w * sc, w * sc); }
        else { const hl = h.label.length > 8 ? h.label.slice(0, 7) + '.' : h.label; text(hl, x, y, col, Math.min(s * .018, r * 1.6 / Math.max(4, hl.length)), 700, true, 'center', kC * dim(h.o)); }
        text(`${Math.round(shown * 100)}%`, x, y + r + s * .034, isWin && vV > .5 ? col : '#fff', s * .03, 650, false, 'center', kC * dim(h.o));
      }
      // the verdict: the pick in large type, then a split bar like the decode page's
      if (vV > 0) {
        const top = D.hubs.slice().sort((a, b) => b.p - a.p)[0], lab = D.lean ? D.pickLabel : R.outcomes[top.o].label, col = colOf(D.lean || top.o), y = c + R0 * .62;
        text(D.lean ? 'PICK' : 'PICK · NO CLEAR LEAN', c, y - s * .05, C.ink3, s * .013, 500, true, 'center', vV);
        halo(c, y, s * .12, col, vV * .3);
        text(lab, c, y, col, Math.min(s * .05, s * .95 / Math.max(8, lab.length) * 1.7), 650, false, 'center', vV);
        const bw = s * .5, bh = s * .016, bx = c - bw / 2, by = y + s * .05, hw = bw * (D.home / Math.max(.001, D.home + D.away)) * fxEase(vV * 1.3);
        const rr = (x0, w) => { ctx.beginPath(); ctx.roundRect ? ctx.roundRect(x0, by, w, bh, bh / 2) : ctx.rect(x0, by, w, bh); ctx.fill(); };
        ctx.globalAlpha = vV; ctx.fillStyle = rgba(C.line2, .6); rr(bx, bw);
        ctx.fillStyle = C.home; rr(bx, Math.max(bh, hw));
        ctx.fillStyle = C.away; const aw = (bw - hw) * fxEase(vV * 1.3); rr(bx + bw - aw, Math.max(bh, aw - 3));
      }
    }
    if (hit && imp < 420) { const tg2 = fxTarget(); halo(tg2 ? tg2[0] : drawAt[0], tg2 ? tg2[1] : drawAt[1], s * .4, '#ffffff', .4 * (1 - imp / 420), true); } // a round flash, so no square edge
    ctx.globalAlpha = 1;
  }
}

/* ---------- the decode engine in a background thread (same engine file, same result), so a big decode never
   freezes the page or the animation. Falls back to the main thread if workers are not available. ---------- */
let ENG_W = null, ENG_N = 0; const ENG_Q = new Map();
function engWorker() {
  if (ENG_W !== null) return ENG_W;
  try {
    const src = document.querySelector('script[src*="build/code1.js"]')?.src; if (!src || typeof Worker === 'undefined') return (ENG_W = false);
    const code = `importScripts(${JSON.stringify(src)}); onmessage = e => { let r = null, err = null; try { r = GE.analyze(e.data.g, e.data.st); if (e.data.slim && r && r.outs) r = { outs: r.outs, lean: r.lean, pass: r.pass, passWhy: r.passWhy, error: r.error, scorerPick: r.scorerPick ? { name: r.scorerPick.name } : null, scorePick: r.scorePick ? { label: r.scorePick.label } : null, outcomes: Object.fromEntries(r.outs.map(o => [o, { label: r.outcomes[o].label, proj: r.outcomes[o].proj, z: r.outcomes[o].z, raw: r.outcomes[o].raw, best: (m => m ? { n: m.e.n, t: m.e.t, hit: m.sc.hits[0]?.t || '', v: m.str?.v || 0 } : null)((r.outcomes[o].matches || []).filter(m => !m.sc.hits.every(h => h.late)).sort((a, b) => (b.str?.v || 0) - (a.str?.v || 0))[0]) }])) }; } catch (x) { err = String(x && x.message || x); } postMessage({ id: e.data.id, r, err }); };`;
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
setTimeout(() => (window.requestIdleCallback || (f => setTimeout(f, 300)))(() => { engWorker(); try { guardInit(); } catch (e) {} }), 1500); // the worker and the samurai's star map are made before the first match is picked
;
/* js/app/run.js */
/* ---------- run the engine ---------- */
// one-time: add newer default events and phrases to settings saved before they existed (the user's own edits stay)
function addNewDefaults(st) {
  if (st.playerSpans === undefined) st.playerSpans = true; if (st.playerWide === undefined) st.playerWide = true;
  if (!st.no1832) { st.no1832 = true; st.events = (st.events || []).filter(e => !(e.name === 'Skull and Bones founded' && e.date === '1832-12-01')); } // a guessed day, removed 25 Dec 2026
  if (st.addedIgnatius) return; st.addedIgnatius = true;
  st.events = st.events || []; for (const e of EVENTS_DEFAULT) if (/^(ig|pi)\d$/.test(e.id) && !st.events.some(x => x.id === e.id)) st.events.push({ ...e });
  st.library = st.library || []; for (const w of ['Ignatius of Loyola', 'Loyola', 'Pi Day', 'Three point one four']) if (!st.library.some(x => x.toLowerCase() === w.toLowerCase())) st.library.push(w);
}
const engineSettings = official => { const c = cfg(), st = S.set; addNewDefaults(st); addLeagueDefaults(st); return { ...st, library: libUsed(st), draws: c.draws, otl: !!c.otl, ptsWin: c.ptsWin, ptsDraw: c.ptsDraw, ptsOtl: c.ptsOtl || 0, ptsTie: c.ptsTie || 0, stat: c.stat, scoreCfg: c.scoreCfg || null, learned: st.ruleConf !== false ? ruleWeights(S.game.date, official === true) : {}, temp: st.tune === true ? CAL.T : 2.5, themes: [...SYMBOLS, ...(st.myThemes || [])], seasonStarts: (st.seasonStarts || {})[S.game.sport] || [],
  events: st.useEvents ? (st.events || []).filter(e => e.on !== false && (st.evGroups || {})[e.group] !== false) : [] }; };
const ready = () => S.game.home.name && S.game.away.name;
function run() {
  LW = ruleWeightsOf(learn()); calibrate();
  R = lockR(GE.analyze(S.game, engineSettings()), S.game);
  applyTheme(); renderStrip(); renderCtx();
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
    <span><b>${R.lean ? `Leans: ${esc(top.label)}` : 'Pass'}</b>${typeof noClearRead === 'function' && noClearRead() ? ' <span class="ncr" title="' + esc(noClearRead()) + '">⚠ No clear read</span>' : ''}</span>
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
    const pick = !F ? '<span class="pk-pick muted">Decoding…</span>' : top ? `<span class="pk-pick${F.lean ? ' lean' : ''}${won === true ? ' ok' : won === false ? ' no' : ''}">${won === true ? '✓ ' : won === false ? '✗ ' : ''}<i>${esc(F.labels[top].replace(/ win$/, ''))}</i><b>${Math.round(F.proj[top] * 100)}%</b></span>` : '<span class="pk-pick muted">Not decoded yet</span>';
    const mixTag = F && top && mixedOf(F) ? passTag(F) : '';
    const tm = side => `<span class="pk-tm">${todayLogo(sp, G[side].name, 'pk-logo')}<b>${esc(G[side].name)}</b></span>`;
    return `<button type="button" class="pk-card${cur ? ' on' : ''}" data-load="${esc(p.id)}" aria-pressed="${cur}">
      <span class="pk-top">${isFootball(sp) ? `<span class="pk-lg">${esc(SPORTS[sp].label)}</span>` : `<span class="pk-lg">${esc(SPORTS[sp]?.label || sp)}</span>`}${when}</span>
      ${tm('home')}${tm('away')}
      <span class="pk-foot">${pick}${mixTag}${cur ? '<span class="pk-on">Loaded</span>' : ''}</span></button>`;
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
  // the loading seal shows at once; the decode runs in the background thread, then the pages are drawn and the
  // animation plays with nothing heavy left to do
  S.game = loadGame(clone(pr.game)); whyTab = null; setOpen = null; fxWant = false; dirty = true;
  const g = S.game, anim = !motionOff() && !!(g.home?.name && g.away?.name);
  if (anim) fxPrelude(pr.title.replace(/ · [^·]+$/, ''));
  LW = ruleWeightsOf(learn()); calibrate();
  analyzeAsync(g, engineSettings()).then(r => { if (S.game !== g) return; R = lockR(r, g); pkAfter(pr, anim); })
    .catch(() => { if (S.game !== g) return; R = lockR(GE.analyze(g, engineSettings()), g); pkAfter(pr, anim); });
}
function pkAfter(pr, anim) {
  // the page work comes first, while the loading seal still spins (about 0.1 s): Setup and the hidden Decode page are
  // drawn now, so nothing heavy runs once the animation is playing and the Decode page is ready when it ends
  try { applyTheme(); renderSportSw(); renderCtx(); renderStrip(); updateSteps(); } catch (e) {}
  try { renderSetup(); } catch (e) {}
  try { renderPrediction(); } catch (e) {}
  if (anim) playAnalyzing();
  if (FX_PRE) { const p = FX_PRE; FX_PRE = null; p.classList.add('out'); setTimeout(() => p.remove(), 360); anim = false; } // no animation after all (no decode): straight to the page
  const idle = window.requestIdleCallback || (f => setTimeout(f, 30)), jobs = [() => persist(),
    () => { if (!anim) { location.hash = '#prediction'; } }]; // no "Loaded" toast: the decode itself shows which match is open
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
      ${field('home.aliases', 'Home nicknames')}${field('home.city', 'Home city')}${field('away.aliases', 'Away nicknames')}${field('away.city', 'Away city')}
      ${field('tz', 'UTC offset at venue', 'number', 'step="0.5"')}<label>Moon sign<select data-path="moonOverride"><option value="">Auto: ${esc(R?.sky?.moon || '')}</option>${GE.SIGNS.map(s => `<option${g.moonOverride === s ? ' selected' : ''}>${s}</option>`).join('')}</select></label></div>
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
const reason = h => `<li>${h.hop === 0 ? '<span class="tag">exact</span>' : `<span class="tag ${h.hop === 1 ? 'l' : 'l2'}">via ${h.hop === 1 ? 'link' : '2 links'}</span>`}${h.chainWith ? '<span class="tag ch">chain</span>' : ''}<b>${esc(h.t)}</b>${h.chain.length ? ' → ' + esc(h.chain.join(' → ')) : ''}${h.chainWith ? ` <span class="muted">(the same span also gives ${h.chainWith.x.n}, ${esc(h.chainWith.fact)})</span>` : ''}</li>`;
const connItem = m => `<div class="conn"><div class="num">${nb(m.e.n)}</div><div><b>${esc(m.e.t)}</b>
  <div class="muted small">${m.sc.hits.length} connection${m.sc.hits.length > 1 ? 's' : ''}${m.str && m.str.k > 1 ? ` from ${m.str.k} different kinds of source` : ''}</div>
  <ul>${m.sc.hits.slice(0, 3).map(reason).join('')}</ul>${m.sc.hits.length > 3 ? `<details><summary>${m.sc.hits.length - 3} more</summary><ul>${m.sc.hits.slice(3).map(reason).join('')}</ul></details>` : ''}</div></div>`;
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
let dTab = 'story', arcPicked = false;
function moveMark(animate = true) {
  const tabs = document.querySelector('#predBody .dtabs'), on = tabs?.querySelector('[aria-selected=true]'), m = tabs?.querySelector('.mark'); if (!on || !m) return;
  // the decode page can be hidden while it renders (under the analysing animation): sizes read 0, so place the pill once it shows
  if (!tabs._ro && window.ResizeObserver) { tabs._ro = new ResizeObserver(() => { if (tabs.offsetWidth) moveMark(false); }); tabs._ro.observe(tabs); }
  if (!on.offsetWidth) return;
  if (!animate) m.style.transition = 'none';
  m.style.width = on.offsetWidth + 'px'; m.style.transform = `translateX(${on.offsetLeft}px)`;
  if (!tabs.style.getPropertyValue('--mx')) tabs.style.setProperty('--mx', on.offsetLeft + on.offsetWidth / 2 + 'px');
  if (tabs.scrollWidth > tabs.clientWidth && (on.offsetLeft < tabs.scrollLeft || on.offsetLeft + on.offsetWidth > tabs.scrollLeft + tabs.clientWidth)) tabs.scrollTo({ left: on.offsetLeft - (tabs.clientWidth - on.offsetWidth) / 2, behavior: animate ? 'smooth' : 'auto' }); // a narrow screen: keep the chosen tab in view
  if (!animate) requestAnimationFrame(() => { m.style.transition = ''; });
}
function setDTab(k) {
  dTab = k; const body = $('predBody');
  body.querySelectorAll('[data-dtab]').forEach(b => b.setAttribute('aria-selected', b.dataset.dtab === k));
  body.querySelectorAll('.pane').forEach(p => { const on = p.dataset.pane === k; p.hidden = !on; if (on && !motionOff()) { p.classList.remove('enter'); void p.offsetWidth; p.classList.add('enter'); } });
  moveMark(); if (k === 'map') { webVB = null; drawWeb(); } if (k === 'mind') drawMind(); if (k === 'why') stagger(body, '.pane[data-pane=why] .find'); if (k === 'story') stagger(body, '.story .st-sec');
}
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
      oppNote = `${nx.opp} ${oo === 'draw' ? 'draw' : resFor(oo, os) === 'W' ? 'win' : 'lose'} today (${OR.lean ? 'their lean' : 'their strongest result'})`; } }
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
  const chips = [`${R.weekday}, ruled by ${R.ruler}`, `Moon in ${g.moonOverride || R.sky.moon}`, `${R.sky.phase}, ${R.sky.illum}% lit`, `Sun in ${R.sky.sun}`, `Day ${R.doy} of the year`].map(x => `<span class="chip">${esc(x)}</span>`).join('');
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
  const tabs = [['story', 'Story'], ['why', 'Links'], ['map', 'Map'], ['mind', 'Mind map'], ['chain', 'Next match'], ['more', 'More']].filter(([k]) => (hasRec || k === 'more') && (k !== 'chain' || hasNext) && (k !== 'mind' || S.set.mindMap !== false));
  if (!tabs.some(([k]) => k === dTab)) dTab = tabs[0][0];
  const pane = (k, inner) => `<div class="pane" data-pane="${k}" role="tabpanel"${dTab === k ? '' : ' hidden'}>${inner}</div>`;
  const checks = hasRec ? dxChecks(R) : [];
  body.innerHTML = `<section class="hero2 dx">
    ${dxHeadHTML(R, g)}
    ${hasRec ? `<div class="dx-grid"><div class="dx-left">${dxVerdictHTML(R, c)}${dxWhyHTML(R)}${typeof moneyHTML === 'function' ? moneyHTML() : ''}
      ${hasNext ? '<p id="chainNote" class="chainnote" hidden></p>' : ''}</div>
      <div class="dx-right">${dxPastHTML(R)}${dxScoreHTML(R, c)}</div></div>` : `<div class="dx-left">${readout}</div>`}
  </section>
    ${hasRec ? signsHTML() : ''}
    ${hasRec ? patternsHTML() + anchorTrialHTML() : ''}
    ${hasRec ? nfHTML() : ''}
    ${hasRec ? plotHTML() : ''}
    <section class="dash"><div class="dtabs" role="tablist" aria-label="Decode">${tabs.map(([k, l]) => `<button role="tab" data-dtab="${k}" aria-selected="${dTab === k}">${l}</button>`).join('')}<span class="mark" aria-hidden="true"></span></div>
    ${hasRec ? pane('story', storyHTML(R)) : ''}
    ${hasRec ? pane('why', dxLinksHTML(R)) : ''}
    ${hasRec ? pane('map', '<div id="whyCard"></div>') : ''}
    ${hasRec && S.set.mindMap !== false ? pane('mind', '<div id="mindBox"></div>') : ''}
    ${hasRec && hasNext ? pane('chain', '<div id="chainBox"></div>') : ''}
    ${pane('more', `<div class="dx-sky">${[`${R.weekday}, ruled by ${R.ruler}`, `Moon in ${g.moonOverride || R.sky.moon}`, `${R.sky.phase}, ${R.sky.illum}% lit`, `Sun in ${R.sky.sun}`, `Day ${R.doy} of the year`].map(x => `<span>${esc(x)}</span>`).join('')}</div>
    ${checks.length ? more('Checks on this pick', checks.length, dxChecksHTML(checks)) : ''}
    ${hasRec && R.scoresAll?.length ? more('Score map', null, scoreMap()) : ''}
    ${more('Every list and number', null, `${why.length ? more('Key findings, as sentences', why.length, why.map(fRow).join('')) : ''}
    ${R.teamLinks?.length ? more('Team names, one link away', R.teamLinks.length, R.teamLinks.map(fRow).join('')) : ''}
    ${ahead.length ? more('Next-match numbers', ahead.length, ahead.map(fRow).join('')) : ''}
    ${twins.length ? more('Same value in two ciphers', twins.length, twins.slice(0, 8).map(x => `<div class="find"><span class="num">${nb(x.n)}</span><div><div class="o">${esc(x.ph)}</div><div class="t">${[...x.cks].map(k => esc(GE.CIPHERS[k]?.name || k)).join(' and ')}</div></div></div>`).join('')) : ''}
    ${R.primeChains?.length ? more('Prime chains', R.primeChains.length, R.primeChains.slice(0, 20).map(c => `<div class="find"><span class="num">${nb(c.src.n)}</span><div><div class="o">${esc(c.src.t)}</div>${c.steps.map(st => `<div class="t">→ ${esc(st.t)}${st.srcs.length || st.feeds.length ? `. ${nb(st.n)} meets: ${[...st.srcs.map(esc), ...st.feeds.map(f => `<b style="color:${OC[f.o]}">${esc(f.t)}</b>`)].join('; ')}` : ''}</div>`).join('')}</div></div>`).join('')) : ''}
    ${more('Where words and dates meet', null, '<div id="xref"></div>')}
    ${more('Every number in this match', R.base.length, `<div class="scroll" style="max-height:560px;overflow:auto"><table><thead><tr><th class="n">Number</th><th>Source</th><th>Type</th></tr></thead><tbody>${R.base.slice().sort((a, b) => a.n - b.n).map(b => `<tr><td class="n">${nb(b.n)}</td><td>${esc(b.t)}</td><td>${esc(GE.CATS[b.cat])}</td></tr>`).join('')}</tbody></table></div>`)}`)}
    ${more('How the decode works', null, `<ol class="small" style="padding-left:20px;max-width:68ch">
      <li>Names, phrases and dates around the match become numbers (ciphers, date sums, day counts).</li>
      <li>Each result changes the records. Those new numbers are checked against everything decoded, including the next match.</li>
      <li>A number counts more when different kinds of source meet on it, or when it is the team's own name.</li>
      <li>Players never feed the result. They are decoded on their own in Players.</li>
      <li>Random numbers are tried 300 times. "Beats random" says how often the real links score higher.</li>
      <li>Shares compare the results. They are not win chances.</li></ol>`)}`)}</section>`;
  moveMark(false);
  if (hasRec && hasNext) { renderChain(); setTimeout(chainCompute, 60); }
  renderWhy(); renderXref(); if (dTab === 'mind' && typeof drawMind === 'function') drawMind();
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
function renderWhy() {
  const card = $('whyCard'); if (!card) return; const c = cfg();
  const tabs = R.outs.map(o => `<button role="tab" data-why="${o}" aria-selected="${whyTab === o}">${esc(R.outcomes[o].label)}</button>`).join('');
  let h = `<div class="pills" role="tablist" aria-label="Result to show">${tabs}</div>`;
  const o = R.outcomes[whyTab];
  h += o.matches.length ? `<div class="mleg small muted"><span><i class="dot" style="background:var(--home)"></i>${esc(nm('home'))}</span><span><i class="dot" style="background:var(--away)"></i>${esc(nm('away'))}</span><span><i class="dot" style="background:var(--draw)"></i>Neutral</span><span><svg width="26" height="6" aria-hidden="true"><line x1="0" y1="3" x2="26" y2="3" stroke="currentColor" stroke-width="2.4"/></svg>exact</span><span><svg width="26" height="6" aria-hidden="true"><line x1="0" y1="3" x2="26" y2="3" stroke="currentColor" stroke-width="1.4" stroke-dasharray="6 4"/></svg>one link</span><span><svg width="26" height="6" aria-hidden="true"><line x1="0" y1="3" x2="26" y2="3" stroke="currentColor" stroke-width="1.4" stroke-dasharray="2 4"/></svg>two links</span></div>${mapHTML(o.label)}${o.matches.length > 8 ? `<button class="link" data-more="1">${webMore ? 'Show fewer links' : `Show more links (${Math.min(o.matches.length, 16)} numbers)`}</button>` : ''}
    <details class="more"><summary>All connections <span class="num muted">${o.matches.length}</span></summary><div class="more-in">${o.matches.map(connItem).join('')}</div></details>` : '<p class="muted">Nothing connects to this result yet.</p>';
  const miss = o.entries.filter(e => !o.matches.some(m => m.e === e));
  if (miss.length) h += `<details><summary>${miss.length} numbers with no connection</summary><ul class="small">${miss.map(e => `<li>${esc(e.t)}</li>`).join('')}</ul></details>`;
  if (webData?.label !== o.label) webFocus = null;
  card.innerHTML = h; card.classList.remove('swap'); void card.offsetWidth; card.classList.add('swap'); webData = o.matches.length ? { ...o, ctx: 'result' } : null; webVB = null; drawWeb();
}
function renderXref() {
  const el = $('xref'); if (!el) return;
  el.innerHTML = R.xref.slice(0, 16).map(x => { const feeds = [...new Set(x.feeds.map(f => f.label))];
    return `<div class="xr"><div class="num">${nb(x.n)}</div><div>${x.srcs.slice(0, 5).map(s => `<span class="src" style="border-color:${s.owner === 'home' ? 'var(--home)' : s.owner === 'away' ? 'var(--away)' : 'var(--line)'}">${esc(short(s.key))}</span>`).join('')}${x.srcs.length > 5 ? `<span class="muted small"> +${x.srcs.length - 5}</span>` : ''}
      <div class="muted small">${feeds.length ? `Supports ${feeds.map(f => `<b>${esc(f)}</b>`).join(' and ')}` : 'Not one of the record numbers'}</div></div></div>`; }).join('') || '<p class="muted">None yet.</p>';
}
$('predBody').addEventListener('click', e => {
  const dt = e.target.closest('[data-dtab]'); if (dt) { setDTab(dt.dataset.dtab); return; }
  const dg = e.target.closest('[data-dtab-go]'); if (dg) { setDTab(dg.dataset.dtabGo); document.querySelector('.dash')?.scrollIntoView({ behavior: 'smooth', block: 'start' }); return; }
  if (e.target.closest('[data-more]')) { webMore = !webMore; webFocus = null; renderWhy(); return; }
  const w = e.target.closest('[data-why]');
  if (w) { whyTab = w.dataset.why; document.querySelectorAll('.oc,.rbar,.rrow,.dx-seg').forEach(b => b.setAttribute('aria-pressed', b.dataset.why === whyTab)); document.querySelectorAll('.orbit .arc').forEach(a => a.classList.toggle('on', a.dataset.why === whyTab)); arcPicked = true; document.querySelector('.orbit')?.classList.add('picked'); if (!w.closest('#whyCard')) setDTab('map'); renderWhy(); if (w.classList.contains('oc') || w.classList.contains('rbar') || w.classList.contains('rrow') || w.classList.contains('dx-seg') || w.classList.contains('link')) $('whyCard')?.scrollIntoView?.({ behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth', block: 'start' }); return; }
  if (e.target.closest?.('#fxBtn')) { playAnalyzing(); return; }
  if (e.target.id === 'saveBtn') savePick();
  if (e.target.closest?.('#copyBtn')) copyWriteup();
});

const mapHTML = (label, player) => `<div class="webwrap">${mapBar(player)}<div class="wtip" hidden></div><div class="fig"><svg role="img" aria-label="Connection map for ${esc(label)}"></svg></div><div class="focus" hidden></div></div>`;
;
/* js/app/connection-map.js */
/* ---------- connection map: animated, click to zoom into a connection ---------- */
const mapRoot = () => document.querySelector('body > .webwrap.full, #pSheet > .webwrap.full') || document.querySelector('#pSheet[open] .webwrap') || document.querySelector(`#v-${typeof view === 'undefined' ? '' : view} .webwrap`);
let webData = null, webFocus = null, webVB = null, webAnim = 0, webGeo = null, webDrawn = '';
// map filters: exact links only, one team's sources only
let webExact = false, webSide = 'all';
const webKeep = h => (!webExact || !h.hop) && (webSide === 'all' || webData?.ctx === 'player' || h.owner === webSide);
const reduceMotion = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
const ease = t => t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
function setVB(svg, vb) { webVB = vb; svg.setAttribute('viewBox', vb.map(v => v.toFixed(1)).join(' ')); }
// cubic-bezier(.32,.72,0,1): the drawer curve, solved for x → y
const bezier = (x1, y1, x2, y2) => t => { let u = t; for (let i = 0; i < 8; i++) { const x = 3 * (1 - u) ** 2 * u * x1 + 3 * (1 - u) * u * u * x2 + u ** 3 - t, dx = 3 * (1 - u) ** 2 * x1 + 6 * (1 - u) * u * (x2 - x1) + 3 * u * u * (1 - x2); if (Math.abs(x) < 1e-5 || !dx) break; u = Math.min(1, Math.max(0, u - x / dx)); } return 3 * (1 - u) ** 2 * u * y1 + 3 * (1 - u) * u * u * y2 + u ** 3; };
const easeDrawer = bezier(0.32, 0.72, 0, 1);
function animVB(svg, to, ms = 400) {
  cancelAnimationFrame(webAnim);
  const from = webVB || to.slice();
  if (reduceMotion()) { setVB(svg, to); return; }
  const t0 = performance.now();
  const step = now => { const k = Math.min(1, (now - t0) / ms), e = easeDrawer(k); setVB(svg, from.map((v, i) => v + (to[i] - v) * e)); if (k < 1) webAnim = requestAnimationFrame(step); };
  webAnim = requestAnimationFrame(step);
}
function drawWeb() {
  const fig = mapRoot()?.querySelector('.fig'); if (!fig || !webData) return;
  const svg = fig.querySelector('svg'), Wd = fig.clientWidth; if (!Wd) return;
  const wrap = mapRoot(), big = !!wrap?.classList.contains('full');
  const pkS = sr => webData.ctx === 'result' && typeof isPeak === 'function' && (sr.edges || sr.sc.hits.map(h => ({ hit: h }))).some(e => R.outs.some(o => R.outcomes[o].label === webData.label && isPeak(o, e.hit)));
  const ms = webData.matches.filter(m => m.sc.hits.some(webKeep)).sort((a, b) => pkS(b) - pkS(a)).slice(0, webMore ? 16 : 8), srcMap = new Map();
  if (!ms.length) { svg.innerHTML = ''; svg.setAttribute('height', 90); fig.style.height = '90px'; fig.dataset.empty = 'No links match these filters'; webGeo = null; return; }
  delete fig.dataset.empty;
  ms.forEach((m, i) => { const seen = new Set(); for (const h of m.sc.hits) { if (!webKeep(h) || seen.has(h.key)) continue; seen.add(h.key); if (!srcMap.has(h.key)) srcMap.set(h.key, { key: h.key, owner: h.owner, edges: [], w: 0, hit: h }); const so = srcMap.get(h.key); so.edges.push({ i, hop: h.hop, hit: h }); so.w += h.wt; } });
  const srcs = [...srcMap.values()].sort((a, b) => pkS(b) - pkS(a) || b.edges.length - a.edges.length || b.w - a.w).slice(0, webMore ? 28 : 14);
  const narrow = Wd < 560, rowH = narrow ? 40 : big ? 54 : 46, rows = Math.max(srcs.length, ms.length), H = rows * rowH + 24;
  const xs = narrow ? Wd * 0.6 : Wd * 0.4, xn = narrow ? Wd * 0.84 : Wd * 0.53, xr = xn + 26;
  const yS = i => 12 + (i + 0.5) * (rows * rowH / Math.max(srcs.length, 1)), yN = i => 12 + (i + 0.5) * (rows * rowH / ms.length);
  const col = o => o === 'home' ? 'var(--home)' : o === 'away' ? 'var(--away)' : 'var(--draw)';
  const fs = narrow ? 14 : 16, fit = (t, px) => { const m = Math.max(6, Math.floor(px / (fs * 0.47))); return t.length > m ? t.slice(0, m - 1) + '…' : t; };
  webGeo = { W: Wd, H, xs, xn, xr, narrow, srcs, ms, yS, yN };
  const sig = `${webData.label}|${webExact}|${webSide}|${Wd}|${ms.map(m => m.e.n).join(',')}`, fresh = sig.split('|')[0] + ms.map(m => m.e.n).join(',') !== webDrawn;
  webDrawn = sig.split('|')[0] + ms.map(m => m.e.n).join(',');
  let edges = '', nodes = '';
  let d = 0;
  srcs.forEach((sr, si) => { for (const e of sr.edges) { const y1 = yS(si), y2 = yN(e.i), mx = (xs + xn) / 2;
    edges += `<path class="edge${fresh ? ' draw' : ''}" data-s="${si}" data-n="${e.i}" data-hop="${e.hop}" d="M${xs + 7},${y1} C${mx},${y1} ${mx},${y2} ${xn - 22},${y2}" fill="none" stroke="${col(sr.owner)}" stroke-width="${e.hop ? 1.8 : 3}" pathLength="100" style="--d:${(d++ * 0.03).toFixed(2)}s"/>`; } });
  srcs.forEach((sr, si) => { const y = yS(si); nodes += `<g class="snode node" data-focus="src:${si}" tabindex="0" role="button" aria-label="${esc(short(sr.key))}: show how it connects" style="--d:${(si * 0.04).toFixed(2)}s"><rect x="0" y="${y - 18}" width="${xs + 12}" height="36" rx="6" class="hit" fill="transparent"/><circle cx="${xs}" cy="${y}" r="7" fill="${col(sr.owner)}"/>${pkS(sr) ? `<circle cx="${xs}" cy="${y}" r="11" fill="none" stroke="#f5c76b" stroke-width="2.5"/>` : ''}<text x="${xs - 14}" y="${y + 5.5}" text-anchor="end" font-size="${fs}" fill="currentColor">${pkS(sr) ? '<tspan fill="#f5c76b" font-weight="700">PEAK · </tspan>' : ''}${esc(fit(short(sr.key), xs - 14 - (pkS(sr) ? 70 : 0)))}</text></g>`; });
  ms.forEach((m, i) => { const y = yN(i); nodes += `<g class="nnode node" data-focus="num:${i}" tabindex="0" role="button" aria-label="${m.e.n}: ${esc(m.e.t)}. Show how it connects" style="--d:${(0.25 + i * 0.05).toFixed(2)}s"><circle class="halo" cx="${xn}" cy="${y}" r="28" fill="var(--accent)" opacity="0"/><circle cx="${xn}" cy="${y}" r="21" fill="var(--node)" stroke="var(--accent-line)" stroke-width="1.5"/><text x="${xn}" y="${y + 5}" text-anchor="middle" font-size="${narrow ? 13 : 15}" font-weight="700" fill="var(--node-ink)" style="stroke:none;font-family:var(--font-num)">${m.e.n}</text>${narrow ? '' : `<text class="rlab" x="${xr + 6}" y="${y + 5.5}" font-size="${fs}" fill="currentColor">${esc(fit(m.e.t, Wd - xr - 4))}</text>`}</g>`; });
  svg.innerHTML = `<rect class="bg" x="-5000" y="-5000" width="10000" height="10000" fill="transparent"/><g class="edges">${edges}</g><g class="nodes">${nodes}</g>`;
  svg.setAttribute('height', H); fig.style.height = H + 'px';
  // always start from the whole map at its new size; a selected number re-zooms below (applyFocus)
  cancelAnimationFrame(webAnim); setVB(svg, [0, 0, Wd, H]);
  svg.classList.toggle('fresh', fresh);
  if (fresh && !reduceMotion()) setTimeout(() => { svg.classList.remove('fresh'); svg.querySelectorAll('.edge.draw').forEach(p => { p.classList.remove('draw'); settleEdge(p); }); }, 1400);
  else svg.querySelectorAll('.edge').forEach(p => { p.classList.remove('draw'); settleEdge(p); });
  if (webFocus) applyFocus(false);
}
function settleEdge(p) { p.removeAttribute('pathLength'); const hop = +p.dataset.hop; if (hop === 1) p.setAttribute('stroke-dasharray', '6 4'); else if (hop === 2) p.setAttribute('stroke-dasharray', '2 4'); else p.removeAttribute('stroke-dasharray'); }
function focusBox(sIdx, nIdx) {
  const G = webGeo, ys = [...sIdx.map(G.yS), ...nIdx.map(G.yN)];
  const panelW = G.narrow ? 0 : Math.min(480, G.W * 0.5), vw = G.W - panelW, H = G.H;
  const cx0 = 0, cx1 = G.xn + 34, cy0 = Math.min(...ys) - 40, cy1 = Math.max(...ys) + 40;
  const sc = Math.max(1, Math.min(vw / (cx1 - cx0), H / (cy1 - cy0), 2.2));
  const w = G.W / sc, h = H / sc;
  return [(cx0 + cx1) / 2 - (vw / 2) / sc, (cy0 + cy1) / 2 - h / 2, w, h];
}
function applyFocus(animate = true) {
  const wrap = mapRoot(), fig = wrap?.querySelector('.fig'), svg = fig?.querySelector('svg'); if (!svg || !webGeo) return;
  const panel = wrap.querySelector('.focus');
  if (!webFocus) {
    wrap.classList.remove('focused'); svg.querySelectorAll('.dim,.hot,.flow,.sel').forEach(el => el.classList.remove('dim', 'hot', 'flow', 'sel'));
    panel.classList.remove('on'); setTimeout(() => { if (!webFocus) panel.hidden = true; }, reduceMotion() ? 0 : 450);
    animVB(svg, [0, 0, webGeo.W, webGeo.H]); return;
  }
  const [type, idx] = webFocus.split(':'), i = +idx, G = webGeo;
  if ((type === 'num' && !G.ms[i]) || (type === 'src' && !G.srcs[i])) { webFocus = null; return applyFocus(animate); }
  let sIdx = [], nIdx = [];
  if (type === 'num') { nIdx = [i]; G.srcs.forEach((s, si) => { if (s.edges.some(e => e.i === i)) sIdx.push(si); }); }
  else { sIdx = [i]; nIdx = [...new Set(G.srcs[i].edges.map(e => e.i))]; }
  svg.querySelectorAll('.edge').forEach(p => { const on = type === 'num' ? +p.dataset.n === i : +p.dataset.s === i; p.classList.toggle('dim', !on); p.classList.toggle('flow', on); });
  svg.querySelectorAll('.snode').forEach(g => { const si = +g.dataset.focus.split(':')[1]; g.classList.toggle('dim', !sIdx.includes(si)); g.classList.toggle('sel', type === 'src' && si === i); });
  svg.querySelectorAll('.nnode').forEach(g => { const ni = +g.dataset.focus.split(':')[1]; g.classList.toggle('dim', !nIdx.includes(ni)); g.classList.toggle('sel', type === 'num' && ni === i); });
  wrap.classList.add('focused');
  panel.innerHTML = type === 'num' ? focusNum(i) : focusSrc(i);
  panel.hidden = false; requestAnimationFrame(() => panel.classList.add('on')); panel.scrollTop = 0;
  if (animate) animVB(svg, focusBox(sIdx, nIdx)); else setVB(svg, focusBox(sIdx, nIdx));
}
function letterRow(ph, ck) {
  const L = GE.letters(ph, ck), digits = (String(ph).match(/\d+/g) || []).map(Number);
  return `<div class="lrow">${L.map(([c, v]) => `<span><b>${esc(c)}</b><i>${v}</i></span>`).join('')}${digits.map(n => `<span><b>${n}</b><i>${n}</i></span>`).join('')}</div>`;
}
function explainHit(h) {
  const kind = h.hop === 0 ? 'Exact match' : h.hop === 1 ? 'One step away' : 'Two steps away';
  let body = '';
  if (h.ph) body = `<p class="xs"><b>"${esc(h.ph)}"</b> = <b class="xv">${GE.gem(h.ph, h.ck)}</b> <span class="muted">in ${esc(GE.CIPHERS[h.ck]?.name || '')}</span></p>${letterRow(h.ph, h.ck)}`;
  else if (h.span) body = `<p class="xs">From <b>${esc(GE.fmt(h.span.from))}</b> to <b>${esc(GE.fmt(h.span.to))}</b> is <b class="xv">${esc(h.span.read)}</b></p>`;
  else body = `<p class="xs">${esc(h.t)}</p>`;
  const steps = h.chain.length ? `<ol class="steps">${h.chain.map(c => `<li>${esc(c)}</li>`).join('')}</ol>` : '';
  const where = [GE.CATS[h.cat] || h.cat, h.owner ? `${nm(h.owner)}${h.person ? ` (${h.person})` : ''}` : ''].filter(Boolean).join(' · ');
  const ch = h.chainWith ? `<p class="chainp"><span class="tag ch">chain</span> The same span also gives <b>${h.chainWith.x.n}</b> (${esc(h.chainWith.x.t.split(' (')[0])}), which is ${esc(h.chainWith.fact)}.</p>` : '';
  return `<div class="xh"><div class="xk"><span class="tag ${h.hop === 0 ? '' : h.hop === 1 ? 'l' : 'l2'}">${kind}</span><span class="xw">${esc(where)}</span></div>${body}${steps}${ch}</div>`;
}
function focusNum(i) {
  const m = webGeo.ms[i], o = webData, n = m.sc.hits.length;
  return `<div class="fhd"><button class="link" data-back>← Back to the map</button><button data-num="${m.e.n}">Number properties</button></div>
    <div class="fbig">${m.e.n}</div><h3>${esc(m.e.t)}</h3><p class="fsub">${o.ctx === 'player' ? `If ${esc(o.label)} scores` : `If it's a ${esc(o.label)}`} · ${n} connection${n > 1 ? 's' : ''}</p>
    ${m.sc.hits.map(explainHit).join('')}`;
}
function focusSrc(si) {
  const s = webGeo.srcs[si], nums = [...new Set(s.edges.map(e => e.i))];
  return `<div class="fhd"><button class="link" data-back>← Back to the map</button></div>
    <h3 style="font-size:24px">${esc(short(s.key))}</h3>${explainHit(s.hit)}
    <h3 style="margin-top:14px">Reaches ${nums.length} number${nums.length > 1 ? 's' : ''} for ${esc(webData.ctx === 'player' ? webData.label : webData.label)}</h3>
    ${nums.map(n => { const m = webGeo.ms[n]; return `<button class="reach" data-focus="num:${n}"><span class="rn">${m.e.n}</span><span>${esc(m.e.t)}</span></button>`; }).join('')}`;
}
let webMore = false;
function setFocus(f) { webFocus = f; applyFocus(true); }
document.addEventListener('click', e => {
  const wrap = e.target.closest('.webwrap'); if (!wrap) return;
  const f = e.target.closest('[data-focus]'); if (f) { e.preventDefault(); setFocus(f.dataset.focus === webFocus ? null : f.dataset.focus); return; }
  if (e.target.closest('[data-back]') || e.target.classList?.contains('bg')) { setFocus(null); }
});
document.addEventListener('keydown', e => {
  if (e.key === 'Escape' && webFocus && $('drawer').hidden) { e.preventDefault(); setFocus(null); return; }
  if (e.key === 'Escape' && document.querySelector('.webwrap.full')) { e.preventDefault(); setFull(document.querySelector('.webwrap.full'), false); return; }
  const f = e.target.closest?.('.webwrap [data-focus]'); if (f && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); setFocus(f.dataset.focus); }
});
document.addEventListener('mouseover', e => {
  const svg = e.target.closest?.('.webwrap svg'); if (!svg || webFocus) return;
  svg.querySelectorAll('.hot').forEach(x => x.classList.remove('hot'));
  const g = e.target.closest('[data-focus]'); svg.classList.toggle('hovering', !!g); if (!g) return;
  const [t, i] = g.dataset.focus.split(':');
  const es = [...svg.querySelectorAll(`.edge[data-${t === 'num' ? 'n' : 's'}="${i}"]`)]; es.forEach(p => p.classList.add('hot'));
  const on = new Set([g.dataset.focus, ...es.map(p => t === 'num' ? 'src:' + p.dataset.s : 'num:' + p.dataset.n)]);
  svg.querySelectorAll('.node').forEach(n => n.classList.toggle('hot', on.has(n.dataset.focus)));
  showTip(g, t, +i, es.length);
});
document.addEventListener('mouseout', e => { const g = e.target.closest?.('.webwrap [data-focus]'); if (g && !g.contains(e.relatedTarget)) hideTip(); });
document.addEventListener('mousemove', e => { const tip = document.querySelector('.webwrap .wtip:not([hidden])'); if (!tip) return; const r = tip.parentElement.getBoundingClientRect(); let x = e.clientX - r.left + 16, y = e.clientY - r.top + 16; if (x + tip.offsetWidth > r.width - 8) x = e.clientX - r.left - tip.offsetWidth - 12; tip.style.transform = `translate(${x}px,${y + tip.parentElement.scrollTop}px)`; });
function showTip(g, t, i, shown) {
  const wrap = g.closest('.webwrap'), tip = wrap?.querySelector('.wtip'); if (!tip || !webGeo) return;
  if (t === 'num') { const m = webGeo.ms[i]; if (!m) return; const n = m.sc.hits.filter(webKeep).length; tip.innerHTML = `<b>${m.e.n}</b> ${esc(m.e.t)}<span>${n} connection${n > 1 ? 's' : ''}${n > shown ? ` (${shown} on the map)` : ''} · click for all</span>`; }
  else { const s = webGeo.srcs[i]; if (!s) return; const k = new Set(s.edges.map(e => e.i)).size; tip.innerHTML = `<b>${esc(short(s.key))}</b><span>reaches ${k} number${k > 1 ? 's' : ''} · click for details</span>`; }
  tip.hidden = false;
}
function hideTip() { document.querySelectorAll('.webwrap .wtip').forEach(t => { t.hidden = true; }); document.querySelectorAll('.webwrap svg .node.hot').forEach(n => n.classList.remove('hot')); }
// toolbar: filters and full screen
function mapBar(player) {
  const b = (attr, v, label, on) => `<button type="button" data-${attr}="${v}" aria-pressed="${on}">${esc(label)}</button>`;
  return `<div class="webbar"><div class="seg" role="group" aria-label="Which links">${b('mf', 'all', 'All links', !webExact)}${b('mf', 'exact', 'Exact only', webExact)}</div>
    ${player ? '' : `<div class="seg" role="group" aria-label="Which team">${b('ms', 'all', 'Both teams', webSide === 'all')}${b('ms', 'home', nm('home'), webSide === 'home')}${b('ms', 'away', nm('away'), webSide === 'away')}</div>`}
    <button type="button" class="wfull" data-full aria-pressed="false">Full screen</button></div>`;
}
function setFull(wrap, on) {
  // full screen lifts the map to <body>, out of the page's layers, and puts it back on close
  if (on && !wrap._ph) { wrap._ph = document.createComment('map'); wrap.before(wrap._ph); (wrap.closest('#pSheet') || document.body).append(wrap); }
  if (!on && wrap._ph) { wrap._ph.replaceWith(wrap); wrap._ph = null; }
  wrap.classList.toggle('full', on); document.body.classList.toggle('mapfull', on);
  const b = wrap.querySelector('[data-full]'); if (b) { b.setAttribute('aria-pressed', on); b.textContent = on ? 'Close full screen' : 'Full screen'; }
  webVB = null; webDrawn = ''; requestAnimationFrame(() => drawWeb());
}
document.addEventListener('click', e => {
  const wrap = e.target.closest('.webwrap'); if (!wrap) return;
  const mf = e.target.closest('[data-mf]'), msd = e.target.closest('[data-ms]');
  if (mf || msd) { if (mf) webExact = mf.dataset.mf === 'exact'; if (msd) webSide = msd.dataset.ms;
    wrap.querySelectorAll('[data-mf]').forEach(x => x.setAttribute('aria-pressed', (x.dataset.mf === 'exact') === webExact));
    wrap.querySelectorAll('[data-ms]').forEach(x => x.setAttribute('aria-pressed', x.dataset.ms === webSide));
    webFocus = null; hideTip(); cancelAnimationFrame(webAnim); wrap.classList.remove('focused'); const pn = wrap.querySelector('.focus'); if (pn) { pn.classList.remove('on'); pn.hidden = true; }
    webVB = null; webDrawn = ''; drawWeb(); return; }
  if (e.target.closest('[data-full]')) setFull(wrap, !wrap.classList.contains('full'));
}, true);
const webRO = new ResizeObserver(() => drawWeb()); webRO.observe($('predBody')); webRO.observe($('playersBody'));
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
  const sp = R.scorerPick, shirt = p => g0(p.name)?.jersey, g0 = n => (S.game.people || []).find(x => x.name === n);
  // strength ring: 0-100, records + name links + season goals ranked in this match (or share of random sets beaten, if the mix is off)
  const ring = (p, big) => { const r = 22, C = 2 * Math.PI * r, L = C * p.pct; return `<svg class="pring${big ? ' big' : ''}" viewBox="0 0 56 56" aria-hidden="true"><circle cx="28" cy="28" r="${r}" fill="none" stroke="var(--line)" stroke-width="5"/><circle class="pr-arc" cx="28" cy="28" r="${r}" fill="none" stroke="var(--c)" stroke-width="5" stroke-linecap="round" stroke-dasharray="${L.toFixed(1)} ${C.toFixed(1)}" transform="rotate(-90 28 28)"/><text x="28" y="32" text-anchor="middle">${Math.round(p.pct * 100)}</text></svg>`; };
  const card = p => { const open = p.name === selPlayer, j = shirt(p);
    return `<div class="pc${open ? ' open' : ''}${sp === p ? ' pick' : ''}" style="--c:${OC[p.side] || 'var(--draw)'}">
      <button class="pc-head" data-player="${esc(p.name)}" aria-haspopup="dialog">
        <span class="pc-sh num">${j !== '' && j != null ? esc(j) : '–'}</span>
        <span class="pc-main"><span class="pc-nm">${esc(p.name)}${sp === p ? '<em>Pick</em>' : p.solid ? '<em class="solid">Solid</em>' : p.form === false ? `<em class="cold">${p.gs > 0 ? `No recent ${one(c.stat)}` : `No ${one(c.stat)} this season`}</em>` : ''}</span></span>
        ${ring(p)}<span class="pc-chev" aria-hidden="true"></span></button></div>`; };
  const team = sd => { const tp = ps.filter(p => p.side === sd); return tp.length ? `<section class="pteam" style="--c:${OC[sd]}"><header><b>${esc(nm(sd))}</b></header>${tp.sort((a, b) => b.pct - a.pct).slice(0, 5).map(card).join('')}${tp.length > 5 ? `<details class="more"><summary>All players</summary><div class="more-in">${tp.slice(5).map(card).join('')}</div></details>` : ''}</section>` : ''; };
  body.innerHTML = `${sp ? `<button class="pbanner" data-player="${esc(sp.name)}" style="--c:${OC[sp.side] || 'var(--draw)'}"><span class="pb-sh num">#${esc(shirt(sp) ?? '–')}</span><span class="pb-main"><span class="eyebrow">${scorerWord()} pick</span><span class="pb-nm">${esc(sp.name)}</span><span class="pb-top">${esc(npDates(pTeaser(sp.findings[0]?.text) || ''))}</span></span>${ring(sp, true)}</button>` : `<div class="pbanner none"><span class="pb-main"><span class="eyebrow">${scorerWord()} pick</span><span class="pb-nm">No clear pick</span></span></div>`}
    <div class="pcols">${team('home')}${team('away')}</div>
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
async function askStory(btn) {
  const p = R?.scorers.find(x => x.name === selPlayer), out = $('storyOut'); if (!p || !SAMPLE || !out) return;
  const lang = $('storyLang')?.value === 'bg' ? 'Bulgarian' : 'English', g = S.game;
  const facts = [...p.findings.map(f => f.text), ...(p.story || []).slice(0, 8).map(x => x.text), ...(p.echo || []).map(e => `"${e.mine.t}" = ${e.n}, same as "${e.theirs.t}"`), ...(p.all || []).slice(0, 25).map(x => `"${x.read.t}" = ${x.n} (${GE.CIPHERS[x.read.ck].short}) = ${x.src}`)];
  const prompt = `You write short gematria decodes of football matches in the style of Gematrinator: a story that ties a player's name to the date and events. Write in ${lang}, plain words, 120-180 words, no emoji, no betting advice. Use ONLY the facts below; do not invent numbers or dates. End with one sentence saying these links were found by the app and are not predictions.
Match: ${nm('home')} vs ${nm('away')}, ${g.date}. Player: ${p.name} (${nm(p.side)}).
Facts:
- ${facts.join('\n- ')}`;
  btn.disabled = true; out.textContent = 'Thinking…';
  try { const r = await SAMPLE(prompt, { onText: ({ text }) => { out.textContent = text; }, cache: false }); out.textContent = r.text; }
  catch (e) { out.textContent = askErr(e); } finally { btn.disabled = false; }
}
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
// links by level: gold = rare and about this match, silver = fairly rare or one prime/composite step, bronze = common
// each link is one row: his phrase | the number | what it matches
const lvSplit = t => { const m = /^"(.+)" = (\d+) \((.+)\)$/.exec(t || ''); return m ? { main: m[1], n: +m[2], sub: m[3] } : null; };
function lvSide(t) {
  const q = lvSplit(t); if (q) return `<span class="lvq">${esc(q.main)}</span><span class="lvsub">${esc(q.sub)}</span>`;
  const d = /^(.*?) \(([^()]*→[^()]*)\)$/.exec(t || '');
  return d ? `<span class="lvt">${esc(d[1])}</span><span class="lvsub">${esc(d[2])}</span>` : `<span class="lvt">${esc(t)}</span>`;
}
// one link as a plain sentence: NAME "phrase" (cipher) / MATCHES what it equals
function levelsHTML(p) {
  const L = p.levels; if (!L || !L.list.length) return '';
  const side = (t, lab) => { const q = lvSplit(t), d = !q && /^(.*?) \(([^()]*→[^()]*)\)$/.exec(t || '');
    return `<div class="lvline"><span class="lvlab">${lab}</span><span class="lvbody">${q ? `<span class="lvq">“${esc(q.main)}”</span> <span class="lvpill">${esc(q.sub)}</span>` : `<span class="lvt">${esc(d ? d[1] : t)}</span>${d ? `<span class="lvsub">${esc(d[2])}</span>` : ''}`}</span></div>`; };
  const row = x => { const m = lvSplit(x.mine);
    return `<li class="lvrow lv-${x.level[0]}"><div class="lvn">${m ? m.n : x.n}</div><div class="lvbodies">${side(x.mine, m ? 'His name' : 'His number')}${side(x.src, 'Matches')}${x.via ? `<div class="lvline"><span class="lvlab">Via</span><span class="lvbody lvsub">${esc(x.via)}</span></div>` : ''}</div></li>`; };
  const pick = l => { const seen = new Set(); return L.list.filter(x => x.level === l && !seen.has(x.n + x.mine) && seen.add(x.n + x.mine)); };
  const g = pick('gold').slice(0, 12), s = pick('silver').slice(0, 12), b = pick('bronze').slice(0, 30);
  const first = g.length ? 'g' : s.length ? 's' : 'b';
  const tab = (k, lab, n, shown) => !n ? '' : !shown ? `<span class="lvc lv-off" title="Common links are counted but not listed">${n} ${lab}</span>` : `<button class="lvc lv-${k}${k === first ? ' on' : ''}" data-lvtab="${k}" aria-pressed="${k === first}">${n} ${lab}${shown < n ? ` <small>(top ${shown})</small>` : ''}</button>`;
  return `<section class="lvbox" data-show="${first}"><header class="lvhead"><div><b>Strongest links</b><div class="psub">Where a reading of his name equals a number from this match.</div></div></header>
    <div class="lvcounts" role="group" aria-label="Link level">${tab('g', 'gold', L.gold, g.length)}${tab('s', 'silver', L.silver, s.length)}${tab('b', 'bronze', L.bronze, b.length)}</div>
    <p class="lvlegend"><b>Gold</b> rare and about this match · <b>Silver</b> fairly rare · <b>Bronze</b> common</p>
    <ul class="lvrows">${[...g, ...s, ...b].map(row).join('')}</ul></section>`;
}
const pSec = (title, sub, n, body, open, id) => body ? `<details class="psec"${open ? ' open' : ''}${id ? ` id="${id}"` : ''}><summary><span class="psec-t"><b>${title}</b>${n != null ? `<span class="pcount">${n}</span>` : ''}</span>${sub ? `<span class="psub">${sub}</span>` : ''}</summary><div class="psec-b">${body}</div></details>` : '';
// the card's one-line teaser: "phrase" = n → what it matches
function pTeaser(t) { const m = /^"(.+)" = (\d+) \(([^)]+)\) matches (.+?)(?: \([^()]*→[^()]*\))?$/.exec(t || ''); return m ? `“${m[1]}” = ${m[2]} → ${m[4]}` : t; }
// the player sheet: a centred panel over the page (a full-height sheet on phones); closing puts him back in the list
function pSheet() {
  let d = $('pSheet'); if (d) return d;
  d = document.createElement('dialog'); d.id = 'pSheet'; d.className = 'psheet'; d.setAttribute('aria-labelledby', 'psTitle');
  d.innerHTML = '<div class="ps-card" id="pDetail"></div>'; document.body.appendChild(d); webRO.observe(d);
  d.addEventListener('cancel', e => { e.preventDefault(); if (($('drawer') && !$('drawer').hidden) || d.querySelector('.webwrap.full')) return; closePlayer(); });
  d.addEventListener('click', e => { if (e.target === d || e.target.closest('[data-psclose]')) { closePlayer(); return; } pClick(e); });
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
    const fm = d.querySelector('.webwrap.full'); if (fm) setFull(fm, false);
    d.classList.remove('closing'); d.close(); document.documentElement.classList.remove('ps-lock'); selPlayer = null; webFocus = null;
    const head = [...document.querySelectorAll('#playersBody [data-player]')].find(x => x.dataset.player === name && x.classList.contains('pc-head'));
    if (head) { head.focus({ preventScroll: true }); head.scrollIntoView?.({ behavior: 'auto', block: 'nearest' }); const pc = head.closest('.pc'); pc?.classList.remove('back'); void pc?.offsetWidth; pc?.classList.add('back'); } };
  if (motionOff() || reduceMotion()) { done(); return; }
  d.classList.add('closing'); setTimeout(done, 170);
}
function renderPlayerDetail() {
  const p = R.scorers.find(x => x.name === selPlayer), el = $('pDetail'); if (!p || !el) return;
  const [w] = sword(p.z), who = (S.game.people || []).find(x => x.name === p.name) || {}, st = cfg().stat || 'goals', col = OC[p.side] || 'var(--draw)';
  const rank = [...R.scorers].sort((a, b) => b.pct - a.pct).indexOf(p) + 1, score = Math.round(p.pct * 100);
  const fdate = d => { const x = new Date(d + 'T12:00:00Z'); return isNaN(x) ? d : x.toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' }); };
  const one = st === 'goals' ? 'goal' : st.replace(/s$/, '');
  const facts = [who.gs !== '' && who.gs != null && `${who.gs} ${st} this season`, who.ga !== '' && who.ga != null && `${who.ga} career`, who.lastGoal && `Last ${one} ${fdate(who.lastGoal)}`, who.born && `Born ${fdate(who.born)}`].filter(Boolean);
  const badge = R.scorerPick === p ? '<em class="ps-tag">' + scorerWord() + ' pick</em>' : p.solid ? '<em class="ps-tag solid">Solid</em>' : p.form === false ? `<em class="ps-tag cold">${p.gs > 0 ? `No ${one} in ${p.drought} days` : `No ${one} this season`}</em>` : '';
  const R2 = 30, C = 2 * Math.PI * R2;
  const ring = `<svg class="ps-ring" viewBox="0 0 72 72" aria-hidden="true"><circle cx="36" cy="36" r="${R2}" fill="none" stroke="var(--line)" stroke-width="6"/><circle cx="36" cy="36" r="${R2}" fill="none" stroke="var(--c)" stroke-width="6" stroke-linecap="round" stroke-dasharray="${(C * p.pct).toFixed(1)} ${C.toFixed(1)}" transform="rotate(-90 36 36)"/></svg>`;
  const tile = (lab, v, note) => `<div class="ps-tile"><span>${lab}</span><b class="num">${Math.round(v * 100)}</b><i style="--v:${Math.round(v * 100)}%"></i>${note ? `<small>${note}</small>` : ''}</div>`;
  const tiles = p.mix ? `<div class="ps-tiles">${tile('Records', p.mix.rec, `${p.matches.length} of ${p.entries.length} linked`)}${tile('Name links', p.mix.links, `${p.levels.gold} gold, ${p.levels.silver} silver`)}${tile(`Season ${st}`, p.mix.goals, `${p.gs} ${p.gs === 1 ? one : st}`)}</div>` : '';
  const why = (p.findings || []).slice(0, 3);
  const reach = p.matches.slice(0, 3);
  const special = [
    p.story?.length || p.echo?.length ? `<div class="jbox jstory"><span class="jnum">${(p.story[0] || p.echo[0]).n}</span><div><b>The story in his name</b><div class="muted small">${esc(p.story[0]?.theme || '')}</div>${[...new Set(p.echo.map(e => e.n))].map(n => { const es = p.echo.filter(e => e.n === n); return `<div>${esc(`${es[0].mine.ck ? `"${es[0].mine.t}" = ${n} (${GE.CIPHERS[es[0].mine.ck].short})` : `${es[0].mine.t} = ${n}`}, the same as ${es.map(e => `"${e.theirs.t}" (${GE.CIPHERS[e.theirs.ck].short})`).join(', ')}`)}</div>`; }).join('')}${p.story.slice(0, 8).map(x => `<div>${esc(x.text)}</div>`).join('')}</div></div>` : '',
    p.deep?.length ? `<div class="jbox jstory"><span class="jnum">${p.deep[0].n}</span><div><b>Deep link</b><div class="muted small">${esc(p.deep[0].theme)}</div>${p.deep.slice(0, 4).map(x => `<div><b class="num">${x.n}</b>: ${x.ties.map(esc).join(' · ')}</div>`).join('')}</div></div>` : '',
    p.dayName?.length ? `<div class="jbox"><span class="jnum">${p.dayName[0].n}</span><div><b>His name fits the day</b>${p.dayName.slice(0, 6).map(x => `<div>${esc(x.reads.slice(0, 3).map(r => `"${r.t}" = ${r.v} (${GE.CIPHERS[r.ck].short})`).join(', '))}${esc(x.how || '')} matches ${esc(x.day)}</div>`).join('')}</div></div>` : '',
    p.spanDay?.length ? `<div class="jbox"><span class="jnum">${p.spanDay[0].n}</span><div><b>His span fits the day</b>${p.spanDay.slice(0, 4).map(x => `<div>${esc(x.text)}</div>`).join('')}</div></div>` : '',
    p.twins?.length ? `<div class="jbox"><span class="jnum">${p.twins[0].n}</span><div><b>Birthday twin</b>${p.twins.slice(0, 4).map(x => `<div>${esc(`"${x.mine[0].t}" = ${x.n} (${GE.CIPHERS[x.mine[0].ck].short}) and "${x.theirs[0].t}" = ${x.n} (${GE.CIPHERS[x.theirs[0].ck].short}). The match is ${x.n} days ${x.how} ${x.famous}'s birthday (born ${x.born}).`)}</div>`).join('')}</div></div>` : '',
    p.jersey ? `<div class="jbox"><span class="jnum">#${p.jersey.jersey}</span><div><b>Jersey decode</b>${p.jersey.why.map(x => `<div>${esc(x)}</div>`).join('')}</div></div>` : ''].join('');
  const nSpecial = [p.story?.length || p.echo?.length, p.deep?.length, p.dayName?.length, p.spanDay?.length, p.twins?.length, p.jersey].filter(Boolean).length;
  const unlinked = p.entries.filter(e => !p.matches.some(m => m.e === e));
  el.style.setProperty('--c', col);
  el.innerHTML = `<header class="ps-head">
      <span class="ps-sh num">${who.jersey !== '' && who.jersey != null ? esc(who.jersey) : '–'}</span>
      <div class="ps-who"><h2 id="psTitle">${esc(p.name)}</h2><p>${esc(nm(p.side))}${badge}</p></div>
      <button class="ps-x" data-psclose aria-label="Close"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg></button>
    </header>
    <section class="ps-hero">
      <div class="ps-score">${ring}<b class="num">${score}</b></div>
      <div class="ps-say"><b>${esc(w)}</b><span>#${rank} of ${R.scorers.length} players</span></div>
      ${tiles}
    </section>
    ${facts.length ? `<div class="ps-facts">${facts.map(f => `<span>${esc(f)}</span>`).join('')}</div>` : ''}
    ${why.length ? `<section class="ps-sec"><h3>Best links</h3>${why.map(f => `<div class="ps-row"><b class="num">${esc(f.n)}</b><span>${esc(f.text)}</span></div>`).join('')}</section>` : '<p class="muted ps-none">None of his numbers connect yet.</p>'}
    ${reach.length ? `<section class="ps-sec"><h3>He can reach today</h3>${reach.map(m => `<div class="ps-row"><b class="num">${m.e.n}</b><span>${esc(m.e.t)}</span><small>${m.sc?.hits?.length ?? 0} links</small></div>`).join('')}</section>` : ''}
    <details class="ps-more"><summary>All details</summary><div class="ps-more-b">
      ${levelsHTML(p)}
      ${pSec('Special links', '', nSpecial, special, false)}
      ${pSec('Every decode', '', p.findings.length, p.findings.map(f => `<div class="find"><span class="num">${nb(f.n)}</span><div class="t">${esc(f.text)}</div></div>`).join(''), false)}
      ${pSec('Connection map', '', null, p.matches.length ? mapHTML(p.name, true) : '', false, 'pMapSec')}
      ${pSec('Every record he can reach', '', p.matches.length, p.matches.map(connItem).join(''), false)}
      ${pSec('Numbers equal to his name', '', p.all?.length, p.all?.length ? `<ul class="small">${p.all.slice(0, 80).map(x => `<li>${esc(`"${x.read.t}" = ${x.read.v} (${GE.CIPHERS[x.read.ck].short})`)} <span class="muted">=</span> ${esc(x.src)}</li>`).join('')}</ul>` : '', false)}
      ${pSec('Numbers with no link', '', unlinked.length, unlinked.length ? `<ul class="small">${unlinked.map(e => `<li>${esc(e.t)}</li>`).join('')}</ul>` : '', false)}
      <div class="askrow"><button data-ask="story">Ask Claude for the story</button><select id="storyLang" aria-label="Language"><option value="en">English</option><option value="bg">Български</option></select></div><div id="storyOut" class="small" style="white-space:pre-wrap;margin:8px 0" aria-live="polite"></div>
    </div></details>`;
  if (webData?.label !== p.name) webFocus = null;
  webData = p.matches.length ? { label: p.name, matches: p.matches, ctx: 'player' } : null; webVB = null;
  $('pMapSec')?.addEventListener('toggle', e => { if (e.target.open) drawWeb(); });
}
// clicks inside the list or the sheet
function pClick(e) {
  const lt = e.target.closest('[data-lvtab]'); if (lt) { const box = lt.closest('.lvbox'); box.dataset.show = lt.dataset.lvtab; box.querySelectorAll('[data-lvtab]').forEach(x => { x.classList.toggle('on', x === lt); x.setAttribute('aria-pressed', x === lt); }); return true; }
  const ab = e.target.closest('[data-ask="story"]'); if (ab) { askStory(ab); return true; }
  return false;
}
$('playersBody').addEventListener('click', e => {
  if (pClick(e)) return;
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
  const L = [`${R.dateLabel}: ${nm('home')} vs ${nm('away')}`, `${R.weekday} · Moon in ${S.game.moonOverride || R.sky.moon} · Sun in ${R.sky.sun}`, R.lean ? `Strongest connection: ${top.label} (${pc(top.proj)} of the connection strength)` : `Pass: ${(R.passWhy || []).join(', ')}`, R.outs.map(o => `${R.outcomes[o].label} ${pc(R.outcomes[o].proj)}`).join(' · '), ''];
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
  $('hist').innerHTML = shown.map(p => `<tr><td style="white-space:nowrap">${esc(p.date)}</td><td>${esc(p.home)} vs ${esc(p.away)}</td><td>${typeof mbSeal === 'function' ? mbSeal(p) : ''}${p.lean ? esc(p.labels[p.lean]) + (p.proj ? ` <span class="muted small">${pc(p.proj[p.lean])}</span>` : '') : '<span class="muted">No pick</span>'}</td><td>${esc(p.scorer || '–')}</td><td style="white-space:nowrap">${esc(p.scorePick || '–')}${p.scorePick ? `<input data-final="${esc(p.id)}" value="${esc(p.finalScore || '')}" placeholder="Final" aria-label="Final score" style="width:72px;min-height:36px;margin-left:6px;padding:4px 6px">` : ''}</td>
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
  for (const sd of ['home', 'away']) { push(g[sd].name, 'team'); String(g[sd].aliases || '').split(',').forEach(a => push(a, 'team')); push(g[sd].city, 'city'); }
  for (const p of g.people || []) { const fs = S.set.nameForms !== false ? GE.nameForms(p.name) : [{ t: p.name, form: 'full' }]; fs.forEach(f => push(f.t, 'player')); String(p.aliases || '').split(',').forEach(a => push(a, 'player')); if (W1 && p.name) { push(`${p.name} ${W1}`, 'player'); const su = fs.find(f => f.form === 'surname'); if (su) push(`${su.t} ${W1}`, 'player'); } }
  for (const f of S.set.twins !== false ? S.set.famous || [] : []) push(f.name, 'famous person');
  for (const p of g.phrases || []) push(p, 'match phrase');
  if (R && !R.error) { push(R.weekday, 'date'); push(g.moonOverride || R.sky.moon, 'moon'); push(R.sky.sun, 'sun'); }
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
    <h3>Links</h3><ul>${GE.links(n, {}).map(l => `<li>${esc(l.t)} → ${nb(l.n)}</li>`).join('')}</ul>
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
    moonOverride: GE.SIGNS.includes(g.moonOverride) ? g.moonOverride : '',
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
const FORMN = { d: 'days', md: 'months & days', wd: 'weeks & days', w: 'weeks', m: 'months', yd: 'years & days', ymd: 'years, months & days', ywd: 'years, weeks & days', fm: 'full months', fw: 'full weeks', lm: 'lunar months', sm: 'sidereal months' };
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
  return { ...st, library: libUsed(st), bt: null, themes: [...SYMBOLS, ...(st.myThemes || [])], seasonStarts: [...((st.seasonStarts || {})[g.sport] || []), ...(starts || [])], draws: c.draws, otl: !!c.otl, ptsWin: c.ptsWin, ptsDraw: c.ptsDraw, ptsOtl: c.ptsOtl || 0, ptsTie: c.ptsTie || 0, stat: c.stat, scoreCfg: c.scoreCfg || null, learned: tuned ? ruleWeights(g.date) : {}, temp: tuned ? CAL.T : 2.5, trials,
    events: st.useEvents ? (st.events || []).filter(e => e.on !== false && (st.evGroups || {})[e.group] !== false) : [] };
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
  else if (b.form) t = t.replace(/^(?:exactly )?\d+ (?:full |lunar |sidereal )?[a-z]+(?:, \d+ [a-z]+)*\s+/i, '');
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
  return RS.ship.filter(x => !SEAS.some(s => s.name === x.name)).map(x => `<button class="pri" data-ract="ship" data-file="${esc(x.file)}">Load ${esc(x.name)} <span class="num">(${x.games} games)</span></button>`).join('');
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
    ${SEAS.length ? SEAS.map(seasonCard).join('') : '<div class="card"><div class="empty-state"><h2>No seasons yet</h2><p class="muted">Add a season file I prepared, such as backtest-epl-2024-25.json, then press Run. Search and idea tests work on decoded seasons.</p><button class="pri" data-ract="add">Add a season file</button></div></div>'}`;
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
const TOOLS = [['library', 'Phrases'], ['events', 'Events'], ['clubs', 'Clubs'], ['themes', 'Name themes'], ['famous', 'Famous people'], ['seasons', 'Seasons'], ['lookup', 'Ciphers & number lookup'], ['dates', 'Date calculator']];
function renderTools() {
  $('toolTabs').innerHTML = TOOLS.map(([k, l]) => `<button role="tab" data-tool="${k}" aria-selected="${toolTab === k}">${l}</button>`).join('');
  for (const [k] of TOOLS) $('tool-' + k).hidden = k !== toolTab;
  if (toolTab === 'dates') renderDates(); if (toolTab === 'library') renderLib(); if (toolTab === 'events') renderEvents(); if (toolTab === 'famous') renderFamous(); if (toolTab === 'clubs') renderClubs(); if (toolTab === 'themes') renderThemes(); if (toolTab === 'seasons') renderSeasons();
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
function renderDates() {
  // until you pick a date yourself, the first follows the open match and the second follows today (so a new day moves it on)
  const dc = S.dc; if (dc.aMine === undefined) dc.aMine = !!dc.a && dc.a !== S.game.date; // older saves: a first date other than the match's was picked by you
  if (!dc.aMine || !dc.a) { dc.a = S.game.date || today(); dc.aMine = false; } if (!dc.bMine || !dc.b) { dc.b = today(); dc.bMine = false; }
  $('dcA').innerHTML = dateCard('a'); $('dcB').innerHTML = dateCard('b');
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
  const t = e.target;
  if (t.dataset.dc) { S.dc[t.dataset.dc] = t.value; S.dc[t.dataset.dc + 'Mine'] = !!t.value; } else if (t.dataset.pick && t.value) { S.dc[t.dataset.pick] = t.value; S.dc[t.dataset.pick + 'Mine'] = true; }
  else if (t.dataset.unit) S.dc.units[t.dataset.unit] = t.checked; else if (t.id === 'dcIncl') S.dc.incl = t.checked; else return;
  renderDates(); persist();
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
/* js/app/themes.js */
/* ---------- name themes: a word in a player's name opens its own words and dates ---------- */
const evLines = evs => (evs || []).map(e => `${e.name}, ${e.annual ? e.date.slice(5) : e.date}`).join('\n');
function parseEvLines(t) { return String(t || '').split('\n').map(l => { const m = /^(.*?),?\s*(\d{4}-\d{2}-\d{2}|\d{2}-\d{2})\s*$/.exec(l.trim()); if (!m || !m[1].trim()) return null; const annual = m[2].length === 5; return { name: m[1].trim().replace(/,$/, ''), date: annual ? '2000-' + m[2] : m[2], series: '', annual }; }).filter(Boolean).map((e, _, a) => ({ ...e, series: !e.annual && a.filter(x => x.name === e.name).length > 1 ? e.name : '' })); }
const csv = t => String(t || '').split(',').map(x => x.trim()).filter(Boolean);
function renderThemes() {
  const my = S.set.myThemes || (S.set.myThemes = []);
  const card = (th, i) => `<div class="item"${i == null ? '' : ` data-theme="${i}"`}><div class="row">
    <label class="wide">Theme name<input data-tk="name" value="${esc(th.name)}"${i == null ? ' readonly' : ''}></label>
    <label class="wide">Names that open it (comma separated, part of a name is enough; * = every player, shown only, not scored)<input data-tk="triggers" value="${esc(th.triggers.join(', '))}"${i == null ? ' readonly' : ''}></label>
    <label class="wide">Words to check (comma separated)<textarea rows="2" data-tk="words"${i == null ? ' readonly' : ''}>${esc(th.words.join(', '))}</textarea></label>
    <label class="wide">Dates, one per line: "What, YYYY-MM-DD" (or "What, MM-DD" for every year)<textarea rows="4" data-tk="events"${i == null ? ' readonly' : ''}>${esc(evLines(th.events))}</textarea></label></div>
    ${i == null ? '<p class="small muted">Built in. Copy it to make your own version.</p>' : `<div class="act"><span></span><button class="link" data-thdel="${i}">Remove theme</button></div>`}</div>`;
  $('themeBody').innerHTML = `<div class="checks"><label><input type="checkbox" id="thUse"${S.set.stories !== false ? ' checked' : ''}>Use name themes in player decodes</label></div>
    <h3 style="margin:14px 0 6px">My themes</h3>${my.map((t, i) => card(t, i)).join('') || '<p class="small muted">None yet.</p>'}
    <div style="display:flex;gap:8px;flex-wrap:wrap"><button class="pri" id="thAdd">New theme</button>${SYMBOLS.map((t, i) => `<button data-thcopy="${i}">Copy "${esc(t.name)}"</button>`).join('')}</div>
    <h3 style="margin:18px 0 6px">Built in</h3>${SYMBOLS.map(t => card(t, null)).join('')}`;
}
$('themeBody').addEventListener('change', e => {
  const t = e.target, my = S.set.myThemes;
  if (t.id === 'thUse') { S.set.stories = t.checked; touch(); return; }
  const it = t.closest('[data-theme]'); if (!it || !t.dataset.tk) return; const th = my[+it.dataset.theme];
  const k = t.dataset.tk; th[k] = k === 'name' ? t.value.trim() : k === 'events' ? parseEvLines(t.value) : k === 'triggers' ? csv(t.value).map(x => x.toLowerCase()) : csv(t.value);
  touch(); if (k === 'events') { const n = th.events.length; toast(`${n} date${n === 1 ? '' : 's'} read`); }
});
$('themeBody').addEventListener('click', e => {
  const t = e.target, my = S.set.myThemes;
  if (t.id === 'thAdd') { my.push({ name: 'My theme', triggers: [], words: [], events: [] }); renderThemes(); touch(); }
  else if (t.dataset.thcopy) { const s0 = SYMBOLS[+t.dataset.thcopy]; my.push(clone({ ...s0, name: s0.name + ' (mine)' })); renderThemes(); touch(); }
  else if (t.dataset.thdel) { my.splice(+t.dataset.thdel, 1); renderThemes(); touch(); }
});
;
/* js/app/famous.js */
/* ---------- famous people (birthday twins) ---------- */
function renderFamous() {
  const st = S.set, list = st.famous || [], f = ($('famFind')?.value || '').trim(), fn = /^\d+$/.test(f) ? +f : null, cs = onCiphers();
  const rows = list.map((p, i) => [p, i, cs.map(([k]) => GE.gem(p.name, k))]).filter(([p, , v]) => !f || (fn != null ? v.includes(fn) : p.name.toLowerCase().includes(f.toLowerCase())));
  $('famBody').innerHTML = `<div class="checks"><label><input type="checkbox" id="famUse"${st.twins !== false ? ' checked' : ''}>Look for birthday twins in player decodes</label></div>
    <div class="grid" style="margin:12px 0"><input id="famName" placeholder="Name" aria-label="Famous person's name"><input id="famBorn" type="date" aria-label="Birthday"><div style="display:flex;gap:8px"><button id="famAdd" class="pri">Add person</button><button id="famReset">Reset list</button></div></div>
    <input id="famFind" placeholder="Search by name or number" aria-label="Search famous people" value="${esc(f)}" style="max-width:320px">
    <div class="scroll" style="margin-top:12px"><table><thead><tr><th>Name</th><th>Born</th>${cs.map(([, x]) => `<th class="n">${esc(x.short)}</th>`).join('')}<th></th></tr></thead><tbody>${rows.map(([p, i, vals]) => `<tr><td>${esc(p.name)}</td><td class="num" style="white-space:nowrap">${esc(p.born)}</td>${vals.map(v => `<td class="n">${nb(v)}</td>`).join('')}<td><button class="link" data-famdel="${i}" aria-label="Remove ${esc(p.name)}">Remove</button></td></tr>`).join('')}</tbody></table></div>
    <p class="small muted" style="margin-top:8px">${list.length} people. Surname values count too.</p>`;
}
$('famBody').addEventListener('click', e => {
  const t = e.target, st = S.set;
  if (t.id === 'famAdd') { const name = $('famName').value.trim(), born = $('famBorn').value; if (!name || !born) return toast('Add a name and a birthday'); st.famous = st.famous || []; if (!st.famous.some(x => x.name.toLowerCase() === name.toLowerCase())) st.famous.push({ name, born }); renderFamous(); touch(); }
  else if (t.dataset.famdel) { st.famous.splice(+t.dataset.famdel, 1); renderFamous(); touch(); }
  else if (t.id === 'famReset') { st.famous = FAMOUS_DEFAULT.map(x => ({ ...x })); renderFamous(); touch(); toast('Famous people reset'); }
});
$('famBody').addEventListener('change', e => { if (e.target.id === 'famUse') { S.set.twins = e.target.checked; touch(); } });
$('famBody').addEventListener('input', e => { if (e.target.id === 'famFind') { const pos = e.target.selectionStart; renderFamous(); const x = $('famFind'); x.focus(); x.setSelectionRange(pos, pos); } });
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
/* js/app/event-library.js */
/* ---------- event library ---------- */
function renderEvents() {
  const st = S.set, G = GE.EV_GROUPS, evs = st.events || [], f = ($('evFind')?.value || '').trim().toLowerCase();
  const cnt = k => evs.filter(e => e.group === k).length;
  $('evBody').innerHTML = `<div class="checks"><label><input type="checkbox" id="evUse"${st.useEvents ? ' checked' : ''}>Use event dates in predictions</label></div>
    <h3 style="margin:12px 0 6px">Groups</h3><div class="checks">${Object.entries(G).map(([k, l]) => `<label><input type="checkbox" data-evg="${k}"${(st.evGroups || {})[k] !== false ? ' checked' : ''}>${l} <span class="muted small">(${cnt(k)})</span></label>`).join('')}</div>
    <h3 style="margin:16px 0 6px">Add an event</h3><div class="grid"><label>Name<input id="evName" placeholder="e.g. Club's last title"></label><label>Date<input id="evDate" type="date"></label>
      <label>Group<select id="evGroup">${Object.entries(G).map(([k, l]) => `<option value="${k}"${k === 'mine' ? ' selected' : ''}>${l}</option>`).join('')}</select></label>
      <div style="align-self:end;display:flex;gap:10px;align-items:center"><label style="display:flex;gap:6px;align-items:center;color:var(--ink)"><input type="checkbox" id="evAnnual">Every year</label><button class="pri" id="evAdd">Add</button></div></div>
    <div class="grid" style="margin-top:14px"><input id="evFind" placeholder="Search events" value="${esc(f)}" aria-label="Search events"><div><button id="evReset">Reset to the default list</button></div></div>
    ${Object.entries(G).map(([k, l]) => { const rows = evs.map((e, i) => [e, i]).filter(([e]) => e.group === k && (!f || e.name.toLowerCase().includes(f))); if (!rows.length) return '';
      return `<h3 style="margin:16px 0 4px">${l}</h3><div class="scroll"><table><tbody>${rows.map(([e, i]) => `<tr><td style="width:44px"><input type="checkbox" data-evon="${i}"${e.on !== false ? ' checked' : ''} aria-label="Use ${esc(e.name)}"></td><td>${esc(e.name)}</td><td class="n">${e.annual ? 'Every ' + esc(String(e.date).slice(5)) : esc(e.date)}</td><td class="n"><button class="link" data-evdel="${i}">Remove</button></td></tr>`).join('')}</tbody></table></div>`; }).join('')}`;
}
$('evBody').addEventListener('change', e => {
  const t = e.target, st = S.set;
  if (t.id === 'evUse') st.useEvents = t.checked; else if (t.dataset.evg) { st.evGroups = st.evGroups || {}; st.evGroups[t.dataset.evg] = t.checked; } else if (t.dataset.evon) st.events[+t.dataset.evon].on = t.checked; else return;
  touch();
});
$('evBody').addEventListener('input', e => { if (e.target.id === 'evFind') { const pos = e.target.selectionStart; renderEvents(); const f = $('evFind'); f.focus(); f.setSelectionRange(pos, pos); } });
$('evBody').addEventListener('click', e => {
  const t = e.target;
  if (t.id === 'evAdd') { const name = $('evName').value.trim(), date = $('evDate').value; if (!name || !date) return toast('Add a name and a date'); S.set.events.push({ id: 'u' + Date.now().toString(36), name, date, group: $('evGroup').value, on: true, annual: $('evAnnual').checked }); renderEvents(); touch(); toast('Event added'); }
  if (t.dataset.evdel) { S.set.events.splice(+t.dataset.evdel, 1); renderEvents(); touch(); }
  if (t.id === 'evReset') { S.set.events = EVENTS_DEFAULT.map(x => ({ ...x })); S.set.evGroups = {}; renderEvents(); touch(); toast('Event list reset'); }
});
;
/* js/app/settings.js */
/* ---------- settings ---------- */
let setAdv = false;
function renderSettings() {
  const st = S.set, theme = document.documentElement.dataset.theme;
  // one row = short name + one short line + a switch
  const tg = (attr, on, name, hint) => `<label class="tg"><span class="tg-t"><b>${name}</b>${hint ? `<small>${hint}</small>` : ''}</span><input type="checkbox" role="switch" ${attr}${on ? ' checked' : ''}><i class="tg-sw" aria-hidden="true"></i></label>`;
  const flag = (k, name, hint) => tg(`data-flag="${k}"`, st[k], name, hint);
  const flags = list => `<div class="tg-grid">${list.map(a => flag(...a)).join('')}</div>`;
  const sel = (key, label, opts, cur) => `<label class="fld"><span>${label}</span><select data-set="${key}">${opts.map(([v, l]) => `<option value="${v}"${cur == v ? ' selected' : ''}>${l}</option>`).join('')}</select></label>`;
  const num = (key, label, val, step = 1, min) => `<label class="fld"><span>${label}</span><input type="number" step="${step}"${min != null ? ` min="${min}"` : ''} data-set="${key}" value="${val}"></label>`;
  const group = (id, title, text, inner) => `<section class="setgroup" id="set-${id}"><header><h3>${title}</h3><p>${text}</p></header><div>${inner}</div></section>`;
  $('setBody').innerHTML = `<div class="card setcard"><div class="hd"><div><h2>Settings</h2><div class="sub">Defaults work. Change only to tune.</div></div></div>
  ${group('display', 'Display', 'What the match page shows.', flags([['mindMap', 'Mind map tab', 'Show it on the match page']]))}
  ${group('ciphers', 'Ciphers', 'Which ciphers turn words into numbers.', `<div class="cchips">${Object.entries(GE.CIPHERS).map(([k, x]) => `<label class="cchip"><input type="checkbox" data-cip="${k}"${st.ciphers[k] ? ' checked' : ''}><span>${x.name}</span></label>`).join('')}</div>
    <div class="fld-row">${num('satMin', 'Satanic ciphers count from', st.satMin ?? 300, 1, 0)}</div>`)}
  ${typeof sndSettingsHTML === 'function' ? sndSettingsHTML() : ''}
  ${group('data', 'Data', 'Look, backups and reset.', `<div class="fld-row">
      <label class="fld"><span>Theme</span><select data-sact="theme"><option value="dark"${theme === 'dark' ? ' selected' : ''}>Dark</option><option value="light"${theme === 'light' ? ' selected' : ''}>Light</option></select></label>
      <label class="fld"><span>Decorations</span><select data-sact="decor">${[['on', 'On (snow 1 Dec – 6 Jan)'], ['still', 'Still'], ['off', 'Off']].map(([v, l]) => `<option value="${v}"${decorMode() === v ? ' selected' : ''}>${l}</option>`).join('')}</select></label>
      <label class="fld"><span>Card see-through <b class="num" data-see-v>${cardSee()}%</b></span><input type="range" min="0" max="90" step="5" data-see value="${cardSee()}"></label></div>
    <div class="set-btns"><button data-sact="backup">Download backup</button><button data-sact="restore">Load backup</button><input type="file" id="restoreFile" accept=".json,application/json" hidden><button data-sact="reset" class="${resetArmed ? 'warn' : ''}">${resetArmed ? 'Press again to reset' : 'Reset to defaults'}</button></div>
    <p class="small muted set-note">Saved in this browser after every change. Use a backup to move to another device. Reset keeps your picks, matches and seasons.</p>`)}
  <details class="set-adv" id="setAdv"${setAdv ? ' open' : ''}><summary><b>Advanced</b><small>How the decode counts</small></summary>
  ${group('players', 'Players', 'How goalscorers are read.', flags([
    ['nameForms', 'Name forms', 'Surname alone, Alex or Alexander, name + goal'],
    ['goalPhrases', 'Goalscorer phrases', '“First Goalscorer”, “To Score”, zeros dropped'],
    ['strengthMix', 'Mixed strength', 'Records, name links and goals, a third each'],
    ['nameDay', 'Match-day boost', 'Name equals a date number or his span'],
    ['playerSpans', 'Need a timespan', 'Words alone don’t count'],
    ['playerWide', 'Wider sources', 'Own team name, founding date, all events'],
    ['birthLinks', 'Birth ties', 'Born N days after his coach, teammates, event births; draft pick'],
    ['nameTrans', 'Name translations', 'George = Jorge, John = Juan'],
    ['stories', 'Name stories', 'A symbol in the name brings its words and dates'],
    ['twins', 'Birthday twins', 'Famous people born the same day'],
    ['clubsOn', 'Club history', 'Founded, stadium, trophies (also feeds the result)']]))}
  ${group('linking', 'Linking', 'How one number reaches another.', `<div class="fld-row">
      ${sel('hops', 'Link depth', [[0, 'Exact only'], [1, '1 step (146 → 111)'], [2, '2 steps (146 → 111 → 81)']], st.hops)}
      ${sel('linkWeight', 'A 1-step link is worth', [[0.5, 'Half'], [0.75, 'Three quarters (default)'], [1, 'A full match']], st.linkWeight ?? 0.75)}
      ${num('minNum', 'Skip record numbers below', st.minNum)}</div>
    ${flags([
    ['composites', 'Composites', '38 is the 25th composite'],
    ['primeChain', 'Prime chains', '113 is the 30th prime, so 30 counts'],
    ['chains', 'Span chains', 'One span hits the date and a result'],
    ['concat', 'Records as numbers', '10-3-2 → 1032'],
    ['figurate', 'Shape numbers', 'Triangular, square, star, pentagonal'],
    ['perm', 'Rearranged digits', '572 ↔ 527'],
    ['mirror', 'Mirror digits', '52 ↔ 25'],
    ['dropZeros', 'Drop zeros', '602 → 62'],
    ['digitSum', 'Digit sums', '54 → 9'],
    ['inclusive', 'Count the end day', 'Day spans include the match day']])}`)}
  ${group('scoring', 'Scoring', 'How much each link counts.', flags([
    ['ruleConf', 'Rule record', 'From 20 graded matches, rules that beat guessing count more, the rest less'],
    ['rarity', 'Rare numbers', 'Common two-digit numbers count less, long ones more'],
    ['spanTiers', 'Span tiers', 'Days and lunar cycles, then weeks, then months'],
    ['evDecay', 'Event age', 'Events within 90 days or on their exact anniversary count more'],
    ['twoCiphers', 'Two ciphers', 'A pick needs one number hit by two words in two ciphers']]))}
  ${group('picks', 'Picks', 'When a lean, score or scorer is named.', `<div class="fld-row">
      ${num('leanGap', 'Lean: lead over next (pts)', st.leanGap)}
      ${num('drawGap', 'Draw: lead needed (pts)', st.drawGap ?? 10, 1, 0)}
      ${num('passMargin', 'Lean: weighted total ahead by (%)', st.passMargin ?? 10, 1, 0)}
      ${num('minZ', 'Lean: min strength', st.minZ, 0.25)}
      ${num('scorerZ', 'Scorer: min strength', st.scorerZ, 0.25)}
      ${num('formDays', 'Scorer: goal within (days, 0 off)', st.formDays ?? 45, 1, 0)}
      ${sel('peakW', 'Peak links', [[0, 'Marked only'], [1, 'Count twice (default)'], [2, 'Count three times']], st.peakW ?? 1)}</div>
    ${flags([
    ['tiredPass', 'Pass on tired teams', 'NHL: no pick on a team that played yesterday against one that didn’t'],
    ['lateCA', 'Coach and arena last', 'They count half, after records, team names and points'],
    ['scoresOn', 'Score decode', 'Read a final score'],
    ['affinity', 'Own-name bonus', 'A team’s names count more for itself'],
    ['tune', 'Fit percentages', 'Spread the shares to match your results']])}`)}
  ${group('sources', 'Result sources', 'What feeds the match result.', `${flags([
    ['teamUsesCoaches', 'Coaches', 'Names and dates'],
    ['teamUsesPlayers', 'Players', 'Names and dates'],
    ['useLib', 'Phrase library', 'Your saved phrases'],
    ['useEvents', 'Event library', 'Anniversaries and spans']])}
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
    resetArmed = false; const keep = { library: S.set.library, libKeep: S.set.libKeep || [], events: S.set.events, famous: S.set.famous, clubs: S.set.clubs, myThemes: S.set.myThemes, seasonStarts: S.set.seasonStarts, rules: S.set.rules, bt: S.set.bt, useBt: S.set.useBt };
    S.set = { ...clone(DEF_SET), ...keep }; persist(); run(); renderSettings(); toast('Settings reset');
  }
});
$('setBody').addEventListener('change', e => { const t = e.target; if (t.dataset.sact === 'theme') setTheme(t.value);
  if (t.id === 'restoreFile' && t.files[0]) {
    t.files[0].text().then(txt => {
      const o = JSON.parse(txt); if (o.format !== 'gematria-picks-backup' || !o.set) throw new Error('not a backup');
      S.set = { ...clone(DEF_SET), ...o.set };
      if (Array.isArray(o.picks)) { const ids = new Set(S.picks.map(p => p.id)); S.picks = S.picks.concat(o.picks.map(migrate).filter(p => !ids.has(p.id))); }
      if (Array.isArray(o.imported)) { S.imported = [...(S.imported || []), ...o.imported.filter(r => !(S.imported || []).some(x => x.id === r.id))]; if (typeof persistImports === 'function') persistImports(); }
      persist(true); run(); renderAllViews(); toast('Backup loaded');
    }).catch(() => toast('That file is not a Gematria Picks backup'));
    t.value = ''; return;
  }
  if (t.dataset.sact === 'decor') { try { localStorage.setItem(DECOR_KEY, t.value); } catch (er) {} applyTheme(true); } });
$('setBody').addEventListener('input', e => {
  const t = e.target, st = S.set;
  if (t.dataset.cip) st.ciphers[t.dataset.cip] = t.checked; else if (t.dataset.flag) st[t.dataset.flag] = t.checked; else if (t.dataset.cat) st.cats[t.dataset.cat] = t.checked; else if (t.dataset.set) st[t.dataset.set] = +t.value; else return;
  touch();
});

/* card see-through: how much of the background shows through the cards (0 = solid). Saved in this browser. */
function cardSee() { try { return +(localStorage.getItem('gp-card-see') ?? 0) || 0; } catch (e) { return 0; } }
function applyCardSee(v = cardSee()) { document.documentElement.style.setProperty('--card-see', v + '%'); }
applyCardSee();
document.addEventListener('input', e => { const r = e.target.closest('[data-see]'); if (!r) return; applyCardSee(+r.value);
  const o = r.parentElement.querySelector('[data-see-v]'); if (o) o.textContent = r.value + '%'; try { localStorage.setItem('gp-card-see', r.value); } catch (er) {} });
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
const missKey = s => JSON.stringify([s.h, s.a, s.res || null, s.scorers || null]);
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
  return { ...x, g: { date: g.date, sport: g.sport, home: { name: g.home.name }, away: { name: g.away.name } },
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
const mByPts = ms => [...ms].sort((a, b) => mLate(a) - mLate(b) || mPts(b) - mPts(a));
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
  if ((+st.hops || 0) < D.hops) out.push(['hops', 'Link depth is set to exact matches only, so one-step links are not checked (173 is the 40th prime, so "Canadiens" = 173 reaches 40)']);
  if (D.composites && st.composites === false) out.push(['composites', 'Composite links are off (57 is the 40th composite)']);
  if (D.primeChain && st.primeChain === false) out.push(['primeChain', 'Prime chains are off']);
  if (D.useEvents && !st.useEvents) out.push(['useEvents', 'Events are switched off, so no event links are checked']);
  else { const g = Object.entries(st.evGroups || {}).filter(([, v]) => v === false).map(([k]) => GE.EV_GROUPS[k] || k); if (g.length) out.push(['evGroups', `Event groups switched off: ${g.join(', ')}`]); }
  const ci = Object.keys(D.ciphers).filter(k => D.ciphers[k] && !(st.ciphers || {})[k]).map(k => GE.CIPHERS[k]?.name || k); if (ci.length) out.push(['ciphers', `Ciphers switched off: ${ci.join(', ')}`]);
  const ca = Object.entries(st.cats || {}).filter(([, v]) => v === false).map(([k]) => GE.CATS[k] || k); if (ca.length) out.push(['cats', `Sources switched off: ${ca.join(', ')}`]);
  return out;
}
// the same match with the default linking (your own library, events and themes kept)
function missDefaultSettings(g) {
  const b = btSettings(g, S.set.trials || 300, false, []), D = DEF_SET;
  return { ...b, hops: Math.max(+b.hops || 0, D.hops), composites: b.composites !== false || D.composites, primeChain: b.primeChain !== false || D.primeChain, useEvents: true,
    ciphers: { ...(b.ciphers || {}), ...Object.fromEntries(Object.entries(D.ciphers).filter(([, v]) => v)) }, cats: Object.fromEntries(Object.entries(b.cats || {}).filter(([, v]) => v !== false)),
    events: (S.set.events || []).filter(e => e.on !== false) };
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
  const O = X.outcomes, out = { id: src.id, g, X, result, top, lean: X.lean, score: src.h == null ? null : `${src.h}-${src.a}` };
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
  const sum = `<summary><span class="ms-main"><span class="ms-date">${esc(g.date)}</span><span class="ms-title">${esc(g.home.name)} vs ${esc(g.away.name)}</span>
    <span class="ms-line">Decode: ${esc(O[x.top].label)}${x.lean ? '' : ' (pass)'}</span>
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
      <li>${P.leanMiss} of the ${P.team} were clear picks; the rest were no-lean games where the top result missed.</li></ul>
      <h3 class="ms-h">Side</h3><ul class="ms-plain">${side}</ul>
      <div class="ms-two"><div><h3>Groups that most often favoured the wrong result</h3>${catRows('pick', 'nPick', 'p')}</div><div><h3>Groups that most often favoured the real result</h3>${catRows('res', 'nRes', 'r')}</div></div>
      <p class="muted small">Points are the gap between the two outcomes in each missed match, added up; "in N" is how many misses it happened in.</p></div>` : ''}
    ${list.some(x => x.scorers) ? `<div class="card"><h2 class="sec-title">Across the scorers</h2>
      <h3 class="ms-h">Where the players who scored were ranked</h3><ul class="ms-plain">${b}</ul>
      <ul class="ms-find"><li>Best link of the players who scored, by group: ${cl(P.bestCat)}.</li><li>Best link of the missed scorer picks, by group: ${cl(P.pickCat)}.</li>
      <li>In <b>${P.sameLink} of ${P.scorer}</b> missed scorer picks, the pick's best link also carried a player who scored.</li></ul></div>` : ''}`;
}
function renderMisses() {
  const body = $('missBody'); if (!body) return;
  if (!MISS.pre) { body.innerHTML = '<div class="card"><p class="muted">Loading the misses…</p></div>'; missLoadPre().then(() => { if (view === 'misses') renderMisses(); }); return; }
  const src = missSources();
  // shipped and saved reads first (the page reads the official decode, so they hold for every browser)
  const mine = missStore();
  for (const s of src) { if (MISS.cache.has(s.id)) continue; const k = missKey(s), it = MISS.pre.items?.[s.id] || mine.items[s.id]; if (it && it.key === k) MISS.cache.set(s.id, it.x); }
  if (!src.length) { body.innerHTML = '<div class="card"><p class="empty">No finished matches yet. Results added to the Track record show up here.</p></div>'; return; }
  const todo = src.filter(s => !MISS.cache.has(s.id));
  if (todo.length) {
    body.innerHTML = `<div class="card"><p class="muted">Reading ${src.length - todo.length} of ${src.length} finished matches…</p></div>`;
    if (MISS.busy) return; MISS.busy = true;
    const step = () => {
      const s = todo.shift();
      let x = null; try { x = missSlim(missAnalyze(s)); } catch (e) {}
      MISS.cache.set(s.id, x); if (x) missKeep(s.id, missKey(s), x);
      if (todo.length && view === 'misses') { const p = body.querySelector('.muted'); if (p) p.textContent = `Reading ${src.length - todo.length} of ${src.length} finished matches…`; setTimeout(step, 0); }
      else { MISS.busy = false; if (view === 'misses') renderMisses(); }
    };
    setTimeout(step, 0); return;
  }
  const all = src.map(s => MISS.cache.get(s.id)).filter(Boolean);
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
/* js/app/feed.js */
/* ---------- feed: X accounts that post decodes ----------
   X no longer serves profile timelines to embeds ("Rate limit exceeded"), so the feed holds posts you paste:
   each one shows as X's own embedded post, filed under its account. Everything is kept in this browser. */
const FEED_KEY = 'gp-feed', FEED_POSTS = 'gp-feed-posts';
const feedGet = (k, d) => { try { const v = JSON.parse(localStorage.getItem(k) || 'null'); return v ?? d; } catch (e) { return d; } };
const feedPut = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} };
function feedList() { const a = feedGet(FEED_KEY, []); return Array.isArray(a) ? a : []; }
function feedSave(a) { feedPut(FEED_KEY, a); }
function feedPosts() { const o = feedGet(FEED_POSTS, {}); return o && typeof o === 'object' ? o : {}; }
let feedSel = 'all', feedJs = null;
function feedWidgets() {
  if (window.twttr?.widgets) return Promise.resolve(window.twttr);
  if (!feedJs) feedJs = new Promise((ok, bad) => { const s = document.createElement('script'); s.src = 'https://platform.twitter.com/widgets.js'; s.async = true; s.charset = 'utf-8'; s.onload = () => (window.twttr?.ready ? twttr.ready(ok) : ok(window.twttr)); s.onerror = () => { feedJs = null; bad(); }; document.head.appendChild(s); });
  return feedJs;
}
// "x.com/name/status/123", "@name" or "name" → { h, id }
function feedParse(txt) {
  const t = String(txt || '').trim(), m = t.match(/(?:x|twitter)\.com\/([A-Za-z0-9_]{1,15})\/status(?:es)?\/(\d{1,25})/i);
  if (m) return { h: m[1], id: m[2] };
  const p = t.replace(/^@/, '').replace(/^https?:\/\/(www\.|mobile\.)?(x|twitter)\.com\//i, '').split(/[/?#]/)[0];
  return /^[A-Za-z0-9_]{1,15}$/.test(p) ? { h: p } : null;
}
const feedNewest = (a, b) => (b.length - a.length) || (b < a ? -1 : b > a ? 1 : 0); // post ids grow over time
function feedAddPost(h, id) {
  const list = feedList(); let acc = list.find(x => x.toLowerCase() === h.toLowerCase());
  if (!acc) { acc = h; list.push(h); feedSave(list); }
  const P = feedPosts(), arr = P[acc] || []; if (arr.includes(id)) return 'have';
  P[acc] = [id, ...arr].sort(feedNewest); feedPut(FEED_POSTS, P); return acc;
}
function renderFeed() {
  renderPostCheck();
  const list = feedList(), P = feedPosts(), el = $('feedBody'); if (!el) return;
  if (feedSel !== 'all' && !list.includes(feedSel)) feedSel = 'all';
  const dark = document.documentElement.dataset.theme !== 'light';
  const shown = feedSel === 'all' ? list : [feedSel], total = list.reduce((n, h) => n + (P[h] || []).length, 0);
  const post = (h, id) => `<div class="feed-post" data-feed-post="${id}"><blockquote class="twitter-tweet" data-theme="${dark ? 'dark' : 'light'}" data-dnt="true" data-conversation="none"><a href="https://twitter.com/${encodeURIComponent(h)}/status/${id}">Loading post…</a></blockquote>
    <div class="feed-post-foot"><a href="https://x.com/${encodeURIComponent(h)}/status/${id}" target="_blank" rel="noopener">Open on X ↗</a><button type="button" class="feed-rm" data-feed-rm="${esc(h)}|${id}">Remove</button></div></div>`;
  el.innerHTML = `<div class="card feed-top"><form class="feed-add" data-feed-add><label class="fld"><span>Add an account or paste a post link</span><div class="feed-in"><input name="h" placeholder="@handle or x.com/…/status/…" maxlength="200" autocomplete="off" spellcheck="false"></div></label><button type="submit">Add</button></form>
    ${list.length ? `<div class="feed-acc" role="group" aria-label="Accounts"><button type="button" data-feed-sel="all" class="${feedSel === 'all' ? 'on' : ''}">All (${total})</button>${list.map(h => `<span class="feed-chip${feedSel === h ? ' on' : ''}"><button type="button" data-feed-sel="${esc(h)}">@${esc(h)} <b class="num">${(P[h] || []).length}</b></button><button type="button" class="feed-x" data-feed-del="${esc(h)}" aria-label="Remove @${esc(h)} and its posts">×</button></span>`).join('')}</div>` : ''}
    <p class="small muted">Copy a post's link on X (Share → Copy link) and paste it here. It shows under its account, newest first.</p></div>
    ${list.length ? `<div class="feed-grid${feedSel === 'all' ? '' : ' one'}">${shown.map(h => { const ids = P[h] || []; return `<section class="card feed-card"><header><b>@${esc(h)}</b><a href="https://x.com/${encodeURIComponent(h)}" target="_blank" rel="noopener">Profile on X ↗</a></header>
      <form class="feed-add feed-add-in" data-feed-add data-feed-for="${esc(h)}"><input name="h" placeholder="Paste a post link from @${esc(h)}" maxlength="200" autocomplete="off" spellcheck="false" aria-label="Paste a post link from @${esc(h)}"><button type="submit">Add</button></form>
      <div class="feed-posts">${ids.length ? ids.map(id => post(h, id)).join('') : `<p class="small muted feed-none">No posts yet. Paste a link above.</p>`}</div></section>`; }).join('')}</div>`
    : `<div class="card feed-empty"><p>No accounts yet. Add a handle, or paste a post link and its account is added for you.</p></div>`}`;
  const grid = el.querySelector('.feed-grid'); if (!grid || !grid.querySelector('.twitter-tweet')) return;
  feedWidgets().then(tw => tw.widgets.load(grid)).catch(() => grid.querySelectorAll('.twitter-tweet a').forEach(a => { a.textContent = 'X did not load this post. Open it on X ↗'; }));
}
document.addEventListener('submit', e => {
  const f = e.target.closest('[data-feed-add]'); if (!f) return; e.preventDefault();
  const r = feedParse(f.h.value), forH = f.dataset.feedFor;
  if (!r) { toast('Paste an X handle or a post link'); return; }
  if (r.id) {
    if (forH && r.h.toLowerCase() !== forH.toLowerCase()) toast(`That post is by @${r.h}: filed under @${r.h}`);
    const acc = feedAddPost(r.h, r.id); if (acc === 'have') { toast('That post is already in the feed'); return; }
    if (!forH || forH.toLowerCase() === r.h.toLowerCase()) toast('Post added under @' + acc);
  } else {
    if (forH) { toast('Paste a post link (x.com/…/status/…)'); return; }
    const list = feedList(); if (list.some(x => x.toLowerCase() === r.h.toLowerCase())) { toast('@' + r.h + ' is already in the feed'); return; }
    list.push(r.h); feedSave(list); toast('Added @' + r.h);
  }
  renderFeed();
});
document.addEventListener('click', e => {
  const s = e.target.closest('[data-feed-sel]'); if (s) { feedSel = s.dataset.feedSel; renderFeed(); return; }
  const d = e.target.closest('[data-feed-del]'); if (d) { const h = d.dataset.feedDel; feedSave(feedList().filter(x => x !== h)); const P = feedPosts(); delete P[h]; feedPut(FEED_POSTS, P); renderFeed(); toast('Removed @' + h); return; }
  const r = e.target.closest('[data-feed-rm]'); if (r) { const [h, id] = r.dataset.feedRm.split('|'), P = feedPosts(); P[h] = (P[h] || []).filter(x => x !== id); feedPut(FEED_POSTS, P); renderFeed(); toast('Post removed'); }
});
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
  const pick = pk ? `<div class="lv-pick"><span class="td-k">${pickWord(pk.F)}</span><b>${esc(pk.label)}</b>${fin ? '' : `<span class="td-pc">${Math.round(pk.share * 100)}%</span>`}${mixedOf(pk.F) ? passTag(pk.F) : ''}${state}</div>` : '';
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
  el.innerHTML = `<div class="pk-days lv-days">${days}</div><div id="lvList">${lvBody()}</div><p class="muted small lv-src">Scores from ESPN. Tap a game to open its decode.</p>`;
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
  const f = { outs, lean: X.lean || null, top: outs.reduce((a, b) => O[b].proj > O[a].proj ? b : a), p: {}, b: {}, t: {}, u: {}, m: {}, c: {} };
  for (const o of outs) {
    const x = O[o], others = outs.filter(k => k !== o);
    f.p[o] = Math.round(x.proj * 1000) / 1000; f.b[o] = r1(mPts(mByPts(x.matches)[0] || {})); f.t[o] = r1(x.score); f.m[o] = [x.matched, x.total];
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
  { id: 'lean', name: 'Clear picks only', say: 'the decode top, only when it is a clear lean', pick: f => f.lean },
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
  if (view === 'misses') renderMisses(); if (view === 'prediction') renderPrediction();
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
/* ---------- Story: the decode written up as an article (key number first, then themed sections, one exact calculation per line) ---------- */
const ST_THEMES = [
  ['Skull & Bones', h => /skull|bones|yale|russell|crossbones/i.test(h.t)],
  ['The Jesuits & the Papacy', h => h.cat === 'ev_pap' || /jesuit|loyola|ignatius|pope|vatican|papal|pontiff|catholic|society of jesus/i.test(h.t)],
  ['9/11', h => h.cat === 'ev_s911' || /9\/11|world trade|wtc|twin towers/i.test(h.t)],
  ['Secret societies', h => h.cat === 'ev_soc' || /freemason|illuminati|templar|scottish rite|mason/i.test(h.t)],
  ['Eclipses & the Moon', h => h.cat === 'ev_ecl' || h.cat === 'ev_moon' || h.cat === 'sky'],
  ['The date', h => ['datec', 'num', 'doy'].includes(h.cat)],
  ['The players', h => ['name', 'bday', 'pmile', 'drought', 'count', 'age', 'jersey'].includes(h.cat)],
  ['The clubs', h => ['team', 'teamdate', 'club', 'season', 'ann'].includes(h.cat)],
  ['History & events', h => /^ev_/.test(h.cat) || ['lib', 'phrase', 'custom', 'venue'].includes(h.cat)]
];
const stTheme = h => (ST_THEMES.find(([, f]) => f(h)) || ['Other notes'])[0];
const stN = n => `<button type="button" class="st-n" data-num="${+n}">${+n}</button>`;
const stLine = h => cap1(h.hop ? `${npDates(h.t)}, and ${h.chain.join(' → ')}` : npDates(h.t));

const stMore = (L, html) => L.length ? `<details class="st-more"><summary>Show more</summary>${html(L)}</details>` : '';
function storyHTML(R) {
  if (!R || R.error || !R.outs) return '<p class="muted">No decode yet.</p>';
  const pick = R.lean || R.ranked[0], P = R.outcomes[pick], others = R.outs.filter(o => o !== pick);
  const keys = (R.keyNums || []).filter(k => k.outs.includes(pick) || k.feeds.some(f => !f.rec && f.o === pick));
  const own = keys.filter(k => k.outs.length === 1 && k.outs[0] === pick);
  const lead = own[0] || keys[0] || null, top = P.matches[0];
  const head = lead ? `${P.label}: the ${lead.n} code` : top ? `${P.label}: ${top.e.n} on the board` : P.label;
  const leadFeed = lead ? (lead.feeds.find(f => f.rec && f.o === pick) || lead.feeds.find(f => f.o === pick) || lead.feeds[0]) : null;
  const dek = lead ? `${lead.n} lands on "${leadFeed.t}".`
    : top ? `The strongest link lands on "${top.e.t}".` : '';
  const keyBlock = k => {
    const fd = k.feeds.filter(f => f.o === pick && f !== leadFeed).slice(0, 3), src = x => `<li><em>${esc(x.kind)}</em>${esc(cap1(x.hop ? `${npDates(x.t)} (${x.chain.join(' → ')})` : npDates(x.t)))}</li>`;
    return `<div class="st-key"><div class="st-kn">${stN(k.n)}</div><div class="st-kb">
      <ul>${k.srcs.slice(0, 3).map(src).join('')}</ul>${stMore(k.srcs.slice(3, 12), L => `<ul>${L.map(src).join('')}</ul>`)}
      ${fd.length ? `<p class="st-feed">${fd.map(f => `→ ${esc(f.t)}`).join('<br>')}</p>` : ''}</div></div>`;
  };
  // themed sections from the pick's links, strongest first
  const seen = new Set(), sec = new Map();
  for (const m of P.matches) for (const h of m.sc.hits) {
    const line = stLine(h), k = line + '|' + m.e.t; if (seen.has(k)) continue; seen.add(k);
    const th = stTheme(h); if (!sec.has(th)) sec.set(th, { w: 0, rows: [] });
    const x = sec.get(th); x.w += h.wt * (m.e.share ?? 1); x.rows.push({ n: m.e.n, line, rec: m.e.t, w: h.wt * (m.str?.conv || 1) * (m.e.share ?? 1) });
  }
  const order = [...sec.entries()].sort((a, b) => b[1].w - a[1].w), main = order.slice(0, 3), late = order.slice(3, 5), rest = order.slice(5).flatMap(([, x]) => x.rows);
  const list = L => `<ul class="st-rows">${L.map(r => `<li>${stN(r.n)}<div><p>${esc(r.line)}</p><small>→ ${esc(r.rec)}</small></div></li>`).join('')}</ul>`;
  // three rows, each landing on a different result line; nine more open on a click (Links has them all)
  const rows = L => { const s = L.sort((a, b) => b.w - a.w), had = new Set(), first = s.filter(r => { const k = r.n + '|' + r.rec; if (had.has(k)) return false; had.add(k); return true; }).slice(0, 3); return list(first) + stMore(s.filter(r => !first.includes(r)).slice(0, 9), list); };
  const sect = ([t, x]) => `<section class="st-sec"><h3>${esc(t)}</h3>${rows(x.rows)}</section>`;
  const other = others.map(o => { const O = R.outcomes[o], k = (R.keyNums || []).find(x => x.outs.length === 1 && x.outs[0] === o), m = O.matches[0];
    return `<li><b style="color:${OC[o]}">${esc(O.label)}</b> · ${k ? `key number ${stN(k.n)}` : 'no key number'}${m ? ` · strongest: ${esc(m.e.t)}` : ''}</li>`; }).join('');
  return `<article class="story" style="--c:${OC[pick]}">
    <header class="st-h"><h2>${esc(head)}</h2>${dek ? `<p class="st-dek">${esc(dek)}</p>` : ''}</header>
    ${own.length || keys.length ? `<section class="st-sec"><h3>Key numbers</h3>${(own.length ? own : keys).slice(0, 2).map(keyBlock).join('')}</section>` : ''}
    ${main.slice(0, 1).map(sect).join('')}
    ${main.length > 1 ? `<details class="st-more st-late"><summary>Full story</summary>${(own.length ? own : keys).slice(2, 3).map(keyBlock).join('')}${main.slice(1).concat(late).map(sect).join('')}${rest.length ? sect(['Other notes', { rows: rest }]) : ''}${other ? `<section class="st-sec st-oth"><h3>The other side</h3><ul>${other}</ul></section>` : ''}</details>` : ''}
  </article>`;
}
// marker under the pick: how many key numbers point to one result only
function keyFlag(R) {
  if (!R?.keyNums) return '';
  const parts = R.outs.filter(o => R.outcomes[o].keys).map(o => `${o === 'draw' ? 'Draw' : nm(o)} ${R.outcomes[o].keys}`);
  return parts.length ? esc(parts.join(', ')) : '';
}
;
/* js/app/geometry.js */
/* ---------- sacred geometry: SVG figures used by the background, the decode header, the lean mark,
   loaders and empty states. Pure drawing, no effect on any decode. ---------- */
const GEO = (() => {
  const f = n => +n.toFixed(2);
  const pt = (cx, cy, d, deg) => [f(cx + d * Math.cos(deg * Math.PI / 180)), f(cy + d * Math.sin(deg * Math.PI / 180))];
  const circ = ([x, y], r, a = '') => `<circle cx="${x}" cy="${y}" r="${r}"${a}/>`;
  // centres of the Flower of Life (19 circles): centre, 6 at r, 6 at r*sqrt3, 6 at 2r
  const flowerPts = (c, r) => [[c, c], ...[0, 1, 2, 3, 4, 5].flatMap(k => [pt(c, c, r, 60 * k), pt(c, c, r * Math.sqrt(3), 30 + 60 * k), pt(c, c, 2 * r, 60 * k)])];
  const seedPts = (c, r) => [[c, c], ...[0, 1, 2, 3, 4, 5].map(k => pt(c, c, r, 60 * k - 90))];
  // Metatron's Cube: 13 centres (centre, inner hexagon, outer hexagon) joined by every line
  const metaPts = (c, r) => [[c, c], ...[0, 1, 2, 3, 4, 5].map(k => pt(c, c, 2 * r, 60 * k - 90)), ...[0, 1, 2, 3, 4, 5].map(k => pt(c, c, 4 * r, 60 * k - 90))];
  function metatron(c, r) {
    const P = metaPts(c, r); let lines = '';
    for (let i = 0; i < P.length; i++) for (let j = i + 1; j < P.length; j++) lines += `M${P[i][0]} ${P[i][1]}L${P[j][0]} ${P[j][1]}`;
    return `<path d="${lines}"/>${P.map(p => circ(p, r)).join('')}`;
  }
  const flower = (c, r) => flowerPts(c, r).map(p => circ(p, r)).join('') + circ([c, c], 3 * r);
  const tri = (c, s, up) => { const a = up ? -90 : 90; return `<path d="M${[0, 1, 2].map(k => pt(c, c, s, a + 120 * k).join(' ')).join('L')}Z"/>`; };

  return {
    // the page background: Flower of Life inside Metatron's Cube, very faint
    bg: () => `<div class="geo-bg"><svg viewBox="0 0 400 400" fill="none" stroke="currentColor" stroke-width=".6">${flower(200, 40)}<g class="geo-meta">${metatron(200, 40)}</g></svg></div>`,
    // decode header: vesica piscis, each circle through the other's centre, the lens behind "vs"
    vesica: () => `<svg class="geo-vesica" viewBox="0 0 400 200" preserveAspectRatio="xMidYMid meet" fill="none" stroke="currentColor" aria-hidden="true">
      ${circ([130, 100], 140)}${circ([270, 100], 140)}<path d="M200 -21V221M130 100H270" stroke-dasharray="2 5"/></svg>`,
    // clear lean: a small Sri Yantra-style mark (nested triangles in a circle, point in the middle)
    yantra: col => `<svg class="geo-yantra" viewBox="0 0 24 24" fill="none" stroke="${col || 'currentColor'}" stroke-width="1.1" aria-hidden="true">${circ([12, 12], 11)}${tri(12, 9.5, true)}${tri(12, 9.5, false)}${tri(12, 5.5, true)}${tri(12, 5.5, false)}<circle cx="12" cy="12" r="1.2" fill="${col || 'currentColor'}"/></svg>`,
    // splash: the Seed of Life (drawn first), then the rest of the Flower
    splash: () => { const r = 15, c = 50, seed = seedPts(c, r), rest = flowerPts(c, r).filter(p => !seed.some(q => Math.hypot(p[0] - q[0], p[1] - q[1]) < .5));
      return `<g class="sp-seed">${seed.map(p => circ(p, r, ' pathLength="60"')).join('')}</g><g class="sp-flower">${rest.map(p => circ(p, r, ' pathLength="60"')).join('')}${circ([c, c], 3 * r, ' pathLength="60"')}</g>`; },
  };
})();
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
  const meta = [R.dateLabel, g.time, g.custom?.league || SPORTS[g.sport]?.label].filter(Boolean).map(esc).join(' · ');
  const tm = side => `<span class="dx-tm ${side}">${dxLogo(side)}<span class="dx-nm">${esc(nm(side))}${tiredMark(g, side)}</span></span>`;
  return `<header class="dx-head">${GEO.vesica()}<div class="h-date dx-meta">${meta}</div>
    <h1 class="dx-teams">${tm('home')}<span class="dx-vs">vs</span>${tm('away')}</h1></header>`;
}

// verdict: the pick and one bar split by share
function dxVerdictHTML(R, c) {
  const top = R.outcomes[R.ranked[0]], lead = R.lean ? R.outcomes[R.lean] : null, sp = R.scorerPick, ncr = noClearRead();
  // one short mark at most; the reasons and the other checks are under More
  const flags = !lead ? '<span class="dx-flag mixed">Pass</span>' : ncr ? '<span class="dx-flag warn ncr">No clear read</span>' : '';
  const order = R.outs.slice().sort((a, b) => ({ home: 0, draw: 1, away: 2 })[a] - ({ home: 0, draw: 1, away: 2 })[b]);
  const seg = order.map(o => { const x = R.outcomes[o]; return `<button class="dx-seg${R.lean === o ? ' pick' : ''}" style="--c:${OC[o]};--w:${Math.max(x.proj, 0.06).toFixed(3)}" data-why="${o}" aria-pressed="${whyTab === o}" aria-label="${esc(x.label)}: ${pc(x.proj)}">
      <b class="num" data-count="${x.proj.toFixed(4)}" data-ck="oc-${o}">${pc(x.proj)}</b></button>`; }).join('');
  const leg = order.map(o => `<span class="dx-lg" style="--c:${OC[o]}"><i></i>${esc(R.outcomes[o].label)}</span>`).join('');
  return `<div class="dx-verdict">
    <div class="h-stat dx-pick"><span class="dx-k">${lead ? GEO.yantra(OC[R.lean]) : ''}${pickWord({ outs: R.outs, pass: !lead })}</span><b style="color:${lead ? OC[R.lean] : 'var(--ink)'}">${esc((lead || top).label)}</b>${flags ? `<div class="dx-flags">${flags}</div>` : ''}</div>
    <div class="dx-bar" role="group" aria-label="Share of the decode">${seg}</div>
    <div class="dx-legend">${leg}</div>
  </div>`;
}
/* ---------- Why this pick: the two strongest links. The full lists stay in the tabs below. Static: no motion near the pick. ---------- */
function dxWhyHTML(R) {
  const o = R.lean || R.ranked[0], x = R.outcomes[o];
  const ms = mByPts(x.matches || []).filter(m => mPts(m) > 0).slice(0, 2); if (!ms.length) return '';
  const line = m => { const h = mHits(m)[0]; return `<li><span class="dw-n num">${nb(m.e.n)}</span><span><b>${esc(m.e.t)}</b>${h ? `<small>${dxHit(h)}</small>` : ''}</span></li>`; };
  return `<section class="dx-why" aria-label="Why this pick"><h3>Why ${R.lean ? 'this pick' : `${esc(x.label)} leads`}</h3><ol>${ms.map(line).join('')}</ol><button type="button" class="dw-more" data-dtab-go="why">All links →</button></section>`;
}
/* ---------- Checks on the pick (More tab): why it is a pass, how far ahead, weighted totals, ciphers, swaps, key numbers ---------- */
function dxChecks(R) {
  const top = R.outcomes[R.ranked[0]], x = R.outcomes[R.lean || R.ranked[0]], nx = R.outcomes[R.outs.length > 1 ? R.ranked.find(k => R.outcomes[k] !== x) : R.ranked[0]], ncr = noClearRead(), out = [], add = (k, v) => out.push([k, v]);
  if (R.saved) add('Saved pick', 'from before kickoff; later rule changes do not move it');
  if (!R.lean) add('Pass', esc((R.passWhy || []).join(', ') || 'too close'));
  if (!R.lean && R.outcomes.draw && R.outcomes.draw.proj > top.proj) add('Draw', `needs a ${S.set.drawGap ?? 10}-point lead`);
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
function dxPastHTML(R) {
  const sport = S.game.sport;
  if (!LAB.idx) { labLoad(); return `<aside class="dx-past"><div class="ps-h">Similar past games</div><div class="skel" aria-hidden="true"><i></i><i></i></div></aside>`; }
  const files = LAB.idx.filter(x => x.sport === sport && LAB.files[x.lab]);
  if (!files.length) return '';
  const feats = files.flatMap(x => LAB.files[x.lab].feats).filter(f => f.res);
  const X = R, me = labSit(labFromX(X)), lbl = o => X.outcomes[o]?.label || o;
  // similar = same pick side, strongest link agreeing or not, clear lean or not
  const same = feats.filter(f => { const s = labSit(f); return s.side === me.side && s.split === me.split && s.lean === me.lean; });
  const top = labRate(same, f => f.top);
  if (!top.n) return `<aside class="dx-past"><div class="ps-h">Similar past games</div><p class="ps-none">None yet</p></aside>`;
  const p = r => Math.round(r.k / r.n * 100);
  const row = (o, r, tag, on) => `<div class="ps-big${on ? ' best' : ''}" style="--c:${OC[o]}"><b class="num">${p(r)}%</b><span><em>${esc(lbl(o))}</em><small>${tag}</small></span></div>`;
  return `<aside class="dx-past" aria-label="Similar past games">
    <div class="ps-h">Similar past games</div>
    ${row(me.side, top, `won, in ${top.n.toLocaleString()} games like this`, true)}
    ${typeof labMarksHTML === 'function' ? labMarksHTML() : ''}
  </aside>`;
}

/* ---------- links: each result's numbers, strongest first ---------- */
const dxHit = h => esc(cap(npDates(h.t))) + (h.chainWith ? `, same span gives ${esc(String(h.chainWith.x.n))}` : '') + (h.chain?.length ? ` <span class="ms-step">${h.chain.map(esc).join(', ')}</span>` : '');
let DX_LK = {};
function dxLinksHTML(R) {
  DX_LK = {};
  const cols = R.ranked.map(o => {
    const x = R.outcomes[o], ms = mByPts(x.matches).filter(m => mPts(m) > 0); DX_LK[o] = ms;
    const li = (m, i) => `<li class="lk" data-o="${o}" data-mi="${i}" tabindex="0" role="button" aria-expanded="false" aria-label="Trace ${esc(m.e.t)}"><span class="lk-n num">${nb(m.e.n)}</span><div class="lk-b"><b>${esc(m.e.t)}</b><small>${mHits(m).slice(0, 1).map(dxHit).join('')}</small></div></li>`;
    return `<section class="lk-col" style="--c:${OC[o]}"><header><i></i><b>${esc(x.label)}</b><span class="num">${pc(x.proj)}</span></header>
      ${ms.length ? `<ol class="lk-list">${ms.slice(0, 5).map((m, i) => li(m, i)).join('')}</ol>${ms.length > 5 ? `<details class="lk-more"><summary>All links</summary><ol class="lk-list">${ms.slice(5).map((m, i) => li(m, i + 5)).join('')}</ol></details>` : ''}` : '<p class="muted small">No links.</p>'}</section>`;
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

/* words to search: library, events, famous people, every team and person in the prepared matches */
let cxIdx = null;
function cxIndex() {
  if (cxIdx) return cxIdx;
  const m = new Map(), add = (t, src) => { t = String(t || '').trim(); if (t && t.length < 60 && !m.has(t.toLowerCase())) m.set(t.toLowerCase(), { t, src }); };
  for (const p of S.set.library || []) add(p, 'Phrase');
  for (const e of S.set.events || []) add(Array.isArray(e) ? e[0] : e.name, 'Event');
  for (const f of S.set.famous || []) add(f.name, 'Famous');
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
    <div class="cx-bar"><button class="cx-cbtn" id="cxPick" aria-expanded="false">Ciphers · ${cxOn().length}</button><button class="cx-cbtn" id="cxView" aria-expanded="false">View</button>${CX.show.hint ? '<span class="cx-hint">Enter adds to history · click a value to match it · right-click or hold an entry for Find Matches</span>' : ''}</div>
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
  if (!w) html = `<div class="cx-empty">${cxSigil()}<p>Type a word or a number.</p></div>`;
  else if (cxNumOnly(w)) html = cxNumbers(w.split(/[\s,]+/).filter(Boolean).map(Number));
  else if (!keys.length) html = '<p class="cx-note">Pick at least one cipher.</p>';
  else html = cxWordView(w, keys);
  o.innerHTML = html + (CX.show.hist ? cxHist(keys) : '');
}
function cxSigil() {
  const c = [[0, 0]]; for (let i = 0; i < 6; i++) c.push([Math.cos(i * Math.PI / 3) * 20, Math.sin(i * Math.PI / 3) * 20]);
  return `<svg class="cx-sig" viewBox="-64 -64 128 128" aria-hidden="true">${c.map(([x, y]) => `<circle cx="${x.toFixed(2)}" cy="${y.toFixed(2)}" r="20"/>`).join('')}<circle r="40"/><circle r="60"/></svg>`;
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
        <div class="cx-hero">${cxSigil()}<div><span class="cx-eq">"${esc(w)}" =</span><b class="cx-big">${total}</b><span class="cx-cn">${esc(cxFull(f))}</span></div></div>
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
    return `<section class="cx-panel cx-numv"><div class="cx-hero">${cxSigil()}<div><b class="cx-big">${n}</b><span class="cx-cn">${[tag, ...is].join(' · ') || '&nbsp;'}</span></div></div>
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
function cxNextMoons(t) {
  let nm = null, fm = null, prev = GE.sky(t);
  for (let i = 1; i <= 31 && (!nm || !fm); i++) {
    const s = GE.sky(t + i * GE.DAY);
    if (!nm && s.age < prev.age) nm = t + i * GE.DAY;
    if (!fm && prev.illum >= 97 && s.illum < prev.illum) fm = t + (i - 1) * GE.DAY;
    prev = s;
  }
  return { nm, fm };
}
const RULERS = { Sunday: 'Sun', Monday: 'Moon', Tuesday: 'Mars', Wednesday: 'Mercury', Thursday: 'Jupiter', Friday: 'Venus', Saturday: 'Saturn' };
const SIGN_RULERS = { Aries: 'Mars', Taurus: 'Venus', Gemini: 'Mercury', Cancer: 'Moon', Leo: 'Sun', Virgo: 'Mercury', Libra: 'Venus', Scorpio: 'Pluto', Sagittarius: 'Jupiter', Capricorn: 'Saturn', Aquarius: 'Uranus', Pisces: 'Neptune' };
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
function cxMoon(age) {
  const f = (age + .5) / 29.530588853, k = Math.cos(2 * Math.PI * f), r = 20, rx = Math.abs(k) * r, wax = f < .5;
  const lit = wax ? `M0,-${r} A${r},${r} 0 0 1 0,${r} A${rx.toFixed(2)},${r} 0 0 ${k > 0 ? 0 : 1} 0,-${r}Z` : `M0,-${r} A${r},${r} 0 0 0 0,${r} A${rx.toFixed(2)},${r} 0 0 ${k > 0 ? 1 : 0} 0,-${r}Z`;
  return `<svg class="cx-moon" viewBox="-24 -24 48 48" aria-hidden="true"><circle r="${r}" class="dk"/><path d="${lit}" class="lt"/><circle r="${r}" class="rim"/></svg>`;
}
function cxDay(t, label) {
  const d = new Date(t), wd = GE.WD[d.getUTCDay()], sk = GE.sky(t + GE.DAY / 2), doy = GE.diff(Date.UTC(d.getUTCFullYear(), 0, 1), t) + 1;
  const diy = GE.diff(Date.UTC(d.getUTCFullYear(), 0, 1), Date.UTC(d.getUTCFullYear() + 1, 0, 1)), mn = cxNextMoons(t), ruler = RULERS[wd];
  const fact = (l, v, n) => `<div><span>${l}</span><b>${n != null ? `<button class="cx-nv" data-num="${n}">${esc(v)}</button>` : esc(v)}</b></div>`;
  const words = [wd, GE.MONTHS[d.getUTCMonth()], ruler, sk.sun, sk.moon, SIGN_RULERS[sk.moon], sk.phase].filter((x, i, a) => x && a.indexOf(x) === i);
  const keys = cxOn().slice(0, 4);
  return `<section class="cx-panel cx-day">
    <div class="cx-dh">${cxMoon(sk.age)}
      <div><span class="cx-eq">${esc(label)}</span><b class="cx-date">${wd}, ${d.getUTCDate()} ${GE.MONTHS[d.getUTCMonth()]} ${d.getUTCFullYear()}</b>
      <span class="cx-cn">${esc(sk.phase)} · ${sk.illum}% lit · Sun in ${esc(sk.sun)} · Moon in ${esc(sk.moon)}</span></div></div>
    <div class="cx-facts">${fact('Day of year', doy, doy)}${fact('Days left', diy - doy, diy - doy)}${fact('ISO week', cxIsoWeek(t), cxIsoWeek(t))}${fact('Day ruler', ruler)}
      ${fact('Lunation (Brown)', GE.bln(t), GE.bln(t))}${fact('Moon age', `${sk.age} days`, sk.age)}${fact('Julian Day', Math.floor(t / GE.DAY + 2440588))}
      ${mn.fm ? fact('Next full moon', `${GE.fmt(mn.fm)} · in ${GE.diff(t, mn.fm)} days`, GE.diff(t, mn.fm)) : ''}${mn.nm ? fact('Next new moon', `${GE.fmt(mn.nm)} · in ${GE.diff(t, mn.nm)} days`, GE.diff(t, mn.nm)) : ''}
      ${fact('Hebrew', cxIntl(t, 'hebrew'))}${fact('Islamic', cxIntl(t, 'islamic-umalqura'))}</div>
    <div class="cx-cols"><div><h3>Date numerology</h3><table class="cx-nt">${GE.dateNums(t).map(r => `<tr><td>${esc(r.t)}</td><td><button class="cx-nv" data-num="${r.n}">${r.n}</button></td></tr>`).join('')}</table></div>
      <div><h3>Words of the day</h3><table class="cx-nt"><thead><tr><th></th>${keys.map(k => `<th style="--h:${cxHue(k)}">${esc(cxName(k))}</th>`).join('')}</tr></thead>${words.map(x => `<tr><td>${esc(x)}</td>${keys.map(k => `<td><button class="cx-nv" style="--h:${cxHue(k)}" data-num="${cxVal(x, k)}">${cxVal(x, k)}</button></td>`).join('')}</tr>`).join('')}</table>
      ${cxEvents(t)}</div></div>
  </section>`;
}
function cxEvents(t) {
  const d = new Date(t), md = `${String(d.getUTCMonth() + 1).padStart(2, '0')}-${String(d.getUTCDate()).padStart(2, '0')}`;
  const ev = (S.set.events?.length ? S.set.events : EVENTS_DEFAULT).map(e => Array.isArray(e) ? { name: e[0], date: e[1] } : e).filter(e => e.date && e.date.slice(5) === md && e.date < cxISO(t));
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
  if (t.dataset.cxshow) { const k = t.dataset.cxshow; CX.show[k] = !CX.show[k]; t.setAttribute('aria-pressed', CX.show[k]); cxSave(); if (k === 'hint') { const h = document.querySelector('.cx-bar .cx-hint'); if (h) h.hidden = !CX.show.hint; else if (CX.show.hint) $('cxView').insertAdjacentHTML('afterend', '<span class="cx-hint">Enter adds to history · click a value to match it · right-click or hold an entry for Find Matches</span>'); } cxOut(); return; }
  if (t.dataset.cxsrc) { const k = t.dataset.cxsrc; CX.srcs[k] = !CX.srcs[k]; t.setAttribute('aria-pressed', CX.srcs[k]); cxSave(); cxOut(); return; }
  if (t.dataset.cxview === 'all') { CX_PARTS.forEach(([k]) => CX.show[k] = true); CX_SRCS.forEach(k => CX.srcs[k] = true); cxSave(); renderGem(); $('cxViewBox').hidden = false; $('cxView').setAttribute('aria-expanded', true); return; }
  if (t.id === 'cxPick') { $('cxViewBox').hidden = true; $('cxView').setAttribute('aria-expanded', false); const box = $('cxPickBox'), open = box.hidden; box.hidden = !open; t.setAttribute('aria-expanded', open); return; }
  if (t.dataset.cxc) { const k = t.dataset.cxc; CX.ciphers = CX.ciphers.includes(k) ? CX.ciphers.filter(x => x !== k) : cxAll().filter(x => x === k || CX.ciphers.includes(x)); t.setAttribute('aria-pressed', CX.ciphers.includes(k)); $('cxPick').textContent = `Ciphers · ${cxOn().length}`; cxSave(); cxOut(); return; }
  if (t.dataset.cxset) { CX.ciphers = t.dataset.cxset === 'all' ? cxAll() : t.dataset.cxset === 'none' ? [] : ['ord', 'red', 'rev', 'rred']; cxSave(); cxPickBox(); $('cxPick').textContent = `Ciphers · ${cxOn().length}`; cxOut(); return; }
  if (t.id === 'cxCus') { cxCusBox(); return; }
  if (t.id === 'cxCusSave') { const vals = [...document.querySelectorAll('[data-cxv]')].map(i => Math.round(+i.value) || 0); CX.custom = { name: $('cxCusName').value.trim() || 'Custom', vals }; if (!CX.ciphers.includes('cus')) CX.ciphers.push('cus'); cxIdx?.forEach(x => delete x.v.cus); cxSave(); cxPickBox(); $('cxPick').textContent = `Ciphers · ${cxOn().length}`; cxOut(); toast('Custom cipher saved'); return; }
  if (t.id === 'cxCusDel') { CX.custom = null; CX.ciphers = CX.ciphers.filter(k => k !== 'cus'); if (CX.focus === 'cus') CX.focus = 'ord'; cxSave(); cxPickBox(); $('cxPick').textContent = `Ciphers · ${cxOn().length}`; cxOut(); return; }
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
const VIEWS = ['today', 'live', 'setup', 'prediction', 'players', 'league', 'tracker', 'misses', 'feed', 'research', 'calc', 'tools', 'settings'];
const ALIAS = { home: 'today', teams: 'league', decode: 'prediction', record: 'tracker', library: 'tools' };
const GROUP = { today: 'today', live: 'live', setup: 'match', prediction: 'match', players: 'match', league: 'league', research: 'research', tracker: 'record', misses: 'misses', feed: 'feed', tools: 'library', calc: 'calc', settings: 'settings' };
let view = 'setup', lastSub = null;
try { lastSub = localStorage.getItem(LS + '-sub'); } catch (e) {}
function renderCtx() {
  const el = $('ctx'); if (!el) return;
  el.innerHTML = ready() ? `<b>${esc(nm('home'))} vs ${esc(nm('away'))}</b><span>${esc(R?.dateLabel || S.game.date)}${S.game.time ? `, ${esc(S.game.time)}` : ''}${SPORTS[S.game.sport] ? `, ${esc(SPORTS[S.game.sport].label)}` : ''}</span>` : '<b>No match loaded</b><span>Load a match file or pick two teams</span>';
}
// Decode and Players are drawn from the decode (R), your settings and the theme: when none changed since the page was
// last drawn, switching back just shows it again instead of rebuilding it
const vDrawn = {};
const vKey = () => R ? [R.__vid || Object.defineProperty(R, '__vid', { value: Math.random().toString(36).slice(2) }).__vid, mySig(), document.documentElement.dataset.theme].join('|') : '';
// Setup edits change the page in place, so it only needs rebuilding when another match is loaded or settings/theme change
const vKeyS = () => [S.game && (S.game.__vid || Object.defineProperty(S.game, '__vid', { value: Math.random().toString(36).slice(2) }).__vid), mySig(), document.documentElement.dataset.theme].join('|');
function showView() {
  const h = location.hash.slice(1), prev = view;
  let v = ALIAS[h] || h;
  if (!h) v = 'today';
  else if (v === 'match' || !VIEWS.includes(v)) v = VIEWS.includes(lastSub) ? lastSub : (ready() ? 'prediction' : 'setup');
  view = v;
  if (view !== 'players' && $('pSheet')?.open) { $('pSheet').close(); document.documentElement.classList.remove('ps-lock'); selPlayer = null; }
  if (GROUP[view] === 'match') { lastSub = view; try { localStorage.setItem(LS + '-sub', view); } catch (e) {} }
  for (const k of VIEWS) $('v-' + k).hidden = k !== view;
  document.querySelectorAll('[data-group]').forEach(a => { if (a.dataset.group === GROUP[view]) a.setAttribute('aria-current', 'page'); else a.removeAttribute('aria-current'); });
  document.querySelectorAll('[data-sub]').forEach(a => { if (a.dataset.sub === view) a.setAttribute('aria-current', 'page'); else a.removeAttribute('aria-current'); });
  document.querySelector('[data-group="match"]')?.setAttribute('href', '#' + ({ setup: 'setup', prediction: 'decode', players: 'players' }[lastSub] || 'match'));
  $('subbar').hidden = GROUP[view] !== 'match';
  $('strip').hidden = view !== 'setup' || !(setOpen ?? !ready());
  $('mswRow').hidden = GROUP[view] !== 'match'; mswSync();
  renderCtx();
  if (view === 'today') renderToday(); if (view === 'setup' && vDrawn.setup !== vKeyS()) renderSetup(); if (view === 'prediction' && vDrawn.prediction !== vKey()) renderPrediction(); if (view === 'players' && vDrawn.players !== vKey()) renderPlayers(); if (view === 'league') renderLeague(); if (view === 'tracker') renderTracker(); if (view === 'misses') renderMisses(); if (view === 'feed') renderFeed(); if (view === 'live') renderLive(); if (view === 'research') renderResearch(); if (view === 'tools') renderTools(); if (view === 'calc') renderCalc(); if (view === 'settings') renderSettings();
  renderStrip(); updateSteps(); renderSportSw();
  if (prev !== view) window.scrollTo(0, 0);
  const vEl = $('v-' + view); if (!motionOff() && prev !== view) { vEl.classList.remove('enter'); requestAnimationFrame(() => vEl.classList.add('enter')); } // no forced layout: the fade starts on the next frame
}
function setTheme(t) {
  const th = t === 'light' ? 'light' : 'dark'; document.documentElement.dataset.theme = th;
  try { localStorage.setItem('gp-theme', th); } catch (e) {}
  const b = $('themeBtn'); if (b) b.setAttribute('aria-label', th === 'dark' ? 'Switch to light theme' : 'Switch to dark theme');
  if (webData) { webDrawn = ''; drawWeb(); }
}
$('themeBtn').addEventListener('click', () => setTheme(document.documentElement.dataset.theme === 'dark' ? 'light' : 'dark'));
setTheme(document.documentElement.dataset.theme);
document.addEventListener('click', e => { const u = e.target.closest('[data-act="upload"]'); if (u && !u.closest('#setupBody')) $('fileIn').click(); });
window.addEventListener('hashchange', showView);
function renderAllViews() { run(); showView(); }

let tT = null;
function toast(m) { const t = $('toast'); t.textContent = m; t.classList.add('on'); clearTimeout(tT); tT = setTimeout(() => t.classList.remove('on'), 2400); }

// the sidebar shows the everyday pages; More opens the rest (a page you are on always shows)
$('navMore').addEventListener('click', e => { const b = e.currentTarget, on = b.getAttribute('aria-expanded') !== 'true'; b.setAttribute('aria-expanded', on); b.closest('.nav').classList.toggle('nav-all', on); b.querySelector('span').textContent = on ? 'Less' : 'More'; });
;
/* js/app/theme.js */
/* ---------- sport themes: background decorations per sport ----------
   Each sport gets a draw function in THEMES (football now; NHL and MLB can be added the same way).
   Christmas touches (Santa hat, lights, snow, holly) show from 1 December to 6 January.
   Decorations sit behind the cards and never take clicks. Settings > Data > Decorations: On, Still or Off. */
const DECOR_KEY = 'gp-decor';
const decorMode = () => { try { return localStorage.getItem(DECOR_KEY) || 'on'; } catch (e) { return 'on'; } };
const isXmas = (d = new Date()) => d.getMonth() === 11 || (d.getMonth() === 0 && d.getDate() <= 6);
const f1 = n => +n.toFixed(1);

// a classic black-and-white ball: centre pentagon, five outer pentagons cut by the rim, seams between
function ballSVG(xmas) {
  const C = 100, R = 92, pt = (r, deg, cx = C, cy = C) => [f1(cx + r * Math.cos(deg * Math.PI / 180)), f1(cy + r * Math.sin(deg * Math.PI / 180))];
  const poly = (cx, cy, r, rot) => 'M' + [0, 1, 2, 3, 4].map(k => pt(r, rot + 72 * k, cx, cy).join(',')).join('L') + 'Z';
  let pent = poly(C, C, 27, -90), seams = '';
  for (let k = 0; k < 5; k++) {
    const a = -90 + 72 * k, [ox, oy] = pt(76, a);
    pent += poly(ox, oy, 27, a + 180);
    const [x1, y1] = pt(27, a), [x2, y2] = pt(49, a); seams += `M${x1},${y1}L${x2},${y2}`;
    const side = pt(27, a + 180 + 72, ox, oy), [ex, ey] = pt(R, a + 36); seams += `M${side.join(',')}L${ex},${ey}`;
  }
  const hat = xmas ? `<g class="hat" transform="rotate(-24 70 20)">
      <path d="M22 28 C40 -6 70 -36 112 -40 C134 -42 150 -30 156 -12 C140 -24 122 -22 110 -10 C100 2 98 16 100 28 Z" fill="url(#hatRed)"/>
      <path d="M58 -14 C78 -30 98 -36 116 -36" fill="none" stroke="#fff" stroke-opacity=".18" stroke-width="5" stroke-linecap="round"/>
      <rect x="10" y="18" width="104" height="24" rx="12" fill="url(#fur)"/>
      <circle cx="157" cy="-8" r="14" fill="url(#fur)"/></g>` : '';
  return `<svg viewBox="-20 -60 240 260" class="d-ball-svg"><defs>
      <radialGradient id="ballShade" cx="36%" cy="30%" r="75%"><stop offset="0" stop-color="#fff" stop-opacity=".0"/><stop offset=".62" stop-color="#0b1020" stop-opacity=".12"/><stop offset="1" stop-color="#0b1020" stop-opacity=".55"/></radialGradient>
      <radialGradient id="ballHi" cx="34%" cy="26%" r="30%"><stop offset="0" stop-color="#fff" stop-opacity=".9"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></radialGradient>
      <linearGradient id="hatRed" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#f0464a"/><stop offset="1" stop-color="#9c1622"/></linearGradient>
      <radialGradient id="fur" cx="40%" cy="35%" r="70%"><stop offset="0" stop-color="#ffffff"/><stop offset="1" stop-color="#d9e1ec"/></radialGradient>
      <clipPath id="ballClip"><circle cx="${C}" cy="${C}" r="${R}"/></clipPath></defs>
    <ellipse cx="${C + 8}" cy="${C + R + 10}" rx="${R * 0.8}" ry="10" fill="#000" opacity=".28"/>
    <circle cx="${C}" cy="${C}" r="${R}" fill="#f3f5f8"/>
    <g clip-path="url(#ballClip)"><path d="${pent}" fill="#1a1d26"/><path d="${seams}" stroke="#8d95a5" stroke-width="2.2" fill="none" stroke-linecap="round"/>
      <circle cx="${C}" cy="${C}" r="${R}" fill="url(#ballShade)"/><circle cx="${C}" cy="${C}" r="${R}" fill="url(#ballHi)"/></g>
    <circle cx="${C}" cy="${C}" r="${R}" fill="none" stroke="#0b1020" stroke-opacity=".35" stroke-width="2"/>${hat}</svg>`;
}

// a goal in three-quarter view: thick front frame, net receding to a smaller back frame; at Christmas, lights and snow on the bar
function goalSVG(xmas) {
  const F = { l: 40, r: 380, t: 70, b: 250 }, B = { l: 92, r: 328, t: 40, b: 206 };
  const quad = (...p) => 'M' + p.map(q => q.join(',')).join('L') + 'Z';
  const nets = [quad([B.l, B.t], [B.r, B.t], [B.r, B.b], [B.l, B.b]), quad([F.l, F.t], [B.l, B.t], [B.l, B.b], [F.l, F.b]), quad([F.r, F.t], [B.r, B.t], [B.r, B.b], [F.r, F.b]), quad([F.l, F.t], [F.r, F.t], [B.r, B.t], [B.l, B.t])];
  let lights = '', snow = '';
  if (xmas) {
    const P0 = [F.l + 4, F.t + 6], P1 = [(F.l + F.r) / 2, F.t + 46], P2 = [F.r - 4, F.t + 6], at = t => [0, 1].map(i => (1 - t) ** 2 * P0[i] + 2 * (1 - t) * t * P1[i] + t * t * P2[i]);
    const cols = ['#ff4d5e', '#ffd24d', '#3ddc84', '#5aa9ff'];
    lights = `<path d="M${P0} Q${P1} ${P2}" fill="none" stroke="#2a3b2c" stroke-width="1.6"/>` + Array.from({ length: 15 }, (_, i) => { const [x, y] = at((i + 0.5) / 15), c = cols[i % 4];
      return `<g class="bulb" style="--i:${i}"><circle cx="${f1(x)}" cy="${f1(y + 7)}" r="9" fill="${c}" class="glow" filter="url(#soft)"/><rect x="${f1(x - 2)}" y="${f1(y)}" width="4" height="3.5" rx="1" fill="#33403a"/><ellipse cx="${f1(x)}" cy="${f1(y + 7.5)}" rx="3.4" ry="5" fill="${c}"/><ellipse cx="${f1(x - 1)}" cy="${f1(y + 6)}" rx="1" ry="1.6" fill="#fff" opacity=".7"/></g>`; }).join('');
    let d = `M${F.l - 9},${F.t - 2}`, x = F.l - 9, k = 0;
    while (x < F.r + 9) { const w = 26 + (k * 37 % 18), nx = Math.min(F.r + 9, x + w); d += ` Q${f1((x + nx) / 2)},${f1(F.t - 20 - (k * 53 % 9))} ${f1(nx)},${F.t - 6}`; x = nx; k++; }
    snow = `<path d="${d} L${F.r + 9},${F.t - 2} Q${F.r + 9},${F.t + 4} ${F.r + 2},${F.t + 4} L${F.l - 2},${F.t + 4} Q${F.l - 9},${F.t + 4} ${F.l - 9},${F.t - 2}Z" fill="url(#snowG)" stroke="#b9c9e2" stroke-width="1.2"/>`
      + `<path d="M${F.l - 7},${F.b - 2} q10,-12 26,-4 q12,-6 22,6 Z M${F.r + 7},${F.b - 2} q-10,-12 -26,-4 q-12,-6 -22,6 Z" fill="#f4f8ff" opacity=".9"/>`;
  }
  return `<svg viewBox="0 0 420 280" class="d-goal-svg"><defs>
      <pattern id="net" width="11" height="11" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><path d="M0 0H11M0 0V11" stroke="var(--decor-line)" stroke-width=".9"/></pattern>
      <linearGradient id="post" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#cfd6e2"/><stop offset=".45" stop-color="#ffffff"/><stop offset="1" stop-color="#aeb7c6"/></linearGradient>
      <linearGradient id="bar" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ffffff"/><stop offset="1" stop-color="#b8c1cf"/></linearGradient>
      <linearGradient id="snowG" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ffffff"/><stop offset="1" stop-color="#dfe8f6"/></linearGradient>
      <filter id="soft" x="-1" y="-1" width="3" height="3"><feGaussianBlur stdDeviation="3"/></filter></defs>
    <ellipse cx="210" cy="${F.b + 8}" rx="200" ry="12" fill="#000" opacity=".22"/>
    ${nets.map(p => `<path d="${p}" fill="url(#net)" opacity=".55"/>`).join('')}
    <path d="M${B.l},${B.b}V${B.t}H${B.r}V${B.b} M${F.l},${F.b}L${B.l},${B.b}H${B.r}L${F.r},${F.b}" fill="none" stroke="var(--decor-line)" stroke-width="2" opacity=".7"/>
    <rect x="${F.l - 7}" y="${F.t - 1}" width="14" height="${F.b - F.t + 1}" rx="5" fill="url(#post)"/><rect x="${F.r - 7}" y="${F.t - 1}" width="14" height="${F.b - F.t + 1}" rx="5" fill="url(#post)"/>
    <rect x="${F.l - 7}" y="${F.t - 7}" width="${F.r - F.l + 14}" height="14" rx="6" fill="url(#bar)"/>${snow}${lights}</svg>`;
}

// corner flag: candy-cane pole at Christmas
function flagSVG(xmas) {
  return `<svg viewBox="0 0 130 300" class="d-flag-svg"><defs>
      <pattern id="cane" width="14" height="14" patternUnits="userSpaceOnUse" patternTransform="rotate(-35)"><rect width="14" height="14" fill="#f6f7fb"/><rect width="7" height="14" fill="#e23345"/></pattern>
      <linearGradient id="flagC" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="${xmas ? '#2fbf71' : '#ffd24d'}"/><stop offset="1" stop-color="${xmas ? '#14784a' : '#e0a400'}"/></linearGradient></defs>
    <ellipse cx="24" cy="290" rx="26" ry="6" fill="#000" opacity=".25"/>
    <rect x="18" y="36" width="10" height="254" rx="5" fill="${xmas ? 'url(#cane)' : '#f3f5f8'}"/><circle cx="23" cy="34" r="7" fill="${xmas ? '#ffd24d' : '#f3f5f8'}"/>
    <g class="flag"><path d="M28 42 C52 34 78 54 112 46 C100 66 104 84 110 100 C80 106 56 88 28 100 Z" fill="url(#flagC)"/>
      ${xmas ? '<path d="M66 60 l4.4 9 9.9 1.4 -7.2 7 1.7 9.8 -8.8 -4.6 -8.8 4.6 1.7 -9.8 -7.2 -7 9.9 -1.4z" fill="#fff6d0"/>' : ''}</g></svg>`;
}

// a holly sprig: two spiky leaves and three berries
function hollySVG() {
  const leaf = (L, W, n) => { let d = 'M0,0'; for (const s of [1, -1]) for (let i = 1; i <= n; i++) { const t0 = (s > 0 ? i - 1 : n - i + 1) / n, t1 = (s > 0 ? i : n - i) / n, tm = (t0 + t1) / 2, y = t => -s * W * Math.sin(Math.PI * t);
      d += ` Q${f1(L * tm)},${f1(y(tm) * 0.55)} ${f1(L * t1)},${f1(y(t1) * (i === n ? 0 : 1.25))}`; } return d + 'Z'; };
  const lf = leaf(120, 30, 5);
  return `<svg viewBox="-20 -80 260 170" class="d-holly-svg"><defs><linearGradient id="leafG" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#3aa860"/><stop offset="1" stop-color="#145c33"/></linearGradient>
      <radialGradient id="berry" cx="35%" cy="30%" r="70%"><stop offset="0" stop-color="#ff7b7b"/><stop offset=".5" stop-color="#e01d34"/><stop offset="1" stop-color="#7a0c18"/></radialGradient></defs>
    <g transform="translate(110 10) rotate(-160)"><path d="${lf}" fill="url(#leafG)"/><path d="M4,0 L112,0" stroke="#9be0ae" stroke-opacity=".5" stroke-width="2"/></g>
    <g transform="translate(108 6) rotate(-25)"><path d="${lf}" fill="url(#leafG)"/><path d="M4,0 L112,0" stroke="#9be0ae" stroke-opacity=".5" stroke-width="2"/></g>
    <circle cx="104" cy="12" r="13" fill="url(#berry)"/><circle cx="124" cy="20" r="12" fill="url(#berry)"/><circle cx="110" cy="34" r="12" fill="url(#berry)"/></svg>`;
}

// pitch markings, laid flat in perspective behind everything
function pitchSVG() {
  const s = 'fill="none" stroke="currentColor" stroke-width="3"';
  return `<svg viewBox="0 0 1050 680" class="d-pitch-svg" preserveAspectRatio="xMidYMid meet"><g ${s}>
    <rect x="5" y="5" width="1040" height="670"/><line x1="525" y1="5" x2="525" y2="675"/><circle cx="525" cy="340" r="91.5"/>
    <rect x="5" y="138.5" width="165" height="403"/><rect x="5" y="248.5" width="55" height="183"/><path d="M170,267 A91.5,91.5 0 0 1 170,413"/>
    <rect x="880" y="138.5" width="165" height="403"/><rect x="990" y="248.5" width="55" height="183"/><path d="M880,267 A91.5,91.5 0 0 0 880,413"/>
    <path d="M5,15 A10,10 0 0 0 15,5 M1035,5 A10,10 0 0 0 1045,15 M5,665 A10,10 0 0 1 15,675 M1045,665 A10,10 0 0 1 1035,675"/></g>
    <g fill="currentColor"><circle cx="525" cy="340" r="5"/><circle cx="115" cy="340" r="4"/><circle cx="935" cy="340" r="4"/></g></svg>`;
}

function footballDecor(xmas) {
  return `<div class="d-glow"></div><div class="d-pitch">${pitchSVG()}</div>
    <div class="d-item d-goal">${goalSVG(xmas)}</div><div class="d-item d-flag">${flagSVG(xmas)}</div>
    <div class="d-item d-ball">${ballSVG(xmas)}</div>${xmas ? `<div class="d-item d-holly">${hollySVG()}</div>` : ''}`;
}
const THEMES = { epl: footballDecor };

/* ---- falling snow: a light canvas behind the cards; pauses when the tab is hidden ---- */
const SNOW = { cv: null, ctx: null, flakes: [], raf: 0, last: 0, sprite: null, w: 0, h: 0 };
function snowSprite(light) {
  const c = document.createElement('canvas'), s = 32; c.width = c.height = s; const g = c.getContext('2d');
  const gr = g.createRadialGradient(s / 2, s / 2, 0, s / 2, s / 2, s / 2), col = light ? '120,140,165' : '255,255,255';
  gr.addColorStop(0, `rgba(${col},1)`); gr.addColorStop(.45, `rgba(${col},.8)`); gr.addColorStop(1, `rgba(${col},0)`);
  g.fillStyle = gr; g.fillRect(0, 0, s, s); return c;
}
function snowSize() {
  const cv = SNOW.cv, dpr = Math.min(2, devicePixelRatio || 1); SNOW.w = innerWidth; SNOW.h = innerHeight;
  cv.width = SNOW.w * dpr; cv.height = SNOW.h * dpr; SNOW.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  const want = Math.min(90, Math.round(SNOW.w * SNOW.h / 22000));
  while (SNOW.flakes.length < want) SNOW.flakes.push(newFlake(true)); SNOW.flakes.length = want;
}
function newFlake(anywhere) { const r = 0.8 + Math.random() ** 2 * 2.8; return { x: Math.random() * SNOW.w, y: anywhere ? Math.random() * SNOW.h : -10, r, v: 18 + r * 14 + Math.random() * 10, a: 0.35 + Math.random() * 0.5, ph: Math.random() * 6.28, sw: 10 + Math.random() * 22 }; }
function snowFrame(now) {
  const dt = Math.min(0.05, (now - (SNOW.last || now)) / 1000); SNOW.last = now;
  const g = SNOW.ctx; g.clearRect(0, 0, SNOW.w, SNOW.h);
  for (const f of SNOW.flakes) {
    f.y += f.v * dt; f.ph += dt * 0.9; if (f.y > SNOW.h + 10) Object.assign(f, newFlake(false));
    const x = f.x + Math.sin(f.ph) * f.sw * 0.4, d = f.r * 4.2; g.globalAlpha = f.a; g.drawImage(SNOW.sprite, x - d / 2, f.y - d / 2, d, d);
  }
  SNOW.raf = requestAnimationFrame(snowFrame);
}
function snowStart(el, still) {
  snowStop(); const cv = document.createElement('canvas'); cv.className = 'd-snow'; el.appendChild(cv);
  SNOW.cv = cv; SNOW.ctx = cv.getContext('2d'); SNOW.flakes = []; SNOW.sprite = snowSprite(document.documentElement.dataset.theme === 'light'); snowSize();
  if (still || reduceMotion()) { SNOW.flakes.length = Math.round(SNOW.flakes.length / 2); SNOW.last = 0; snowFrame(0); cancelAnimationFrame(SNOW.raf); SNOW.raf = 0; return; }
  SNOW.last = 0; SNOW.raf = requestAnimationFrame(snowFrame);
}
function snowStop() { cancelAnimationFrame(SNOW.raf); SNOW.raf = 0; SNOW.cv?.remove(); SNOW.cv = null; }
addEventListener('resize', () => { if (SNOW.cv) snowSize(); });
document.addEventListener('visibilitychange', () => { if (!SNOW.cv || decorMode() !== 'on' || reduceMotion()) return; if (document.hidden) cancelAnimationFrame(SNOW.raf); else { SNOW.last = 0; SNOW.raf = requestAnimationFrame(snowFrame); } });

let decorKey = '';
function applyTheme(force = false) {
  const sport = S.game?.sport || 'epl', mode = decorMode(), xmas = isXmas(), light = document.documentElement.dataset.theme === 'light';
  document.documentElement.dataset.sport = sectionOf(sport);
  const key = `${sport}|${mode}|${xmas}|${light}`; if (key === decorKey && !force) return; decorKey = key;
  let el = $('decor'); if (!el) { el = document.createElement('div'); el.id = 'decor'; el.setAttribute('aria-hidden', 'true'); document.body.prepend(el); }
  snowStop(); el.className = mode === 'still' ? 'still' : ''; if (typeof decorChrome === 'function') decorChrome(mode, xmas);
  if (mode === 'off') { el.innerHTML = ''; return; }
  el.innerHTML = (THEMES[sectionOf(sport)] || (() => ''))(xmas); if (typeof moBg === 'function') moBg();
  if (xmas) snowStart(el, mode === 'still');
}
// the light/dark switch changes snow and line colours
new MutationObserver(() => applyTheme()).observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });
BOOT.push(() => applyTheme());
;
/* js/app/decor-us.js */
/* ---------- hockey and baseball decorations (same slots as football: floor, corner piece, side piece, ball, holly) ---------- */
const XC = ['#ff4d5e', '#ffd24d', '#3ddc84', '#5aa9ff'];
// a Santa hat sized for a 200-wide object, placed by the caller's transform
const santaHat = tf => `<g transform="${tf}">
    <path d="M22 28 C40 -6 70 -36 112 -40 C134 -42 150 -30 156 -12 C140 -24 122 -22 110 -10 C100 2 98 16 100 28 Z" fill="url(#hatRed2)"/>
    <path d="M58 -14 C78 -30 98 -36 116 -36" fill="none" stroke="#fff" stroke-opacity=".18" stroke-width="5" stroke-linecap="round"/>
    <rect x="10" y="18" width="104" height="24" rx="12" fill="url(#fur2)"/><circle cx="157" cy="-8" r="14" fill="url(#fur2)"/></g>`;
const hatDefs = `<linearGradient id="hatRed2" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#f0464a"/><stop offset="1" stop-color="#9c1622"/></linearGradient>
    <radialGradient id="fur2" cx="40%" cy="35%" r="70%"><stop offset="0" stop-color="#fff"/><stop offset="1" stop-color="#d9e1ec"/></radialGradient>
    <filter id="soft2" x="-1" y="-1" width="3" height="3"><feGaussianBlur stdDeviation="3"/></filter>`;
// a string of lights hanging between two points
function garland(P0, P1, P2, n) {
  const at = t => [0, 1].map(i => (1 - t) ** 2 * P0[i] + 2 * (1 - t) * t * P1[i] + t * t * P2[i]);
  return `<path d="M${P0} Q${P1} ${P2}" fill="none" stroke="#2a3b2c" stroke-width="1.6"/>` + Array.from({ length: n }, (_, i) => { const [x, y] = at((i + 0.5) / n), c = XC[i % 4];
    return `<g class="bulb" style="--i:${i}"><circle cx="${f1(x)}" cy="${f1(y + 7)}" r="9" fill="${c}" class="glow" filter="url(#soft2)"/><rect x="${f1(x - 2)}" y="${f1(y)}" width="4" height="3.5" rx="1" fill="#33403a"/><ellipse cx="${f1(x)}" cy="${f1(y + 7.5)}" rx="3.4" ry="5" fill="${c}"/><ellipse cx="${f1(x - 1)}" cy="${f1(y + 6)}" rx="1" ry="1.6" fill="#fff" opacity=".7"/></g>`; }).join('');
}
// a soft snow ridge along a top edge from x0 to x1 at height y
function snowRidge(x0, x1, y) {
  let d = `M${x0},${y + 4}`, x = x0, k = 0;
  while (x < x1) { const w = 22 + (k * 37 % 16), nx = Math.min(x1, x + w); d += ` Q${f1((x + nx) / 2)},${f1(y - 16 - (k * 53 % 8))} ${f1(nx)},${y - 2}`; x = nx; k++; }
  return `<path d="${d} L${x1},${y + 8} L${x0},${y + 8}Z" fill="#f6f9ff" stroke="#b9c9e2" stroke-width="1.2"/>`;
}

/* hockey */
function rinkSVG() {
  const s = 'fill="none" stroke="currentColor" stroke-width="4"', fo = (x, y) => `<circle cx="${x}" cy="${y}" r="75" ${s}/><circle cx="${x}" cy="${y}" r="7" fill="currentColor"/>`;
  return `<svg viewBox="0 0 2000 850" preserveAspectRatio="xMidYMid meet"><rect x="5" y="5" width="1990" height="840" rx="280" ${s}/>
    <line x1="1000" y1="5" x2="1000" y2="845" stroke="#ff5a6a" stroke-width="10" stroke-dasharray="26 14"/>
    <line x1="750" y1="5" x2="750" y2="845" stroke="#5aa9ff" stroke-width="12"/><line x1="1250" y1="5" x2="1250" y2="845" stroke="#5aa9ff" stroke-width="12"/>
    <line x1="110" y1="40" x2="110" y2="810" stroke="#ff5a6a" stroke-width="4"/><line x1="1890" y1="40" x2="1890" y2="810" stroke="#ff5a6a" stroke-width="4"/>
    <circle cx="1000" cy="425" r="75" stroke="#5aa9ff" stroke-width="4" fill="none"/>${fo(310, 205)}${fo(310, 645)}${fo(1690, 205)}${fo(1690, 645)}
    <path d="M110,365 A60,60 0 0 1 110,485 Z M1890,365 A60,60 0 0 0 1890,485 Z" fill="#5aa9ff" fill-opacity=".35"/></svg>`;
}
function hockeyNetSVG(xmas) {
  const F = { l: 40, r: 380, t: 60, b: 250 }, B = { l: 96, r: 324, t: 96, b: 214 };
  const quad = (...p) => 'M' + p.map(q => q.join(',')).join('L') + 'Z';
  const nets = [quad([B.l, B.t], [B.r, B.t], [B.r, B.b], [B.l, B.b]), quad([F.l, F.t], [B.l, B.t], [B.l, B.b], [F.l, F.b]), quad([F.r, F.t], [B.r, B.t], [B.r, B.b], [F.r, F.b]), quad([F.l, F.t], [F.r, F.t], [B.r, B.t], [B.l, B.t])];
  return `<svg viewBox="0 0 420 290"><defs>${hatDefs}
      <pattern id="hnet" width="10" height="10" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><path d="M0 0H10M0 0V10" stroke="var(--decor-line)" stroke-width=".9"/></pattern>
      <linearGradient id="redPost" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#b3162a"/><stop offset=".45" stop-color="#ff4a5c"/><stop offset="1" stop-color="#8c0f1f"/></linearGradient>
      <linearGradient id="redBar" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ff5a6a"/><stop offset="1" stop-color="#9c1424"/></linearGradient></defs>
    <ellipse cx="210" cy="${F.b + 10}" rx="205" ry="14" fill="#9fd4ff" opacity=".18"/>
    ${nets.map(p => `<path d="${p}" fill="url(#hnet)" opacity=".6"/>`).join('')}
    <path d="M${F.l},${F.b}L${B.l},${B.b}H${B.r}L${F.r},${F.b}Z" fill="#ffffff" opacity=".12" stroke="#fff" stroke-opacity=".5" stroke-width="3"/>
    <rect x="${F.l - 7}" y="${F.t}" width="14" height="${F.b - F.t}" rx="6" fill="url(#redPost)"/><rect x="${F.r - 7}" y="${F.t}" width="14" height="${F.b - F.t}" rx="6" fill="url(#redPost)"/>
    <rect x="${F.l - 7}" y="${F.t - 7}" width="${F.r - F.l + 14}" height="14" rx="6" fill="url(#redBar)"/>
    ${xmas ? snowRidge(F.l - 10, F.r + 10, F.t - 4) + garland([F.l + 4, F.t + 6], [(F.l + F.r) / 2, F.t + 50], [F.r - 4, F.t + 6], 15) : ''}</svg>`;
}
function sticksSVG(xmas) {
  const tape = xmas ? 'url(#cane)' : '#f2f4f8';
  const stick = (flip) => `<g transform="${flip ? 'translate(220 0) scale(-1 1)' : ''}">
      <path d="M40,10 L170,330 Q176,346 196,346 L250,346 Q262,346 262,334 L262,326 Q262,316 250,316 L196,316 Q190,316 186,306 L58,4 Z" fill="url(#shaft)" stroke="#0b1020" stroke-opacity=".35" stroke-width="2"/>
      <path d="M40,10 L58,4 L72,38 L54,44 Z" fill="${tape}"/><path d="M200,316 L252,316 Q262,316 262,326 L262,334 Q262,346 250,346 L200,346 Z" fill="${tape}" opacity=".95"/></g>`;
  return `<svg viewBox="-20 -10 300 380"><defs><linearGradient id="shaft" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#2b3445"/><stop offset=".5" stop-color="#5b6a85"/><stop offset="1" stop-color="#1f2633"/></linearGradient>
      <pattern id="cane" width="14" height="14" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><rect width="14" height="14" fill="#fff"/><rect width="7" height="14" fill="#e0233a"/></pattern></defs>
    ${stick(false)}${stick(true)}${xmas ? `<circle cx="110" cy="158" r="16" fill="#e0233a"/><path d="M110,158 l-34,-18 q-8,18 6,26 Z M110,158 l34,-18 q8,18 -6,26 Z" fill="#c4182c"/>` : ''}</svg>`;
}
function puckSVG(xmas) {
  return `<svg viewBox="-20 -60 240 240"><defs>${hatDefs}<linearGradient id="puckSide" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#0d0f14"/><stop offset=".45" stop-color="#3a4150"/><stop offset="1" stop-color="#0d0f14"/></linearGradient>
      <radialGradient id="puckTop" cx="40%" cy="35%" r="70%"><stop offset="0" stop-color="#4a5263"/><stop offset="1" stop-color="#14171e"/></radialGradient></defs>
    <ellipse cx="104" cy="150" rx="92" ry="18" fill="#9fd4ff" opacity=".22"/>
    <path d="M10,90 L10,122 A90,30 0 0 0 190,122 L190,90 Z" fill="url(#puckSide)"/>
    <path d="M10,104 A90,30 0 0 0 190,104" fill="none" stroke="#767f92" stroke-width="1.5" stroke-dasharray="3 4" opacity=".7"/>
    <ellipse cx="100" cy="90" rx="90" ry="30" fill="url(#puckTop)"/><ellipse cx="80" cy="82" rx="38" ry="9" fill="#fff" opacity=".1"/>
    ${xmas ? santaHat('translate(30 18) scale(.72) rotate(-14 70 20)') : ''}</svg>`;
}
function hockeyDecor(xmas) {
  return `<div class="d-glow"></div><div class="d-pitch">${rinkSVG()}</div>
    <div class="d-item d-goal">${hockeyNetSVG(xmas)}</div><div class="d-item d-flag d-sticks">${sticksSVG(xmas)}</div>
    <div class="d-item d-ball">${puckSVG(xmas)}</div>${xmas ? `<div class="d-item d-holly">${hollySVG()}</div>` : ''}`;
}

/* baseball */
function diamondSVG() {
  const s = 'fill="none" stroke="currentColor" stroke-width="4"';
  return `<svg viewBox="0 0 1400 1000" preserveAspectRatio="xMidYMid meet">
    <path d="M700,960 L120,380 A820,820 0 0 1 1280,380 Z" ${s}/><path d="M700,960 L420,680 L700,400 L980,680 Z" ${s}/>
    <path d="M520,780 A260,260 0 0 1 520,580 M880,780 A260,260 0 0 0 880,580" ${s} opacity=".6"/><path d="M370,630 Q700,250 1030,630" ${s} opacity=".55"/>
    <circle cx="700" cy="690" r="34" ${s}/><g fill="currentColor"><rect x="686" y="388" width="28" height="28" transform="rotate(45 700 402)"/><rect x="406" y="666" width="28" height="28" transform="rotate(45 420 680)"/>
    <rect x="966" y="666" width="28" height="28" transform="rotate(45 980 680)"/><path d="M684,944 H716 V958 L700,972 L684,958 Z"/></g></svg>`;
}
function plateSVG(xmas) {
  return `<svg viewBox="0 0 420 260"><defs>${hatDefs}<radialGradient id="dirt" cx="50%" cy="50%" r="60%"><stop offset="0" stop-color="#c2875a"/><stop offset="1" stop-color="#7a4b2c" stop-opacity="0"/></radialGradient></defs>
    <ellipse cx="210" cy="150" rx="200" ry="90" fill="url(#dirt)" opacity=".75"/>
    <g fill="none" stroke="#fff" stroke-width="4" opacity=".8"><path d="M60,104 L150,104 L138,196 L36,196 Z"/><path d="M270,104 L360,104 L384,196 L282,196 Z"/></g>
    <path d="M178,122 H242 V146 L210,170 L178,146 Z" fill="#f4f6fa" stroke="#b6bfcc" stroke-width="2"/>
    ${xmas ? snowRidge(178, 242, 124) + garland([40, 86], [210, 120], [380, 86], 13) : ''}</svg>`;
}
function batSVG(xmas) {
  return `<svg viewBox="0 0 120 420"><defs><linearGradient id="wood" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#8a5a2b"/><stop offset=".4" stop-color="#e2b071"/><stop offset=".7" stop-color="#c48a4c"/><stop offset="1" stop-color="#7a4b22"/></linearGradient>
      <pattern id="cane2" width="12" height="12" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><rect width="12" height="12" fill="#fff"/><rect width="6" height="12" fill="#e0233a"/></pattern></defs>
    <path d="M46,12 Q60,2 74,12 Q80,120 72,250 L66,372 L54,372 L48,250 Q40,120 46,12 Z" fill="url(#wood)" stroke="#3a2412" stroke-opacity=".4" stroke-width="2"/>
    <rect x="53" y="300" width="14" height="72" fill="${xmas ? 'url(#cane2)' : '#20242c'}" opacity=".95"/><ellipse cx="60" cy="380" rx="16" ry="8" fill="#5a3a1c"/>
    <path d="M56,30 Q58,120 56,220" stroke="#fff" stroke-opacity=".25" stroke-width="4" fill="none" stroke-linecap="round"/>
    ${xmas ? `<circle cx="60" cy="292" r="10" fill="#e0233a"/><path d="M60,292 l-26,-12 q-6,14 4,20 Z M60,292 l26,-12 q6,14 -4,20 Z" fill="#c4182c"/>` : ''}</svg>`;
}
function baseballSVG(xmas) {
  const C = 100, R = 90;
  // stitches: small chevrons along each seam curve
  const st = sgn => { const P = [[C - 62 * sgn, C - 74], [C - 18 * sgn, C], [C - 62 * sgn, C + 74]]; let d = '';
    for (let i = 1; i < 14; i++) { const t = i / 14, q = k => (1 - t) ** 2 * P[0][k] + 2 * (1 - t) * t * P[1][k] + t * t * P[2][k], dq = k => 2 * (1 - t) * (P[1][k] - P[0][k]) + 2 * t * (P[2][k] - P[1][k]);
      const x = q(0), y = q(1), L = Math.hypot(dq(0), dq(1)), tx = dq(0) / L, ty = dq(1) / L, nx = -ty, ny = tx;
      for (const s2 of [1, -1]) d += `M${f1(x + nx * 9 * s2 - tx * 4)},${f1(y + ny * 9 * s2 - ty * 4)}L${f1(x + nx * 2 * s2 + tx * 2)},${f1(y + ny * 2 * s2 + ty * 2)}`; }
    return d; };
  return `<svg viewBox="-20 -60 240 270"><defs>${hatDefs}
      <radialGradient id="bbShade" cx="36%" cy="30%" r="75%"><stop offset="0" stop-color="#fff" stop-opacity="0"/><stop offset=".62" stop-color="#2a1f14" stop-opacity=".1"/><stop offset="1" stop-color="#2a1f14" stop-opacity=".5"/></radialGradient>
      <clipPath id="bbClip"><circle cx="${C}" cy="${C}" r="${R}"/></clipPath></defs>
    <ellipse cx="${C + 8}" cy="${C + R + 10}" rx="${R * 0.8}" ry="10" fill="#000" opacity=".28"/>
    <circle cx="${C}" cy="${C}" r="${R}" fill="#fbf7ef"/>
    <g clip-path="url(#bbClip)"><path d="M${C - 62},${C - 74} Q${C - 18},${C} ${C - 62},${C + 74} M${C + 62},${C - 74} Q${C + 18},${C} ${C + 62},${C + 74}" fill="none" stroke="#d8cdbb" stroke-width="3"/>
      <path d="${st(-1)}${st(1)}" stroke="#d3283a" stroke-width="3" stroke-linecap="round" fill="none"/><circle cx="${C}" cy="${C}" r="${R}" fill="url(#bbShade)"/></g>
    <circle cx="${C}" cy="${C}" r="${R}" fill="none" stroke="#2a1f14" stroke-opacity=".3" stroke-width="2"/>${xmas ? santaHat('rotate(-24 70 20)') : ''}</svg>`;
}
function baseballDecor(xmas) {
  return `<div class="d-glow"></div><div class="d-pitch d-diamond">${diamondSVG()}</div>
    <div class="d-item d-goal d-plate">${plateSVG(xmas)}</div><div class="d-item d-flag d-bat">${batSVG(xmas)}</div>
    <div class="d-item d-ball">${baseballSVG(xmas)}</div>${xmas ? `<div class="d-item d-holly">${hollySVG()}</div>` : ''}`;
}
THEMES.nhl = hockeyDecor; THEMES.mlb = baseballDecor;
;
/* js/app/decor-hd.js */
/* ---------- high-detail decorations: holly, hockey net, sticks, puck (they replace the simpler drawings in
   theme.js / decor-us.js), plus the sidebar and top-bar pieces. Drawing only, never takes clicks. ---------- */
const HD_COL = [['r', '#ff3347', '#ff8a96', '#b3001b'], ['g', '#ffc22e', '#ffe7a0', '#c98a00'], ['e', '#25cf73', '#9af2c2', '#0b8a46'], ['b', '#3f9cff', '#a9d3ff', '#0f5fc4']];
const hd1 = n => +n.toFixed(1);

// shared defs: glass bulbs, glows, socket, berries, leaves, snow, fur and velvet textures
function hdDefs() {
  return `<defs>
    ${HD_COL.map(([k, c, hi, lo]) => `<linearGradient id="hdB${k}" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="${hi}"/><stop offset=".45" stop-color="${c}"/><stop offset="1" stop-color="${lo}"/></linearGradient>
      <radialGradient id="hdG${k}"><stop offset="0" stop-color="${c}" stop-opacity=".75"/><stop offset=".35" stop-color="${c}" stop-opacity=".28"/><stop offset="1" stop-color="${c}" stop-opacity="0"/></radialGradient>`).join('')}
    <linearGradient id="hdSock" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#3a3f36"/><stop offset=".5" stop-color="#9aa38e"/><stop offset="1" stop-color="#2b2f27"/></linearGradient>
    <radialGradient id="hdBerry" cx="34%" cy="30%" r="72%"><stop offset="0" stop-color="#ffb3b3"/><stop offset=".18" stop-color="#ff4a55"/><stop offset=".62" stop-color="#c3001b"/><stop offset="1" stop-color="#5c000c"/></radialGradient>
    <linearGradient id="hdLeafA" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#3fae5f"/><stop offset=".55" stop-color="#1d7a3d"/><stop offset="1" stop-color="#0c4a24"/></linearGradient>
    <linearGradient id="hdLeafB" x1="0" y1="1" x2="1" y2="0"><stop offset="0" stop-color="#2a8a4a"/><stop offset="1" stop-color="#0f5a2c"/></linearGradient>
    <linearGradient id="hdSnow" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ffffff"/><stop offset=".6" stop-color="#eef4ff"/><stop offset="1" stop-color="#b9cbe6"/></linearGradient>
    <radialGradient id="hdShadow"><stop offset="0" stop-color="#000" stop-opacity=".45"/><stop offset="1" stop-color="#000" stop-opacity="0"/></radialGradient>
    <linearGradient id="hdVelvet" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#ff4b52"/><stop offset=".5" stop-color="#d0101f"/><stop offset="1" stop-color="#6e0610"/></linearGradient>
    <radialGradient id="hdFur" cx="40%" cy="30%" r="75%"><stop offset="0" stop-color="#ffffff"/><stop offset=".7" stop-color="#eef2f8"/><stop offset="1" stop-color="#c4cedd"/></radialGradient>
    <filter id="hdFluff" x="-20%" y="-20%" width="140%" height="140%"><feTurbulence type="fractalNoise" baseFrequency=".9" numOctaves="2" seed="4"/><feDisplacementMap in="SourceGraphic" scale="5"/></filter>
    <filter id="hdGrain" x="0" y="0" width="100%" height="100%"><feTurbulence type="fractalNoise" baseFrequency="1.6" numOctaves="2" seed="7" result="n"/><feColorMatrix in="n" type="saturate" values="0"/><feComponentTransfer><feFuncA type="table" tableValues="0 .22"/></feComponentTransfer><feComposite in2="SourceGraphic" operator="in"/></filter>
    <radialGradient id="hdGlass" cx="32%" cy="28%" r="80%"><stop offset="0" stop-color="#fff" stop-opacity=".95"/><stop offset=".12" stop-color="#fff" stop-opacity=".25"/><stop offset=".5" stop-color="#fff" stop-opacity="0"/></radialGradient>
  </defs>`;
}

// one glass bulb hanging from (0,0); k = colour key, i = twinkle phase
function hdBulb(x, y, k, rot, i, s = 1) {
  return `<g class="hd-bulb" style="--i:${i}" transform="translate(${hd1(x)} ${hd1(y)}) rotate(${hd1(rot)}) scale(${s})">
    <circle class="hd-glow" cy="13" r="19" fill="url(#hdG${k})"/>
    <rect x="-3.4" y="-1" width="6.8" height="6.4" rx="1.4" fill="url(#hdSock)"/><path d="M-3.4 1.6H3.4M-3.4 3.6H3.4" stroke="#1d201a" stroke-opacity=".5" stroke-width=".6"/>
    <path d="M0 5C5.2 5 7.6 10.5 7.6 14.6C7.6 19.6 4 23 0 23C-4 23 -7.6 19.6 -7.6 14.6C-7.6 10.5 -5.2 5 0 5Z" fill="url(#hdB${k})"/>
    <path d="M0 5C5.2 5 7.6 10.5 7.6 14.6C7.6 19.6 4 23 0 23C-4 23 -7.6 19.6 -7.6 14.6C-7.6 10.5 -5.2 5 0 5Z" fill="url(#hdGlass)"/>
    <path d="M-3.8 9.5C-4.9 12.4 -4.8 15.6 -3.2 18.4" stroke="#fff" stroke-opacity=".75" stroke-width="1.3" fill="none" stroke-linecap="round"/></g>`;
}
// a wire hanging in swags through the given nail points, with bulbs every `gap` along it
function hdStrand(pts, sag, gap, s = 1, phase = 0) {
  let d = `M${pts[0]}`, bulbs = '', n = phase;
  for (let j = 1; j < pts.length; j++) {
    const [x0, y0] = pts[j - 1], [x1, y1] = pts[j], cx = (x0 + x1) / 2, cy = Math.max(y0, y1) + sag;
    d += ` Q${hd1(cx)},${hd1(cy)} ${x1},${y1}`;
    const L = Math.hypot(x1 - x0, y1 - y0), m = Math.max(1, Math.round(L / gap));
    for (let q = 0; q < m; q++) {
      const t = (q + 0.5) / m, x = (1 - t) ** 2 * x0 + 2 * (1 - t) * t * cx + t * t * x1, y = (1 - t) ** 2 * y0 + 2 * (1 - t) * t * cy + t * t * y1;
      const dx = 2 * (1 - t) * (cx - x0) + 2 * t * (x1 - cx), dy = 2 * (1 - t) * (cy - y0) + 2 * t * (y1 - cy), rot = Math.atan2(dy, dx) * 57.3 * 0.35 + (n % 2 ? 8 : -8);
      bulbs += hdBulb(x, y, HD_COL[n % 4][0], rot, n, s); n++;
    }
  }
  return `<path d="${d}" fill="none" stroke="#1f2a1f" stroke-width="${1.6 * s}" stroke-linecap="round"/><path d="${d}" fill="none" stroke="#6b7a5e" stroke-opacity=".5" stroke-width="${0.6 * s}" transform="translate(0 -.6)"/>${bulbs}`;
}
// a holly leaf along +x from (0,0), length L, half-width W, n spikes per side
function hdLeaf(L, W, n) {
  const w = t => W * Math.pow(Math.sin(Math.PI * Math.min(1, t)), 0.75);
  let d = 'M0,0';
  for (const s of [1, -1]) {
    const seq = s > 0 ? [...Array(n)].map((_, i) => (i + 1) / n) : [...Array(n)].map((_, i) => (n - 1 - i) / n);
    let prev = s > 0 ? 0 : 1;
    for (const t of seq) {
      const tm = (prev + t) / 2, tip = t === 1 || t === 0;
      d += ` Q${hd1(L * tm)},${hd1(-s * w(tm) * 0.62)} ${hd1(L * t)},${hd1(tip ? 0 : -s * w(t) * 1.18)}`;
      prev = t;
    }
  }
  return d + 'Z';
}
let hdLeafN = 0;
function hdHollyLeaf(tf, L = 130, W = 34, n = 5, fill = 'url(#hdLeafA)') {
  const lf = hdLeaf(L, W, n), cid = 'hdLc' + (++hdLeafN);
  const veins = [...Array(n - 1)].map((_, i) => { const t = (i + 1) / n, x = L * t; return `M${hd1(x - 8)},0 Q${hd1(x - 2)},${hd1(-W * .35)} ${hd1(x + 2)},${hd1(-W * .78)} M${hd1(x - 8)},0 Q${hd1(x - 2)},${hd1(W * .35)} ${hd1(x + 2)},${hd1(W * .78)}`; }).join(' ');
  return `<g transform="${tf}"><path d="${lf}" fill="${fill}" stroke="#08361a" stroke-width="1.1" stroke-linejoin="round"/>
    <clipPath id="${cid}"><rect x="-5" y="${-W * 2}" width="${L + 10}" height="${W * 2}"/></clipPath><path d="${lf}" clip-path="url(#${cid})" fill="#7fe0a0" fill-opacity=".14"/>
    <path d="${veins}" fill="none" stroke="#a9eec0" stroke-opacity=".28" stroke-width="1"/>
    <path d="M2,0 Q${L * .5},${-W * .06} ${L - 6},0" fill="none" stroke="#c9f5d6" stroke-opacity=".55" stroke-width="1.6" stroke-linecap="round"/>
    <path d="M${L * .18},${-W * .55} Q${L * .45},${-W * .8} ${L * .7},${-W * .5}" fill="none" stroke="#fff" stroke-opacity=".16" stroke-width="3" stroke-linecap="round"/></g>`;
}
function hdBerry(x, y, r) {
  return `<g transform="translate(${x} ${y})"><ellipse cx="2" cy="${r * .9}" rx="${r * .9}" ry="${r * .32}" fill="url(#hdShadow)"/><circle r="${r}" fill="url(#hdBerry)"/>
    <circle cx="${-r * .35}" cy="${-r * .38}" r="${r * .22}" fill="#fff" opacity=".85"/><circle cx="${r * .42}" cy="${r * .4}" r="${r * .12}" fill="#3a0006" opacity=".8"/></g>`;
}
// a pine sprig: stem with layered needles
function hdSprig(tf, L = 120) {
  let n = '';
  for (let x = 6; x < L; x += 5) { const k = 1 - x / L * .5, a = 16 * k, b = 10 * k;
    n += `M${x},0 l${hd1(a * .9)},${hd1(-b)} M${x},0 l${hd1(a * .9)},${hd1(b)} `; }
  return `<g transform="${tf}"><path d="${n}" stroke="#0f4f2b" stroke-width="2.2" stroke-linecap="round"/><path d="${n}" stroke="#2f9a5a" stroke-width="1.1" stroke-linecap="round" transform="translate(1 -1)"/><path d="M0,0 L${L},0" stroke="#4a3220" stroke-width="2.4" stroke-linecap="round"/></g>`;
}

/* ---- holly (all sports, December) ---- */
function hollySVG() {
  return `<svg viewBox="-10 -90 300 210" class="d-holly-svg">${hdDefs()}
    ${hdSprig('translate(150 18) rotate(-150)', 120)}${hdSprig('translate(150 22) rotate(-20)', 110)}
    ${hdHollyLeaf('translate(150 8) rotate(-158)')}${hdHollyLeaf('translate(150 4) rotate(-28)', 135, 34, 5, 'url(#hdLeafB)')}${hdHollyLeaf('translate(152 14) rotate(-95)', 100, 28, 4)}
    ${hdBerry(144, 10, 14)}${hdBerry(166, 20, 13)}${hdBerry(150, 34, 12.5)}</svg>`;
}

/* ---- hockey: puck with a Santa hat ---- */
function puckSVG(xmas) {
  const knurl = [...Array(60)].map((_, i) => { const x = 14 + i * 3; return `M${x},96V124`; }).join('');
  return `<svg viewBox="-30 -90 270 270">${hdDefs()}
    <defs><linearGradient id="hdPuckSide" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#050608"/><stop offset=".3" stop-color="#2b303a"/><stop offset=".42" stop-color="#5c6474"/><stop offset=".55" stop-color="#262a33"/><stop offset="1" stop-color="#050608"/></linearGradient>
      <radialGradient id="hdPuckTop" cx="38%" cy="32%" r="78%"><stop offset="0" stop-color="#4c5466"/><stop offset=".6" stop-color="#1e222b"/><stop offset="1" stop-color="#0b0d11"/></radialGradient>
      <clipPath id="hdPuckClip"><path d="M10,92 L10,122 A90,30 0 0 0 190,122 L190,92 Z"/></clipPath></defs>
    <ellipse cx="104" cy="150" rx="118" ry="26" fill="url(#hdShadow)"/>
    <ellipse cx="100" cy="148" rx="104" ry="14" fill="#bfe3ff" opacity=".12"/>
    <path d="M10,92 L10,122 A90,30 0 0 0 190,122 L190,92 Z" fill="url(#hdPuckSide)"/>
    <g clip-path="url(#hdPuckClip)"><path d="${knurl}" stroke="#000" stroke-opacity=".55" stroke-width="1.2"/><path d="${knurl}" stroke="#8a93a6" stroke-opacity=".16" stroke-width=".6" transform="translate(1.2 0)"/></g>
    <ellipse cx="100" cy="92" rx="90" ry="30" fill="url(#hdPuckTop)"/>
    <ellipse cx="100" cy="92" rx="58" ry="19" fill="none" stroke="#000" stroke-opacity=".5" stroke-width="2.4"/><ellipse cx="100" cy="91" rx="58" ry="19" fill="none" stroke="#8f99ad" stroke-opacity=".25" stroke-width="1.2"/>
    <path d="M14,96 A90,30 0 0 0 186,96" fill="none" stroke="#a7b1c4" stroke-opacity=".45" stroke-width="1.4"/>
    <ellipse cx="74" cy="80" rx="36" ry="8" fill="#fff" opacity=".09" transform="rotate(-6 74 80)"/>
    ${xmas ? `<g transform="translate(40 46) rotate(-10 70 20) scale(.78)">
      <path d="M18 30 C34 -10 66 -48 112 -52 C138 -54 156 -40 160 -18 C146 -30 126 -28 114 -14 C104 -2 102 14 104 30 Z" fill="url(#hdVelvet)"/>
      <path d="M104 30 C102 14 104 -2 114 -14 C126 -28 146 -30 160 -18 C150 -22 136 -18 128 -6 C120 6 118 18 120 30 Z" fill="#5a020b" opacity=".55"/>
      <path d="M44 -6 C64 -34 92 -46 118 -46" fill="none" stroke="#fff" stroke-opacity=".22" stroke-width="7" stroke-linecap="round"/>
      <path d="M18 30 C34 -10 66 -48 112 -52 C138 -54 156 -40 160 -18 C146 -30 126 -28 114 -14 C104 -2 102 14 104 30 Z" fill="#fff" filter="url(#hdGrain)" opacity=".5"/>
      <rect x="4" y="20" width="128" height="30" rx="15" fill="url(#hdFur)" filter="url(#hdFluff)"/>
      <path d="M14 26 Q68 18 124 26" stroke="#fff" stroke-width="3" stroke-opacity=".8" fill="none" stroke-linecap="round" filter="url(#hdFluff)"/>
      <circle cx="161" cy="-14" r="17" fill="url(#hdFur)" filter="url(#hdFluff)"/><circle cx="156" cy="-20" r="6" fill="#fff" opacity=".8"/></g>` : ''}</svg>`;
}

/* ---- hockey: two crossed sticks with taped blades and a ribbon ---- */
function sticksSVG(xmas) {
  const tapeLines = [...Array(9)].map((_, i) => `M${8 + i * 9},-14 l-4,30`).join('');
  const knob = [...Array(7)].map((_, i) => `M-8,${6 + i * 7} l16,-5`).join('');
  const stick = (tf, id) => `<g transform="${tf}">
      <rect x="-8" y="0" width="16" height="340" rx="5" fill="url(#hdShaft)"/>
      <rect x="-8" y="0" width="16" height="340" rx="5" fill="url(#hdWeave)" opacity=".35"/>
      <rect x="-3" y="4" width="3" height="330" rx="1.5" fill="#fff" opacity=".18"/>
      <rect x="-9" y="-2" width="18" height="52" rx="6" fill="${xmas ? 'url(#hdCane)' : '#f4f6fa'}"/><path d="${knob}" stroke="#000" stroke-opacity=".18" stroke-width="1"/>
      <path d="M-8,332 C-8,352 2,360 22,360 L96,356 C108,355 114,348 113,338 C112,330 104,327 96,328 L24,334 C14,335 8,330 8,320 Z" fill="#121418"/>
      <g transform="translate(14 346)"><path d="M0,-12 L84,-17 C94,-18 98,-12 98,-7 C98,0 92,6 84,6 L2,10 Z" fill="${xmas ? 'url(#hdCane)' : '#22262e'}"/><path d="${tapeLines}" stroke="#000" stroke-opacity=".28" stroke-width="1.2"/>
        <path d="M2,-10 L84,-15" stroke="#fff" stroke-opacity=".25" stroke-width="1.6"/></g></g>`;
  return `<svg viewBox="-40 -20 340 420">${hdDefs()}
    <defs><linearGradient id="hdShaft" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#262c38"/><stop offset=".35" stop-color="#6b7790"/><stop offset=".55" stop-color="#a9b6cc"/><stop offset=".7" stop-color="#58637a"/><stop offset="1" stop-color="#1c212b"/></linearGradient>
      <pattern id="hdWeave" width="6" height="6" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><rect width="3" height="3" fill="#fff" opacity=".25"/><rect x="3" y="3" width="3" height="3" fill="#fff" opacity=".25"/></pattern>
      <pattern id="hdCane" width="12" height="12" patternUnits="userSpaceOnUse" patternTransform="rotate(40)"><rect width="12" height="12" fill="#fbfbfd"/><rect width="5" height="12" fill="#e0182f"/><rect x="5" width="1.2" height="12" fill="#9e0d1f" opacity=".5"/></pattern></defs>
    <ellipse cx="130" cy="392" rx="150" ry="16" fill="url(#hdShadow)"/>
    ${stick('translate(70 0) rotate(-20)', 'a')}${stick('translate(190 0) scale(-1 1) rotate(-20)', 'b')}
    ${xmas ? `<g transform="translate(130 150)">
      <path d="M0 0 C-30 -34 -66 -30 -62 -6 C-58 14 -26 10 0 0Z" fill="url(#hdVelvet)"/><path d="M0 0 C30 -34 66 -30 62 -6 C58 14 26 10 0 0Z" fill="url(#hdVelvet)"/>
      <path d="M-6 -2 C-30 -22 -52 -20 -52 -8" stroke="#ff9aa2" stroke-opacity=".5" stroke-width="2.5" fill="none" stroke-linecap="round"/><path d="M6 -2 C30 -22 52 -20 52 -8" stroke="#ff9aa2" stroke-opacity=".5" stroke-width="2.5" fill="none" stroke-linecap="round"/>
      <path d="M-4 4 L-26 58 L-14 52 L-8 64 L4 8Z" fill="#b00e20"/><path d="M4 4 L22 56 L10 52 L6 64 L-4 8Z" fill="#c8142a"/>
      <ellipse rx="11" ry="12" fill="#d1132a"/><ellipse cx="-3" cy="-4" rx="4" ry="3" fill="#fff" opacity=".35"/></g>` : ''}</svg>`;
}

/* ---- hockey: goal with netting, glossy posts, snow and lights ---- */
function hockeyNetSVG(xmas) {
  const mesh = (x0, y0, x1, y1, step) => { let d = ''; for (let k = -40; k < 60; k++) { const o = k * step; d += `M${x0 + o},${y0} l${(y1 - y0)},${y1 - y0} M${x0 + o},${y0} l${-(y1 - y0)},${y1 - y0} `; } return d; };
  return `<svg viewBox="0 0 460 330">${hdDefs()}
    <defs><linearGradient id="hdPost" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#7d0a17"/><stop offset=".3" stop-color="#e3162e"/><stop offset=".45" stop-color="#ff8a95"/><stop offset=".6" stop-color="#e3162e"/><stop offset="1" stop-color="#6a0612"/></linearGradient>
      <linearGradient id="hdBar" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ff9aa4"/><stop offset=".35" stop-color="#e3162e"/><stop offset="1" stop-color="#6a0612"/></linearGradient>
      <clipPath id="hdNetClip"><path d="M44 70 L104 108 L356 108 L416 70 L416 262 L356 232 L104 232 L44 262Z"/></clipPath>
      <linearGradient id="hdNetShade" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#000" stop-opacity=".35"/><stop offset="1" stop-color="#000" stop-opacity=".05"/></linearGradient></defs>
    <ellipse cx="230" cy="276" rx="240" ry="30" fill="url(#hdShadow)"/>
    <ellipse cx="230" cy="270" rx="226" ry="18" fill="#cfe9ff" opacity=".14"/>
    <path d="M44 70 L104 108 L356 108 L416 70 L416 262 L356 232 L104 232 L44 262Z" fill="url(#hdNetShade)"/>
    <g clip-path="url(#hdNetClip)"><path d="${mesh(0, 40, 460, 300, 13)}" stroke="#fff" stroke-opacity=".5" stroke-width="1"/><path d="${mesh(0, 40, 460, 300, 13)}" stroke="#000" stroke-opacity=".25" stroke-width="1" transform="translate(1 1)"/></g>
    <path d="M104 108 L104 232 M356 108 L356 232 M104 232 L356 232" stroke="#f4f6fa" stroke-opacity=".7" stroke-width="5" stroke-linecap="round"/>
    <path d="M44 262 Q230 300 416 262" fill="none" stroke="#f4f6fa" stroke-width="7" stroke-linecap="round"/><path d="M44 262 Q230 300 416 262" fill="none" stroke="#8ea0b8" stroke-width="2" transform="translate(0 3)" opacity=".6"/>
    <rect x="36" y="62" width="16" height="204" rx="7" fill="url(#hdPost)"/><rect x="408" y="62" width="16" height="204" rx="7" fill="url(#hdPost)"/>
    <rect x="36" y="56" width="388" height="16" rx="8" fill="url(#hdBar)"/><rect x="44" y="59" width="372" height="3" rx="1.5" fill="#fff" opacity=".45"/>
    ${xmas ? `<path d="M30 60 Q44 34 66 46 Q82 26 104 40 Q124 22 146 38 Q170 20 192 36 Q214 18 238 34 Q262 20 284 36 Q308 22 330 38 Q352 24 372 40 Q394 28 412 44 Q428 40 432 58 L432 64 L28 64Z" fill="url(#hdSnow)"/>
      <path d="M44 52 Q90 40 140 46 Q200 36 260 44 Q330 36 410 50" stroke="#fff" stroke-width="3" fill="none" stroke-linecap="round" opacity=".9"/>
      <g fill="#fff">${[[70, 44], [128, 36], [210, 30], [300, 34], [380, 42]].map(([x, y]) => `<circle cx="${x}" cy="${y}" r="1.6"/>`).join('')}</g>
      <path d="M52 66 q2 16 -2 26 M140 66 q2 12 -1 20 M262 66 q2 18 -2 28 M362 66 q2 12 -1 18" stroke="#e8f3ff" stroke-width="3" stroke-linecap="round" opacity=".85"/>
      ${hdStrand([[50, 74], [230, 74], [410, 74]], 40, 30, 1)}` : ''}</svg>`;
}

/* ---- the sidebar and the match bar ---- */
function hdSideSVG(xmas, h, byAt) {
  // vertical string of lights down the sidebar's right edge, a snowy bough with baubles at the bottom, and a faint geometry seal
  const W = 232, pts = []; for (let y = 120; y < h - 220; y += 140) pts.push([W - 6, y]);
  const strand = xmas && pts.length > 1 ? hdStrand(pts.map(([x, y], i) => [x - (i % 2) * 2, y]), 0, 46, .8).replace(/Q([\d.]+),([\d.]+)/g, (m, x, y) => `Q${hd1(+x - 18)},${y}`) : '';
  const bauble = (x, y, k, r, len, i) => `<g class="hd-bauble" style="--i:${i}"><path d="M${x},${y - len} L${x},${y - r}" stroke="#c9a54a" stroke-width="1"/>
      <rect x="${x - 4}" y="${y - r - 6}" width="8" height="7" rx="1.5" fill="url(#hdSock)"/><circle cx="${x}" cy="${y}" r="${r}" fill="url(#hdB${k})"/><circle cx="${x}" cy="${y}" r="${r}" fill="url(#hdGlass)"/>
      <path d="M${x - r * .8},${y + r * .1} Q${x},${y + r * .45} ${x + r * .8},${y + r * .1}" stroke="#fff" stroke-opacity=".35" stroke-width="1.4" fill="none"/></g>`;
  const by = Math.min(h - 150, byAt || Infinity);
  const bough = xmas ? `${hdSprig(`translate(-10 ${by}) rotate(8)`, 170)}${hdSprig(`translate(40 ${by + 14}) rotate(-6)`, 150)}${hdSprig(`translate(${W + 10} ${by + 4}) rotate(172)`, 160)}
      <path d="M-6 ${by - 4} Q40 ${by - 16} 90 ${by - 6} Q150 ${by - 18} ${W + 6} ${by - 4} L${W + 6} ${by + 2} L-6 ${by + 4}Z" fill="url(#hdSnow)" opacity=".95"/>
      ${bauble(52, by + 62, 'r', 15, 52, 0)}${bauble(116, by + 84, 'g', 18, 74, 1)}${bauble(182, by + 58, 'b', 14, 48, 2)}
      ${hdBerry(96, by + 6, 6)}${hdBerry(106, by + 10, 5.5)}` : '';
  const seal = `<g class="hd-seal" transform="translate(${W / 2} ${xmas ? by + 64 : h - 70})" fill="none" stroke="var(--accent)" stroke-width=".8" opacity="${xmas ? .18 : .3}">
      ${[[0, 0], ...[0, 1, 2, 3, 4, 5].map(k => [hd1(22 * Math.cos(k * Math.PI / 3)), hd1(22 * Math.sin(k * Math.PI / 3))])].map(([x, y]) => `<circle cx="${x}" cy="${y}" r="22"/>`).join('')}<circle r="44"/><circle r="48"/></g>`;
  return `<svg viewBox="0 0 ${W} ${h}" width="${W}" height="${h}">${hdDefs()}${seal}${strand}${bough}</svg>`;
}
function hdBarSVG(w) {
  if (!(w >= 60)) return ''; // the bar is hidden (e.g. on the Today page): nothing to hang lights on
  const pts = []; for (let x = 10; x <= w; x += 170) pts.push([x, 1]); if (pts[pts.length - 1][0] < w - 30) pts.push([w - 10, 1]);
  return `<svg viewBox="0 -2 ${w} 40" width="${w}" height="40">${hdDefs()}${hdStrand(pts, 16, 34, .75)}</svg>`;
}
function decorChrome(mode, xmas) {
  const top = document.querySelector('header.top'), bar = $('subbar');
  document.querySelectorAll('.hd-side,.hd-bar').forEach(e => e.remove());
  bar?.classList.remove('has-lights');
  if (mode === 'off') return;
  const still = mode === 'still' ? ' still' : '';
  if (top && innerWidth >= 1100) {
    const el = document.createElement('div'); el.className = 'hd-side' + still; el.setAttribute('aria-hidden', 'true');
    // the bough hangs just above the first button at the bottom (sound, theme), so the baubles never cover them
    const t0 = top.getBoundingClientRect().top, b = top.querySelector('.end .iconbtn'), bt = b ? b.getBoundingClientRect().top - t0 : 0;
    const nl = [...top.querySelectorAll('nav a')].pop(), nb = nl ? nl.getBoundingClientRect().bottom - t0 : 0;
    // no room between the menu and the buttons: leave the bough out rather than cover either
    el.innerHTML = hdSideSVG(xmas && (!bt || bt - 118 > nb + 6), Math.max(560, innerHeight), bt > 300 ? bt - 118 : 0); top.appendChild(el);
  }
  if (bar && xmas && bar.getBoundingClientRect().width >= 60) {
    const el = document.createElement('div'); el.className = 'hd-bar' + still; el.setAttribute('aria-hidden', 'true');
    el.innerHTML = hdBarSVG(Math.round(bar.getBoundingClientRect().width)); bar.appendChild(el); bar.classList.add('has-lights');
  }
}
let hdT = 0;
addEventListener('resize', () => { clearTimeout(hdT); hdT = setTimeout(() => decorChrome(decorMode(), isXmas()), 200); });

// fonts and layout settle after the first draw: measure the sidebar again once they have
addEventListener('load', () => { decorChrome(decorMode(), isXmas()); document.fonts?.ready.then(() => decorChrome(decorMode(), isXmas())); });
;
/* js/app/decor-nba.js */
/* ---------- basketball decorations: court floor, hoop with net, jersey, ball (same slots as the other sports) ---------- */
function courtSVG() {
  const s = 'fill="none" stroke="currentColor" stroke-width="4"';
  // one half, 10 units to the foot, basket on the left; the other half is its mirror
  const half = `<path d="M5,30 H145 A237.5,237.5 0 0 1 145,470 H5" ${s}/><rect x="5" y="170" width="185" height="160" ${s}/><rect x="5" y="190" width="185" height="120" ${s} opacity=".6"/>
    <path d="M190,190 A60,60 0 0 1 190,310" ${s}/><path d="M190,190 A60,60 0 0 0 190,310" ${s} stroke-dasharray="14 12"/><path d="M52,210 A40,40 0 0 1 52,290" ${s}/>
    <path d="M40,220 V280" stroke="#ff8a3d" stroke-width="6"/><circle cx="52" cy="250" r="8" fill="none" stroke="#ff8a3d" stroke-width="5"/>
    <path d="M280,5 V35 M280,465 V495" ${s}/>`;
  return `<svg viewBox="0 0 940 500" preserveAspectRatio="xMidYMid meet"><rect x="5" y="5" width="930" height="490" ${s}/><path d="M470,5 V495" ${s}/>
    <circle cx="470" cy="250" r="60" ${s}/><circle cx="470" cy="250" r="20" ${s}/>${half}<g transform="translate(940 0) scale(-1 1)">${half}</g></svg>`;
}
function hoopSVG(xmas) {
  // net: cords run down from the rim to a narrower mouth, crossing into diamonds
  const top = [...Array(9)].map((_, i) => 158 + i * 18), at = (i, t) => { const x = top[Math.max(0, Math.min(8, i))]; return `${hd1(230 + (x - 230) * (1 - .38 * t))},${hd1(212 + 92 * t)}`; };
  let net = ''; for (let i = 0; i < 9; i++) for (const d of [1, -1]) { let p = `M${at(i, 0)}`, k = i, dd = d; for (let r = 1; r <= 4; r++) { if (k + dd < 0 || k + dd > 8) dd = -dd; k += dd; p += ` L${at(k, r / 4)}`; } net += p; }
  return `<svg viewBox="0 0 460 350">${hdDefs()}
    <defs><linearGradient id="nbGlass" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#dfeeff" stop-opacity=".34"/><stop offset=".5" stop-color="#9fc3ee" stop-opacity=".14"/><stop offset="1" stop-color="#dfeeff" stop-opacity=".26"/></linearGradient>
      <linearGradient id="nbRim" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ffb27a"/><stop offset=".45" stop-color="#f2641f"/><stop offset="1" stop-color="#8a2c05"/></linearGradient></defs>
    <rect x="60" y="28" width="340" height="196" rx="10" fill="url(#nbGlass)" stroke="#eef4ff" stroke-width="7"/>
    <path d="M86 52 L176 52 L108 200 L86 200Z M196 52 L214 52 L146 200 L128 200Z" fill="#fff" opacity=".1"/>
    <rect x="166" y="92" width="128" height="92" fill="none" stroke="#fff" stroke-width="6"/><rect x="60" y="212" width="340" height="14" rx="6" fill="#d9e2f0"/>
    <rect x="204" y="184" width="52" height="24" rx="4" fill="url(#nbRim)"/>
    <ellipse cx="230" cy="208" rx="76" ry="14" fill="none" stroke="#8a2c05" stroke-width="7"/>
    <path d="${net}" fill="none" stroke="#000" stroke-opacity=".28" stroke-width="4"/><path d="${net}" fill="none" stroke="#f8fbff" stroke-width="2.4" stroke-linejoin="round"/>
    <path d="M154 208 A76 14 0 0 0 306 208" fill="none" stroke="url(#nbRim)" stroke-width="8" stroke-linecap="round"/><path d="M162 213 A72 12 0 0 0 298 213" fill="none" stroke="#fff" stroke-opacity=".4" stroke-width="1.6"/>
    ${xmas ? `<path d="M54 32 Q68 8 90 20 Q108 2 130 16 Q152 0 176 14 Q200 -2 226 12 Q252 -2 276 14 Q300 0 324 16 Q346 4 368 18 Q392 8 406 32 L406 38 L54 38Z" fill="url(#hdSnow)" stroke="#a9bcd8" stroke-width="1"/>
      <path d="M74 38 q2 12 -1 20 M188 38 q2 14 -2 22 M340 38 q2 12 -1 18" stroke="#e8f3ff" stroke-width="3" stroke-linecap="round" opacity=".85"/>${hdStrand([[64, 42], [230, 42], [396, 42]], 36, 30, 1)}` : ''}</svg>`;
}
function jerseySVG(xmas) {
  const body = 'M62 18 C64 50 84 66 110 66 C136 66 156 50 158 18 L184 24 C184 72 194 100 210 116 L204 286 Q110 304 16 286 L10 116 C26 100 36 72 36 24Z';
  const trim = xmas ? 'url(#nbCane)' : '#ffd9a8';
  return `<svg viewBox="0 0 220 310"><defs><linearGradient id="nbCloth" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#7d1f0c"/><stop offset=".3" stop-color="#d9501c"/><stop offset=".62" stop-color="#f0702c"/><stop offset="1" stop-color="#8c270e"/></linearGradient>
      <pattern id="nbCane" width="12" height="12" patternUnits="userSpaceOnUse" patternTransform="rotate(40)"><rect width="12" height="12" fill="#fbfbfd"/><rect width="5" height="12" fill="#e0182f"/></pattern>
      <pattern id="nbMesh" width="6" height="6" patternUnits="userSpaceOnUse"><circle cx="2" cy="2" r="1" fill="#000" opacity=".22"/></pattern></defs>
    <path d="${body}" fill="url(#nbCloth)"/><path d="${body}" fill="url(#nbMesh)"/>
    <path d="M60 90 Q52 180 58 286 M160 90 Q168 180 162 286" stroke="#000" stroke-opacity=".16" stroke-width="7" fill="none"/>
    <path d="M62 18 C64 50 84 66 110 66 C136 66 156 50 158 18 M36 24 C36 72 26 100 10 116 M184 24 C184 72 194 100 210 116" fill="none" stroke="${trim}" stroke-width="9"/><path d="M16 280 Q110 298 204 280" fill="none" stroke="${trim}" stroke-width="9"/>
    <text x="110" y="206" text-anchor="middle" font-family="Arial Black,Arial,sans-serif" font-weight="900" font-size="96" fill="#fff" stroke="#5a1605" stroke-width="5" paint-order="stroke">33</text></svg>`;
}
function basketballSVG(xmas) {
  const seam = 'M100 10 V190 M10 100 H190 M36 36 C74 66 74 134 36 164 M164 36 C126 66 126 134 164 164';
  return `<svg viewBox="-20 -60 240 270">${hdDefs()}<defs>
      <radialGradient id="nbBall" cx="36%" cy="30%" r="78%"><stop offset="0" stop-color="#ffb066"/><stop offset=".42" stop-color="#ee7a26"/><stop offset=".8" stop-color="#b54a0e"/><stop offset="1" stop-color="#5e2204"/></radialGradient>
      <pattern id="nbDots" width="5" height="5" patternUnits="userSpaceOnUse" patternTransform="rotate(30)"><circle cx="2" cy="2" r=".9" fill="#5e2204" opacity=".5"/></pattern><clipPath id="nbClip"><circle cx="100" cy="100" r="90"/></clipPath></defs>
    <ellipse cx="106" cy="198" rx="84" ry="12" fill="url(#hdShadow)"/>
    <g transform="rotate(-18 100 100)"><circle cx="100" cy="100" r="90" fill="url(#nbBall)"/><circle cx="100" cy="100" r="90" fill="url(#nbDots)"/>
      <g clip-path="url(#nbClip)" fill="none"><path d="${seam}" stroke="#fff" stroke-opacity=".16" stroke-width="8"/><path d="${seam}" stroke="#23100a" stroke-width="5"/></g></g>
    <ellipse cx="70" cy="58" rx="34" ry="20" fill="#fff" opacity=".18" transform="rotate(-32 70 58)"/><circle cx="100" cy="100" r="90" fill="none" stroke="#2b1006" stroke-opacity=".45" stroke-width="2"/>
    ${xmas ? `<g transform="translate(28 14) rotate(-14 70 20) scale(.86)"><path d="M18 30 C34 -10 66 -48 112 -52 C138 -54 156 -40 160 -18 C146 -30 126 -28 114 -14 C104 -2 102 14 104 30 Z" fill="url(#hdVelvet)"/>
      <path d="M44 -6 C64 -34 92 -46 118 -46" fill="none" stroke="#fff" stroke-opacity=".22" stroke-width="7" stroke-linecap="round"/><rect x="4" y="20" width="128" height="30" rx="15" fill="url(#hdFur)" filter="url(#hdFluff)"/><circle cx="161" cy="-14" r="17" fill="url(#hdFur)" filter="url(#hdFluff)"/></g>` : ''}</svg>`;
}
THEMES.nba = xmas => `<div class="d-glow"></div><div class="d-pitch">${courtSVG()}</div><div class="d-item d-goal">${hoopSVG(xmas)}</div><div class="d-item d-flag d-jersey">${jerseySVG(xmas)}</div>
    <div class="d-item d-ball">${basketballSVG(xmas)}</div>${xmas ? `<div class="d-item d-holly">${hollySVG()}</div>` : ''}`;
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
    <header><span class="tc-mono${teamLogo(sp, n) ? ' has-logo' : ''}" aria-hidden="true">${teamLogo(sp, n) ? `<img src="${teamLogo(sp, n)}" alt="" loading="lazy" decoding="async" onerror="this.parentNode.classList.remove('has-logo');this.remove()">` : ''}<i>${esc(mono)}</i></span><div><h3>${esc(n)}</h3><p>${esc(city || '')}</p></div>${on ? `<span class="tc-tag">${on === 'home' ? 'Home' : 'Away'}</span>` : ''}</header>
    ${coach}
    ${t.venue ? `<div class="tc-row"><span class="tc-k">${L ? L.venueWord : 'Stadium'}</span><span class="tc-v"><b>${esc(t.venue)}</b></span></div>` : ''}
    ${dl.length ? `<details class="tc-more"><summary>Dates</summary>${dl.map(([k, v]) => `<div class="tc-row"><span class="tc-k">${k}</span><span class="tc-v"><b>${esc(v)}</b></span></div>`).join('')}</details>` : ''}
    <footer><button class="tc-btn" data-pick="home" data-team="${esc(n)}">Set as home</button><button class="tc-btn" data-pick="away" data-team="${esc(n)}">Set as away</button></footer></article>`;
}
function renderLeague() {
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
// what names a team: its names, city and coach
function gcTeam(g, side) {
  const t = g[side] || {}, co = (g.people || []).filter(p => p.role === 'coach' && p.side === side && p.name);
  return gcUniq([{ ph: t.name, what: 'name' }, ...String(t.aliases || '').split(',').map(a => ({ ph: a.trim(), what: 'nickname' })), { ph: String(t.city || '').split(',')[0].trim(), what: 'city' }, ...co.flatMap(c => gcNames(c.name, 'coach'))]);
}
// what names the match day: weekday, its ruler, the date, the venue
function gcDay(g) {
  const d = new Date(GE.pd(g.date)), wd = GE.WD[d.getUTCDay()], mo = GE.MONTHS[d.getUTCMonth()], n = d.getUTCDate();
  return gcUniq([{ ph: wd, what: 'weekday' }, { ph: { Sunday: 'Sun', Monday: 'Moon', Tuesday: 'Mars', Wednesday: 'Mercury', Thursday: 'Jupiter', Friday: 'Venus', Saturday: 'Saturn' }[wd], what: `ruler of ${wd}` },
    { ph: `${mo} ${GE.ord(n)}`, what: 'match date' }, { ph: `${mo} ${n}`, what: 'match date' }, { ph: (g.phrases || [])[0], what: 'venue' }]);
}
const gcLib = () => gcUniq([...LIB_DEFAULT.map(ph => ({ ph, what: 'library' })), ...STORY_THEMES.flatMap(T => T.phrases.map(ph => ({ ph, what: T.name.split(/ \/| \(/)[0] })))]);
const gcPairs = (A, B, ks) => { const out = []; for (const a of A) for (const b of B) { if (gcFold(a.ph).includes(gcFold(b.ph)) || gcFold(b.ph).includes(gcFold(a.ph))) continue; const s = gcShared(a.ph, b.ph, ks); if (s.n >= 2) out.push({ a, b, ...s }); } const top = p => Math.max(...p.hit.map(k => gcG(p.a.ph, k))); return out.sort((x, y) => gcGrade(y.hit) - gcGrade(x.hit) || y.n - x.n || top(y) - top(x)); };
// double matches per team: its names against the match day, the venue, the officials and the library
function doubleMatches(g, ks, off = []) {
  const ctx = gcUniq([...gcDay(g), ...off.flatMap(o => gcNames(o.name, o.role)), ...gcLib()]);
  return Object.fromEntries(['home', 'away'].map(sd => [sd, gcPairs(gcTeam(g, sd), ctx, ks)]));
}

/* ---- theme of the match ---- */
// how a date fits a theme; every hit is exact
function themeOnDate(T, t, ks) {
  const L = [], seen = new Set(), push = (w, s) => { if (!seen.has(s)) { seen.add(s); L.push({ w, t: s }); } };
  const d = new Date(t), M = d.getUTCMonth() + 1, D = d.getUTCDate(), N = new Map(), put = (n, l) => { if (n >= 1 && !N.has(n)) N.set(n, l); };
  GE.dateNums(t).forEach((x, i) => { if (i < 5) put(x.n, `the date adds up to ${x.n}`); else if (x.kind === 'doy') put(x.n, /left/.test(x.t) ? `${x.n} days left in the year` : `day ${x.n} of the year`); });
  put(+`${M}${D}`, `the date ${M}/${D}`); put(+`${D}${M}`, `the date ${D}/${M}`);
  for (const [n, lab] of T.keys) if (N.has(n)) push(3, `${N.get(n)} = ${lab}`);
  const pv = new Map(); for (const ph of T.phrases) for (const k of ks) { const v = gcG(ph, k); if (v >= 20 && !pv.has(v)) pv.set(v, `"${ph}" = ${v} (${cn(k)})`); }
  for (const [n, l] of N) if (pv.has(n)) push(1, `${l} ↔ ${pv.get(n)}`);
  const words = gcDay({ date: new Date(t).toISOString().slice(0, 10) });
  for (const { a, b, hit } of gcPairs(words, T.phrases.map(ph => ({ ph })), ks)) push(2, `"${a.ph}" and "${b.ph}" are both ${hit.map(k => gcG(a.ph, k)).join(' and ')}`);
  const keys = new Map(T.keys.filter(([n]) => n >= 10)), md = new Set(); // md: a day of the year several theme dates share (14 March) counts once
  for (const [label, ds] of T.dates) {
    const e = GE.pd(ds); if (e > t) continue;
    const same = md.has(ds.slice(5)); md.add(ds.slice(5));
    if (new Date(e).getUTCMonth() + 1 === M && new Date(e).getUTCDate() === D) { if (same) continue; push(5, `${label}: exactly ${d.getUTCFullYear() - new Date(e).getUTCFullYear()} years ago today`); continue; }
    for (const s of GE.spansX(e, t)) if (['d', 'w', 'm', 'lm', 'sm'].includes(s.form)) { if (keys.has(s.n)) push(3, `${s.t} since ${label} (${keys.get(s.n)})`); else if (pv.has(s.n)) push(1, `${s.t} since ${label} ↔ ${pv.get(s.n)}`); }
    if (same) continue;
    const an = GE.anniv(e, t), after = GE.diff(an.last, t), before = GE.diff(t, an.next);
    for (const [n, w] of [[after, 'after'], [before, 'before']]) { if (n < 10) continue; if (keys.has(n)) push(3, `${n} days ${w} the anniversary of ${label} (${keys.get(n)})`); else if (pv.has(n)) push(1, `${n} days ${w} the anniversary of ${label} ↔ ${pv.get(n)}`); }
  }
  return { s: L.reduce((x, l) => x + l.w, 0), L: L.sort((a, b) => b.w - a.w) };
}
/* a theme with more phrases and dates fits every day more often, so each one is measured against itself:
   today's fit next to the same theme on the 182 days before and after */
const themeDays = new Map(), themeBest = new Map();
function dayTheme(date, ks) {
  const key = date + ks; if (themeBest.has(key)) return themeBest.get(key);
  const t0 = GE.pd(date); let best = null;
  for (const T of STORY_THEMES) {
    const at = t => { const k = T.id + t + ks; if (!themeDays.has(k)) themeDays.set(k, themeOnDate(T, t, ks).s); return themeDays.get(k); };
    const now = themeOnDate(T, t0, ks); if (!now.s) continue;
    const V = []; for (let i = -182; i <= 182; i++) if (i) V.push(at(t0 + i * GE.DAY));
    const mu = V.reduce((a, b) => a + b, 0) / V.length, sd = Math.sqrt(V.reduce((a, b) => a + (b - mu) ** 2, 0) / V.length) || 1, z = (now.s - mu) / sd;
    if (!best || z > best.z) best = { T, z, L: now.L, above: V.filter(v => v < now.s).length, days: V.length };
  }
  themeBest.set(key, best); return best;
}
// how each team ties to the theme: its names and coach, its players, and the records a win would give it
function themeTies(g, T, ks) {
  const phr = T.phrases.map(ph => ({ ph })), out = {};
  for (const sd of ['home', 'away']) {
    const L = [], seen = new Set(), push = (w, t) => { if (!seen.has(t)) { seen.add(t); L.push({ w, t }); } }, words = gcTeam(g, sd);
    for (const { a, b, hit } of gcPairs(words, phr, ks)) push(3, `"${a.ph}" and "${b.ph}" are both ${hit.map(k => `${gcG(a.ph, k)} (${cn(k)})`).join(' and ')}`);
    for (const a of words) for (const [n, lab] of T.keys) for (const k of ks) if (n >= 20 && gcG(a.ph, k) === n) push(3, `"${a.ph}" = ${n} (${cn(k)}) = ${lab}`);
    for (const r of (g.records || []).filter(r => r.side === sd && r.w !== '' && r.w != null)) {
      const w = +r.w + 1, sp = r.split ? ` (${r.split})` : '', nums = [[w, `a win is number ${w}${sp}`], ...(r.l !== '' && r.l != null ? [[+`${w}${+r.l}`, `a win makes it ${w}-${+r.l}${sp}`]] : [])];
      for (const [n, l] of nums) { if (n < 10) continue; for (const [kn, lab] of T.keys) if (kn === n) push(3, `${l} = ${lab}`);
        const ph = T.phrases.flatMap(p => ks.filter(k => gcG(p, k) === n && n >= 20).map(k => `"${p}" = ${n} (${cn(k)})`))[0]; if (ph) push(1, `${l} ↔ ${ph}`); }
    }
    const pl = (g.people || []).filter(p => p.role === 'player' && p.side === sd && p.name); let ps = 0;
    for (const p of pl) for (const { a, b, hit } of gcPairs(gcUniq(gcNames(p.name)), phr, ks).slice(0, 1)) { ps++; push(0, `${p.name}: "${a.ph}" and "${b.ph}" are both ${hit.map(k => gcG(a.ph, k)).join(' and ')}`); }
    out[sd] = { L: L.sort((a, b) => b.w - a.w), s: L.reduce((x, l) => x + l.w, 0) + (pl.length ? 10 * ps / pl.length : 0) }; // players count by share, so a longer list is no advantage
  }
  return out;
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
function themeHTML() {
  const g = S.game, ks = storyCiphers(), th = dayTheme(g.date, ks); if (!th) return '';
  const ti = themeTies(g, th.T, ks), more = ti.home.s === ti.away.s ? null : ti.home.s > ti.away.s ? 'home' : 'away';
  return `<h3 class="pl-h">Theme of the match: ${esc(th.T.name)}</h3><ul class="pl-list">
    <li class="pk-theme"><span class="pl-k">Date</span><div><b>${esc(GE.fmt(GE.pd(g.date)))}</b><span class="pl-l">Fits this theme better than ${th.above} of the ${th.days} days around it</span>${gcSub(th.L.slice(0, 4).map(l => cap1(l.t)))}</div></li>
    ${['home', 'away'].map(sd => `<li class="pk-theme"><span class="pl-k">Team</span><div><b>${esc(nm(sd))}</b><span class="pl-l">${ti[sd].L.length ? `${ti[sd].L.length} ${ti[sd].L.length > 1 ? 'ties' : 'tie'}${more === sd ? ', the stronger side' : ''}` : 'No tie to the theme'}</span>${ti[sd].L.length ? gcSub(ti[sd].L.slice(0, 4).map(l => cap1(l.t))) : ''}</div></li>`).join('')}</ul>`;
}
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
   post check (Feed). Data: js/data/match-facts.js (tools/match_facts.py) and officials.js. Every hit is an exact number. */
const gmPre = g => PRESETS.find(p => p.game?.date === g.date && p.game.home?.name === g.home?.name && p.game.away?.name === g.away?.name);
const gmFacts = g => { const p = gmPre(g); return (p && typeof MATCH_FACTS === 'object' && MATCH_FACTS[p.id]) || {}; };
let gmResMap = null;
const gmResult = id => { gmResMap = gmResMap || new Map((typeof TRACK_RESULTS !== 'undefined' ? TRACK_RESULTS : []).map(r => [r.id, r])); return gmResMap.get(id); };
// numbers of the match day: the five date numerologies, its place in the year, the day and the date read as a number
function gmDay(date) {
  const t = GE.pd(date), d = new Date(t), M = d.getUTCMonth() + 1, D = d.getUTCDate(), N = new Map(), put = (n, l) => { if (!N.has(n)) N.set(n, l); };
  GE.dateNums(t).forEach((x, i) => { if (x.kind === 'doy') put(x.n, /left/.test(x.t) ? `${x.n} days left in the year` : `day ${x.n} of the year`); else if (i < 5) put(x.n, `the date adds up to ${x.n}`); });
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
  const land = gmLand(g, ks), out = land(no).map(h => gmWho(g, h));
  for (const l of GE.links(no, { composites: S.set.composites })) if (l.n >= 10) for (const h of land(l.n)) out.push(`${l.t}. ${gmWho(g, h)}`);
  return [...new Set(out)];
}
/* ---- spans between two people: coach and coach, each team's top scorer and the other goalie ---- */
function gmPairs(g, ks) {
  const P = (g.people || []).filter(p => p.name && /^\d{4}-\d\d-\d\d$/.test(p.born || '')), goalie = sd => P.find(p => p.side === sd && p.role === 'player' && p.gw != null && p.gw !== ''), coach = sd => P.find(p => p.side === sd && p.role === 'coach');
  const top = sd => P.filter(p => p.side === sd && p.role === 'player' && !(p.gw != null && p.gw !== '')).sort((a, b) => (+b.gs || 0) - (+a.gs || 0))[0], land = gmLand(g, ks);
  return [[coach('home'), coach('away'), 'the two coaches'], [top('home'), goalie('away'), 'top scorer and goalie'], [top('away'), goalie('home'), 'top scorer and goalie']].filter(([a, b]) => a && b && a.born !== b.born).map(([a, b, what]) => {
    const [o, y] = a.born < b.born ? [a, b] : [b, a], hits = [], seen = new Set();
    for (const s of GE.spansX(GE.pd(o.born), GE.pd(y.born))) if (s.n >= 10) for (const h of land(s.n)) { const t = `${s.t.replace(/^exactly /, '')} apart. ${gmWho(g, h)}`; if (!seen.has(t)) { seen.add(t); hits.push({ sd: h.sd, t }); } }
    return { a: o, b: y, what, hits };
  });
}
/* ---- captain, general manager and retired numbers ---- */
function gmClub(g, sd, ks) {
  const C = g.sport === 'nhl' && typeof CLUB_PEOPLE === 'object' ? CLUB_PEOPLE[g[sd]?.name] : null; if (!C) return [];
  const land = gmLand(g, ks), ctx = gcUniq([...gcDay(g), ...gcTeam(g, sd === 'home' ? 'away' : 'home'), ...gcLib()]), day = gmDay(g.date), out = [];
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
    for (const q of gcPairs(gcUniq(gcNames(who)), gcUniq([...gcTeam(g, 'home'), ...gcTeam(g, 'away'), ...gcDay(g), ...gcLib()]), ks).slice(0, 3)) L.push(gcSay(q));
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
  const th = dayTheme(date, ks);
  return `<section class="gm-day"><h2 class="td-h">Number of the day</h2><div class="gm-card"><div class="gm-big">${nb(x.n)}<span>${esc(cap1(x.l))}</span></div>
    <ul class="gm-who">${x.who.slice(0, 3).map(([t, s]) => `<li><b>${esc(t)}</b><span>${esc(s)}</span></li>`).join('')}</ul>
    <div class="gm-foot">${th ? `<span>Theme: <b>${esc(th.T.name)}</b></span>` : ''}</div></div></section>`;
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
  ['board', 'Tonight’s board', 'The day’s games in one table']];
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
    <h3>${decNow().lean ? `Pick: ${esc(decNow().outcomes[decNow().lean].label)}` : 'Pass'}</h3><p class="tm-note">${decNow().lean ? 'It is ahead on every check the decode makes.' : `${esc(cap((decNow().passWhy || []).join(', ') || 'too close'))}.`}</p>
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
const TM_SRC = [['team', 'Team names', ['team']], ['late', 'Coach and arena', []], ['date', 'Match date', ['datec', 'num', 'doy']], ['sky', 'Moon and Sun', ['sky']], ['ev', 'Events', ['ev']], ['lib', 'Phrase library', ['lib']],
  ['td', 'Last wins and losses', ['teamdate']], ['season', 'Season start', ['season']], ['club', 'Club history', ['club']], ['custom', 'Standings', ['custom']], ['ahead', 'Next match', ['ahead']]];
const TM_REC = [['pts', 'Points'], ['ot', 'OT/SO'], ['all', 'All-time records']];
function tmTrial(off) { // the match and settings of one trial
  const g = clone(S.game), st = { ...engineSettings() }; st.cats = { ...(st.cats || {}) }; st.dropKeys = [];
  for (const k of off) {
    if (k.startsWith('key:')) st.dropKeys.push(k.slice(4));
    else if (k === 'late') st.dropLate = true;
    else if (k === 'ev') { st.useEvents = false; st.events = []; }
    else if (k === 'pts') g.records = (g.records || []).map(r => ({ ...r, noPts: true }));
    else if (k === 'ot') st.otl = false;
    else if (k === 'all') g.records = (g.records || []).filter(r => !/all-time/i.test(r.split || ''));
    else for (const c of TM_SRC.find(x => x[0] === k)?.[2] || []) st.cats[c] = false;
  }
  return { g, st };
}
function tmGroups() { // the sources and records this match has
  const H = decNow().outs.flatMap(o => (decNow().outcomes[o].matches || []).flatMap(mHits)), hasCat = c => c === 'ev' ? H.some(h => /^ev_/.test(h.cat)) : H.some(h => h.cat === c), E = decNow().outs.flatMap(o => decNow().outcomes[o].entries);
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
  el.querySelector('p').textContent = Y.lean ? `Pick: ${decNow().outcomes[Y.lean].label}` : `Pass, closest ${decNow().outcomes[top].label}: ${(Y.passWhy || []).join(', ') || 'too close'}`;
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
function tmShow(v) {
  const d = $('lkMenu'), t = TM_TOOLS.find(x => x[0] === v), el = d.querySelector('.tm-body'), has = tmHas(); tmGen++; TM.view = v; d.classList.toggle('tm-full', v === 'cosmos');
  if (has && tmMatch !== S.game) { tmMatch = S.game; TM.off.clear(); } // another match: What if starts from everything on
  d.querySelector('.lm-top').innerHTML = `<h2 tabindex="-1">${t ? t[1] : 'Tools'}</h2>${v === 'board' || !has ? '' : `<p>${esc(nm('home'))} vs ${esc(nm('away'))}${R.saved && ['why', 'whatif', 'cosmos'].includes(v) ? '. Worked out with today’s rules; the saved pick stays as it was' : ''}</p>`}`;
  d.querySelector('[data-tm-home]').hidden = !t;
  if (!t) el.innerHTML = `<div class="tm-scroll"><div class="tm-grid">${TM_TOOLS.map(([k, l, s]) => `<button type="button" data-tm="${k}"${has || k === 'board' ? '' : ' disabled'}><b>${l}</b><span>${has || k === 'board' ? s : 'Open a match first'}</span></button>`).join('')}</div></div>`;
  else if (v === 'links') lmView(el); else if (v === 'why') tmWhy(el); else if (v === 'whatif') tmWhatIf(el); else if (v === 'codes') tmCodesView(el); else if (v === 'cosmos') csView(el); else { tmBoard(el); tmFillBoard(); }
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

/* the checks the leading result has to pass, in plain words */
function csGates() {
  const s = engineSettings(), t = decNow().outcomes[decNow().ranked[0]], f = v => (Math.round(v * 10) / 10).toFixed(1), L = [
    ['Clear lead', decNow().gap >= (s.leanGap ?? 10), `${f(decNow().gap)} points ahead|needs ${s.leanGap ?? 10}`],
    ['Beats luck', t.z >= (s.minZ ?? 1), `${f(t.z)} steps above luck|needs ${s.minZ ?? 1}`],
    ['More light', decNow().margin >= (s.passMargin ?? 10), `${f(decNow().margin)}% more than the next|needs ${s.passMargin ?? 10}%`]];
  if (s.twoCiphers !== false) L.push(['Two ciphers agree', !!t.confluence, t.confluence ? `both give ${t.confluence.n}` : 'no number found']);
  if (s.tiredPass !== false && S.game.sport === 'nhl') { const no = (decNow().passWhy || []).some(w => /played yesterday/.test(w)); L.push(['Rested team', !no, no ? 'only this team played yesterday' : 'no extra tiredness']); }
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
  ['The leader has to pass every gate', () => { const g = CS.gates.find(x => !x.ok), n = csName(decNow().ranked[0]); return g ? `${n} is ahead, but the comet stops at “${g.l}”. So there is no pick.` : `The comet gets through them all, so the pick is ${decNow().lean === 'draw' ? 'a draw' : `${n} to win`}.`; }],
  ['What holds it up', () => { const T = csTrialRows(), n = csName(decNow().ranked[0]); if (!T) return 'Decoding the match again, leaving out one thing at a time.'; if (!T.length) return `Nothing here weakens ${n} when it is left out.`; const b = T.find(x => decNow().lean && x.lean !== decNow().lean); return b ? `Leave out ${b.l.toLowerCase().replace('ot/so', 'OT/SO')} and the pick is gone. These are the things ${n} leans on most.` : `These are the things ${n} leans on most.${decNow().lean ? ' Without any one of them it is still the pick.' : ''}`; }]];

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
      text(`Without ${r.l.charAt(0).toLowerCase() + r.l.slice(1)}`.replace('oT/SO', 'OT/SO').replace('moon and Sun', 'the Moon and Sun'), sx + (tall ? 28 : 48), y - 3, tall ? 15 : 20, { al: 'left', w: 700, a }); text(`${pc(base)} drops to ${pc(r.p)}${decNow().lean ? (lost ? ', no longer the pick' : ', still the pick') : ''}`, sx + (tall ? 28 : 48), y + 19, tall ? 13 : 15, { al: 'left', w: 500, c: lost ? '#FFB3A8' : CS_INK2, a }); });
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
/* js/app/post-check.js */
/* ---------- Post check (Feed): paste a decode and every claim in it is worked out again ----------
   "A = 74", "A = 74 = B", "A = B", "7/26 = 726" and "Aug 24, 2026 to Dec 21, 2026 = 17 weeks" are checked in all ciphers;
   other lines are left to the reader. Then every number is looked up in our own decode of the same match. Stays in this browser. */
const pcMON = 'january february march april may june july august september october november december'.split(' ');
const pcClean = s => s.replace(/[“”„"«»]/g, '').replace(/\p{Extended_Pictographic}|\uFE0F/gu, '').replace(/^[\s\-–—•*:>]+|[\s:;,.!]+$/g, '').trim();
const pcNum = s => /^#?\d{1,3}(,\d{3})+$|^#?\d+$/.test(s) ? +s.replace(/[#,]/g, '') : null;
const pcCiph = (ph, n) => Object.keys(GE.CIPHERS).filter(k => GE.gem(ph, k) === n);
const pcNames = ks => ks.slice(0, 3).map(k => GE.CIPHERS[k].name).join(', ') + (ks.length > 3 ? ` and ${ks.length - 3} more` : '');
function pcDates(s, md) { // full dates in a line, in order; a day without a year takes the year before the match day
  const out = [], add = (i, y, m, d) => { if (m >= 1 && m <= 12 && d >= 1 && d <= 31) { if (!y) { y = +md.slice(0, 4); if (`${y}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}` > md) y--; } out.push({ i, t: Date.UTC(+y, m - 1, d) }); } };
  for (const x of s.matchAll(/\b([A-Za-z]{3,9})\.? (\d{1,2})(?:st|nd|rd|th)?(?:,? (\d{4}))?\b/g)) { const m = pcMON.findIndex(k => k.startsWith(x[1].toLowerCase())); if (m >= 0) add(x.index, x[3], m + 1, +x[2]); }
  for (const x of s.matchAll(/\b(\d{1,2})\/(\d{1,2})(?:\/(\d{4}))?\b/g)) add(x.index, x[3], +x[1], +x[2]);
  for (const x of s.matchAll(/\b(\d{4})-(\d\d)-(\d\d)\b/g)) add(x.index, x[1], +x[2], +x[3]);
  return out.sort((a, b) => a.i - b.i).map(x => x.t);
}
function pcSpan(s, md) {
  const u = /\b(\d[\d,]*)\s*(days?|weeks?|wks?|months?|years?|yrs?)\b/i.exec(s); if (!u) return null;
  const D = pcDates(s, md); if (!D.length) return null; if (D.length === 1) D.push(GE.pd(md));
  const n = +u[1].replace(/,/g, ''), f = u[2][0].toLowerCase(), [a, b] = D[0] < D[1] ? D : [D[1], D[0]]; if (a === b) return null;
  const read = t => { const L = GE.spansX(a, t), x = L.find(x => x.form === f); return x ? x.n : null; }, days = GE.diff(a, b), from = `${GE.fmt(a)} to ${GE.fmt(b)}`;
  if (read(b) === n) return { ok: true, t: `${from} is exactly ${n} ${u[2]}` };
  if (read(b + GE.DAY) === n) return { ok: true, t: `${from} is ${n} ${u[2]} when the end day is counted` };
  return { ok: false, t: `${from} is ${days} days${days % 7 ? `, ${Math.floor(days / 7)} weeks and ${days % 7} days` : `, exactly ${days / 7} weeks`}` };
}
function pcLine(line, md) {
  const span = pcSpan(line, md); if (span) return [span];
  const parts = line.split(/\s*(?:=|≠|→|<->|↔)\s*/).map(pcClean).filter(Boolean); if (parts.length < 2) return [];
  const nums = [], phr = [];
  for (const p of parts) { const L = p.split(/\s*(?:,|&|\/|\band\b)\s*/).map(pcNum); if (pcNum(p) != null) nums.push(pcNum(p)); else if (!/\d\/\d/.test(p) && L.length > 1 && L.every(n => n != null)) nums.push(...L); else phr.push(p.replace(/\s+(both|all|also)$/i, '').replace(/\s*\((?:[^)]*(?:ordinal|reduction|reverse|cipher)[^)]*)\)$/i, '')); }
  const out = [], one = (ph, n) => {
    const ks = pcCiph(ph, n); if (ks.length) return { ok: true, t: `"${ph}" = ${n} (${pcNames(ks)})` };
    const d = /\b(\d{1,2})[\/-](\d{1,2})(?:-(\d{1,2}))?\b/.exec(ph); if (d && (+[d[1], d[2], d[3]].filter(Boolean).join('') === n || +`${d[2]}${d[1]}` === n)) return { ok: true, t: `${d[0]} reads ${n}` };
    const L = ph.split(/\s*(?:,|&|\band\b)\s*/).filter(Boolean); if (L.length > 1 && L.every(x => pcCiph(x, n).length)) return { ok: true, t: L.map(x => `"${x}" = ${n} (${pcNames(pcCiph(x, n))})`).join('; ') };
    const near = ['ord', 'red', 'rev', 'rred'].map(k => `${GE.gem(ph, k)} (${GE.CIPHERS[k].short})`).join(', '); return { ok: false, t: `"${ph}" is not ${n} in any of the ${Object.keys(GE.CIPHERS).length} ciphers. It is ${near}` };
  };
  if (nums.length) for (const p of phr) for (const n of nums) out.push(one(p, n));
  else for (const b of phr.slice(1)) { const a = phr[0], ks = Object.keys(GE.CIPHERS).filter(k => GE.gem(a, k) > 0 && GE.gem(a, k) === GE.gem(b, k)); out.push(ks.length ? { ok: true, t: `"${a}" and "${b}" are both ${ks.slice(0, 3).map(k => `${GE.gem(a, k)} (${GE.CIPHERS[k].name})`).join(' and ')}` } : { ok: false, t: `"${a}" and "${b}" do not share a value in one cipher` }); }
  return out;
}
// the match a post is about: both teams named, else one of them; the latest such match, else the one open now
function pcMatch(txt) {
  const T = ` ${txt.toLowerCase().replace(/[^a-z0-9]+/g, ' ')} `, on = t => [t?.name, ...String(t?.aliases || '').split(',')].some(w => { w = String(w || '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim(); return w.length > 3 && T.includes(` ${w} `); });
  const L = PRESETS.filter(p => p.game).map(p => ({ p, n: on(p.game.home) + on(p.game.away) })).filter(x => x.n).sort((a, b) => b.n - a.n || (a.p.game.date < b.p.game.date ? 1 : -1)); return L[0]?.p || gmPre(S.game) || null;
}
function pcRun(txt) {
  const p = pcMatch(txt), md = p?.game.date || S.game.date, lines = txt.split(/\n+/).map(s => s.trim()).filter(s => /[a-z0-9]/i.test(s)).slice(0, 80);
  // in a line with a date span only the length of the span is looked up, not the days and years of its dates
  return { p, rows: lines.map(l => ({ l, C: pcLine(l, md), N: pcSpan(l, md) ? [+/\b(\d[\d,]*)\s*(?:days?|weeks?|wks?|months?|years?|yrs?)\b/i.exec(l)[1].replace(/,/g, '')].filter(n => n >= 10) : [...new Set([...(l.match(/\d+(?:-\d+)+/g) || []).map(x => +x.replace(/-/g, '')), ...(l.match(/\b\d{1,2}\/\d{1,2}\b(?!\/)/g) || []).map(x => +x.replace('/', '')), ...(l.replace(/\d+(?:[-\/]\d+)+/g, ' ').match(/\d+/g) || []).map(Number)])].filter(n => n >= 10 && n < 100000) })) };
}
function pcHTML(X, D) {
  const all = X.rows.flatMap(r => r.C), ok = all.filter(c => c.ok).length, g = X.p?.game;
  const ours = n => { if (!D) return ''; const e = D.outs.flatMap(o => D.outcomes[o].entries.filter(e => e.n === n).map(e => e.t))[0], b = D.base.find(b => b.n === n); return e || b?.t || ''; };
  return `<p class="pc-sum">${all.length ? `<b>${ok} of ${all.length}</b> claims are right` : 'No line has a claim to work out, such as "Name = 74"'}${g ? `. Match: ${esc(g.home.name)} vs ${esc(g.away.name)}, ${esc(g.date)}` : ''}</p>
    <ul class="pc-list">${X.rows.map(r => { const o = r.N.map(n => [n, ours(n)]).filter(([, t]) => t).slice(0, 3), st = !r.C.length ? 'na' : r.C.every(c => c.ok) ? 'ok' : 'no';
      return `<li class="${st}"><i aria-hidden="true">${st === 'ok' ? '✓' : st === 'no' ? '✗' : '·'}</i><div><b>${esc(r.l)}</b>${r.C.map(c => `<span${c.ok ? '' : ' class="bad"'}>${esc(c.t)}</span>`).join('')}${o.map(([n, t]) => `<small>${nb(n)} in our decode: ${esc(t)}</small>`).join('')}</div></li>`; }).join('')}</ul>`;
}
let pcSeq = 0;
function renderPostCheck() {
  const el = $('postCheck'); if (!el || el.childElementCount) return;
  el.innerHTML = '<form class="card pc-card" data-postcheck><label class="fld"><span>Check a post</span><textarea name="t" rows="5" maxlength="8000" placeholder="Paste the text of a decode, one claim per line"></textarea></label><button type="submit">Check the numbers</button><div class="pc-out" aria-live="polite"></div></form>';
}
document.addEventListener('submit', e => {
  const f = e.target.closest('[data-postcheck]'); if (!f) return; e.preventDefault(); const txt = f.t.value.trim(), out = f.querySelector('.pc-out'); if (!txt) { toast('Paste the text of a post first'); return; }
  const X = pcRun(txt), id = ++pcSeq; out.innerHTML = pcHTML(X, null); if (!X.p) return;
  const g = loadGame(clone(X.p.game)), keep = S.game; let st; S.game = g; try { st = engineSettings(); } finally { S.game = keep; }
  analyzeAsync(g, st).then(D => { if (id === pcSeq && D?.outs) out.innerHTML = pcHTML(X, D); }).catch(() => {});
});
;
/* js/app/plot.js */
/* ---------- Plot: story links that are tied to the teams (shown on its own; never changes the pick) ---------- */
const PROV = ['Alberta', 'British Columbia', 'Manitoba', 'Ontario', 'Quebec', 'Nova Scotia', 'Saskatchewan'];
const EV_KEYS = Object.keys(EVENT_TIES).sort((a, b) => b.length - a.length);
const reEsc = s => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

// everything that names a team: name, nicknames, city, state, country, arena and league
function teamWords(side) {
  const g = S.game, t = g[side], city = t.city || '', venue = side === 'home' ? (g.phrases || [])[0] || '' : '';
  const country = PROV.some(p => city.includes(p)) ? 'Canada' : /England|Scotland|Wales/.test(city) ? 'England' : '';
  return [t.name, t.aliases, city, country, venue, SPORTS[g.sport]?.label || ''].join(' | ');
}
function plotTie() {
  const words = { home: teamWords('home'), away: teamWords('away') };
  return ev => { for (const side of ['home', 'away']) for (const tag of EVENT_TIES[ev].tags) if (new RegExp(`\\b${reEsc(tag)}\\b`, 'i').test(words[side])) return { side, tag, note: EVENT_TIES[ev].notes?.[tag] || '' }; return null; };
}
// Plot runs its own check with every tagged event switched on, so the event settings can't hide a story.
// It's display only: the main decode (R) is left as it is. That second decode runs in the background thread
// (plotWarm) and is kept on R, so drawing the Decode page never waits for it.
function plotSettings() {
  const tie = plotTie(), names = new Set(), evs = [];
  for (const e of [...(S.set.events || []), ...EVENTS_DEFAULT]) if (EVENT_TIES[e.name] && !names.has(e.name) && tie(e.name)) { names.add(e.name); evs.push({ ...e, on: true }); }
  return { ...engineSettings(), useEvents: true, evGroups: {}, events: evs };
}
function plotWarm() {
  const r = R, g = S.game; if (!r || r.__plotP || r.__plotBusy) return; Object.defineProperty(r, '__plotBusy', { value: true, configurable: true });
  const done = P => { if (R !== r) return; Object.defineProperty(r, '__plotP', { value: P || r, configurable: true });
    const box = $('plotBox'); if (box) { const tmp = document.createElement('div'); tmp.innerHTML = plotHTML(); box.replaceWith(tmp.firstElementChild); } };
  (typeof analyzeAsync === 'function' ? analyzeAsync(clone(g), plotSettings()) : Promise.resolve().then(() => GE.analyze(clone(g), plotSettings()))).then(done, () => done(null));
}
function plotLinks() {
  const g = S.game, seen = new Set(), out = [], tie = plotTie();
  const coaches = (g.people || []).filter(p => p.role === 'coach' && p.name).map(p => ({ p, last: p.name.trim().split(/\s+/).slice(-1)[0] }));
  const P = R.__plotP || R;
  for (const k of R.ranked) for (const m of P.outcomes[k]?.matches || []) for (const h of m.sc.hits || []) {
    if (h.hop) continue; // only exact links
    let kind = '', why = '';
    if (/^ev_/.test(h.cat)) {
      const ev = EV_KEYS.find(e => h.t.includes(e)); const t = ev && tie(ev); if (!t) continue;
      kind = 'event'; why = `${nm(t.side)}: ${t.note || t.tag}`;
    } else {
      const c = coaches.find(c => h.t.includes(c.p.name) || h.t.includes(`"${c.last}"`));
      if (c) { kind = 'coach'; why = `${c.p.name}, ${nm(c.p.side)} coach`; }
      else if (h.cat === 'team' && /^"/.test(h.t) && h.owner) { kind = 'name'; why = `${nm(h.owner)}'s name`; }
      else continue;
    }
    const key = m.e.t + '|' + h.t; if (seen.has(key)) continue; seen.add(key);
    out.push({ o: k, kind, n: m.e.n, rec: m.e.t, link: h.t, why });
  }
  return out;
}
let plotOpen = false, plTab = 'teams';
function plotHTML() {
  const ready = !!R.__plotP; if (!ready) plotWarm();
  const L = ready ? plotLinks() : [], K = { event: 'Event', coach: 'Coach', name: 'Name' }, order = { event: 0, name: 1, coach: 2 };
  const by = R.ranked.map(o => ({ o, rows: L.filter(x => x.o === o).sort((a, b) => order[a.kind] - order[b.kind]) })).filter(x => x.rows.length);
  const pk = (() => { try { return pagePeaks().length; } catch (e) { return 0; } })(); const ot = (() => { try { return otPoints().length; } catch (e) { return 0; } })();
  return `<details class="plot" id="plotBox"${plotOpen ? ' open' : ''}>
    <summary><span class="pl-t">Plot</span><span class="pl-c">${!ready ? '<i>reading…</i>' : L.length + pk + ot ? '' : '<i>none found</i>'}</span></summary>
    <div class="pl-body">${plotOpen && ready ? plotBodyHTML(L, by, K) : ''}</div></details>`;
}
// the body (in tabs: teams, players, the people around the match, numbers and, once it is played, the result) is only built when the box is opened
function plotBodyHTML(L, by, K) {
  const teams = () => `${themeHTML()}${peakHTML()}${otHTML()}<h3 class="pl-h">Team stories</h3><p class="muted small">Shown on its own. It does not change the pick or the shares. An event only appears when it belongs to one of the teams (its city, state, country, nickname or arena).</p>
    ${by.map(({ o, rows }) => `<h3 style="--c:${OC[o]}">If ${esc(R.outcomes[o].label)}</h3><ul class="pl-list">${rows.map(x => `<li class="pk-${x.kind}">
      <span class="pl-k">${K[x.kind]}</span><div><b>${esc(x.rec)}</b><span class="pl-l">${esc(x.link)}</span><small>${esc(x.why)}</small></div></li>`).join('')}</ul>`).join('') || '<p class="muted">No story links for this match yet.</p>'}
    ${anchorsHTML()}${doublesHTML()}`;
  const after = gmAfterHTML(), tabs = [['teams', 'Teams', teams], ['players', 'Players', () => storiesHTML() + firstHTML()], ['people', 'People', gmPeopleHTML], ['numbers', 'Numbers', gmNumbersHTML], ...(after ? [['after', 'After the match', () => after]] : [])];
  const on = tabs.find(t => t[0] === plTab) || tabs[0];
  return `<div class="pl-tabs" role="tablist" aria-label="Plot">${tabs.map(t => `<button type="button" role="tab" data-pltab="${t[0]}" aria-selected="${t === on}">${t[1]}</button>`).join('')}</div><div role="tabpanel">${on[2]()}</div>`;
}
document.addEventListener('click', e => { const b = e.target.closest('[data-pltab]'); if (!b) return; plTab = b.dataset.pltab; const box = $('plotBox'), tmp = document.createElement('div'); tmp.innerHTML = plotHTML(); box.replaceWith(tmp.firstElementChild); $('plotBox').querySelector(`[data-pltab="${plTab}"]`)?.focus({ preventScroll: true }); });
document.addEventListener('toggle', e => { if (e.target.id !== 'plotBox') return; plotOpen = e.target.open; const b = e.target.querySelector('.pl-body');
  if (plotOpen && b && !b.childElementCount && R?.__plotP) { const tmp = document.createElement('div'); tmp.innerHTML = plotHTML(); e.target.replaceWith(tmp.firstElementChild); } }, true);

/* ---------- Player stories: a player's or coach's next milestone checked against the story themes ---------- */
const ST_DAY = 864e5, stD = s => new Date(s + 'T12:00:00Z');
function storyCiphers() { const on = Object.keys(CIPHERS).filter(k => (S.set.ciphers || {})[k]); return on.length ? on : ['ord', 'red', 'rev', 'rred']; }
// every value of a phrase in the chosen ciphers: [{n, k}]
const vals = (p, ks) => ks.map(k => ({ n: gem(p, k), k })).filter(x => x.n > 0);
const cn = k => CIPHERS[k]?.short || k;
// the numbers a person brings to the game: next milestone, current total, next season number, age, jersey
function personNumbers(p, sport) {
  const N = [], add = (n, what, main, rec) => { n = +n; if (Number.isInteger(n) && n > 0) N.push({ n, what, main: !!main, rec: !!rec, unit }); };
  const unit = p.role === 'coach' ? 'win' : p.gw != null && p.gw !== '' ? 'win' : sport === 'mlb' ? 'home run' : sport === 'nba' ? 'point' : 'goal';
  const total = p.role === 'coach' ? p.cw : p.gw != null && p.gw !== '' ? p.gw : p.ga;
  if (total !== '' && total != null && +total >= 0 && !(p.role === 'player' && +p.ga === 0 && (p.gw == null || p.gw === ''))) {
    add(+total + 1, `next career ${unit} is his ${ord(+total + 1)}`, true, true); N[N.length - 1].goalNo = true; add(+total, `on ${total} career ${unit}s`, false, true);
  }
  if (p.role === 'player' && +p.gs >= 0 && p.gs !== '' && p.gs != null && !(p.gw != null && p.gw !== '')) { const nba = sport === 'nba'; add(+p.gs + 1, `next ${unit} is his ${ord(+p.gs + 1)} of the season`, nba, true); if (nba) { N[N.length - 1].goalNo = true; N[N.length - 1].season = true; } }
  if (p.born) { const b = stD(p.born), g = stD(S.game.date); let a = g.getUTCFullYear() - b.getUTCFullYear(); if (g < new Date(Date.UTC(g.getUTCFullYear(), b.getUTCMonth(), b.getUTCDate(), 12))) a--; add(a, `${a} years old`); }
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
// the ways the game date sits from a theme date: years since, days/weeks/months to or from its anniversary
function spansTo(ds, gd) {
  const d = stD(ds), md = ds.slice(4), yr = gd.getUTCFullYear(), out = [];
  let last = stD(yr + md); if (last > gd) last = stD((yr - 1) + md); const next = stD(stD(yr + md) > gd ? yr + md : (yr + 1) + md);
  const yrs = last.getUTCFullYear() - d.getUTCFullYear(), after = Math.round((gd - last) / ST_DAY), before = Math.round((next - gd) / ST_DAY);
  if (yrs > 0) out.push({ n: yrs, kind: 'yrs', rest: after, t: after ? `${yrs} years, ${after} days after` : `exactly ${yrs} years after` });
  if (after > 0) out.push({ n: after, kind: 'd', t: `${after} days after the anniversary of` });
  if (before > 0) out.push({ n: before, kind: 'd', t: `${before} days before the anniversary of` });
  if (after > 0 && after % 7 === 0) out.push({ n: after / 7, kind: 'w', t: `exactly ${after / 7} weeks after the anniversary of` });
  if (before > 0 && before % 7 === 0) out.push({ n: before / 7, kind: 'w', t: `exactly ${before / 7} weeks before the anniversary of` });
  // the whole span since the date itself (not its anniversary): days, exact weeks, exact months
  const tot = Math.round((gd - d) / ST_DAY);
  if (tot > 0) { out.push({ n: tot, kind: 'tot', t: `${tot} days since` }); if (tot % 7 === 0) out.push({ n: tot / 7, kind: 'tot', t: `exactly ${tot / 7} weeks since` }); }
  if (tot > 0 && d.getUTCDate() === gd.getUTCDate()) { const tm = (gd.getUTCFullYear() - d.getUTCFullYear()) * 12 + gd.getUTCMonth() - d.getUTCMonth(); if (tm > 0) out.push({ n: tm, kind: 'tot', t: `exactly ${tm} months since` }); }
  if (d.getUTCDate() === gd.getUTCDate()) { // same day of the month: whole months
    const ma = (gd.getUTCFullYear() - last.getUTCFullYear()) * 12 + gd.getUTCMonth() - last.getUTCMonth(), mb = 12 - ma;
    if (ma > 0 && ma < 12) { out.push({ n: ma, kind: 'm', t: `exactly ${ma} months after the anniversary of` }); out.push({ n: mb, kind: 'm', t: `exactly ${mb} months before the anniversary of` }); }
  }
  return out;
}
function playerStories() {
  const g = S.game, ks = storyCiphers(), gd = stD(g.date), out = [];
  for (const p of (g.people || []).filter(p => p.name && (p.role === 'coach' || p.role === 'player'))) {
    const nums = personNumbers(p, g.sport); if (!nums.some(x => x.main)) continue;
    const forms = [...new Set([p.name, p.name.split(/\s+/).slice(-1)[0], ...String(p.aliases || '').split(',').map(s => s.trim())].filter(s => s && s.length > 2))];
    const nameVals = forms.flatMap(f => vals(f, ks).map(v => ({ ...v, f })));
    for (const T of STORY_THEMES) {
      const links = [], seen = new Set(), push = (t, w, r, gn) => { if (!seen.has(t)) { seen.add(t); links.push({ t, w, r: !!r, gn: !!gn }); } };
      const phr = T.phrases.flatMap(ph => vals(ph, ks).map(v => ({ ...v, ph })));
      for (const x of nums) {
        for (const [n, lab] of T.keys) if (n === x.n) push(`${x.what} = ${n} (${lab})`, x.main ? 3 : 2, x.rec, x.goalNo);
        for (const v of phr) if (v.n === x.n && v.n >= 10) push(`${x.what} ↔ "${v.ph}" = ${v.n} (${cn(v.k)})`, x.main ? 2 : 1, x.rec, x.goalNo);
      }
      for (const a of nameVals) for (const b of phr) if (a.n === b.n && a.n >= 20) push(`"${a.f}" = ${a.n} (${cn(a.k)}) = "${b.ph}" (${cn(b.k)})`, 1);
      for (const a of nameVals) for (const [n, lab] of T.keys) if (a.n === n && n >= 10) push(`"${a.f}" = ${n} (${cn(a.k)}) (${lab})`, 1);
      // "N years, D days": the leftover days must tie to the player too, or the link does not count
      const restTie = d => nums.find(x => x.n === d) || nameVals.find(a => a.n === d && d >= 10);
      for (const [dn, ds] of T.dates.filter(([dn]) => /skull and bones|bonesm[ae]n|yale founded|huntington russell|alphonso taft|walter camp|9\/11|world trade center|\bwtc\b|bin laden/i.test(dn))) for (const sp0 of spansTo(ds, gd)) {
        let sp = sp0;
        if (sp.kind === 'yrs' && sp.rest) { const r = restTie(sp.rest); if (!r) continue; sp = { ...sp, t: `${sp.t.replace(/ after$/, '')} (${sp.rest} = ${r.what || `"${r.f}" (${cn(r.k)})`}) after` }; }
        for (const x of nums) if (sp.n === x.n && (sp.kind === 'tot' ? x.rec && sp.n >= 10 : x.game ? sp.n >= 2 : sp.kind === 'yrs' ? sp.n >= 10 : sp.n > 0)) push(`${x.what}: ${sp.t} ${dn}`, x.game ? (sp.kind === 'yrs' ? 2 : 3) : x.main || x.goalNo ? 3 : 1, x.rec, x.goalNo);
        for (const a of nameVals) if ((sp.kind === 'yrs' || sp.kind === 'tot') && sp.n === a.n && sp.n >= 10) push(`"${a.f}" = ${sp.n} (${cn(a.k)}): ${sp.t} ${dn}`, 1);
      }
      const score = links.reduce((s, l) => s + l.w, 0);
      if (links.some(l => l.r) && links.length >= 3 && score >= 5) { // a story must touch the record itself
        const m = nums.find(x => x.main), key = T.keys.find(([n]) => n === m.n);
        out.push({ p, T, links: links.sort((a, b) => b.gn - a.gn || b.r - a.r || b.w - a.w), score, goal: links.filter(l => l.gn), game: links.filter(l => l.r && /\d(st|nd|rd|th) (career |home |road )?game.*: /.test(l.t) && !/↔/.test(l.t)).sort((a, b) => b.w - a.w)[0], head: `${p.name} can ${m.unit === 'win' ? 'earn' : m.unit === 'home run' ? 'hit' : 'score'} ${m.season ? 'season' : 'career'} ${m.unit} ${m.n}${key ? ` (${key[1]})` : ''}` });
      }
    }
  }
  return out.sort((a, b) => b.score - a.score);
}
function storiesHTML() {
  let L = []; try { L = playerStories(); } catch (e) {}
  if (!L.length) return '<h3 class="pl-h">Player stories</h3><p class="muted small">No player or coach milestone ties to a story theme here yet. Stories need career totals (goals, wins) in the match file.</p>';
  return `<h3 class="pl-h">Player stories</h3><ul class="pl-list">${L.slice(0, 4).map(s => `<li class="pk-story"><span class="pl-k">${esc(s.T.name.split(' /')[0])}</span><div>
    <b>${esc(s.head)}</b>${s.game ? `<span class="pl-l">Span: ${esc(s.game.t.split(':')[0])} – ${esc(s.game.t.split(': ').slice(1).join(': '))}</span>` : ''}<small>${esc(nm(s.p.side))}</small><ul class="pl-sub">${s.links.slice(0, 4).map(l => `<li${l.gn ? ' class="gn"' : ''}>${esc(l.t)}</li>`).join('')}</ul></div></li>`).join('')}</ul>`;
}

/* ---------- First goalscorer: first-goal phrases checked against each player (display only) ---------- */
const big = k => !/red/i.test(k) && !/red/i.test(CIPHERS[k]?.name || '');
function firstScorerStories() {
  const g = S.game, ks = storyCiphers(), out = [];
  const fp = FIRST_PHRASES.map(ph => ({ ph, v: Object.fromEntries(ks.map(k => [k, gem(ph, k)])) }));
  const themeVals = STORY_THEMES.flatMap(T => [...T.phrases.flatMap(ph => ks.map(k => ({ n: gem(ph, k), k, ph, T }))), ...T.keys.map(([n, lab]) => ({ n, k: null, ph: lab, T }))]);
  for (const p of (g.people || []).filter(p => p.role === 'player' && p.name && (p.gw == null || p.gw === ''))) {
    if (+p.ga === 0 && p.ga !== '' && p.ga != null && !(+p.gs > 0)) continue; // goalies kept as ga 0 in older files
    const forms = [...new Set([p.name, p.name.split(/\s+/).slice(-1)[0], ...String(p.aliases || '').split(',').map(s => s.trim())].filter(s => s && s.length > 2))];
    const nums = personNumbers(p, g.sport).filter(x => x.n >= 10);
    const nameBig = forms.flatMap(f => ks.filter(big).map(k => ({ n: gem(f, k), k, f }))).filter(v => v.n >= 60);
    const links = [], seen = new Set(), push = (t, w) => { if (!seen.has(t)) { seen.add(t); links.push({ t, w }); } };
    for (const f of fp) {
      for (const nf of forms) {
        const same = ks.filter(k => f.v[k] >= 20 && f.v[k] === gem(nf, k));
        if (same.length >= 2) push(`"${f.ph}" = "${nf}" in ${same.length} ciphers (${same.map(k => `${cn(k)} ${f.v[k]}`).join(', ')})`, 4);
        // single matches only count in the big-number ciphers (reductions collide too often)
        else for (const k of ks.filter(big)) for (const k2 of ks.filter(big)) if (f.v[k] >= 60 && f.v[k] === gem(nf, k2)) push(`"${f.ph}" = ${f.v[k]} (${cn(k)}) = "${nf}" (${cn(k2)})`, 2);
        // the same two numbers in swapped ciphers
        for (const [a, b] of [['red', 'rred'], ['ord', 'rev']]) if (ks.includes(a) && ks.includes(b) && f.v[a] >= 20 && f.v[a] === gem(nf, b) && f.v[b] === gem(nf, a)) push(`"${f.ph}" and "${nf}" swap the same pair: ${f.v[a]} / ${f.v[b]} (${cn(a)} ↔ ${cn(b)})`, 3);
      }
      for (const x of nums) for (const k of ks) if (f.v[k] === x.n && (big(k) || x.n === +p.jersey)) push(`"${f.ph}" = ${x.n} (${cn(k)}) ↔ ${x.what}`, x.game ? 2 : 1);
      // a theme only joins in when the phrase, the theme and the player's own name all share the number
      for (const t of themeVals) for (const k of ks.filter(big)) { const own = nameBig.find(v => v.n === t.n); if (own && f.v[k] === t.n && (!t.k || big(t.k))) push(`"${f.ph}" = ${t.n} (${cn(k)}) = ${t.k ? `"${t.ph}" (${cn(t.k)})` : t.ph} = "${own.f}" (${cn(own.k)}) · ${t.T.name}`, 1); }
    }
    const score = links.reduce((s, l) => s + l.w, 0), strong = links.filter(l => l.w >= 3).length, name = links.filter(l => l.w >= 2).length;
    if (strong >= 1 && name >= 3) out.push({ p, links: links.sort((a, b) => b.w - a.w), score });
  }
  return out.sort((a, b) => b.score - a.score);
}
function firstHTML() {
  if (S.game.sport === 'nba') return ''; // first-goal phrases are about goals
  let L = []; try { L = firstScorerStories(); } catch (e) {}
  if (!L.length) return '';
  return `<h3 class="pl-h">First goalscorer</h3><ul class="pl-list">${L.slice(0, 4).map(s => `<li class="pk-first"><span class="pl-k">First goal</span><div>
    <b>${esc(s.p.name)} to score first</b><small>${esc(nm(s.p.side))}</small><ul class="pl-sub">${s.links.slice(0, 4).map(l => `<li>${esc(l.t)}</li>`).join('')}</ul></div></li>`).join('')}</ul>`;
}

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
const PATTERNS = {"nhl":{"dW.oW + xL.oW":[48,27,-1],"dW.oL":[136,76,-1],"fG.own + ~nW.oW":[94,55,1],"nW.oW + ~fG.own":[94,55,-1],"dW.oW + nW.oW":[51,31,-1],"dL.oW":[207,115,1],"xL.oL + ~fG.own":[47,26,1],"fG.own + xL.oL":[47,26,-1],"fG.own + ~xL.oL":[47,26,-1],"sW.oW":[349,201,1],"nL.oL":[514,287,-1],"nL.oL + nL.oW":[66,38,-1],"dW.oW + ~nW.oW":[48,27,-1],"nW.oW + ~dW.oW":[48,27,1],"gp.date + xL.oL":[51,29,-1],"gp.date + ~nW.oW":[115,64,1],"gp.date + ~xL.oL":[51,29,-1],"xL.oL + xL.oW":[126,75,1],"xL.oL + ~nW.oL":[63,35,1],"xL.oL + ~xL.oW":[126,75,-1],"xL.oW + ~xL.oL":[126,75,1],"nW.oL + xL.oL":[63,35,-1],"nW.oL + ~xL.oL":[63,35,-1],"nW.oW + ~gp.date":[115,64,-1],"xL.oL + ~gp.date":[51,29,1],"nW.oW + ~dL.oW":[44,25,-1],"xL.oW + ~nL.oL":[87,51,1],"dL.oW + ~nW.oW":[44,25,1],"gp.date + nW.oL":[40,23,1],"nL.oL + nW.oW":[144,83,-1],"nL.oL + ~xL.oW":[87,51,-1],"xL.oW + ~dW.oW":[42,24,1],"dW.oW + ~xL.oW":[42,24,-1],"fG.own + xL.oW":[65,38,1],"xL.oW + ~sW.oW":[63,41,-1],"dL.oW + sW.oW":[42,25,1],"sW.oW + ~xL.oW":[63,41,1],"dW.oW + nL.oW":[44,25,-1],"xL.oW + ~fG.own":[63,37,1],"fG.own + ~xL.oW":[63,37,-1],"fG.opp + nL.oW":[58,32,-1],"fG.own + nL.oW":[48,27,1],"nL.oL + xL.oW":[76,47,-1],"vL.oW":[61,34,1],"nL.oW + ~nL.oL":[53,33,1],"nL.oL + ~nL.oW":[53,33,-1],"sW.oW + xL.oW":[83,48,1],"sW.oW + ~nW.oL":[43,24,1],"nW.oL + ~sW.oW":[43,24,-1],"sW.oW + ~nL.oW":[50,31,1],"nL.oW + ~sW.oW":[50,31,-1],"vW.own":[191,112,1],"gp.own + nL.oW":[59,33,1],"gp.own + xL.oW":[73,49,1],"vW.own + ~vL.opp":[191,112,1],"vL.opp":[191,112,-1],"vL.opp + ~vW.own":[191,112,-1],"gp.opp + ~nW.opp":[45,27,-1],"nW.oW + ~gp.own":[92,51,-1],"gp.own + nW.opp":[51,30,1],"gp.own + ~nW.oW":[92,51,1],"nW.opp + ~gp.opp":[45,27,1],"gp.date + gp.own":[42,24,-1],"fG.opp + nW.oW":[85,48,-1],"fG.own + gp.own":[42,28,1],"nW.oW + nW.opp":[49,29,-1],"nL.oW + ~xL.date":[54,31,-1],"xL.date + ~nL.oW":[54,31,1],"gp.opp + xL.oL":[44,25,1],"gp.opp + ~xL.oL":[44,25,1],"xL.oL + ~gp.opp":[44,25,-1],"dW.date":[133,79,-1],"gp.opp + nW.date":[65,36,-1],"xL.oW + ~gp.opp":[59,35,1],"gp.opp + ~xL.oW":[59,35,-1],"nW.own + ~gp.own":[44,30,1],"gp.own + ~nW.own":[44,30,-1],"nL.date + ~gp.opp":[61,37,1],"gp.opp + ~nL.date":[61,37,-1],"gp.opp + xL.oW":[63,37,1],"xL.date + ~gp.opp":[57,36,1],"gp.opp + ~xL.date":[57,36,-1],"gp.opp + gp.own":[54,39,1],"xL.oW + ~nL.date":[48,29,1],"nL.date + nW.opp":[45,26,1],"nL.date + ~xL.oW":[48,29,-1],"nL.date + nW.oW":[63,35,-1],"nW.date + xL.date":[50,29,1],"nL.oW + ~nL.date":[52,32,1],"nL.date + ~nL.oW":[52,32,-1],"nW.oW + xL.date":[85,49,1],"nW.oW + ~xL.date":[76,46,-1],"xL.date + ~nW.oW":[76,46,1],"nW.oW + ~nL.date":[68,40,1],"nL.date + ~nW.oW":[68,40,-1],"gp.own + nW.own":[49,29,1],"vL.dom":[49,29,1],"vL.dom + ~vW.dom":[49,29,1],"vW.dom":[49,29,-1],"vW.dom + ~vL.dom":[49,29,-1],"nW.date + ~xL.own":[41,26,-1],"xL.own + ~nW.date":[41,26,1],"gp.own + xL.date":[60,33,1],"xL.date + ~gp.own":[70,39,-1],"gp.own + ~xL.date":[70,39,1],"nW.opp + ~gp.own":[49,28,1],"gp.own + ~nW.opp":[49,28,-1],"nL.own + nW.oW":[43,25,1],"nL.own + xL.date":[40,24,1],"nW.own + xL.date":[43,25,1],"gp.own + ~nL.date":[60,38,1],"gp.opp + nL.date":[52,32,-1],"nL.date + ~gp.own":[60,38,-1],"nL.date + ~nW.date":[48,27,-1],"nW.date + ~nL.date":[48,27,1],"gp.own + nW.date":[62,35,-1],"nW.date + xL.opp":[41,23,-1],"nW.own + ~gp.opp":[44,29,1],"gp.opp + ~nW.own":[44,29,-1],"nL.oW + sW.date":[45,29,-1],"nL.date + nL.oL":[42,24,-1],"nL.oL + ~xL.date":[42,24,-1],"xL.date + ~nL.oL":[42,24,1],"gp.own + ~nL.oL":[41,23,1],"nL.oL + ~gp.own":[41,23,-1],"gp.opp + ~sW.date":[53,30,-1],"nW.opp + sW.date":[43,25,1],"sW.date + ~gp.opp":[53,30,1],"nW.oW + ~sW.date":[52,35,1],"gp.opp + sW.date":[51,30,-1],"sW.date + ~nW.oW":[52,35,-1],"sW.date + ~nW.date":[45,25,1],"nW.date + ~sW.date":[45,25,-1],"sW.date + ~xL.date":[64,40,1],"xL.date + ~sW.date":[64,40,-1],"gp.own + sW.date":[47,27,1],"nW.oW + sW.date":[46,26,-1],"nL.date + nW.date":[46,26,1],"nW.own + ~nL.date":[40,24,1],"nL.date + ~nW.own":[40,24,-1],"fG.dom":[59,37,-1]},"since":"2026-12-23"};
;
/* js/data/anchors.js */
/* Special dates from Gematrinator's posts (59 read on 25 Dec 2026), each day checked against Wikipedia. Kept apart from events.js,
   because the decode counts those and these are display only. `trial`: the kind of link that did better than expected in both halves
   of the past-games test (name = a team's name, win = the number of its next win of the season). Used by js/app/anchors.js. */
const ANCHORS = [
  ['the birth of William Huntington Russell (Skull and Bones founder)', '1809-08-12'], ['the birth of Alphonso Taft (Skull and Bones founder)', '1810-11-05'], ['the death of Alphonso Taft (Skull and Bones founder)', '1891-05-21'],
  ['the birth of Walter Camp (Bonesman, father of American football)', '1859-04-07', 'win'], ['the death of Walter Camp (Bonesman, father of American football)', '1925-03-14'],
  ['the birth of John F. Kennedy', '1917-05-29'], ['the assassination of John F. Kennedy', '1963-11-22'], ['the birth of Lee Harvey Oswald', '1939-10-18'], ['the shooting of Lee Harvey Oswald', '1963-11-24'],
  ['the eclipse over America of 1918', '1918-06-08'], ['the total eclipse of May 1919', '1919-05-29'], ['the annular eclipse of Nov 1919', '1919-11-22'], ['the total eclipse of Jul 1991', '1991-07-11'],
  ['the total eclipse of Dec 2020', '2020-12-14'], ['the lunar "Revelation Eclipse" of May 2021', '2021-05-26'], ['the first eclipse of Saros 136', '1360-06-14'],
  ["the opening of the Georgia Guidestones", '1980-03-22'], ['the shooting of Abraham Lincoln', '1865-04-14', 'name'], ['the Day the Music Died', '1959-02-03'], ['the birth of Neil Armstrong', '1930-08-05'],
  ['the birth of Francis Scott Key', '1779-08-01'], ["the founding of the Church of Satan", '1966-04-30'], ['the birth of Anton LaVey', '1930-04-11'], ['the death of Pope Benedict XVI', '2022-12-31'],
  ["the founding of the Green Bay Packers", '1919-08-11'], ['the death of Kobe Bryant', '2020-01-26'], ['the Atlanta Olympic Park bombing', '1996-07-27'], ['the birth of Adolf Hitler', '1889-04-20'],
  ["the Pope's approval of the Jesuits", '1540-09-27', 'win']
].map(([name, date, trial]) => ({ name, date, trial: trial || '' }));
const ANCHORS_SINCE = '2026-12-24'; // games after this day are the live trial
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
const PT_AIM = { own: 'its own name', opp: "the opponent's name", date: 'the date', dom: 'the day of the month', doy: 'the day of the year, or the days left', oW: "the opponent's win number", oL: "the opponent's loss number" };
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
  const [y, m, d] = g.date.split('-').map(Number), yy = y % 100, dg = x => String(x).split('').reduce((a, b) => a + +b, 0), doy = ptDays(`${y - 1}-12-31`, g.date), len = ptDays(`${y - 1}-12-31`, `${y}-12-31`);
  T.own = ptNames(me, us); T.opp = ptNames(op, us); T.dom = new Set([d]); T.doy = new Set([doy, len - doy]);
  T.date = new Set([m + d + 20 + yy, m + d + dg(y), m + d + yy, dg(m) + dg(d) + dg(y), m + d, +`${m}${d}`, +`${d}${m}`]);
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
// the live trial: finished games after the patterns were learnt
let PT_TRIAL = null;
function ptTrial() {
  if (PT_TRIAL) return PT_TRIAL; const res = new Map((typeof TRACK_RESULTS !== 'undefined' ? TRACK_RESULTS : []).map(r => [r.id, r])); let n = 0, k = 0;
  for (const p of PRESETS) { const r = res.get(p.id), g = p.game; if (!r || g.date <= PATTERNS.since || !PATTERNS[g.sport]) continue; const s = ptSide(ptFind(g)); if (s) { n++; k += s === (r.h > r.a ? 'home' : 'away'); } }
  return PT_TRIAL = { n, k };
}
function patternsHTML() {
  const g = S.game, L = ptFind(g); if (!L.length) return ''; const to = ptSide(L), T = ptTrial();
  return `<section class="pt" aria-label="Patterns"><h2>Pattern recognised</h2><p>${to ? `Points to <b style="--c:${OC[to]}">${esc(g[to].name)}</b>` : 'Points both ways'}</p>
    <ul>${L.slice(0, 3).map(x => `<li>${x.t.map(s => `<div><span class="sg-n num">${s.n}</span><b>${esc(s.who)}: ${esc(s.t)}</b></div>`).join('')}<small>Came true in ${x.k} of ${x.n} past games.</small></li>`).join('')}</ul>
    <p>${g.date <= PATTERNS.since ? 'This match helped teach the pattern, so it proves nothing here.' : 'On trial, so it doesn’t change the pick.'}${T.n ? ` Right in ${T.k} of ${T.n} games so far.` : ''}</p></section>`;
}
;
/* js/app/anchors.js */
/* ---------- Special dates and team counts (Decode; display only, never changes the pick) ----------
   Dates: the days, or exact weeks, from the match to the anniversary of a special date (js/data/anchors.js), when that number is
   exactly a team's name or the number of its next win. Counts: all-time wins and losses, days without a new win and wins against
   this opponent, when the number is a famous one, a name in the match or the match day. Every link has a team's own number or name in it. */
function anSpans(md, date) { // [{n, t}] from the last and to the next anniversary; 12 and up
  const G = stD(date), Y = G.getUTCFullYear(), at = y => stD(`${y}-${md}`), a = at(Y) > G ? at(Y - 1) : at(Y), b = at(a.getUTCFullYear() + 1), out = [];
  for (const [d, w] of [[Math.round((G - a) / ST_DAY), 'after'], [Math.round((b - G) / ST_DAY), 'before']]) {
    if (d >= 12) out.push({ n: d, t: `${d} days ${w}` }); if (d % 7 === 0 && d / 7 >= 12) out.push({ n: d / 7, t: `exactly ${d / 7} weeks ${w}` });
  }
  return out;
}
const anSeason = (g, side) => (g.records || []).find(r => r.side === side && r.split === 'season' && r.w !== '' && r.w != null);
const anUS = g => ['nhl', 'nba', 'nfl', 'mlb'].includes(g.sport);
function anHits(g, side, kind, spans) { // the spans that are this team's name ("name") or its next win ("win")
  const r = anSeason(g, side), w = r ? +r.w + 1 : 0, V = ptNames(g[side], anUS(g));
  return spans.filter(s => kind === 'win' ? s.n === w : V.has(s.n));
}
function anName(g, side, n) { // which of the team's names has the value
  const t = g[side], nick = anUS(g) ? String(t.aliases || '').split(',')[0].trim() : '', city = nick && t.name.endsWith(nick) ? t.name.slice(0, -nick.length).trim() : '';
  for (const ph of [t.name, nick, city].filter(Boolean)) for (const k of ['ord', 'rev', 'red', 'rred']) if (GE.gem(ph, k) === n) return `"${ph}" (${cn(k)})`;
  return 'its name';
}
// every special date that lands on a team; dates on the same day of the year are one entry
function anLinks(g, side) {
  const by = new Map(); for (const a of ANCHORS) { const k = a.date.slice(5); by.set(k, [...(by.get(k) || []), a.name]); }
  const out = [];
  for (const [md, names] of by) { const S = anSpans(md, g.date), who = names.join(' and ');
    for (const s of anHits(g, side, 'win', S)) out.push({ n: s.n, w: 1, t: `${cap1(s.t)} the anniversary of ${who}. A win is number ${s.n}` });
    for (const s of anHits(g, side, 'name', S)) out.push({ n: s.n, w: 0, t: `${cap1(s.t)} the anniversary of ${who}. ${anName(g, side, s.n)} = ${s.n}` }); }
  return out.sort((a, b) => b.w - a.w || b.n - a.n);
}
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
  const g = S.game, li = f => ['home', 'away'].map(sd => [sd, f(sd)]).filter(([, L]) => L.length), D = li(sd => [...new Set(anLinks(g, sd).map(x => x.t))].slice(0, 3)), C = li(sd => anCounts(g, sd).slice(0, 4));
  const box = (h, k, X) => X.length ? `<h3 class="pl-h">${h}</h3><ul class="pl-list">${X.map(([sd, L]) => gmLi(k, nm(sd), L, 4)).join('')}</ul>` : '';
  return box('Team counts', 'Count', C) + box('Special dates', 'Date', D);
}

/* ---- the live trial: three dates, each with one kind of link. A date counts only when it lands on one team and not the other ---- */
function anTrialFind(g) {
  if (!g?.home?.name || !g.away?.name || !g.date) return [];
  return ANCHORS.filter(a => a.trial).flatMap(a => { const S = anSpans(a.date.slice(5), g.date), h = anHits(g, 'home', a.trial, S), w = anHits(g, 'away', a.trial, S); return !h.length === !w.length ? [] : [{ a, to: h.length ? 'home' : 'away', s: (h[0] || w[0]) }]; });
}
let AN_TRIAL = null;
function anTrial() { // every date link in finished games after the start; a draw is a miss
  if (AN_TRIAL) return AN_TRIAL; const res = new Map((typeof TRACK_RESULTS !== 'undefined' ? TRACK_RESULTS : []).map(r => [r.id, r])); let n = 0, k = 0;
  for (const p of PRESETS) { const r = res.get(p.id), g = p.game; if (!r || g.date <= ANCHORS_SINCE) continue; for (const x of anTrialFind(g)) { n++; k += x.to === (r.h > r.a ? 'home' : r.h < r.a ? 'away' : ''); } }
  return AN_TRIAL = { n, k };
}
function anchorTrialHTML() {
  const g = S.game, L = anTrialFind(g); if (!L.length) return ''; const T = anTrial(), to = ptSide(L);
  return `<section class="pt" aria-label="Special date"><h2>Special date</h2><p>${to ? `Points to <b style="--c:${OC[to]}">${esc(g[to].name)}</b>` : 'Points both ways'}</p>
    <ul>${L.map(x => `<li><div><span class="sg-n num">${x.s.n}</span><b>${esc(cap1(x.s.t))} the anniversary of ${esc(x.a.name)}</b></div><small>${esc(g[x.to].name)}: ${x.a.trial === 'win' ? `a win is number ${x.s.n}` : `${esc(anName(g, x.to, x.s.n))} = ${x.s.n}`}</small></li>`).join('')}</ul>
    <p>On trial, so it doesn’t change the pick.${T.n ? ` Right in ${T.k} of ${T.n} so far.` : ''}</p></section>`;
}
;
/* js/app/signs.js */
/* ---------- Rare signs (Decode and Today; display only, never changes the pick) ----------
   A coach's career counts tonight: his game number, wins and losses, with this team and including playoffs, each as it stands
   after a win or a loss. A count is a sign when it is a famous number, his own birthday, the exact span to a coach's birthday,
   a number of the day, or the exact value of a name in this match. Counts of 100 and up only, and every hit is exact.
   Shown only when it is rare: a famous number, his birthday, or two of his counts that hit for the same result. It points to a
   team only when two or more counts agree (one count alone picked the winner in 4 of 9 finished games). */
const SG_FAMOUS = { 322: 'Skull and Bones number', 911: '9/11' };
const SG_WORDS = { 666: ['The Beast', 'Mark of the Beast', 'Number of the Beast'], 322: ['Skull and Bones', 'The Order'] };
const sgFamous = n => SG_FAMOUS[n] || (/^(\d)\1\1+$/.test(n) ? n === 666 ? 'the number of the Beast' : `repeating ${String(n)[0]}s` : '');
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
    const C = sgCounts(p, g), fam = C.filter(c => sgFamous(c.n)).map(c => c.n), words = [g.home.name, g.away.name, ...P.map(q => q.name), ...fam.flatMap(n => SG_WORDS[n] || [])], V = gmVals(words.map(ph => ({ ph })), ks), L = [];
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
    if (fam.includes(666)) for (const r of (g.records || []).filter(r => r.split === 'season' && r.side === p.side && !(+r.o || +r.t || +r.d))) for (const [a, b, when, t] of [[+r.w + 1, +r.l, 'win', 'improve'], [+r.w, +r.l + 1, 'loss', 'drop']]) if (a === 2 * b) L.push({ n: null, when, t: `${g[p.side].name} ${t} to ${a}-${b}`, H: ['exactly two thirds, 0.666 repeating'] });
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
/* js/app/mind-map.js */
/* ---------- Mind map: the whole decode as one picture ----------
   Centre = the match. Then each result (sized by its share), its strongest record numbers,
   and the sources that land on each number, with an icon for the kind
   of source. Peak links are gold. "Save image" downloads it as a PNG. Display only. */

// 24x24 line icons (stroke paths)
const MM_ICONS = {
  team: 'M12 3l7 3v5c0 5-3.5 8-7 10-3.5-2-7-5-7-10V6z',
  name: 'M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM4 21c0-4 3.6-7 8-7s8 3 8 7',
  date: 'M4 6h16v14H4zM4 10h16M8 3v4M16 3v4',
  clock: 'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zM12 7v5l3 2',
  star: 'M12 3l2.7 5.6 6.1.9-4.4 4.3 1 6.1L12 17l-5.4 2.9 1-6.1L3.2 9.5l6.1-.9z',
  moon: 'M20 14.5A8 8 0 1 1 9.5 4a6.5 6.5 0 0 0 10.5 10.5z',
  hash: 'M5 9h14M5 15h14M10 4L8 20M16 4l-2 16',
  book: 'M4 5a2 2 0 0 1 2-2h13v16H6a2 2 0 0 0-2 2zM4 19V5',
  cake: 'M4 20h16v-7H4zM4 16c2.7 0 2.7-1.5 5.3-1.5S12 16 14.7 16s2.6-1.5 5.3-1.5M12 13V9M12 6v.5',
  trophy: 'M8 4h8v5a4 4 0 0 1-8 0zM8 6H5a3 3 0 0 0 3 4M16 6h3a3 3 0 0 1-3 4M12 13v4M8 20h8',
  link: 'M10 14a4 4 0 0 0 5.7 0l3-3a4 4 0 0 0-5.7-5.7l-1 1M14 10a4 4 0 0 0-5.7 0l-3 3a4 4 0 0 0 5.7 5.7l1-1',
  bolt: 'M13 2L4 14h7l-1 8 9-12h-7z'
};
const mmIcon = cat => {
  if (!cat) return 'link';
  if (cat.startsWith('ev_')) return 'star';
  return ({ team: 'team', club: 'team', name: 'name', datec: 'date', doy: 'date', season: 'date', ann: 'date', teamdate: 'clock', drought: 'clock', chain: 'clock',
    sky: 'moon', num: 'hash', count: 'hash', jersey: 'hash', custom: 'hash', age: 'cake', bday: 'cake', lib: 'book', phrase: 'book', venue: 'book', echo: 'link', pmile: 'trophy', ahead: 'bolt' })[cat] || 'link';
};
const mmCut = (s, n) => { s = String(s); return s.length > n ? s.slice(0, n - 1).trimEnd() + '…' : s; };
const mmNick = s => { s = String(s); if (s.length <= 13) return s; const w = s.split(' '); return mmCut(w.length > 1 ? w[w.length - 1] : s, 13); };
// "Carolina Hurricanes (season) can move to 51 points" -> "Hurricanes 51 points"; venue splits keep a short tag
const mmRec = t => { const m = /^(.+?) \(([^)]+)\) can (?:\w+ )*?(?:to|on) (\d+) (.+)$/.exec(t); if (!m) return mmCut(t, 24);
  const v = { 'at home': ' (home)', 'on the road': ' (road)' }[m[2]] || (m[2] === 'season' ? '' : ` (${m[2]})`); return mmCut(`${mmNick(m[1])} ${m[3]} ${m[4]}${v}`, 30); };
const mmVar = (name, fb) => (getComputedStyle(document.documentElement).getPropertyValue(name) || '').trim() || fb;

function mindData(recN = 4, hitN = 3) {
  const peak = typeof isPeak === 'function' ? isPeak : () => false;
  return R.outs.map(o => {
    const x = R.outcomes[o];
    const recs = x.matches.map(m => {
      const hits = m.sc.hits.slice().sort((a, b) => (peak(o, b) - peak(o, a)) || (a.hop - b.hop) || ((b.wt || 0) - (a.wt || 0)));
      const pick = [], cats = new Set();
      for (const h of hits) { if (pick.length >= hitN) break; if (cats.has(h.cat) && hits.length > hitN && !peak(o, h)) continue; pick.push(h); cats.add(h.cat); }
      for (const h of hits) { if (pick.length >= hitN) break; if (!pick.includes(h)) pick.push(h); }
      return { m, hits: pick, all: hits, more: m.sc.hits.length - pick.length, peak: pick.some(h => peak(o, h)) };
    }).sort((a, b) => (b.peak - a.peak));
    return { o, x, recs: recs.slice(0, recN), total: recs.length };
  });
}

let mmIdx = {};
function mindSVG(opt = {}) {
  const fold = opt.fold || new Set(); mmIdx = {};
  const C = { ink: mmVar('--ink', '#e8ecf3'), ink2: mmVar('--ink-2', '#aab3c2'), ink3: mmVar('--ink-3', '#7d8798'), line: mmVar('--line', '#2a3140'), bg: mmVar('--bg-1', '#12161f'), bg2: mmVar('--bg-2', '#1a1f2b'),
    gold: '#f5c76b', oc: { home: mmVar('--home', '#38c6d9'), away: mmVar('--away', '#ff8a65'), draw: mmVar('--draw', '#c9ced8') } };
  const D = mindData(opt.more ? 8 : 4, opt.more ? 6 : 3).map(d => { mmIdx[d.o] = { d }; return fold.has(d.o) ? { ...d, recs: [], folded: true } : d; }), g = S.game;
  // two-sided tree: home branches left, away right, a draw joins the lighter side
  const rows = d => Math.max(1, d.recs.reduce((t, r) => t + Math.max(1, r.hits.length), 0));
  const side = { L: [], R: [] }, load = { L: 0, R: 0 };
  for (const d of D) { const s = d.o === 'home' ? 'L' : d.o === 'away' ? 'R' : (load.L <= load.R ? 'L' : 'R'); side[s].push(d); load[s] += rows(d) + 1; }
  const RH = 46, GAP_R = 18, GAP_O = 40, TOP = 120, X1 = 190, X2 = 370, X3 = 530, W = 1720;
  const sideH = s => side[s].reduce((t, d) => t + rows(d) * RH + Math.max(0, d.recs.length - 1) * GAP_R, 0) + Math.max(0, side[s].length - 1) * GAP_O;
  const bodyH = Math.max(sideH('L'), sideH('R'), 300), H = TOP + bodyH + 130, cx = W / 2, cy = TOP + bodyH / 2;
  const curve = (x1, y1, x2, y2) => { const mx = (x1 + x2) / 2; return `M${x1.toFixed(1)},${y1.toFixed(1)} C${mx.toFixed(1)},${y1.toFixed(1)} ${mx.toFixed(1)},${y2.toFixed(1)} ${x2.toFixed(1)},${y2.toFixed(1)}`; };
  const icon = (k, x, y, col, s = 16) => `<g transform="translate(${(x - s / 2).toFixed(1)},${(y - s / 2).toFixed(1)}) scale(${s / 24})"><path d="${MM_ICONS[k]}" fill="none" stroke="${col}" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></g>`;
  const T = (x, y, t, anchor, opts = '') => `<text x="${x.toFixed(1)}" y="${y.toFixed(1)}" text-anchor="${anchor}" ${opts}>${esc(t)}</text>`;
  const halo = w => `paint-order="stroke" stroke="${C.bg}" stroke-width="${w}"`;
  let links = '', nodes = '';
  for (const s of ['L', 'R']) {
    const dir = s === 'L' ? -1 : 1, out = dir > 0 ? 'start' : 'end';
    let y = cy - sideH(s) / 2 + RH / 2;
    for (const d of side[s]) {
      const col = C.oc[d.o] || C.ink2, share = (d.x.proj * 100).toFixed(0), recY = [], recL = [];
      const ox = cx + dir * X1, x2 = cx + dir * X2, x3 = cx + dir * X3, y0 = y;
      if (!d.recs.length) { recY.push(y); nodes += T(x2, y + 5, d.folded ? `${d.total} numbers folded` : 'Nothing connects yet', 'middle', `font-size="15" fill="${C.ink3}" data-k="${d.o}"`); links += `<path data-k="${d.o}" d="${curve(ox + dir * 40, y, x2 - dir * 80, y)}" stroke="${C.line}" stroke-width="1.5" fill="none" stroke-dasharray="4 5"/>`; y += RH; }
      d.recs.forEach((r, ri) => { const rk = `${d.o}.${ri}`; mmIdx[rk] = { d, r };
        const k = Math.max(1, r.hits.length), ry = y + (k - 1) * RH / 2, rc = r.peak ? C.gold : col; recY.push(ry);
        r.hits.forEach((h, i) => {
          const hk = `${rk}.${i}`; mmIdx[hk] = { d, r, h };
          const ly = y + i * RH, pk = typeof isPeak === 'function' && isPeak(d.o, h);
          const hc = pk ? C.gold : h.owner === 'home' ? C.oc.home : h.owner === 'away' ? C.oc.away : C.ink3;
          links += `<path data-k="${hk}" d="${curve(x2 + dir * 25, ry, x3 - dir * 18, ly)}" stroke="${hc}" stroke-width="${pk ? 2.6 : 1.5}" fill="none" ${h.hop ? `stroke-dasharray="${h.hop > 1 ? '1.5 4' : '5 4'}"` : ''} opacity="${pk ? 1 : .8}"/>`;
          const ck = h.key && CIPHERS[h.key] ? ` · ${CIPHERS[h.key].short}` : '';
          nodes += `<g class="mm-leaf" data-k="${hk}"><circle cx="${x3.toFixed(1)}" cy="${ly.toFixed(1)}" r="17" fill="${C.bg2}" stroke="${hc}" stroke-width="${pk ? 2.6 : 1.6}"/>${icon(mmIcon(h.cat), x3, ly, hc, 19)}
            ${T(x3 + dir * 26, ly - 1, mmCut(short(h.t), 34), out, `font-size="15" fill="${pk ? C.gold : C.ink}"${pk ? ' font-weight="700"' : ''}`)}
            ${T(x3 + dir * 26, ly + 16, `${GE.CATS[h.cat] || h.cat}${ck}${h.hop ? ` · via ${h.hop === 1 ? 'one link' : 'two links'}` : ''}${i === k - 1 && r.more > 0 ? ` · +${r.more} more` : ''}`, out, `font-size="12" fill="${C.ink3}"`)}
            <title>${esc(h.t)}${h.chain?.length ? ' → ' + esc(h.chain.join(' → ')) : ''}</title></g>`;
        });
        recL.push(oy => `<path data-k="${rk}" d="${curve(ox + dir * 40, oy, x2 - dir * 26, ry)}" stroke="${rc}" stroke-width="${r.peak ? 3.2 : 2.2}" fill="none" opacity="${r.peak ? 1 : .7}"/>`);
        nodes += `<g class="mm-rec" data-k="${rk}"><circle cx="${x2.toFixed(1)}" cy="${ry.toFixed(1)}" r="25" fill="${C.bg}" stroke="${rc}" stroke-width="${r.peak ? 3.2 : 2.2}"/>
          <text x="${x2.toFixed(1)}" y="${(ry + 6).toFixed(1)}" text-anchor="middle" font-size="${String(r.m.e.n).length > 3 ? 13 : 17}" font-weight="800" fill="${C.ink}">${r.m.e.n}</text>
          ${T(x2, ry + 42, mmRec(r.m.e.t), 'middle', `font-size="13" font-weight="600" fill="${rc}" ${halo(5)}`)}
          ${r.peak ? T(x2, ry - 33, '★ PEAK', 'middle', `font-size="13" font-weight="800" fill="${C.gold}" letter-spacing=".08em" ${halo(5)}`) : ''}
          <title>${esc(r.m.e.t)} (${r.m.sc.hits.length} links)</title></g>`;
        y += k * RH + GAP_R;
      });
      y += GAP_O - (d.recs.length ? GAP_R : 0);
      const oy = recY.reduce((a, b) => a + b, 0) / recY.length;
      links += recL.map(f => f(oy)).join('');
      links += `<path data-k="${d.o}" d="${curve(cx + dir * 62, cy, ox - dir * 40, oy)}" stroke="${col}" stroke-width="${(3 + d.x.proj * 10).toFixed(1)}" fill="none" opacity=".9"/>`;
      nodes += `<g class="mm-oc" data-k="${d.o}"><circle cx="${ox.toFixed(1)}" cy="${oy.toFixed(1)}" r="40" fill="${C.bg2}" stroke="${col}" stroke-width="3.5"${R.lean === d.o ? ' filter="url(#mmGlow)"' : ''}/>
        <text x="${ox.toFixed(1)}" y="${(oy + 7).toFixed(1)}" text-anchor="middle" font-size="21" font-weight="800" fill="${col}">${share}%</text>
        ${T(ox, oy + 62, d.x.label, 'middle', `font-size="17" font-weight="800" fill="${col}" ${halo(6)}`)}
        ${T(ox, oy + 80, `beats ${pc(d.x.pct)} of random${R.lean === d.o ? ' · PICK' : ''}`, 'middle', `font-size="13" fill="${C.ink3}" ${halo(5)}`)}
        <title>${esc(d.x.label)}: ${share}% of the decode</title></g>`;
    }
  }
  const date = (() => { const t = new Date(String(g.date).slice(0, 10) + 'T12:00:00Z'); return isNaN(t) ? (g.date || '') : t.toUTCString().slice(0, 16); })();
  const centre = `<g class="mm-centre"><circle cx="${cx}" cy="${cy}" r="62" fill="${C.bg2}" stroke="${C.ink3}" stroke-width="2"/>
    <circle cx="${cx}" cy="${cy}" r="70" fill="none" stroke="${C.line}" stroke-dasharray="2 6"/>
    <text x="${cx}" y="${cy - 14}" text-anchor="middle" font-size="16" font-weight="800" fill="${C.oc.home}">${esc(mmNick(nm('home')))}</text>
    <text x="${cx}" y="${cy + 5}" text-anchor="middle" font-size="12" fill="${C.ink3}">vs</text>
    <text x="${cx}" y="${cy + 24}" text-anchor="middle" font-size="16" font-weight="800" fill="${C.oc.away}">${esc(mmNick(nm('away')))}</text></g>`;
  const leg = [['team', 'Teams'], ['name', 'Names'], ['date', 'Dates'], ['clock', 'Spans'], ['star', 'Events'], ['hash', 'Numbers'], ['moon', 'Sky'], ['book', 'Phrases'], ['cake', 'Ages & birthdays'], ['trophy', 'Milestones']];
  const legend = leg.map(([k, t], i) => `<g transform="translate(${40 + i * 128},${H - 30})">${icon(k, 8, 0, C.ink2, 16)}<text x="22" y="5" font-size="13" fill="${C.ink2}">${esc(t)}</text></g>`).join('') +
    `<g transform="translate(40,${H - 62})"><circle cx="8" cy="0" r="6" fill="none" stroke="${C.gold}" stroke-width="2.5"/><text x="22" y="5" font-size="13" fill="${C.gold}" font-weight="700">Peak link</text>
     <line x1="120" y1="0" x2="150" y2="0" stroke="${C.ink3}" stroke-width="1.5"/><text x="158" y="5" font-size="13" fill="${C.ink2}">exact</text>
     <line x1="210" y1="0" x2="240" y2="0" stroke="${C.ink3}" stroke-width="1.5" stroke-dasharray="5 4"/><text x="248" y="5" font-size="13" fill="${C.ink2}">one link</text>
     <line x1="316" y1="0" x2="346" y2="0" stroke="${C.ink3}" stroke-width="1.5" stroke-dasharray="1.5 4"/><text x="354" y="5" font-size="13" fill="${C.ink2}">two links</text>
     <circle cx="452" cy="0" r="5" fill="${C.oc.home}"/><text x="463" y="5" font-size="13" fill="${C.ink2}">${esc(nm('home'))}</text>
     <circle cx="${472 + nm('home').length * 7.5}" cy="0" r="5" fill="${C.oc.away}"/><text x="${483 + nm('home').length * 7.5}" y="5" font-size="13" fill="${C.ink2}">${esc(nm('away'))}</text></g>`;
  const head = `<text x="40" y="54" font-size="28" font-weight="800" fill="${C.ink}">${esc(nm('home'))} vs ${esc(nm('away'))}</text>
    <text x="40" y="82" font-size="15" fill="${C.ink3}">${esc(date)} · decode mind map${R.scorePick ? ` · score ${esc(R.scorePick.label)}` : ''} · Gematria Picks</text>`;
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" font-family="Inter, system-ui, sans-serif" role="img" aria-label="Mind map of the decode">
    <defs><filter id="mmGlow" x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation="5" result="b"/><feMerge><feMergeNode in="b"/><feMergeNode in="SourceGraphic"/></feMerge></filter></defs>
    <rect width="${W}" height="${H}" fill="${C.bg}"/>${head}
    <g class="mm-links">${links}</g>${centre}<g class="mm-nodes">${nodes}</g>${legend}</svg>`;
}

function drawMind() {
  const box = $('mindBox'); if (!box || !R) return;
  box.innerHTML = `<div class="mm-bar"><span class="muted small">The whole decode on one page: each result, its strongest record numbers, and what lands on them. Hover a node for the full text, or open Full screen to move, zoom and explore.</span>
    <span class="mm-acts"><button type="button" data-mm="full">Full screen</button><button type="button" data-mm="png">Save image</button></span></div><div class="mm-fig">${mindSVG()}</div>`;
  const svg = box.querySelector('.mm-fig svg'); if (svg && animOnce(svg, 'mm')) mmGrow(svg);
}
// the branches grow out from the match: trunks, then record numbers, then what lands on them
function mmGrow(svg) {
  const lay = k => (k.match(/\./g) || []).length, seen = [0, 0, 0], T0 = [100, 360, 660], GAP = [70, 24, 8], DUR = [300, 280, 260];
  const at = {};
  svg.querySelectorAll('.mm-links path[data-k]').forEach(p => {
    const k = p.dataset.k, l = Math.min(2, lay(k)), d = Math.min(T0[l] + seen[l]++ * GAP[l], T0[l] + 440);
    at[k] = d + DUR[l];
    if (!p.getAttribute('stroke-dasharray')) { p.setAttribute('pathLength', '1'); p.style.strokeDasharray = '1'; }
    p.classList.add(p.getAttribute('stroke-dasharray') ? 'mmg-f' : 'mmg-d'); p.style.setProperty('--d', d + 'ms'); p.style.setProperty('--t', DUR[l] + 'ms');
  });
  svg.querySelector('.mm-centre')?.classList.add('mmg-n');
  svg.querySelectorAll('.mm-nodes [data-k]').forEach(n => { n.classList.add('mmg-n'); n.style.setProperty('--d', ((at[n.dataset.k] ?? 600) - 120) + 'ms'); });
  svg.classList.add('mmg');
  setTimeout(() => { svg.classList.remove('mmg'); svg.querySelectorAll('.mmg-d').forEach(p => { p.removeAttribute('pathLength'); p.style.strokeDasharray = ''; }); }, 2000);
}

function saveMind(opt) {
  const svg = mindSVG(opt), img = new Image(), url = URL.createObjectURL(new Blob([svg], { type: 'image/svg+xml;charset=utf-8' }));
  img.onload = () => {
    const c = document.createElement('canvas'), k = 2; c.width = img.width * k; c.height = img.height * k;
    const x = c.getContext('2d'); x.scale(k, k); x.drawImage(img, 0, 0); URL.revokeObjectURL(url);
    c.toBlob(b => { const a = document.createElement('a'); a.href = URL.createObjectURL(b); a.download = `mind-map-${(S.game.home?.name || 'home')}-${(S.game.away?.name || 'away')}-${S.game.date || ''}`.toLowerCase().replace(/[^a-z0-9-]+/g, '-') + '.png'; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 2000); }, 'image/png');
  };
  img.onerror = () => { URL.revokeObjectURL(url); toast('Could not make the image'); };
  img.src = url;
}


/* ---------- full screen: drag to move, wheel or pinch to zoom, tap to focus, fold results ---------- */
const MMF = { el: null, vb: null, base: null, focus: null, fold: new Set(), more: false, ptr: new Map(), moved: 0, pinch: null };
const mmKeyRel = (k, f) => k === f || f.startsWith(k + '.') || k.startsWith(f + '.');
const mmHitLine = h => { const ck = h.key && CIPHERS[h.key] ? CIPHERS[h.key].short : ''; return `<li${typeof isPeak === 'function' && MMF.focusO && isPeak(MMF.focusO, h) ? ' class="pk"' : ''}><b>${esc(h.t)}</b>${h.chain?.length ? `<span class="ch">→ ${esc(h.chain.join(' → '))}</span>` : ''}<small>${esc(GE.CATS[h.cat] || h.cat)}${ck ? ' · ' + esc(ck) : ''}${h.hop ? ` · via ${h.hop === 1 ? 'one link' : 'two links'}` : ' · exact'}</small></li>`; };

function openMindFull() {
  if (MMF.el) return;
  const el = document.createElement('div'); el.className = 'mm-full'; el.setAttribute('role', 'dialog'); el.setAttribute('aria-label', 'Mind map, full screen');
  el.innerHTML = `<div class="mm-fbar"><b class="mm-ft">${esc(nm('home'))} vs ${esc(nm('away'))}</b>
    <span class="seg"><button type="button" data-mf="out" aria-label="Zoom out">−</button><button type="button" data-mf="fit">Fit</button><button type="button" data-mf="in" aria-label="Zoom in">+</button></span>
    <button type="button" data-mf="more" aria-pressed="false">More detail</button><button type="button" data-mf="unfold" hidden>Unfold all</button>
    <span class="mm-sp"></span><button type="button" data-mf="png">Save image</button><button type="button" class="pri" data-mf="close">Close</button></div>
    <div class="mm-stage"></div><aside class="mm-detail" hidden></aside>
    <div class="mm-hint">Drag to move · scroll or pinch to zoom · tap a node to focus · tap a result to fold or open its branch</div>`;
  document.body.appendChild(el); document.body.style.overflow = 'hidden'; MMF.el = el; MMF.focus = null;
  renderMindFull(true);
  const st = el.querySelector('.mm-stage');
  st.addEventListener('wheel', e => { e.preventDefault(); mmZoom(Math.exp(e.deltaY * 0.0015), e.clientX, e.clientY); }, { passive: false });
  st.addEventListener('pointerdown', e => { try { st.setPointerCapture(e.pointerId); } catch (_) {} MMF.ptr.set(e.pointerId, { x: e.clientX, y: e.clientY }); MMF.moved = 0; if (MMF.ptr.size === 2) { const [a, b] = [...MMF.ptr.values()]; MMF.pinch = Math.hypot(a.x - b.x, a.y - b.y); } });
  st.addEventListener('pointermove', e => {
    const p = MMF.ptr.get(e.pointerId); if (!p) return;
    if (MMF.ptr.size === 2) { const o = [...MMF.ptr.entries()].find(([id]) => id !== e.pointerId)[1], d = Math.hypot(e.clientX - o.x, e.clientY - o.y);
      if (MMF.pinch) mmZoom(MMF.pinch / d, (e.clientX + o.x) / 2, (e.clientY + o.y) / 2); MMF.pinch = d; MMF.moved += 10; }
    else { const k = MMF.vb.w / st.clientWidth; MMF.vb.x -= (e.clientX - p.x) * k; MMF.vb.y -= (e.clientY - p.y) * k; MMF.moved += Math.abs(e.clientX - p.x) + Math.abs(e.clientY - p.y); mmApply(); st.classList.toggle('drag', MMF.moved > 4); }
    p.x = e.clientX; p.y = e.clientY;
  });
  const up = e => { MMF.ptr.delete(e.pointerId); if (MMF.ptr.size < 2) MMF.pinch = null; st.classList.remove('drag'); };
  st.addEventListener('pointerup', up); st.addEventListener('pointercancel', up);
  st.addEventListener('click', e => {
    if (MMF.moved > 4) return; const n = e.target.closest('.mm-oc,.mm-rec,.mm-leaf,[data-k]');
    if (!n) { mmFocus(null, false); return; }
    const k = n.dataset.k; if (n.classList.contains('mm-oc') || !k.includes('.')) { if (MMF.focus === k) { mmToggleFold(k); return; } }
    mmFocus(k);
  });
  st.addEventListener('dblclick', e => { const n = e.target.closest('.mm-oc'); if (n) mmToggleFold(n.dataset.k); });
  el.addEventListener('click', e => {
    const b = e.target.closest('[data-mf]'); if (!b) return; const a = b.dataset.mf, r = st.getBoundingClientRect();
    if (a === 'close') closeMindFull(); else if (a === 'in') mmZoom(1 / 1.3, r.left + r.width / 2, r.top + r.height / 2); else if (a === 'out') mmZoom(1.3, r.left + r.width / 2, r.top + r.height / 2);
    else if (a === 'fit') { MMF.vb = { ...MMF.base }; mmApply(); } else if (a === 'png') saveMind({ fold: MMF.fold, more: MMF.more });
    else if (a === 'more') { MMF.more = !MMF.more; b.setAttribute('aria-pressed', MMF.more); MMF.focus = null; renderMindFull(true); }
    else if (a === 'unfold') { MMF.fold.clear(); renderMindFull(false); }
    else if (a === 'fold') mmToggleFold(b.dataset.o); else if (a === 'go') { if (b.dataset.k) mmFocus(b.dataset.k); else { mmFocus(null, false); MMF.vb = { ...MMF.base }; mmApply(); } }
  });
}
function renderMindFull(refit) {
  const st = MMF.el.querySelector('.mm-stage'); st.innerHTML = mindSVG({ fold: MMF.fold, more: MMF.more });
  const svg = st.querySelector('svg'), [, , W, H] = svg.getAttribute('viewBox').split(' ').map(Number);
  svg.removeAttribute('width'); svg.removeAttribute('height'); svg.setAttribute('preserveAspectRatio', 'xMidYMid meet');
  MMF.base = { x: 0, y: 0, w: W, h: H }; if (refit || !MMF.vb) MMF.vb = { ...MMF.base };
  MMF.el.querySelector('[data-mf="unfold"]').hidden = !MMF.fold.size;
  mmApply(); mmFocus(MMF.focus && mmIdx[MMF.focus] ? MMF.focus : null, false);
}
function mmApply() {
  const svg = MMF.el?.querySelector('.mm-stage svg'); if (!svg) return; const v = MMF.vb;
  svg.setAttribute('viewBox', `${v.x.toFixed(1)} ${v.y.toFixed(1)} ${v.w.toFixed(1)} ${v.h.toFixed(1)}`);
}
function mmZoom(f, px, py) {
  const st = MMF.el.querySelector('.mm-stage'), svg = st.querySelector('svg'), v = MMF.vb, w = Math.min(MMF.base.w * 2, Math.max(MMF.base.w / 8, v.w * f)); f = w / v.w;
  // keep the point under the cursor fixed (account for meet letterboxing)
  const r = svg.getBoundingClientRect(), s = Math.min(r.width / v.w, r.height / v.h), ox = (r.width - v.w * s) / 2, oy = (r.height - v.h * s) / 2;
  const gx = v.x + (px - r.left - ox) / s, gy = v.y + (py - r.top - oy) / s;
  MMF.vb = { x: gx - (gx - v.x) * f, y: gy - (gy - v.y) * f, w: v.w * f, h: v.h * f }; mmApply();
}
function mmToggleFold(o) { if (!mmIdx[o]) return; MMF.fold.has(o) ? MMF.fold.delete(o) : MMF.fold.add(o); MMF.focus = o; renderMindFull(false); }
function mmFocus(k, centre) {
  MMF.focus = k; const st = MMF.el.querySelector('.mm-stage'), det = MMF.el.querySelector('.mm-detail');
  st.querySelectorAll('[data-k]').forEach(n => n.classList.toggle('dim', !!k && !mmKeyRel(n.dataset.k, k)));
  st.querySelectorAll('.mm-sel').forEach(n => n.classList.remove('mm-sel'));
  if (!k || !mmIdx[k]) { det.hidden = true; return; }
  st.querySelector(`g[data-k="${k}"]`)?.classList.add('mm-sel');
  const { d, r, h } = mmIdx[k]; MMF.focusO = d.o; const col = OC[d.o];
  let html = `<button type="button" class="mm-x" data-mf="go" data-k="" aria-label="Clear focus">×</button>`;
  if (h) html += `<div class="mm-kind">Source</div><h3>${esc(h.t)}</h3>${h.chain?.length ? `<p class="ch">→ ${esc(h.chain.join(' → '))}</p>` : ''}
      <p class="muted small">${esc(GE.CATS[h.cat] || h.cat)}${h.key && CIPHERS[h.key] ? ' · ' + esc(CIPHERS[h.key].name || CIPHERS[h.key].short) : ''} · ${h.hop ? `via ${h.hop === 1 ? 'one link' : 'two links'}` : 'exact'}${h.owner && h.owner !== 'neutral' ? ` · ${esc(nm(h.owner))}` : ''}</p>
      ${typeof isPeak === 'function' && isPeak(d.o, h) ? '<p class="pkline">★ Peak link</p>' : ''}
      <p class="small">Lands on <b>${r.m.e.n}</b>: ${esc(r.m.e.t)}</p><button type="button" data-mf="go" data-k="${k.split('.').slice(0, 2).join('.')}">See all for ${r.m.e.n}</button>`;
  else if (r) html += `<div class="mm-kind">Record number</div><h3><span class="mm-n" style="border-color:${r.peak ? '#f5c76b' : col}">${r.m.e.n}</span>${esc(r.m.e.t)}</h3>
      <p class="muted small">${r.all.length} link${r.all.length > 1 ? 's' : ''} land here · points to <b style="color:${col}">${esc(d.x.label)}</b></p><ul class="mm-hits">${r.all.map(mmHitLine).join('')}</ul>`;
  else html += `<div class="mm-kind">Result</div><h3 style="color:${col}">${esc(d.x.label)}</h3>
      <p class="small"><b>${pc(d.x.proj)}</b> of the decode · beats <b>${pc(d.x.pct)}</b> of random${R.lean === d.o ? ' · <b>the pick</b>' : ''}</p>
      <button type="button" data-mf="fold" data-o="${d.o}">${MMF.fold.has(d.o) ? 'Open this branch' : 'Fold this branch'}</button>
      <div class="mm-kind" style="margin-top:14px">All its record numbers (${d.total})</div>
      <ul class="mm-recs">${R.outcomes[d.o].matches.map(m => `<li><span class="mm-n" style="border-color:${col}">${m.e.n}</span>${esc(m.e.t)} <small>${m.sc.hits.length} links</small></li>`).join('') || '<li class="muted">Nothing connects yet</li>'}</ul>`;
  det.innerHTML = html; det.hidden = false; det.scrollTop = 0;
  if (centre !== false) mmZoomTo(k);
}
// glide the camera onto a node and everything tied to it
function mmZoomTo(k) {
  const st = MMF.el.querySelector('.mm-stage'); let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
  st.querySelectorAll('g[data-k]').forEach(n => { if (!mmKeyRel(n.dataset.k, k)) return; const b = n.getBBox(); x0 = Math.min(x0, b.x); y0 = Math.min(y0, b.y); x1 = Math.max(x1, b.x + b.width); y1 = Math.max(y1, b.y + b.height); });
  if (!isFinite(x0)) return;
  const pad = 60, r = st.getBoundingClientRect(), asp = r.width / Math.max(1, r.height);
  let w = Math.max(x1 - x0 + pad * 2, MMF.base.w / 6), h = Math.max(y1 - y0 + pad * 2, w / asp); w = Math.max(w, h * asp);
  const to = { x: (x0 + x1) / 2 - w / 2, y: (y0 + y1) / 2 - h / 2, w, h }, from = { ...MMF.vb }, t0 = performance.now(), dur = matchMedia('(prefers-reduced-motion: reduce)').matches ? 0 : 420;
  const step = t => { const p = dur ? Math.min(1, (t - t0) / dur) : 1, e = 1 - Math.pow(1 - p, 3); MMF.vb = Object.fromEntries(Object.keys(to).map(q => [q, from[q] + (to[q] - from[q]) * e])); mmApply(); if (p < 1) requestAnimationFrame(step); };
  requestAnimationFrame(step);
}
function closeMindFull() { if (!MMF.el) return; MMF.el.remove(); MMF.el = null; MMF.ptr.clear(); document.body.style.overflow = ''; }

document.addEventListener('click', e => {
  if (e.target.closest('[data-mm="png"]')) saveMind();
  else if (e.target.closest('[data-mm="full"]') || e.target.closest('#mindBox .mm-fig')) { MMF.fold = new Set(); MMF.more = false; openMindFull(); }
});
document.addEventListener('keydown', e => {
  if (!MMF.el) return;
  if (e.key === 'Escape') { e.stopPropagation(); if (MMF.focus) { mmFocus(null, false); MMF.vb = { ...MMF.base }; mmApply(); } else closeMindFull(); }
  else if (e.key === '+' || e.key === '=') mmZoom(1 / 1.3, innerWidth / 2, innerHeight / 2);
  else if (e.key === '-') mmZoom(1.3, innerWidth / 2, innerHeight / 2);
  else if (e.key === '0') { MMF.vb = { ...MMF.base }; mmApply(); }
}, true);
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
/* ---------- Today: the landing page. The next game up, then every game of the coming day with its official pick,
   then the record. Picks come from OFFICIAL (frozen with the default settings), so nothing is decoded here. ---------- */
const TODAY_SPORT_ORDER = ['nhl', 'nba', 'epl', 'laliga', 'bundesliga', 'seriea', 'ligue1', 'eredivisie', 'nfl', 'mlb'];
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
function todayResult(x) { const r = (S.picks || []).find(q => q.id === x.p.id); return r?.result ? r : null; }
function todayLogo(sp, n, cls) { const u = teamLogo(sp, n); return u ? `<img class="${cls}" src="${u}" alt="" decoding="async" onerror="this.remove()">` : `<span class="${cls} td-mono">${esc((n || '?').slice(0, 1))}</span>`; }
function todayBar(F) {
  const o = F.outs, col = { home: 'var(--accent)', draw: 'var(--ink-3)', away: '#E8836B' };
  return `<div class="td-bar">${o.map(k => `<i style="flex:${F.proj[k]};background:${col[k]}"></i>`).join('')}</div>`;
}
function renderToday() {
  const el = $('todayBody'); if (!el) return;
  const { list } = todayGames(), now = Date.now();
  const next = list.find(x => x.t > now) || list[0];
  const card = (x, big) => {
    const g = x.p.game, sp = g.sport || 'epl', h = g.home?.name || g.home, a = g.away?.name || g.away, pk = todayPick(x), res = todayResult(x);
    const lv = typeof liveBits === 'function' ? liveBits(x, pk) : null;
    const live = x.t <= now && x.t > now - 3 * 3600e3, when = lv ? lv.when : live && !res ? '<span class="td-live">Live</span>' : `${todayDay(x.t)} · ${todayTime(x.t)}`;
    const hit = res && pk ? (res.result === pk.top ? '<span class="td-hit ok">✓ Right</span>' : '<span class="td-hit no">✗ Missed</span>') : lv?.hit || '';
    const num = (v, i) => `<b class="td-num${lv && (i ? lv.as > lv.hs : lv.hs > lv.as) ? ' lead' : ''}"${lv ? '' : ' hidden'}>${lv ? v : ''}</b>`;
    const pickTxt = pk ? `<div class="td-pick"><span class="td-k">${pickWord(pk.F)}</span><b>${esc(pk.label)}</b><span class="td-pc">${Math.round(pk.share * 100)}%</span>${mixedOf(pk.F) ? passTag(pk.F) : ''}${hit}</div>${todayBar(pk.F)}`
      : '<div class="td-pick"><span class="td-k">Pick</span><b class="muted">Open to decode</b></div>';
    return `<button type="button" class="td-card${big ? ' td-big' : ''}" data-today="${esc(x.p.id)}">
      <div class="td-top"><span class="td-sp">${SPORT_ICON[sectionOf(sp)] || ''}${esc(SPORTS[sp]?.label || sp.toUpperCase())}</span><span class="td-when">${when}</span></div>
      <div class="td-teams"><span class="td-tm">${todayLogo(sp, h, 'td-logo')}<b>${esc(h)}${tiredMark(g, 'home')}</b>${num(lv?.hs, 0)}</span><span class="td-vs">vs</span><span class="td-tm">${todayLogo(sp, a, 'td-logo')}<b>${esc(a)}${tiredMark(g, 'away')}</b>${num(lv?.as, 1)}</span></div>
      ${pickTxt}${swCardHTML(x, pk)}${big ? '<span class="td-open">Open the decode →</span>' : ''}</button>`;
  };
  // record from the track record: clear picks and all top picks
  const done = (S.picks || []).filter(p => p.result && p.proj), tops = done.filter(p => pickTop(p, 10) === p.result).length;
  const leaned = done.filter(p => p.lean), lh = leaned.filter(p => p.lean === p.result).length;
  const kpi = (v, l) => `<div class="td-kpi"><b>${v}</b><span>${l}</span></div>`;
  const others = list.filter(x => x !== next), bySport = TODAY_SPORT_ORDER.map(sp => [sp, others.filter(x => (x.p.game.sport || 'epl') === sp)]).filter(([, a]) => a.length);
  el.innerHTML = `
    <header class="td-head"><div><h1>Today's picks</h1><p>Tap a game to see why.</p></div></header>
    ${typeof npHTML === 'function' ? npHTML() : ''}
    ${signsTodayHTML(list)}
    ${gmDayHTML(list)}
    ${next ? `<section class="td-next"><h2 class="td-h">Next up</h2>${card(next, true)}</section>` : '<p class="empty">No games in the next day and a half.</p>'}
    ${bySport.map(([sp, a]) => `<section class="td-sec"><h2 class="td-h">${SPORT_ICON[sectionOf(sp)] || ''}${esc(isFootball(sp) ? SPORTS[sp].label : SECTIONS[sp])}</h2><div class="td-grid">${a.map(x => card(x)).join('')}</div></section>`).join('')}
    <section class="td-sec"><h2 class="td-h">Record so far</h2><div class="td-kpis">
      ${kpi(done.length ? `${tops} of ${done.length}` : '–', 'Top pick won')}${kpi(leaned.length ? `${lh} of ${leaned.length}` : '–', 'Clear leans won')}</div>
      <a class="td-more" href="#record">Full track record →</a></section>`;
  if (typeof liveTick === 'function') liveTick();
  if (typeof npFill === 'function') npFill();
  if (typeof myRefresh === 'function') myRefresh(list, () => { if (view === 'today') renderToday(); });
}
document.addEventListener('click', e => {
  const c = e.target.closest('[data-today]'); if (!c) return;
  const pr = allPresets().find(x => x.id === c.dataset.today); if (!pr) return;
  if (document.querySelector('.td-cover, .mb-struck')) return;
  // 0) the guardian behind the page turns his sword to this game first (motion-big.js)
  (typeof mbGuardPoint === 'function' ? mbGuardPoint : (x, f) => f())(c, () => {
  // 1) the analyzing overlay opens at once and the match is decoded off the main thread (setup.js pkLoad);
  //    the animation switches to the Decode page itself when it ends, so the page is complete before anyone sees it
  pkLoad(pr.id);
  });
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
  const passWhy = lean ? [] : [gap < 10 ? 'share lead under 10 points' : 'it did not pass every check before kickoff'];
  return { ...X, outcomes, ranked, gap, lean, pass: !lean, passWhy, saved: true, now: X,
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
// what a card shows for a game ESPN has data for: status text, the two scores, and (when final) whether the pick was right
function liveBits(x, pk) {
  const L = LIVE[x.p.id]; if (!L || L.state === 'pre') return null;
  const fin = L.state === 'post', res = L.hs > L.as ? 'home' : L.as > L.hs ? 'away' : 'draw';
  return { fin, hs: L.hs, as: L.as,
    when: fin ? `<span class="td-final">${esc(L.detail || 'Final')}</span>` : `<span class="td-live">${esc(L.detail || 'Live')}</span>`,
    hit: fin && pk ? (res === pk.top ? '<span class="td-hit ok">✓ Right</span>' : '<span class="td-hit no">✗ Missed</span>') : '' };
}
// update the cards in place (no re-render, so nothing re-animates)
function livePatch() {
  const el = $('todayBody'); if (!el || view !== 'today') return;
  for (const x of todayGames().list) {
    const c = el.querySelector(`[data-today="${CSS.escape(x.p.id)}"]`), b = liveBits(x, todayPick(x)); if (!c || !b) continue;
    c.querySelector('.td-when').innerHTML = b.when;
    const n = c.querySelectorAll('.td-num'); if (n.length === 2) { n[0].textContent = b.hs; n[1].textContent = b.as; n[0].hidden = n[1].hidden = false; }
    const lead = b.hs > b.as ? 0 : b.as > b.hs ? 1 : -1; n.forEach((e, i) => e.classList.toggle('lead', i === lead));
    const pick = c.querySelector('.td-pick'), old = pick?.querySelector('.td-hit.live');
    if (pick && b.hit && !pick.querySelector('.td-hit')) pick.insertAdjacentHTML('beforeend', b.hit.replace('td-hit', 'td-hit live'));
    else if (old && !b.hit) old.remove();
  }
}
async function liveTick() {
  clearTimeout(liveT);
  if (view === 'today' && !document.hidden) { if (await liveFetch()) livePatch(); }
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
  const el = document.getElementById('moneyCard'); if (el) el.outerHTML = moneyHTML();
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
  s.push(`<p class="np-end">${R2.lean ? 'The decode leans' : 'No clear lean; the decode favours'} <b>${esc(lab)}</b>, <b class="num">${Math.round(O.proj * 100)}%</b>.</p>`);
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
// a taiko drum: a pitch-dropping body and a short skin thump
function sndTaiko(delay = 0, vol = .3) { sndTone(120, 46, .55, vol, 'sine', delay); sndTone(240, 90, .12, vol * .3, 'triangle', delay, { f: 900 }); sndNoise(.08, 700, 200, vol * .3, delay, 'lowpass'); }
// a koto string: bright pluck that darkens as it fades
function sndKoto(f, delay = 0, pan = 0, dur = 1.1, vol = .07, dest) { sndTone(f, f * .997, dur, vol, 'sawtooth', delay, { f: Math.min(4000, f * 5), q: 2, pan }, dest); sndTone(f * 2, f * 2, dur * .5, vol * .25, 'triangle', delay, { f: 5000, pan }, dest); }
// a shakuhachi note: slow breathy swell with a little vibrato and pitch bend into the note
function sndFlute(f, dur, vol = .05, delay = 0, dest) {
  if (!sndOk()) return; const ctx = SND.ctx, t = ctx.currentTime + delay, o = ctx.createOscillator(), g = ctx.createGain(), lf = ctx.createOscillator(), lg = ctx.createGain(), bf = ctx.createBiquadFilter();
  o.type = 'triangle'; o.frequency.setValueAtTime(f * .97, t); o.frequency.exponentialRampToValueAtTime(f, t + .12); lf.frequency.value = 5; lg.gain.value = f * .008; lf.connect(lg).connect(o.frequency);
  bf.type = 'lowpass'; bf.frequency.value = 1800; g.gain.setValueAtTime(.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + dur * .35); g.gain.exponentialRampToValueAtTime(.0001, t + dur);
  o.connect(bf).connect(g).connect(dest || SND.fx); o.start(t); lf.start(t); o.stop(t + dur + .05); lf.stop(t + dur + .05);
  sndNoise(dur * .8, f * 2, f * 3, vol * .5, delay, 'bandpass', dest);
}
const SFX = {
  tab: () => { sndTone(660, 990, .09, .09, 'triangle'); sndTone(1320, 1980, .07, .04, 'sine', .04); },
  // the analyzing stages, in a Japanese voice to go with the samurai (the "in" scale: D Eb G A Bb)
  // Scan: a taiko hit, then a breathy shakuhachi phrase rising while the numbers fly in
  scan: () => { sndTaiko(0, .3); sndTaiko(.42, .16);
    [[293.7, .1, .55], [392, .5, .5], [440, .86, .9]].forEach(([f, d, dur]) => sndFlute(f, dur, .055, d)); },
  // Ciphers: four koto plucks, one per cipher orb as it lights, over a soft wood clack
  ciph: () => { [587.3, 466.2, 440, 392].forEach((f, i) => sndKoto(f, .12 + i * .14, [-.45, .45, -.2, .2][i]));
    sndNoise(.05, 2400, 1800, .07, .02, 'bandpass'); sndKoto(146.8, .05, 0, 1.6, .05); },
  // Linking: the katana drawn from its scabbard, then a building taiko roll
  link: () => { sndNoise(.55, 1800, 7000, .045, 0, 'highpass'); sndTone(2349, 2330, .9, .022, 'sine', .3); sndTone(3322, 3300, .7, .012, 'sine', .32);
    for (let i = 0; i < 6; i++) sndTaiko(.45 + i * .11, .06 + i * .025); },
  // verdict: a deep temple bell (bonsho) as he winds up
  verd: () => { [[1, .12, 3.2], [2.32, .05, 2.4], [3.86, .03, 1.6], [5.1, .015, 1.1]].forEach(([m, v, d]) => sndTone(73.4 * m, 73.4 * m * .998, d, v, 'sine', 0, { f: 2500 })); },
  // the whole analysing run as one through-composed piece (D Eb G A Bb, the "in" scale): no figure repeats.
  // Held shakuhachi tones overlap underneath so there is never a gap; the koto melody starts sparse and low,
  // climbs and quickens, and the final chord lands on the sword's hit at `hit` seconds. Its own bus, so Skip can fade it.
  score: hit => {
    if (!sndOk()) return; const ctx = SND.ctx; SFX.scoreStop(); const bus = ctx.createGain(); bus.gain.value = 1; bus.connect(SND.fx); SND.score = bus;
    const D4 = 293.7, Eb4 = 311.1, G4 = 392, A4 = 440, Bb4 = 466.2, D5 = 587.3, Eb5 = 622.3, G5 = 784, A5 = 880;
    // the melody you gave: D G A Bb D Eb G A Bb D Eb G A, climbing through three octaves, one note every 1/12 of the run;
    // the first on the opening frame, the last on the sword's hit
    const mel = [146.8, 196, 220, 233.1, D4, Eb4, G4, A4, Bb4, D5, Eb5, G5, A5];
    mel.forEach((f, i) => sndKoto(f, i / (mel.length - 1) * hit, [-.3, .3][i % 2] * (1 - i / mel.length), i === mel.length - 1 ? 2.4 : 1.3, .05 + .025 * i / mel.length, bus));
    // the breath underneath: overlapping held tones, rising with the piece
    for (const [w0, w1, f, v] of [[0, .58, D4, .035], [.42, .9, A4 / 2, .03], [.55, 1.02, D4, .03], [.8, 1.05, A4, .025]]) sndFlute(f, (w1 - w0) * hit + .3, v, w0 * hit, bus);
    for (const [f, pan] of [[146.8, 0], [D4, -.3], [A4, .25], [D5, .3]]) sndKoto(f, hit, pan, 2.6, .045, bus); // the chord under the last note, on the hit
    setTimeout(() => { if (SND.score === bus) SND.score = null; }, (hit + 3) * 1000);
  },
  scoreStop: () => { const b = SND.score; if (!b || !SND.ctx) return; SND.score = null; const t = SND.ctx.currentTime; b.gain.cancelScheduledValues(t); b.gain.setValueAtTime(b.gain.value, t); b.gain.linearRampToValueAtTime(0, t + .25); setTimeout(() => { try { b.disconnect(); } catch (e) {} }, 400); },
  // the cut: a sharp whoosh through the air
  swing: () => { sndNoise(.26, 700, 6500, .16, 0, 'bandpass'); sndNoise(.18, 3000, 9000, .05, .06, 'highpass'); },
  // the blade lands: a heavy taiko hit with a ringing steel edge (on a team) or a low thud into the ground (a draw)
  strike: team => { sndTaiko(0, .45); sndTone(196, 98, .5, .08, 'triangle', 0, { f: 700 });
    if (team) { sndTone(2637, 2610, 1.2, .04, 'sine', .01); sndTone(3729, 3700, .9, .02, 'sine', .01); sndTone(5274, 5230, .5, .01, 'sine', .01); sndNoise(.25, 5000, 10000, .04, 0, 'highpass'); }
    else { sndTone(3136, 3100, 1.4, .045, 'sine', .01); sndTone(4699, 4650, 1, .022, 'sine', .01); sndNoise(.35, 6000, 12000, .06, 0, 'highpass'); sndNoise(.6, 900, 300, .07, .02, 'lowpass'); } }, // a draw: the blade pierces through, a high ring and a shatter
  shimmer: () => { for (let i = 0; i < 8; i++) sndTone(1800 + i * 260, 2200 + i * 260, .25, .025, 'sine', i * .06); sndNoise(.6, 4000, 9000, .025, 0, 'highpass'); },
  lock: () => { sndTone(90, 55, .35, .2, 'sine'); sndTone(440, 880, .12, .05, 'triangle', .02); },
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
  let b = $('soundBtn'); const theme = $('themeBtn'); if (!theme) return;
  if (!b) { b = document.createElement('button'); b.className = 'iconbtn'; b.id = 'soundBtn'; b.type = 'button'; theme.before(b); b.addEventListener('click', () => sndSet(!SND.on)); }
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
new MutationObserver(ms => {
  if (!SND.on) return;
  for (const m of ms) { const s = m.target; if (!s.matches?.('.fx-steps span')) continue;
    if (SND.score) continue; // the analysing run has its own continuous score
    if (s.classList.contains('on') && !s.dataset.snd) { s.dataset.snd = 1; [SFX.scan, SFX.ciph, SFX.link][+s.dataset.i]?.(); }
    if (s.dataset.i === '2' && s.classList.contains('done') && !s.dataset.sndv) { s.dataset.sndv = 1; SFX.verd(); } }
}).observe(document.body, { subtree: true, attributes: true, attributeFilter: ['class'] });
BOOT.push(sndButton);
;
/* js/app/motion.js */
/* ---------- motion: 3D geometry field, constellation, number rain, aurora (background canvas);
   card reveals, scroll progress, header bars; bar sweep, pick glow, glitch title, logo shatter (once per match);
   card spotlight; page morph; sliding tab markers. Drawing only: nothing here changes a decode. ---------- */
const MO = { cv: null, g: null, w: 0, h: 0, dpr: 1, raf: 0, last: 0, t: 0, pts: [], rain: [], col: '124,196,255', light: false, still: false };

/* ===== background canvas ===== */
function moColor() {
  const c = getComputedStyle(document.documentElement).getPropertyValue('--accent').trim(), d = document.createElement('i');
  d.style.color = c || '#7cc4ff'; document.body.appendChild(d); const m = getComputedStyle(d).color.match(/\d+(\.\d+)?/g) || [124, 196, 255]; d.remove();
  return m.slice(0, 3).join(',');
}
// 3D Metatron field: centre + cuboctahedron (12) + cube corners (8) + octahedron tips (6)
const MO_NODES = (() => {
  const P = [[0, 0, 0]];
  for (const [a, b] of [[0, 1], [0, 2], [1, 2]]) for (const s of [1, -1]) for (const t of [1, -1]) { const v = [0, 0, 0]; v[a] = s; v[b] = t; P.push(v); }
  for (const x of [1, -1]) for (const y of [1, -1]) for (const z of [1, -1]) P.push([x * 1.15, y * 1.15, z * 1.15]);
  for (let a = 0; a < 3; a++) for (const s of [2, -2]) { const v = [0, 0, 0]; v[a] = s; P.push(v); }
  return P;
})();
const MO_EDGES = (() => { const E = []; for (let i = 0; i < 13; i++) for (let j = i + 1; j < 13; j++) E.push([i, j]);
  for (let i = 13; i < 21; i++) for (let j = i + 1; j < 21; j++) { const a = MO_NODES[i], b = MO_NODES[j]; if ([0, 1, 2].filter(k => a[k] !== b[k]).length === 1) E.push([i, j]); }
  for (let i = 21; i < 27; i++) for (let j = 1; j < 13; j++) { const a = MO_NODES[i], b = MO_NODES[j]; if (Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]) < 1.8) E.push([i, j]); }
  return E; })();
const MO_GLYPHS = '0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZΣΔΩπφ∞'.split('');

function moSize() {
  MO.side = parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--side-w')) || 0;
  const cv = MO.cv; MO.dpr = Math.min(1.5, devicePixelRatio || 1); MO.w = innerWidth; MO.h = innerHeight;
  cv.width = MO.w * MO.dpr; cv.height = MO.h * MO.dpr; MO.g.setTransform(MO.dpr, 0, 0, MO.dpr, 0, 0);
  const n = Math.round(Math.min(70, MO.w * MO.h / 26000)); MO.pts = Array.from({ length: n }, () => ({ x: Math.random() * MO.w, y: Math.random() * MO.h, vx: (Math.random() - .5) * 9, vy: (Math.random() - .5) * 9, r: .6 + Math.random() * 1.2 }));
  const cols = Math.floor(MO.w / 30); MO.rain = Array.from({ length: cols }, (_, i) => ({ x: i * 30 + 12, y: Math.random() * MO.h, v: 22 + Math.random() * 40, s: [] }));
}
function moFrame(now) {
  const dt = Math.min(0.06, (now - (MO.last || now)) / 1000); MO.last = now; MO.t += dt;
  const g = MO.g, W = MO.w, H = MO.h, C = MO.col, L = MO.light ? .55 : 1; g.clearRect(0, 0, W, H);
  // number rain: very faint falling cipher glyphs
  g.font = '500 13px ui-monospace,Consolas,monospace'; g.textAlign = 'center';
  for (const d of MO.rain) {
    d.y += d.v * dt; if (d.y > H + 140) { d.y = -20 - Math.random() * 300; d.v = 22 + Math.random() * 40; }
    if (!d.s.length || Math.random() < dt * 3) d.s = Array.from({ length: 7 }, () => MO_GLYPHS[(Math.random() * MO_GLYPHS.length) | 0]);
    for (let k = 0; k < 7; k++) { g.fillStyle = `rgba(${C},${(k === 0 ? .16 : .085 * (1 - k / 7)) * L})`; g.fillText(d.s[k], d.x, d.y - k * 17); }
  }
  // constellation: drifting points joined when close
  for (const p of MO.pts) { p.x += p.vx * dt; p.y += p.vy * dt; if (p.x < -20) p.x = W + 20; if (p.x > W + 20) p.x = -20; if (p.y < -20) p.y = H + 20; if (p.y > H + 20) p.y = -20; }
  g.lineWidth = .7;
  for (let i = 0; i < MO.pts.length; i++) { const a = MO.pts[i];
    for (let j = i + 1; j < MO.pts.length; j++) { const b = MO.pts[j], dx = a.x - b.x, dy = a.y - b.y, d2 = dx * dx + dy * dy;
      if (d2 < 19600) { g.strokeStyle = `rgba(${C},${(1 - Math.sqrt(d2) / 140) * .22 * L})`; g.beginPath(); g.moveTo(a.x, a.y); g.lineTo(b.x, b.y); g.stroke(); } }
    g.fillStyle = `rgba(${C},${.5 * L})`; g.beginPath(); g.arc(a.x, a.y, a.r, 0, 6.283); g.fill(); }
  // 3D Metatron field, slowly turning, depth-faded
  const side = MO.side;
  const cx = side + (W - side) / 2, cy = H * .52, R = Math.min(W - side, H) * .23, ay = MO.t * .11, ax = .5 + Math.sin(MO.t * .07) * .25;
  const cY = Math.cos(ay), sY = Math.sin(ay), cX = Math.cos(ax), sX = Math.sin(ax);
  const P = MO_NODES.map(([x, y, z]) => { const x1 = x * cY + z * sY, z1 = -x * sY + z * cY, y1 = y * cX - z1 * sX, z2 = y * sX + z1 * cX, f = 4.2 / (4.2 + z2); return [cx + x1 * R * f, cy + y1 * R * f, z2]; });
  for (const [i, j] of MO_EDGES) { const a = P[i], b = P[j], depth = (4 - (a[2] + b[2]) / 2) / 6; g.strokeStyle = `rgba(${C},${Math.max(.03, depth * .2) * L})`; g.beginPath(); g.moveTo(a[0], a[1]); g.lineTo(b[0], b[1]); g.stroke(); }
  for (const p of P) { const depth = (3 - p[2]) / 5, r = 1.2 + depth * 1.6, gr = g.createRadialGradient(p[0], p[1], 0, p[0], p[1], r * 5);
    gr.addColorStop(0, `rgba(${C},${.55 * depth * L})`); gr.addColorStop(1, `rgba(${C},0)`); g.fillStyle = gr; g.beginPath(); g.arc(p[0], p[1], r * 5, 0, 6.283); g.fill(); }
  if (!MO.still) MO.raf = requestAnimationFrame(moFrame);
}
function moBg() {
  cancelAnimationFrame(MO.raf); MO.raf = 0; const mode = typeof decorMode === 'function' ? decorMode() : 'on';
  let wrap = $('moBg');
  if (mode === 'off') { wrap?.remove(); MO.cv = null; return; }
  if (!wrap) { wrap = document.createElement('div'); wrap.id = 'moBg'; wrap.setAttribute('aria-hidden', 'true'); wrap.innerHTML = '<div class="mo-aur"><i></i><i></i><i></i></div><canvas></canvas>'; document.body.prepend(wrap);
    MO.cv = wrap.querySelector('canvas'); MO.g = MO.cv.getContext('2d'); }
  MO.light = document.documentElement.dataset.theme === 'light'; MO.col = moColor(); MO.still = mode === 'still' || motionOff();
  wrap.classList.toggle('still', MO.still); moSize(); MO.last = 0;
  if (MO.still) { MO.t = 8; moFrame(performance.now()); } else MO.raf = requestAnimationFrame(moFrame);
}
addEventListener('resize', () => { if (MO.cv) { moSize(); if (MO.still) moFrame(performance.now()); } });
document.addEventListener('visibilitychange', () => { if (!MO.cv || MO.still) return; if (document.hidden) cancelAnimationFrame(MO.raf); else { MO.last = 0; MO.raf = requestAnimationFrame(moFrame); } });

/* ===== scroll choreography ===== */
const moIO = 'IntersectionObserver' in window ? new IntersectionObserver(es => {
  let k = 0; for (const e of es) if (e.isIntersecting) { const el = e.target; moIO.unobserve(el); el.style.setProperty('--mo-d', (k++ * 70) + 'ms'); el.classList.add('mo-in');
    setTimeout(() => el.classList.remove('mo-rv', 'mo-in'), 1400 + k * 70); }
}, { rootMargin: '0px 0px -8% 0px' }) : null;
function moWatchCards(root) {
  if (!moIO || motionOff()) return;
  const cards = root.matches?.('.card') ? [root] : [...(root.querySelectorAll?.('.card') || [])];
  for (const c of cards) { if (c.parentElement?.closest('.card')) continue; const r = c.getBoundingClientRect(); if (r.top > innerHeight * .95 && r.height) { c.classList.add('mo-rv'); moIO.observe(c); } }
}
const moProg = document.createElement('div'); moProg.id = 'moProg'; moProg.setAttribute('aria-hidden', 'true');
let moPT = 0;
function moProgress() { moPT = 0; const max = document.documentElement.scrollHeight - innerHeight; moProg.classList.toggle('on', max > innerHeight * .35); moProg.style.transform = `scaleX(${max > 0 ? Math.min(1, scrollY / max) : 0})`; }
addEventListener('scroll', () => { if (!moPT) moPT = requestAnimationFrame(moProgress); }, { passive: true });
addEventListener('resize', () => { if (!moPT) moPT = requestAnimationFrame(moProgress); });

/* ===== once per match: bar sweep, pick glow, glitch title, logo shatter ===== */
let moMatch = '';
function moPlayDecode() {
  const v = document.querySelector('#predBody .dx-verdict'), head = document.querySelector('#predBody .dx-head'); if (!v || !head || motionOff()) return;
  const key = head.querySelector('.dx-teams')?.textContent + '|' + head.querySelector('.dx-meta')?.textContent; if (key === moMatch) return;
  if (document.querySelector('body > .fx') || $('v-prediction').hidden) return; // wait until the analyzing overlay has gone and Decode shows
  moMatch = key; if (typeof SFX !== 'undefined') { SFX.shimmer(); setTimeout(SFX.lock, 650); }
  head.querySelectorAll('img.dx-logo').forEach((im, i) => { if (im.complete) return moShatter(im, i); im.style.opacity = '0'; im.addEventListener('load', () => moShatter(im, i), { once: true }); im.addEventListener('error', () => { im.style.opacity = ''; }, { once: true }); });
}
function moGlitch(el, done) {
  const fin = el.textContent, pool = '01ΣΔΩπφ#%&@$<>/\\|=+*', n = fin.length, T = 700, t0 = performance.now(); el.classList.add('mo-glitch'); el.setAttribute('aria-label', fin);
  const step = now => { const p = Math.min(1, (now - t0) / T), show = Math.floor(p * n * 1.15);
    el.textContent = [...fin].map((ch, i) => ch === ' ' || i < show ? ch : pool[(Math.random() * pool.length) | 0]).join('');
    if (p < 1) requestAnimationFrame(step); else { el.textContent = fin; el.removeAttribute('aria-label'); el.classList.remove('mo-glitch'); done && done(); } };
  requestAnimationFrame(step);
}
function moShatter(im, idx) {
  const host = im.parentElement; if (!host || host.querySelector('.mo-shards')) return;
  host.style.position = 'relative'; const hr = host.getBoundingClientRect(), ir = im.getBoundingClientRect();
  const N = 4, box = document.createElement('div'); box.className = 'mo-shards'; box.setAttribute('aria-hidden', 'true');
  box.style.cssText = `left:${ir.left - hr.left}px;top:${ir.top - hr.top}px;width:${ir.width}px;height:${ir.height}px`;
  let h = '';
  for (let r = 0; r < N; r++) for (let c = 0; c < N; c++) for (const tri of [0, 1]) {
    const a = c / N * 100, b2 = (c + 1) / N * 100, t = r / N * 100, bt = (r + 1) / N * 100;
    const poly = tri ? `${a}% ${t}%,${b2}% ${t}%,${a}% ${bt}%` : `${b2}% ${t}%,${b2}% ${bt}%,${a}% ${bt}%`;
    const ang = Math.random() * 6.283, dist = 40 + Math.random() * 70, d = (Math.hypot(c - 1.5, r - 1.5) * 60 + Math.random() * 120 + idx * 120) | 0;
    h += `<i style="clip-path:polygon(${poly});background-image:url('${im.currentSrc || im.src}');--x:${(Math.cos(ang) * dist) | 0}px;--y:${(Math.sin(ang) * dist) | 0}px;--r:${((Math.random() - .5) * 220) | 0}deg;animation-delay:${d}ms"></i>`;
  }
  box.innerHTML = h; host.appendChild(box); im.style.opacity = '0';
  setTimeout(() => { im.style.opacity = ''; box.remove(); }, 1500 + idx * 120);
}

/* ===== card spotlight (pointer devices only; no text changes) ===== */
let moSpot = null;
if (matchMedia('(hover:hover) and (pointer:fine)').matches) document.addEventListener('pointermove', e => {
  const c = e.target.closest?.('.card'); if (moSpot && moSpot !== c) moSpot.classList.remove('mo-spot'); moSpot = c; if (!c) return;
  const r = c.getBoundingClientRect(); c.style.setProperty('--mx', (e.clientX - r.left) + 'px'); c.style.setProperty('--my', (e.clientY - r.top) + 'px'); c.classList.add('mo-spot');
}, { passive: true });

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

/* ===== page morph between sections (View Transitions where supported) ===== */
// (page morph removed: a full-page View Transition snapshot made every switch stutter; .view.enter fades the new page in)

/* ===== wiring ===== */
let moQ = 0;
new MutationObserver(ms => {
  for (const m of ms) for (const n of m.addedNodes) if (n.nodeType === 1 && !n.closest?.('#moBg,.mo-shards')) moWatchCards(n);
  if (!moQ) moQ = requestAnimationFrame(() => { moQ = 0; moGlide(); moPlayDecode(); moProgress(); });
}).observe(document.body, { childList: true, subtree: true, attributes: true, attributeFilter: ['aria-current', 'aria-selected', 'hidden'] });
new MutationObserver(() => { if (MO.cv) { MO.light = document.documentElement.dataset.theme === 'light'; MO.col = moColor(); if (MO.still) moFrame(performance.now()); } }).observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });
addEventListener('resize', () => requestAnimationFrame(moGlide));
BOOT.push(() => { document.body.appendChild(moProg); moBg(); moGlide(); moProgress(); });

/* ===== Setup / Decode / Players slider: drag the glowing thumb (or tap an option); it snaps to the nearest page.
   A soft glow in the switch follows the thumb. ===== */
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

/* tab rows: a soft glow follows the pointer, as on the Setup / Decode / Players switch */
document.addEventListener('pointermove', e => {
  const box = e.target.closest && e.target.closest('.dtabs,.pills,.webbar .seg'); if (!box) return;
  box.style.setProperty('--mx', (e.clientX - box.getBoundingClientRect().left + box.scrollLeft) + 'px');
}, { passive: true });
;
/* js/app/motion-big.js */
/* ---------- big motions: the guardian behind Today (points his sword at the game
   you open), hit/miss seals on the Track record, the eye on Misses.
   Drawing only: nothing here changes a decode. All of it stays still with reduced motion or Decorations "Off". ---------- */
const mbOn = () => !motionOff() && (typeof decorMode !== 'function' || decorMode() !== 'off');
const mbRgb = () => (typeof MO !== 'undefined' && MO.col) || '124,196,255';
function mbCanvas(cls, z) {
  const cv = document.createElement('canvas'); cv.className = cls; cv.setAttribute('aria-hidden', 'true');
  cv.style.cssText = `position:fixed;inset:0;width:100vw;height:100vh;pointer-events:none;z-index:${z}`;
  const dpr = Math.min(2, devicePixelRatio || 1); cv.width = innerWidth * dpr; cv.height = innerHeight * dpr;
  const g = cv.getContext('2d'); g.setTransform(dpr, 0, 0, dpr, 0, 0); document.body.appendChild(cv); return [cv, g];
}

/* ===== the guardian behind Today's picks ===== */
const MBG = { cv: null, g: null, raf: 0, t: 0, last: 0, rot: 0, busy: false, w: 0, h: 0 };
function mbgSize() { const cv = MBG.cv, dpr = 1; MBG.w = innerWidth; MBG.h = innerHeight; cv.width = MBG.w * dpr; cv.height = MBG.h * dpr; MBG.g.setTransform(dpr, 0, 0, dpr, 0, 0); }
function mbgPlace() {
  const side = parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--side-w')) || 0, W = MBG.w, H = MBG.h, h = Math.min(H * .92, (W - side) * 1.25);
  return { x: side + (W - side) / 2, top: H - h * .985, h };
}
function mbgDraw(beam) {
  const g = MBG.g, W = MBG.w, H = MBG.h, P = mbgPlace(), light = document.documentElement.dataset.theme === 'light';
  g.clearRect(0, 0, W, H);
  const br = 1 + .012 * Math.sin(MBG.t * .9); // slow breathing
  const out = guardFigure(g, { x: P.x, top: P.top + P.h * (1 - br) * .5, h: P.h * br, a: light ? .55 : .62, t: MBG.t, rot: MBG.rot, col: mbRgb(), gold: '245,199,107', light });
  if (beam) {
    const [x0, y0] = out.tip, [x1, y1] = beam.to, q = beam.q, ex = x0 + (x1 - x0) * Math.min(1, q * 1.4), ey = y0 + (y1 - y0) * Math.min(1, q * 1.4), a = Math.sin(Math.min(1, q) * Math.PI);
    g.save(); g.globalCompositeOperation = light ? 'source-over' : 'lighter'; g.lineCap = 'round';
    for (const [w, al] of [[14, .12], [5, .35], [1.6, .95]]) { g.strokeStyle = `rgba(${mbRgb()},${al * a})`; g.lineWidth = w; g.beginPath(); g.moveTo(x0, y0); g.lineTo(ex, ey); g.stroke(); }
    const fl = g.createRadialGradient(x0, y0, 0, x0, y0, 40); fl.addColorStop(0, `rgba(255,255,255,${.8 * a})`); fl.addColorStop(1, `rgba(${mbRgb()},0)`); g.fillStyle = fl; g.fillRect(x0 - 40, y0 - 40, 80, 80);
    g.restore();
  }
  return out;
}
function mbgFrame(now) {
  MBG.raf = requestAnimationFrame(mbgFrame); if (MBG.last && now - MBG.last < 31) return; // 30 frames a second is plenty for a slow figure
  const dt = Math.min(.06, (now - (MBG.last || now)) / 1000); MBG.last = now; MBG.t += dt;
  if (!MBG.busy) { MBG.rot += (0 - MBG.rot) * Math.min(1, dt * 3); mbgDraw(null); }
}
function mbgSync() {
  const want = typeof view !== 'undefined' && view === 'today' && $('moBg') && typeof decorMode === 'function' && decorMode() !== 'off';
  if (!want) { cancelAnimationFrame(MBG.raf); MBG.raf = 0; MBG.cv?.remove(); MBG.cv = null; return; }
  if (!GUARD) { if (!MBG.wait) { MBG.wait = 1; const go = () => { guardInit(); MBG.wait = 0; mbgSync(); }; 'requestIdleCallback' in window ? requestIdleCallback(go, { timeout: 2500 }) : setTimeout(go, 1200); } return; } // his shape is built when the page is idle, not during load
  if (!MBG.cv || !MBG.cv.isConnected) { MBG.cv = document.createElement('canvas'); MBG.cv.className = 'mb-guard'; MBG.cv.setAttribute('aria-hidden', 'true'); $('moBg').appendChild(MBG.cv); MBG.g = MBG.cv.getContext('2d'); mbgSize(); }
  cancelAnimationFrame(MBG.raf); MBG.raf = 0;
  if (motionOff() || decorMode() === 'still') { MBG.t = 2; mbgDraw(null); } else { MBG.last = 0; MBG.raf = requestAnimationFrame(mbgFrame); }
}
/* he steps forward over the page (it dims), turns his sword to the game you opened and a beam strikes its card;
   then the decode opens (about 0.85 s) */
function mbGuardPoint(card, done) {
  if (!MBG.cv || !mbOn() || !card) return done();
  MBG.busy = true; const [cv, g] = mbCanvas('mb-gp', 245), W = innerWidth, H = innerHeight, light = document.documentElement.dataset.theme === 'light';
  const r = card.getBoundingClientRect(), to = [r.left + r.width / 2, r.top + r.height / 2], P = mbgPlace(), C = mbRgb();
  const bg = getComputedStyle(document.documentElement).getPropertyValue('--bg-0').trim() || '#0b0c10';
  const piv = guardFigure(g, { x: P.x, top: P.top, h: P.h, a: 0, t: 0, rot: 0, col: '0,0,0', gold: '0,0,0' }).pivot;
  let target = Math.atan2(to[1] - piv[1], to[0] - piv[0]) - Math.PI / 2; while (target > Math.PI) target -= 2 * Math.PI; while (target < -Math.PI) target += 2 * Math.PI;
  const t0 = performance.now(), IN = 120, TURN = 220, BEAM = 220, END = IN + TURN + BEAM; // about half a second, so the tap answers quickly
  let fin = false; const finish = () => { if (fin) return; fin = true; MBG.busy = false; cv.remove(); setTimeout(() => card.classList.remove('mb-struck'), 900); done(); };
  setTimeout(finish, END + 600); // never hold the game back if frames stall
  const step = now => {
    const e = now - t0, fa = Math.min(1, e / IN), u = Math.min(1, Math.max(0, e - IN) / TURN), rot = target * (1 - Math.pow(1 - u, 3)); g.clearRect(0, 0, W, H);
    g.globalAlpha = .55 * fa; g.fillStyle = bg; g.fillRect(0, 0, W, H); g.globalAlpha = 1;
    const out = guardFigure(g, { x: P.x, top: P.top, h: P.h, a: fa * (light ? .8 : 1), t: e / 1000, rot, col: C, gold: '245,199,107', light });
    const q = (e - IN - TURN) / BEAM;
    if (q > 0) {
      const [x0, y0] = out.tip, k = Math.min(1, q * 1.5), ex = x0 + (to[0] - x0) * k, ey = y0 + (to[1] - y0) * k, a = q < .75 ? 1 : 1 - (q - .75) / .25;
      g.save(); g.globalCompositeOperation = light ? 'source-over' : 'lighter'; g.lineCap = 'round';
      for (const [w, al] of [[18, .14], [6, .4], [2, 1]]) { g.strokeStyle = `rgba(${C},${al * a})`; g.lineWidth = w; g.beginPath(); g.moveTo(x0, y0); g.lineTo(ex, ey); g.stroke(); }
      for (const [x, y, R] of [[x0, y0, 46], [ex, ey, 30]]) { const fl = g.createRadialGradient(x, y, 0, x, y, R); fl.addColorStop(0, `rgba(255,255,255,${.9 * a})`); fl.addColorStop(1, `rgba(${C},0)`); g.fillStyle = fl; g.fillRect(x - R, y - R, R * 2, R * 2); }
      g.restore();
      if (k >= 1 && !card.classList.contains('mb-struck')) card.classList.add('mb-struck');
    }
    if (fin) return; if (e < END) requestAnimationFrame(step); else finish();
  };
  requestAnimationFrame(step);
}
addEventListener('resize', () => { if (MBG.cv) { mbgSize(); if (!MBG.raf) mbgDraw(null); } });
document.addEventListener('visibilitychange', () => { if (!MBG.cv) return; if (document.hidden) { cancelAnimationFrame(MBG.raf); MBG.raf = 0; } else mbgSync(); });

/* ===== hit / miss seals on the Track record: stamped once per row as it scrolls in ===== */
const MB_SEAL = {
  ok: '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="10.5"/><circle cx="12" cy="12" r="8" class="in"/><path d="M12 5.4l1.7 4.3 4.6.3-3.6 2.9 1.2 4.5L12 14.9l-3.9 2.5 1.2-4.5-3.6-2.9 4.6-.3z"/></svg>',
  no: '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="10.5"/><path class="ck" d="M8 4.5l3 5.2-2.4 3 3.6 4.6-.8 2.6M15.5 5.5l-1.3 4 3.2 2.2M11 9.7l3.2-.2"/></svg>'
};
const mbSealSeen = (() => { try { return new Set(JSON.parse(sessionStorage.getItem('gpSeals') || '[]')); } catch (e) { return new Set(); } })();
const mbSealIO = 'IntersectionObserver' in window ? new IntersectionObserver(es => {
  let k = 0;
  for (const e of es) if (e.isIntersecting) { const el = e.target; mbSealIO.unobserve(el); el.style.setProperty('--mb-d', (k++ * 90) + 'ms'); el.classList.add('mb-stamp');
    mbSealSeen.add(el.dataset.seal); try { sessionStorage.setItem('gpSeals', JSON.stringify([...mbSealSeen])); } catch (x) {} }
}, { rootMargin: '0px 0px -10% 0px' }) : null;
function mbSeal(p) {
  if (!p.lean || !p.result) return '';
  const ok = p.lean === p.result;
  return `<span class="mb-seal ${ok ? 'ok' : 'no'}" data-seal="${esc(p.id)}" role="img" aria-label="${ok ? 'Right' : 'Missed'}">${MB_SEAL[ok ? 'ok' : 'no']}</span>`;
}
function mbSealsWatch() {
  if (!mbSealIO || !mbOn()) return;
  document.querySelectorAll('#hist .mb-seal:not(.mb-w)').forEach(el => { el.classList.add('mb-w'); if (!mbSealSeen.has(el.dataset.seal)) { el.classList.add('mb-pre'); mbSealIO.observe(el); } });
}

/* ===== the eye of providence on Misses: opens, scans the page, settles ===== */
function mbEye() {
  const head = document.querySelector('#v-misses .pagehead'); if (!head) return;
  let el = head.querySelector('.mb-eye');
  if (!el) {
    el = document.createElement('span'); el.className = 'mb-eye'; el.setAttribute('aria-hidden', 'true');
    const rays = Array.from({ length: 16 }, (_, i) => { const a = i / 16 * Math.PI * 2, r0 = 52, r1 = i % 2 ? 60 : 66; return `<path d="M${(60 + Math.cos(a) * r0).toFixed(1)} ${(64 + Math.sin(a) * r0).toFixed(1)}L${(60 + Math.cos(a) * r1).toFixed(1)} ${(64 + Math.sin(a) * r1).toFixed(1)}" style="--i:${i}"/>`; }).join('');
    el.innerHTML = `<svg viewBox="-8 -6 136 136"><defs><clipPath id="mbEyeClip"><path d="M30 70Q60 44 90 70Q60 96 30 70Z"/></clipPath></defs>
      <g class="ry">${rays}</g><path class="tri" d="M60 10L112 104L8 104Z"/>
      <g clip-path="url(#mbEyeClip)"><g class="iris"><circle cx="60" cy="70" r="12" class="ir"/><circle cx="60" cy="70" r="5.5" class="pu"/><circle cx="56" cy="66" r="2" class="gl"/></g>
      <rect class="lid" x="28" y="42" width="64" height="56"/></g><path class="al" d="M30 70Q60 44 90 70Q60 96 30 70Z"/></svg>`;
    head.appendChild(el);
  }
  el.classList.remove('play', 'still'); void el.offsetWidth; el.classList.add(mbOn() ? 'play' : 'still');
}

/* ===== wiring ===== */
if (typeof moBg === 'function') { const mbBase = moBg; moBg = function () { mbBase(); setTimeout(mbgSync, 0); }; } // Decorations setting changes
let mbQ = 0;
new MutationObserver(() => { if (mbQ) return; mbQ = requestAnimationFrame(() => { mbQ = 0; mbSealsWatch(); }); }).observe(document.body, { childList: true, subtree: true });
// the page may switch a frame later (page morph), so look again once it has
let mbEyeFor = '';
const mbAfterView = () => { mbgSync(); if (view === 'misses' && mbEyeFor !== location.hash) { mbEyeFor = location.hash; mbEye(); } if (view !== 'misses') mbEyeFor = ''; };
addEventListener('hashchange', () => { mbEyeFor = ''; setTimeout(mbAfterView, 30); setTimeout(mbAfterView, 420); });
BOOT.push(() => { setTimeout(() => { mbAfterView(); mbSealsWatch(); }, 0); });
new MutationObserver(() => setTimeout(mbgSync, 0)).observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });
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
