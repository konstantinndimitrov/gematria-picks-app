/* ===== Gematria engine · Event groups and source categories ===== */
const EV_GROUPS = { soc: 'Secret societies', s911: '9/11 & WTC', pap: 'Papacy & Vatican', ecl: 'Eclipses', pi: 'Pi (3.14)', moon: 'Moon & space', trag: 'Tragedies', hist: 'History & culture', sport: 'Sports milestones', hol: 'Holidays', mine: 'My events' };
const CATS = {
  team: 'Team names & cities', name: 'Player & coach names', lib: 'Phrase library', datec: 'Weekday & date', sky: 'Moon & Sun',
  phrase: 'Match phrases', num: 'Date numerology', doy: 'Day of year & month', bday: 'Birthdays', ann: 'Key dates', venue: 'Venue (neutral site)',
  teamdate: 'Team result dates', drought: 'Since last goal', count: 'Game counts', age: 'Ages', jersey: 'Jersey numbers',
  custom: 'Custom numbers', chain: 'Span chains', echo: 'Echoes',
  ...Object.fromEntries(Object.entries(EV_GROUPS).map(([k, v]) => ['ev_' + k, 'Events: ' + v])),
  season: 'Season start & first game', club: 'Club history', pmile: 'Player milestones', kin: 'Birth ties', ahead: 'Next match'
};
