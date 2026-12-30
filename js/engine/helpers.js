/* ===== Gematria engine · Small shared helpers and constants ===== */
const has = v => v !== '' && v != null && !Number.isNaN(+v);
const word = stat => ({ goals: 'Goal', 'home runs': 'Home Run', touchdowns: 'Touchdown', points: 'Point' }[stat] || (stat ? stat.replace(/s$/, '').replace(/\b\w/g, c => c.toUpperCase()) : ''));
const RULER = { Tuesday: 'Mars', Wednesday: 'Mercury', Thursday: 'Jupiter', Friday: 'Venus', Saturday: 'Saturn' };
const md2 = t => { const d = new Date(t); return [d.getUTCMonth() + 1, d.getUTCDate()]; };
const DCALC_TOP = 1.5; // weight of the date calculator rows above "Days left in year" vs that row and the ones below
