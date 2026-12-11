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
