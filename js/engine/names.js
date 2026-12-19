/* ===== Gematria engine · Name forms and goalscorer phrases ===== */
/* --- name forms: full name, surname alone, short or long first name --- */
const NICK = [['alexander', 'alex'], ['alexandre', 'alex'], ['aleksandr', 'alex'], ['alessandro', 'alex'], ['andrew', 'andy'], ['anthony', 'tony'], ['benjamin', 'ben'], ['bradley', 'brad'],
  ['cameron', 'cam'], ['christopher', 'chris'], ['daniel', 'dan'], ['daniel', 'danny'], ['david', 'dave'], ['dominic', 'dom'], ['edward', 'eddie'], ['frederick', 'fred'], ['gabriel', 'gabe'],
  ['gregory', 'greg'], ['jacob', 'jake'], ['james', 'jamie'], ['james', 'jim'], ['jeffrey', 'jeff'], ['jonathan', 'jon'], ['joseph', 'joe'], ['joshua', 'josh'], ['kristopher', 'kris'],
  ['matthew', 'matt'], ['maximilian', 'max'], ['michael', 'mike'], ['mitchell', 'mitch'], ['nathan', 'nate'], ['nicholas', 'nick'], ['nicolas', 'nico'], ['patrick', 'pat'], ['peter', 'pete'],
  ['philip', 'phil'], ['raymond', 'ray'], ['richard', 'rick'], ['robert', 'rob'], ['robert', 'bobby'], ['samuel', 'sam'], ['stephen', 'steve'], ['steven', 'steve'], ['thomas', 'tom'],
  ['timothy', 'tim'], ['vincent', 'vince'], ['william', 'will'], ['william', 'bill'], ['zachary', 'zach']];
const PARTICLES = new Set(['van', 'von', 'de', 'da', 'di', 'del', 'della', 'der', 'den', 'le', 'la', 'dos', 'das', 'du', 'ter', 'ten', 'st', 'st.']);
const capW = w => w.charAt(0).toUpperCase() + w.slice(1);
function nameForms(name) {
  const full = String(name || '').trim().replace(/\s+/g, ' '); if (!full) return [];
  const out = [{ t: full, form: 'full' }], w = full.split(' ');
  while (w.length > 2 && /^(jr\.?|sr\.?|ii|iii|iv)$/i.test(w[w.length - 1])) w.pop();
  if (w.length >= 2) {
    let i = w.length - 1; while (i > 1 && PARTICLES.has(w[i - 1].toLowerCase())) i--;
    out.push({ t: w.slice(i).join(' '), form: 'surname' });
    const first = w[0].toLowerCase(), rest = w.slice(1).join(' ');
    const sh = NICK.filter(([l]) => l === first).map(([, x]) => x), lg = NICK.find(([, x]) => x === first);
    for (const x of sh) out.push({ t: `${capW(x)} ${rest}`, form: 'short' });
    if (lg) out.push({ t: `${capW(lg[0])} ${rest}`, form: 'long' });
  }
  const seen = new Set(); return out.filter(f => { const k = f.t.toLowerCase(); if (seen.has(k)) return false; seen.add(k); return true; });
}
const FORM_LABEL = { full: 'full name', surname: 'surname', short: 'short first name', long: 'long first name', goal: 'name + stat', alias: 'nickname' };
// goalscorer phrases for football: full name, surname and every nickname / full legal name, each with these endings
const GOAL_ENDS = ['Goal', 'Goalscorer', 'Goal Scorer', 'First Goalscorer', 'First Goal Scorer', 'Anytime Goalscorer', 'To Score', 'Scores', 'Scores First'];
const goalPhrases = (p, forms) => [...new Set([...forms.filter(f => f.form === 'full' || f.form === 'surname').map(f => f.t), ...String(p.aliases || '').split(',').map(x => x.trim()).filter(Boolean)])]
  .flatMap(b => GOAL_ENDS.map(e => `${b} ${e}`));

