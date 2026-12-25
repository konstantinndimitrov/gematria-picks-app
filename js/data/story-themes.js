/* Story themes for Plot's "Player stories": each theme has key numbers, names/phrases and dates.
   A player's or coach's next milestone is checked against all of them (display only). */
const STORY_THEMES = [
  { id: 'pi', name: 'Pi (3.14)',
    keys: [[314, 'Pi, 3.14'], [224, '"Three point one four" (Ordinal)'], [223, '"Two hundred and twenty three" = 314'], [322, '"Circle" (Reverse Satanic)']],
    phrases: ['Pi', 'Pi Day', 'Three point one four', 'Circle', 'Eclipse'],
    dates: [['Pi Day', '2026-03-14'], ['Pi Day', '2027-03-14'], ['First Pi Day celebrated', '1988-03-14'], ['Albert Einstein born', '1879-03-14'], ['Stephen Hawking died', '2018-03-14']] },
  { id: 'bones', name: 'Skull and Bones / Yale',
    keys: [[322, 'Skull and Bones number']],
    phrases: ['Skull and Bones', 'The Order', 'Brotherhood of Death', 'The Brotherhood of Death', 'Order of Death', 'The Tomb', 'Bonesmen', 'Russell Trust Association', 'Yale', 'Yale University', 'New Haven', 'William Huntington Russell', 'Alphonso Taft'],
    dates: [['William Huntington Russell born', '1809-08-12'], ['William Huntington Russell died', '1885-05-19'], ['Alphonso Taft born', '1810-11-05'], ['Alphonso Taft died', '1891-05-21'], ['Walter Camp (Bonesman) born', '1859-04-07'], ['Walter Camp (Bonesman) died', '1925-03-14'], ['Yale founded', '1701-10-09'], ['George H. W. Bush (Bonesman) born', '1924-06-12'], ['George H. W. Bush (Bonesman) died', '2018-11-30'], ['George W. Bush (Bonesman) born', '1946-07-06'], ['John Kerry (Bonesman) born', '1943-12-11'], ['William Howard Taft (Bonesman) born', '1857-09-15'], ['William Howard Taft (Bonesman) died', '1930-03-08'], ['Prescott Bush (Bonesman) born', '1895-05-15'], ['Prescott Bush (Bonesman) died', '1972-10-08']] },
  { id: 'jesuit', name: 'Jesuits',
    keys: [[1540, 'year the Jesuits were approved']],
    phrases: ['Jesuit', 'Jesuits', 'The Jesuit Order', 'Society of Jesus', 'Ignatius of Loyola', 'Loyola', 'Ignatius', 'Black Pope'],
    dates: [['Jesuits approved by the Pope', '1540-09-27'], ['Jesuits first vows', '1534-08-15'], ['Ignatius of Loyola died', '1556-07-31'], ['Ignatius of Loyola canonised', '1622-03-12']] },
  { id: 's911', name: '9/11',
    keys: [[911, '9/11'], [19, '19 hijackers'], [93, 'Flight 93'], [77, 'Flight 77'], [175, 'United 175'], [102, '102 minutes'], [110, '110 floors'], [2977, '2,977 victims']],
    phrases: ['September Eleventh', 'Nine Eleven', 'World Trade Center', 'Twin Towers', 'Ground Zero', 'Pentagon', 'Osama bin Laden', 'Al Qaeda', 'Freedom Tower'],
    dates: [['9/11 attacks', '2001-09-11'], ['World Trade Center opened', '1973-04-04'], ['1993 WTC bombing', '1993-02-26'], ['One World Trade Center opened', '2014-11-03'], ['Osama bin Laden killed', '2011-05-02']] },
  { id: 'pope', name: 'Popes / Vatican',
    keys: [[266, 'Francis, the 266th pope'], [267, 'Leo XIV, the 267th pope'], [14, 'Leo XIV']],
    phrases: ['Pope', 'Vatican', 'Holy See', 'Pope Leo', 'Pope Leo XIV', 'Robert Prevost', 'Robert Francis Prevost', 'Pope Francis', 'Jorge Mario Bergoglio', 'Catholic Church'],
    dates: [['Pope Francis born', '1936-12-17'], ['Pope Francis elected', '2013-03-13'], ['Pope Francis died', '2025-04-21'], ['Pope Benedict XVI died', '2022-12-31'], ['Pope Leo XIV born', '1955-09-14'], ['Pope Leo XIV elected', '2025-05-08'], ['Vatican City founded', '1929-02-11']] },
  { id: 'mason', name: 'Freemasons',
    keys: [[33, '33rd degree']],
    phrases: ['Freemason', 'Freemasons', 'Freemasonry', 'Mason', 'Masonic', 'Scottish Rite', 'Thirty-third degree', 'Grand Lodge', 'Square and Compass', 'Hiram Abiff', "Solomon's Temple"],
    dates: [['United Grand Lodge of England founded', '1717-06-24'], ['Scottish Rite Supreme Council founded', '1801-05-31']] }
];

// Phrases for scoring the first goal of the game: checked against each player's name, numbers and the story themes
const FIRST_PHRASES = ['First goal', 'First goal of the game', 'First Goal Scorer', 'Score first', 'Scores first', 'First to score', 'Opening goal', 'Opener', 'Goal number one', 'First tally', 'Opening tally', 'Breaks the ice', 'Icebreaker', 'Strike first', 'First blood'];
