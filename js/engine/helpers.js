/* ===== Gematria engine · Small shared helpers and constants ===== */
const has = v => v !== '' && v != null && !Number.isNaN(+v);
const word = stat => ({ goals: 'Goal', 'home runs': 'Home Run', touchdowns: 'Touchdown', points: 'Point' }[stat] || (stat ? stat.replace(/s$/, '').replace(/\b\w/g, c => c.toUpperCase()) : ''));
const SIGN_RULER = { Aries: 'Mars', Taurus: 'Venus', Gemini: 'Mercury', Cancer: 'Moon', Leo: 'Sun', Virgo: 'Mercury', Libra: 'Venus', Scorpio: 'Pluto', Sagittarius: 'Jupiter', Capricorn: 'Saturn', Aquarius: 'Uranus', Pisces: 'Neptune' };
const RULER = { Sunday: 'Sun', Monday: 'Moon', Tuesday: 'Mars', Wednesday: 'Mercury', Thursday: 'Jupiter', Friday: 'Venus', Saturday: 'Saturn' };
const md2 = t => { const d = new Date(t); return [d.getUTCMonth() + 1, d.getUTCDate()]; };
const BLN0 = Date.UTC(2000, 0, 6, 18, 14), SYN = 29.530588853, SID = 27.321661;
const DCALC_TOP = 1.5; // weight of the date calculator rows above "Days left in year" vs that row and the ones below
const bln = t => 953 + Math.floor((t - BLN0) / (SYN * DAY));
