// name symbols: when a player's name holds one of the triggers, the theme's words and dates are checked against the match
const SYMBOLS = [
  { name: 'Jesus and the Church', triggers: ['jesus', 'christ', 'cristian', 'cristo', 'messias', 'angel', 'santos', 'salvador', 'emmanuel'],
    words: ['Jesus', 'Christ', 'Jesus Christ', 'Messiah', 'Cross', 'Crucifixion', 'Resurrection', 'Son of God', 'Savior', 'Lamb of God', 'Holy Spirit', 'Darkness', 'Easter', 'Christmas'],
    events: [
      ['Easter', '2022-04-17', 'Easter'], ['Easter', '2023-04-09', 'Easter'], ['Easter', '2024-03-31', 'Easter'], ['Easter', '2025-04-20', 'Easter'], ['Easter', '2026-04-05', 'Easter'], ['Easter', '2027-03-28', 'Easter'], ['Easter', '2028-04-16', 'Easter'],
      ['Christmas', '2000-12-25', 'Christmas', true]
    ].map(([name, date, series, annual]) => ({ name, date, series: series || '', annual: !!annual })) },
  { name: 'Presidents (Trump)', triggers: ['*'],
    words: ['Donald Trump', 'Trump', 'Donald', 'Donald J Trump', 'President Trump', 'Forty Seven', 'Forty Five', 'President', 'White House', 'MAGA', 'Make America Great Again'],
    events: [
      ["Trump's birthday", '2000-06-14', '', true], ['Inauguration Day', '2000-01-20', '', true], ["Trump's 2024 election win", '2000-11-05', '', true], ['the 4th of July', '2000-07-04', '', true],
      ['Trump took office as the 45th President', '2017-01-20'], ['Trump took office as the 47th President', '2025-01-20'], ['Trump won the 2016 election', '2016-11-08'],
      ['Trump won the 2024 election', '2024-11-05'], ['the Butler assassination attempt', '2024-07-13']
    ].map(([name, date, series, annual]) => ({ name, date, series: series || '', annual: !!annual })) }
];
