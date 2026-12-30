/* Story themes for Plot's "Player stories": each theme has key numbers, names/phrases and dates.
   A player's or coach's next milestone is checked against all of them (display only). */
const STORY_THEMES = [
  { id: 'bones', name: 'Skull and Bones / Yale',
    keys: [[322, 'Skull and Bones number']],
    phrases: ['Skull and Bones', 'The Order', 'Brotherhood of Death', 'The Brotherhood of Death', 'Order of Death', 'The Tomb', 'Bonesmen', 'Russell Trust Association', 'Yale', 'Yale University', 'New Haven', 'William Huntington Russell', 'Alphonso Taft'],
    dates: [['William Huntington Russell born', '1809-08-12'], ['William Huntington Russell died', '1885-05-19'], ['Alphonso Taft born', '1810-11-05'], ['Alphonso Taft died', '1891-05-21'], ['Walter Camp (Bonesman) born', '1859-04-07'], ['Walter Camp (Bonesman) died', '1925-03-14'], ['Yale founded', '1701-10-09'], ['George H. W. Bush (Bonesman) born', '1924-06-12'], ['George H. W. Bush (Bonesman) died', '2018-11-30'], ['George W. Bush (Bonesman) born', '1946-07-06'], ['John Kerry (Bonesman) born', '1943-12-11'], ['William Howard Taft (Bonesman) born', '1857-09-15'], ['William Howard Taft (Bonesman) died', '1930-03-08'], ['Prescott Bush (Bonesman) born', '1895-05-15'], ['Prescott Bush (Bonesman) died', '1972-10-08']] },
  { id: 'mason', name: 'Freemasons',
    keys: [[33, '33rd degree']],
    phrases: ['Freemason', 'Freemasons', 'Freemasonry', 'Mason', 'Masonic', 'Scottish Rite', 'Thirty-third degree', 'Grand Lodge', 'Square and Compass', 'Hiram Abiff', "Solomon's Temple"],
    dates: [['United Grand Lodge of England founded', '1717-06-24'], ['Scottish Rite Supreme Council founded', '1801-05-31']] }
];

// Phrases for scoring the first goal of the game: checked against each player's name, numbers and the story themes
const FIRST_PHRASES = ['First goal', 'First goal of the game', 'First Goal Scorer', 'Score first', 'Scores first', 'First to score', 'Opening goal', 'Opener', 'Goal number one', 'First tally', 'Opening tally', 'Breaks the ice', 'Icebreaker', 'Strike first', 'First blood'];
