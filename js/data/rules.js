/* The rules version every official pick is stamped with (o.v in js/data/official.js). Written by tools/rules.py: a change
   to the decode that moves picks needs a new version, and a new version needs a test on past seasons (tools/rule_test.py). */
const RULES = {
 "v": 16,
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
  },
  {
   "v": 3,
   "date": "2026-12-27",
   "what": "Every match gets a pick: the leading result is the pick, and the checks it fails make it a close call instead of a Pass",
   "test": "NO PROOF",
   "won": 0,
   "lost": 0,
   "why": "The user asked for it. No pick changes side; in three NHL seasons the old Passes were right 48.6% of the time against 49.4% for the rest, so Pass filtered out nothing"
  },
  {
   "v": 4,
   "date": "2026-12-27",
   "what": "NHL: when only the leader played yesterday, the pick goes to the rested team",
   "test": "BETTER",
   "won": 236,
   "lost": 174,
   "why": "The user asked for it. In three NHL seasons it changes 410 picks: the old ones were right 174 times, the new ones 236, better in each season"
  },
  {
   "v": 5,
   "date": "2026-12-29",
   "what": "NHL and NBA: links weighed in the user's order: last meetings, then team names, then the start of the season; dates, theme phrases and events count little; records and all-time wins above points",
   "test": "NO PROOF",
   "won": 530,
   "lost": 495,
   "why": "The user chose the order pair by pair and asked for the picks to follow it. In three NHL seasons 530 games won back and 495 lost, slightly ahead in each season but not proof; there is no NBA season to test on"
  },
  {
   "v": 6,
   "date": "2026-12-30",
   "what": "The Sun and Moon no longer count: signs, phases, lunations, lunar and sidereal months, and the Sun and Moon as rulers of Sunday and Monday",
   "test": "NOT RUN",
   "why": "The user asked for it, without a test on past seasons"
  },
  {
   "v": 7,
   "date": "2026-12-30",
   "what": "NHL: the side most of the match's patterns point to is the pick, ahead of the links; only the rested team comes first",
   "test": "NO PROOF",
   "won": 203,
   "lost": 196,
   "why": "The user asked for it. Tested with patterns learnt only from earlier seasons: 399 picks changed in 2024-25 and 2025-26, 203 won back and 196 lost. The past-season rule test cannot judge it, because those seasons taught the patterns, so ptLead skips them"
  },
  {
   "v": 8,
   "date": "2026-12-30",
   "what": "NHL and NBA: the opponent's name counts more than the team's own and as much as its last win or loss; days, weeks and months count the same; links on one number add up without a bonus",
   "test": "NOT RUN",
   "why": "The user chose it in rounds of one link against another and asked for the engine to follow it, without a test on past seasons"
  },
  {
   "v": 9,
   "date": "2026-12-30",
   "what": "The decode learns from the numbers: from 10 finished games, links on numbers that beat guessing count more and the rest less (x0.5 to x1.5)",
   "test": "NO PROOF",
   "won": 6,
   "lost": 4,
   "why": "The user asked for it. Tested on 231 finished games of the site, each learning only from games at least two days older: 12 picks changed, 6 won back and 4 lost"
  },
  {
   "v": 10,
   "date": "2026-12-30",
   "what": "World events (popes, Jesuits, Pi Day, eclipses, tragedies, holidays, famous sports dates), the Pi, Jesuit and Pope phrases and the league position no longer count",
   "test": "NOT RUN",
   "why": "The user marked these links on a match page and asked for them to be gone from every game"
  },
  {
   "v": 11,
   "date": "2026-12-31",
   "what": "NHL and NBA: arenas, cities and states no longer count; the place in the team's name (\"New York\" in New York Knicks) counts as a team name",
   "test": "NOT RUN",
   "why": "The user asked for it, on the advice of the sports decoder they follow, without a test on past seasons"
  },
  {
   "v": 12,
   "date": "2026-12-31",
   "what": "Event dates, name themes and birthday twins of famous people no longer count in any decode",
   "test": "NOT RUN",
   "why": "The user asked for these Library sections to be removed. They fed only the player decodes, so results do not move; scorer picks can"
  },
  {
   "v": 13,
   "date": "2026-12-31",
   "what": "NHL players: the number of this matchup of the two teams, and of it on this weekday, count in the player decodes (shirt, name, goal number). The team result does not use them",
   "test": "NOT RUN",
   "why": "The user asked for it, after a post that called Joel Armia, #40, in the 40th Wednesday matchup. Scorer picks can move, results do not"
  },
  {
   "v": 14,
   "date": "2026-12-31",
   "what": "Players: \"First Goalscorer\", \"First Goal Scorer\" and \"Scores First\" no longer count with a player's name",
   "test": "NOT RUN",
   "why": "The user asked for these words to be removed. Scorer picks can move, results do not"
  },
  {
   "v": 15,
   "date": "2027-01-01",
   "what": "Exact links only: no prime or composite steps, no adding up of the date, no numbers spelled out. No \"name + goal\" phrases, no secret society phrases, no weekday matchup numbers and no odd records (a weekday, a coach at one ground). Patterns that used the date's digits are gone",
   "test": "NOT RUN",
   "why": "The user asked for it after a post by another sports decoder, without a test on past seasons"
  },
  {
   "v": 16,
   "date": "2027-01-02",
   "what": "The odds count: a result at 4.00 or higher is never the pick. The pick goes to the strongest result below that price, whatever the links, the patterns or the rested team say",
   "test": "NOT RUN",
   "why": "The user asked for it: a team at 4, 5 or 6 against a clear favourite should not be the pick"
  }
 ]
};
