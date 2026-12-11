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
