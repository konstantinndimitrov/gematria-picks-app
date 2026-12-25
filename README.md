# Gematria Picks

A gematria decoder for football matches (Premier League first, other sports supported).

Live: https://konstantinndimitrov.github.io/gematria-picks-app/

There is no build step. The browser loads each file directly, so a change only touches the file it is in.

## Where things are

| Folder | What it holds |
|---|---|
| `index.html` | Page markup and the list of scripts, in load order |
| `css/` | `app.css` (styles), `fonts.css` (embedded fonts) |
| `js/engine/` | The decode, with no page code: `ciphers.js`, `numbers.js` (primes, composites, number links), `dates.js` (spans, date numerology), `sky.js` (Sun, Moon), `names.js` (name forms, goalscorer phrases), `analyze.js` (match decode), `players.js` (each player's decode and strength), `index.js` (the `GE` API) |
| `js/app/` | The page: setup, prediction, chain, connection map, players, tracker, settings, views and so on. `main.js` starts the app and loads last |
| `js/research/` | The Research tab: past seasons, statistics, rule tester |
| `js/data/` | Fixed data: phrase library, events, famous people, club history, name themes, season starts, finished results for the Track record |
| `js/matches/` | One file per prepared match |

## Adding a match

1. Add `js/matches/<id>.js` containing `PRESETS.push({...});`.
2. Add its `<script>` line at the top of the prepared-matches list in `index.html` (newest first).

## Rules for scripts

All scripts share one global scope (classic `<script>` tags, not modules). Code that runs straight away while a file loads may only use files loaded before it. Start-up work that needs everything loaded goes into `BOOT` (in `js/app/util.js`), and `main.js` runs it.

## Pattern recognition

`js/app/patterns.js` reads every match as signs (a number of a team that equals a name, the date or the opponent's record). A pattern is one sign or two together that came true in most of its past games. `python tools/patterns.py games.json` learns them on older seasons and tests them on two seasons it never saw; only a sport that does better there is shown. Display only: a pattern may not move a pick before the live trial supports it and the rule test passes.

## Special dates

`js/data/anchors.js` lists dates shown in the Plot when their anniversary is an exact number of days or weeks from the match and that number is a team's name or its next win. Three of them are on trial under the patterns. They are kept out of `js/data/events.js`, because the decode counts everything in that file.

## Changing the rules

1. The picks carry a rules version (`js/data/rules.js`), so every version has its own record.
2. A change that moves picks has to pass `tools/rule_test.py`: 4,316 past games, compared with the current version, luck and the home team. On a pull request that touches `js/engine/` GitHub runs it in about three minutes; save its `pending` file in `data/rule-tests/`.
3. `python tools/rules.py bump "what changed"` makes it the next version. Without a clear gain, or within 14 days of the last version, it asks for a reason (`--why`).
4. Every pull request runs `tools/site_check.py`: saved picks untouched, joined files up to date, rules unchanged or bumped, every page opens in both themes, and cards, Setup and Decode agree. Merge only when it passes.