// the same first name in other languages (George = Jorge = Giorgio...): a player is also read under each (user's choice, 19 Dec 2026,
// after Gematrinator's "Jorge is Spanish for George"). Off with s.nameTrans === false.
const NAME_TR = [
  ['george', 'jorge', 'georg', 'giorgio', 'georges', 'yuri', 'jiri'], ['john', 'juan', 'jean', 'johann', 'johannes', 'giovanni', 'ivan', 'jan', 'sean', 'joao', 'hans'],
  ['james', 'diego', 'jaime', 'jacques', 'giacomo', 'jakob', 'iago'], ['jacob', 'jacobo', 'jakub', 'yakov'], ['michael', 'miguel', 'michel', 'michele', 'mikhail', 'mikael', 'mikkel', 'michal'],
  ['peter', 'pedro', 'pierre', 'pietro', 'pyotr', 'petr', 'piotr', 'pieter', 'per'], ['paul', 'pablo', 'paolo', 'pavel', 'pal', 'pau'], ['joseph', 'jose', 'giuseppe', 'josef', 'jozef', 'iosif'],
  ['matthew', 'mateo', 'matteo', 'mathieu', 'matthias', 'mattias', 'matvei', 'mateus', 'mateusz'], ['alexander', 'alejandro', 'alessandro', 'aleksandr', 'alexandre', 'aleksander', 'alexandr'],
  ['anthony', 'antonio', 'antoine', 'anton', 'antoni'], ['andrew', 'andres', 'andre', 'andrea', 'andrei', 'andrej', 'anders', 'andreas', 'andrzej'],
  ['nicholas', 'nicolas', 'nicola', 'nikolai', 'nikolaj', 'niklas', 'nicolai', 'nikola', 'mikolaj'], ['william', 'guillermo', 'guillaume', 'guglielmo', 'wilhelm', 'willem', 'vilhelm'],
  ['henry', 'enrique', 'henri', 'enrico', 'heinrich', 'henrik'], ['stephen', 'steven', 'esteban', 'stephane', 'stefano', 'stefan', 'stepan'], ['francis', 'francisco', 'francois', 'francesco', 'franz', 'frantisek', 'franciszek'],
  ['charles', 'carlos', 'carlo', 'karl', 'karel', 'carl'], ['thomas', 'tomas', 'tommaso', 'tomasz', 'tomas'], ['mark', 'marcos', 'marc', 'marco', 'marek', 'markus', 'marcus'],
  ['luke', 'lucas', 'luc', 'luca', 'lukas', 'lukasz'], ['leo', 'leon', 'leone'], ['martin', 'martino', 'marten'], ['robert', 'roberto', 'robin'], ['edward', 'eduardo', 'edouard', 'edoardo', 'eduard'],
  ['vincent', 'vicente', 'vincenzo', 'vincenz'], ['christopher', 'cristobal', 'christophe', 'cristoforo', 'christoph', 'krzysztof'], ['lawrence', 'lorenzo', 'laurent', 'lorenz', 'lars'],
  ['philip', 'felipe', 'philippe', 'filippo', 'philipp', 'filip'], ['daniel', 'daniele', 'danilo'], ['david', 'davide', 'dawid'], ['gabriel', 'gabriele'], ['samuel', 'samuele'], ['emmanuel', 'manuel', 'emanuele'],
  ['joshua', 'josue'], ['elijah', 'elias', 'ilya', 'elia'], ['benjamin', 'beniamino'], ['richard', 'ricardo', 'riccardo', 'richárd'], ['frederick', 'federico', 'frederic', 'friedrich', 'fredrik'],
  ['oliver', 'olivier', 'oliviero'], ['adrian', 'adriano', 'adrien'], ['victor', 'vittorio', 'viktor'], ['julian', 'julien', 'giuliano', 'julius'], ['dominic', 'domingo', 'dominique', 'domenico', 'dominik']];
function nameTrans(name) {
  const w = String(name || '').trim().split(/\s+/); if (w.length < 2) return [];
  const f = w[0].normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase(), rest = w.slice(1).join(' ');
  const grp = NAME_TR.find(g => g.includes(f)); if (!grp) return [];
  return [...new Set(grp.filter(x => x !== f))].map(x => ({ t: `${capW(x)} ${rest}`, form: 'trans' }));
}
