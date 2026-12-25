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
