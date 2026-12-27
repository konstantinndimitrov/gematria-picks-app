/* Strong winner (NBA), written by tools/strong_nba.py: p = the home team's share, at = when it was saved (null: worked out later). */
const SWN_DATA = {
 "season": {
  "n": 239,
  "k": 171,
  "games": 465,
  "groups": {
   "All games": [
    465,
    304,
    310.7
   ],
   "Picks at 52 to 65%": [
    203,
    122,
    119.3
   ],
   "Home picks": [
    271,
    171,
    183.8
   ],
   "Away picks": [
    194,
    133,
    126.9
   ],
   "Strong picks, 65% or more": [
    239,
    171,
    179.7
   ],
   "Even games, under 52%": [
    23,
    11,
    11.7
   ],
   "Picks against a team that played the day before": [
    61,
    43,
    43.0
   ],
   "Picks that played the day before": [
    38,
    27,
    24.7
   ],
   "Last 30 days": [
    195,
    122,
    132.1
   ]
  }
 },
 "games": {
  "atlanta-hawks-charlotte-hornets-2026-12-26": {
   "p": 0.6591,
   "at": null
  },
  "atlanta-hawks-detroit-pistons-2026-12-23": {
   "p": 0.5404,
   "at": null
  },
  "boston-celtics-miami-heat-2026-12-25": {
   "p": 0.7533,
   "at": null
  },
  "boston-celtics-portland-trail-blazers-2026-12-23": {
   "p": 0.7336,
   "at": null
  },
  "brooklyn-nets-new-orleans-pelicans-2026-12-26": {
   "p": 0.5798,
   "at": null
  },
  "brooklyn-nets-san-antonio-spurs-2026-12-23": {
   "p": 0.1598,
   "at": null
  },
  "chicago-bulls-detroit-pistons-2026-12-26": {
   "p": 0.35,
   "at": null
  },
  "cleveland-cavaliers-washington-wizards-2026-12-27": {
   "p": 0.7905,
   "at": "2026-12-27T18:10:53Z"
  },
  "dallas-mavericks-phoenix-suns-2026-12-26": {
   "p": 0.5979,
   "at": null
  },
  "denver-nuggets-indiana-pacers-2026-12-27": {
   "p": 0.6977,
   "at": "2026-12-27T18:10:53Z"
  },
  "detroit-pistons-portland-trail-blazers-2026-12-27": {
   "p": 0.6278,
   "at": "2026-12-27T18:10:53Z"
  },
  "golden-state-warriors-denver-nuggets-2026-12-25": {
   "p": 0.4315,
   "at": null
  },
  "golden-state-warriors-minnesota-timberwolves-2026-12-27": {
   "p": 0.3314,
   "at": "2026-12-27T18:10:53Z"
  },
  "houston-rockets-oklahoma-city-thunder-2026-12-27": {
   "p": 0.6856,
   "at": "2026-12-27T18:10:53Z"
  },
  "la-clippers-golden-state-warriors-2026-12-23": {
   "p": 0.4911,
   "at": null
  },
  "la-clippers-memphis-grizzlies-2026-12-26": {
   "p": 0.2863,
   "at": null
  },
  "la-clippers-philadelphia-76ers-2026-12-27": {
   "p": 0.3055,
   "at": "2026-12-27T18:10:53Z"
  },
  "los-angeles-lakers-denver-nuggets-2026-12-23": {
   "p": 0.6943,
   "at": null
  },
  "los-angeles-lakers-memphis-grizzlies-2026-12-27": {
   "p": 0.6342,
   "at": "2026-12-27T18:10:53Z"
  },
  "los-angeles-lakers-philadelphia-76ers-2026-12-25": {
   "p": 0.7369,
   "at": null
  },
  "memphis-grizzlies-toronto-raptors-2026-12-23": {
   "p": 0.7172,
   "at": null
  },
  "miami-heat-charlotte-hornets-2026-12-27": {
   "p": 0.6622,
   "at": "2026-12-27T18:10:53Z"
  },
  "miami-heat-chicago-bulls-2026-12-23": {
   "p": 0.726,
   "at": null
  },
  "milwaukee-bucks-minnesota-timberwolves-2026-12-23": {
   "p": 0.1557,
   "at": null
  },
  "minnesota-timberwolves-oklahoma-city-thunder-2026-12-25": {
   "p": 0.6315,
   "at": null
  },
  "new-orleans-pelicans-oklahoma-city-thunder-2026-12-23": {
   "p": 0.3621,
   "at": null
  },
  "new-york-knicks-brooklyn-nets-2026-12-27": {
   "p": 0.7909,
   "at": "2026-12-27T18:10:53Z"
  },
  "new-york-knicks-san-antonio-spurs-2026-12-25": {
   "p": 0.3076,
   "at": null
  },
  "new-york-knicks-utah-jazz-2026-12-23": {
   "p": 0.8009,
   "at": null
  },
  "orlando-magic-charlotte-hornets-2026-12-23": {
   "p": 0.6274,
   "at": null
  },
  "orlando-magic-milwaukee-bucks-2026-12-27": {
   "p": 0.7606,
   "at": "2026-12-27T18:10:53Z"
  },
  "orlando-magic-toronto-raptors-2026-12-26": {
   "p": 0.5994,
   "at": null
  },
  "philadelphia-76ers-houston-rockets-2026-12-23": {
   "p": 0.3115,
   "at": null
  },
  "phoenix-suns-indiana-pacers-2026-12-23": {
   "p": 0.6121,
   "at": null
  },
  "sacramento-kings-dallas-mavericks-2026-12-23": {
   "p": 0.2698,
   "at": null
  },
  "sacramento-kings-utah-jazz-2026-12-27": {
   "p": 0.4911,
   "at": "2026-12-27T18:10:53Z"
  },
  "san-antonio-spurs-atlanta-hawks-2026-12-27": {
   "p": 0.8058,
   "at": "2026-12-27T18:10:53Z"
  },
  "utah-jazz-indiana-pacers-2026-12-26": {
   "p": 0.3621,
   "at": null
  },
  "washington-wizards-cleveland-cavaliers-2026-12-23": {
   "p": 0.2882,
   "at": null
  },
  "washington-wizards-portland-trail-blazers-2026-12-26": {
   "p": 0.2811,
   "at": null
  }
 }
};
