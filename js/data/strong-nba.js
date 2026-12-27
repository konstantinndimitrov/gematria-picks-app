/* Strong winner (NBA), written by tools/strong_nba.py: p = the home team's share, at = when it was saved (null: worked out later). */
const SWN_DATA = {
 "season": {
  "n": 234,
  "k": 174,
  "games": 465,
  "groups": {
   "All games": [
    465,
    308,
    307.9
   ],
   "Picks at 52 to 65%": [
    195,
    116,
    113.6
   ],
   "Home picks": [
    281,
    178,
    188.5
   ],
   "Even games, under 52%": [
    36,
    18,
    18.3
   ],
   "Away picks": [
    184,
    130,
    119.4
   ],
   "Strong picks, 65% or more": [
    234,
    174,
    175.9
   ],
   "Picks against a team that played the day before": [
    65,
    46,
    45.5
   ],
   "Picks that played the day before": [
    34,
    26,
    22.0
   ],
   "Last 30 days": [
    195,
    121,
    128.9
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
   "p": 0.8135,
   "at": "2026-12-27T18:36:31Z"
  },
  "dallas-mavericks-phoenix-suns-2026-12-26": {
   "p": 0.5979,
   "at": null
  },
  "denver-nuggets-indiana-pacers-2026-12-27": {
   "p": 0.7789,
   "at": "2026-12-27T18:36:31Z"
  },
  "detroit-pistons-portland-trail-blazers-2026-12-27": {
   "p": 0.6251,
   "at": "2026-12-27T19:00:46Z"
  },
  "golden-state-warriors-denver-nuggets-2026-12-25": {
   "p": 0.4315,
   "at": null
  },
  "golden-state-warriors-minnesota-timberwolves-2026-12-27": {
   "p": 0.396,
   "at": "2026-12-27T18:36:31Z"
  },
  "houston-rockets-oklahoma-city-thunder-2026-12-27": {
   "p": 0.8423,
   "at": "2026-12-27T19:00:46Z"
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
   "p": 0.3054,
   "at": "2026-12-27T18:36:31Z"
  },
  "los-angeles-lakers-denver-nuggets-2026-12-23": {
   "p": 0.6943,
   "at": null
  },
  "los-angeles-lakers-memphis-grizzlies-2026-12-27": {
   "p": 0.6503,
   "at": "2026-12-27T18:36:31Z"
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
   "p": 0.7792,
   "at": "2026-12-27T18:36:31Z"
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
   "p": 0.8212,
   "at": "2026-12-27T18:36:31Z"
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
   "p": 0.7049,
   "at": "2026-12-27T18:36:31Z"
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
   "p": 0.4829,
   "at": "2026-12-27T18:36:31Z"
  },
  "san-antonio-spurs-atlanta-hawks-2026-12-27": {
   "p": 0.7325,
   "at": "2026-12-27T19:30:37Z"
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
