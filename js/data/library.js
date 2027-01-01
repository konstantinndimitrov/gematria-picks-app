/* Phrase library: words and names checked in every decode */
const LIB_DEFAULT = []; // empty since 1 Jan 2027: only the phrases you add yourself
// the user's rule (30 Dec 2026, 1 Jan 2027): Pi, Jesuit, Pope and secret society phrases are not a source; js/app/run.js takes them out of saved settings once
const LIB_GONE = ['Skull and Bones', 'Skull and Crossbones', 'Freemasonry', 'Freemason', 'Scottish Rite', 'Bavarian Illuminati', 'Illuminati', 'Knights Templar', 'Pi Day', 'Three point one four', 'Jesuit Order', 'Society of Jesus', 'Jesuit', 'Pope Francis', 'Pope Leo', 'Vatican', 'Ignatius of Loyola', 'Loyola'];
/* Generic phrases: made only of everyday words (win, team, season, Friday ...) or three letters or fewer. They fit any match,
   so the decode skips them unless you keep one (Library page). Names and symbols stay. */
const GENERIC_WORDS = new Set(('game games match matches win wins winner winning lose loses loss losing draw tie team teams club player players score scores scorer goal goals point points sport sports ' +
  'football soccer hockey baseball basketball league season cup final finals champion champions championship title victory defeat home away coach captain stadium arena ball puck play plays playoff playoffs first last next one two three ' +
  'day days night week month year today tonight tomorrow yesterday time date number numbers code name names big new old great good best top people man men woman women world life ' +
  'monday tuesday wednesday thursday friday saturday sunday january february march april may june july august september october november december').split(' '));
const GENERIC_SKIP = new Set(['the', 'a', 'an', 'of', 'and', 'in', 'on', 'at', 'to', 'for', 'by', 'vs']);
function genericPhrase(p) {
  const w = String(p || '').toLowerCase().match(/[\p{L}\d]+/gu) || [], core = w.filter(x => !GENERIC_SKIP.has(x));
  if (!core.length) return 'filler words only';
  if (core.every(x => GENERIC_WORDS.has(x))) return core.length > 1 ? 'everyday words only' : 'everyday word';
  return w.join('').length <= 3 ? 'too short' : '';
}
const libSkips = (st, p) => st.skipGeneric !== false && !!genericPhrase(p) && !(st.libKeep || []).includes(String(p).toLowerCase());
const libUsed = st => (st.library || []).filter(p => !libSkips(st, p));
