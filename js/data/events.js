/* World events for the calculator. Not a source for any decode (the user's rule, 30 Dec 2026): only events you add yourself count there */
const EVENTS_DEFAULT = [
  ['Yale founded', '1701-10-09', 'soc'], null /* Skull and Bones, December 1832: the day is not known. The empty place keeps the other events' ids */, ['William Huntington Russell died', '1885-05-19', 'soc'],
  ['Jesuits approved by the Pope', '1540-09-27', 'soc'], ['Ignatius of Loyola wounded at Pamplona', '1521-05-20', 'soc', false, 'ig1'], ['Ignatius of Loyola died', '1556-07-31', 'soc', false, 'ig2'], ['Ignatius of Loyola beatified', '1609-07-27', 'soc', false, 'ig3'], ['Ignatius of Loyola canonised', '1622-03-12', 'soc', false, 'ig4'], ['Feast of Ignatius of Loyola', '2000-07-31', 'soc', true, 'ig5'], ['Jesuits first vows', '1534-08-15', 'soc'],
  ['9/11 attacks', '2001-09-11', 's911'], ['World Trade Center opened', '1973-04-04', 's911'], ['1993 WTC bombing', '1993-02-26', 's911'], ['One World Trade Center opened', '2014-11-03', 's911'],
  ['Pope Francis born', '1936-12-17', 'pap'], ['Pope Francis elected', '2013-03-13', 'pap'], ['Pope Francis White House visit', '2015-09-23', 'pap'], ['Pope Francis died', '2025-04-21', 'pap'],
  ['Pope Leo XIV born', '1955-09-14', 'pap'], ['Pope Leo XIV elected', '2025-05-08', 'pap'], ['Vatican City founded', '1929-02-11', 'pap'],
  ['Great American Eclipse', '2017-08-21', 'ecl'], ['Annular eclipse (Oct 2023)', '2023-10-14', 'ecl'], ['Total eclipse (Apr 2024)', '2024-04-08', 'ecl'], ['Total eclipse over Spain', '2026-08-12', 'ecl'], ['Eclipse of the Century', '2027-08-02', 'ecl'],
  ['Apollo 11 Moon landing', '1969-07-20', 'moon'], ['Neil Armstrong died', '2012-08-25', 'moon'],
  ['Oklahoma City bombing', '1995-04-19', 'trag'], ['Timothy McVeigh executed', '2001-06-11', 'trag'], ['Key Bridge collapse', '2024-03-26', 'trag'], ['DC mid-air collision', '2025-01-29', 'trag'],
  ['Philadelphia jet crash', '2025-01-31', 'trag'], ['Aurora theater shooting', '2012-07-20', 'trag'], ['Georgia Guidestones bombed', '2022-07-06', 'trag'], ['Great Chicago Fire', '1871-10-08', 'trag'],
  ['Gregorian calendar adopted', '1582-10-15', 'hist'], ['Golden Gate Bridge opened', '1937-05-27', 'hist'], ['Reagan took office', '1981-01-20', 'hist'], ['Reagan died', '2004-06-05', 'hist'],
  ['Queen Elizabeth II died', '2022-09-08', 'hist'], ['Back to the Future released', '1985-07-03', 'hist'],
  ['Premier League founded', '1992-02-20', 'sport'], ['First Premier League matchday', '1992-08-15', 'sport'], ['NFL founded', '1920-09-17', 'sport'], ['NHL founded', '1917-11-26', 'sport'], ['NBA founded', '1946-06-06', 'sport'], ['Super Bowl LI in Houston', '2017-02-05', 'sport'],
  ['Christmas', '2000-12-25', 'hol', true],
  ['Pi Day', '2000-03-14', 'pi', true, 'pi1'], ['Pi Approximation Day (22/7)', '2000-07-22', 'pi', true, 'pi2'],
  ['Pi Day recognised by the US House', '2009-03-12', 'pi', false, 'pi4']
].map((e, i) => { if (!e) return null; const [name, date, group, annual, id] = e; return { id: id || 'e' + i, name, date, group, on: true, annual: !!annual }; }).filter(Boolean);
