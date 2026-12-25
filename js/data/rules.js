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
