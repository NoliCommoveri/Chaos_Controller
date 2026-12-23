/* Sample data for the family screens: calendar events and tentative plans, activities, the dinner week and
   meals list, chores, profile answers, suggested answers, gift notes, quiz questions. Adds to CC.data from
   js/data.js; "today" is Sabbath, Dec 19, 2026. Starting activities: decision 57. No points: decision 55.
   Plan: docs/plan/04-family.md, docs/plan/05-profiles.md */
Object.assign((globalThis.CC ||= {}).data, {
  // Calendar events. who: people taking part. addedBy: a kid changes only the ones they added. status: confirmed | tentative | dropped.
  // A tentative plan has a rough date (rough) and gets two "Still on?" reminders (decision 35).
  events: [
    { id: 'e1', date: '2026-12-19', time: '10:00 AM', name: 'Swim Lesson', who: ['bo', 'jen'], addedBy: 'jen' },
    { id: 'e2', date: '2026-12-19', time: '2:00 PM', name: 'Piano Recital', who: ['lyra', 'jen', 'ray'], addedBy: 'jen' },
    { id: 'e3', date: '2026-12-21', time: '8:00 AM', name: 'School Co-op', who: ['lyra', 'talia'], addedBy: 'lyra' },
    { id: 'e4', date: '2026-12-22', time: '5:00 PM', name: 'Soccer Practice', who: ['talia'], addedBy: 'talia' },
    { id: 'e5', date: '2026-12-22', time: '7:00 PM', name: 'Family Game Night', who: ['jen', 'ray', 'lyra', 'talia', 'bo', 'deja'], addedBy: 'lyra' },
    { id: 'e6', date: '2026-12-23', time: '3:30 PM', name: 'Dentist', who: ['deja', 'ray'], addedBy: 'ray' },
    { id: 'e7', date: '2026-12-25', name: 'Christmas Holiday', who: ['jen', 'ray', 'lyra', 'talia', 'bo', 'deja'], addedBy: 'jen' },
    { id: 'e8', date: '2026-12-26', name: "Grandma's Visit", who: ['jen', 'ray', 'lyra', 'talia', 'bo', 'deja'], addedBy: 'jen' },
    { id: 'e9', date: '2026-12-17', time: '6:30 PM', name: 'Holiday Concert', who: ['lyra', 'talia', 'jen'], addedBy: 'jen' },
    { id: 'e10', date: '2026-12-31', time: '8:00 PM', name: "New Year's Eve", who: ['jen', 'ray', 'lyra', 'talia', 'bo', 'deja'], addedBy: 'ray' },
    { id: 'tp1', date: '2026-12-20', rough: 'Sun, Dec 20', name: 'Sledding at Miller Hill', who: ['ray', 'lyra', 'talia', 'bo'], status: 'tentative', ask: true, addedBy: 'lyra' },
    { id: 'tp2', date: '2026-12-20', rough: 'Week of Dec 20', week: true, name: 'Movie Night', who: ['jen', 'ray', 'lyra', 'talia', 'bo', 'deja'], status: 'tentative', addedBy: 'ray' },
    { id: 'tp3', date: '2026-12-12', rough: 'Sabbath, Dec 12', name: 'Park', who: ['jen', 'bo', 'deja'], status: 'dropped', addedBy: 'jen' },
  ],
  // How tentative plans turned out this year
  planStats: { kept: 8, dropped: 3 },

  // Activities (decision 57). recent: the entries, each with who took part and who added it (by). kind: time | count | duration. Bible study is a duration (decision 56);
  // Schoolwork is a duration with a subject (decision 131).
  activities: [
    { id: 'wake', name: 'Average Wake-Up', icon: 'sun', kind: 'time',
      month: { v: '7:15 AM', ch: '+15 min' }, year: { v: '7:02 AM', ch: '−6 min' },
      weeks: [418, 425, 431, 436, 429, 441], unit: 'min',
      by: [['jen', '6:10 AM'], ['ray', '5:45 AM'], ['lyra', '7:20 AM'], ['talia', '7:35 AM'], ['bo', '6:50 AM'], ['deja', '7:05 AM']],
      recent: [{ id: 'lg1', date: '2026-12-19', who: ['lyra'], val: '7:42 AM', by: 'lyra' }, { id: 'lg2', date: '2026-12-19', who: ['talia'], val: '7:51 AM', by: 'talia' }, { id: 'lg3', date: '2026-12-18', who: ['bo'], val: '6:40 AM', by: 'lyra' }] },
    { id: 'games', name: 'Family Board Games', icon: 'game', kind: 'count',
      month: { v: '3 times', ch: '+1' }, year: { v: '31 times', ch: '+6' },
      weeks: [1, 0, 2, 1, 0, 2],
      recent: [{ id: 'lg4', date: '2026-12-15', who: ['jen', 'ray', 'lyra', 'talia', 'bo', 'deja'], val: 'Ticket to Ride', by: 'jen' }, { id: 'lg5', date: '2026-12-08', who: ['jen', 'ray', 'lyra', 'talia', 'bo', 'deja'], val: 'Guessing game', by: 'jen' }, { id: 'lg6', date: '2026-12-02', who: ['jen', 'ray', 'lyra', 'talia', 'bo', 'deja'], val: 'Uno', by: 'jen' }] },
    { id: 'park', name: 'Park Trips', icon: 'tree', kind: 'count',
      month: { v: '2 times', ch: '−2' }, year: { v: '28 times', ch: '+3' },
      weeks: [2, 1, 1, 0, 1, 1],
      recent: [{ id: 'lg7', date: '2026-12-13', who: ['jen', 'bo', 'deja'], val: '', by: 'jen' }, { id: 'lg8', date: '2026-12-05', who: ['jen', 'ray', 'lyra', 'talia', 'bo', 'deja'], val: '', by: 'jen' }] },
    { id: 'reading', name: 'Reading Time', icon: 'book', kind: 'duration',
      month: { v: '12 hours', ch: '+2h' }, year: { v: '131 hours', ch: '+18h' },
      weeks: [160, 185, 150, 210, 175, 195], unit: 'min',
      by: [['lyra', '6 h 40 min'], ['talia', '4 h 10 min'], ['bo', '40 min'], ['deja', '30 min']],
      recent: [{ id: 'lg9', date: '2026-12-18', who: ['lyra'], val: '45 min', by: 'lyra' }, { id: 'lg10', date: '2026-12-18', who: ['talia'], val: '30 min', by: 'talia' }, { id: 'lg11', date: '2026-12-17', who: ['bo'], val: '15 min', by: 'lyra' }] },
    { id: 'bible', name: 'Bible Study', icon: 'bible', kind: 'duration',
      month: { v: '2 h 10 min', ch: '+20 min' }, year: { v: '24 hours', ch: '+3h' },
      weeks: [30, 25, 40, 20, 35, 30], unit: 'min',
      recent: [{ id: 'lg12', date: '2026-12-17', who: ['jen', 'ray', 'lyra', 'talia', 'bo', 'deja'], val: '30 min', by: 'jen' }, { id: 'lg13', date: '2026-12-13', who: ['jen', 'lyra', 'talia'], val: '40 min', by: 'jen' }] },
    // Schoolwork (decision 131): a duration with a subject from a list the adults keep
    { id: 'school', name: 'Schoolwork', icon: 'school', kind: 'duration',
      subjects: ['Math', 'Language Arts', 'Science', 'History', 'Spanish'],
      month: { v: '58 hours', ch: '+4h' }, year: { v: '612 hours', ch: '+35h' },
      weeks: [840, 900, 870, 960, 810, 930], unit: 'min',
      by: [['lyra', '24 h 30 min'], ['talia', '21 h 15 min'], ['bo', '6 h 40 min'], ['deja', '5 h 35 min']],
      bySubject: [['Math', '17 h 20 min'], ['Language Arts', '15 h 10 min'], ['Science', '11 h 45 min'], ['History', '8 h 30 min'], ['Spanish', '5 h 15 min']],
      recent: [{ id: 'lg14', date: '2026-12-19', who: ['lyra'], val: '50 min', subj: 'Math', by: 'lyra' }, { id: 'lg15', date: '2026-12-19', who: ['talia'], val: '40 min', subj: 'Science', by: 'talia' }, { id: 'lg16', date: '2026-12-18', who: ['bo', 'deja'], val: '30 min', subj: 'Language Arts', by: 'jen' }] },
  ],

  // Meals list. sub: its notes. addedBy: a kid changes only the ones they added. tags can carry the family's food rules; likes fill from profile food answers.
  meals: [
    { id: 'm1', name: 'Spaghetti', sub: 'with meat sauce', photo: 'spaghetti', tags: ['Pasta'], likes: ['ray', 'talia', 'bo', 'deja'] },
    { id: 'm2', name: 'Taco Tuesday', photo: 'tacos', tags: ['Mexican'], likes: ['jen', 'ray', 'lyra', 'talia'] },
    { id: 'm3', name: 'Chicken & Rice', photo: 'chicken-rice', tags: ['Chicken'], likes: ['jen', 'bo'] },
    { id: 'm4', name: 'Beef & Broccoli', photo: 'beef-broccoli', tags: ['Stir-fry'], likes: ['ray', 'lyra'], addedBy: 'lyra' },
    { id: 'm5', name: 'Chili', photo: 'chili', tags: ['Spicy', 'Slow cooker'], likes: ['jen', 'ray'] },
    { id: 'm6', name: 'Homemade Pizza', photo: 'pizza', tags: ['Friday treat'], likes: ['jen', 'ray', 'lyra', 'talia', 'bo', 'deja'] },
    { id: 'm7', name: 'Mac & Cheese', photo: 'mac-cheese', tags: ['Pasta', 'Quick'], likes: ['talia', 'bo', 'deja'], addedBy: 'talia' },
  ],
  foodRules: [{ tag: 'Spicy', text: 'Mild meals for Bo and Deja' }],
  // Dinners, a night each: this week, Dec 13 to 19, and the next one's first night. addedBy: the kid who set that night.
  dinners: [
    { date: '2026-12-13', meal: 'm7', cook: ['jen'], helpers: ['bo'] },
    { date: '2026-12-14', meal: 'm1', cook: ['jen'], helpers: ['lyra'] },
    { date: '2026-12-15', meal: 'm2', cook: ['ray'], helpers: ['talia'] },
    { date: '2026-12-16', meal: 'm3', cook: ['lyra', 'talia'], helpers: [] },
    { date: '2026-12-17', meal: 'm4', cook: ['jen'], helpers: [] },
    { date: '2026-12-18', meal: 'm5', cook: ['ray'], helpers: ['lyra'] },
    { date: '2026-12-19', meal: 'm6', cook: ['ray'], helpers: ['bo', 'deja'] },
    { date: '2026-12-20', meal: 'm7', cook: [], helpers: [], addedBy: 'talia' },
  ],

  // Chores: repeat days, amount per completion (allowance lives with the chore), completions this week.
  chores: [
    { id: 'c1', name: 'Make Bed', who: 'lyra', days: ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sabbath'], amount: 0.5, done: ['2026-12-14', '2026-12-15', '2026-12-16', '2026-12-17', '2026-12-18', '2026-12-19'] },
    { id: 'c2', name: 'Tidy Room', who: 'lyra', days: ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sabbath'], amount: 0.5, done: ['2026-12-14', '2026-12-15', '2026-12-17', '2026-12-18', '2026-12-19'] },
    { id: 'c3', name: 'Help with Dishes', who: 'lyra', days: ['Tue', 'Thu', 'Sun', 'Sabbath'], amount: 1.25, done: ['2026-12-15', '2026-12-17'] },
    { id: 'c4', name: 'Take Out Trash', who: 'lyra', days: ['Tue', 'Sabbath'], amount: 1, done: ['2026-12-15'] },
    { id: 'c5', name: 'Feed Pets', who: 'lyra', days: ['Sun', 'Sabbath'], amount: 0.5, done: [] },
    { id: 'c6', name: 'Make Bed', who: 'talia', days: ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sabbath'], amount: 0.5, done: ['2026-12-14', '2026-12-16', '2026-12-17', '2026-12-18'] },
    { id: 'c7', name: 'Unload Dishwasher', who: 'talia', days: ['Mon', 'Wed', 'Fri', 'Sabbath'], amount: 1.25, done: ['2026-12-14', '2026-12-16', '2026-12-18', '2026-12-19'] },
    { id: 'c8', name: 'Fold Laundry', who: 'talia', days: ['Tue', 'Sabbath'], amount: 1.5, done: ['2026-12-15'] },
    { id: 'c9', name: 'Feed Pets', who: 'talia', days: ['Mon', 'Tue', 'Wed', 'Thu', 'Fri'], amount: 0.5, done: ['2026-12-14', '2026-12-15', '2026-12-16', '2026-12-17', '2026-12-18'] },
    { id: 'c10', name: 'Put Toys Away', who: 'bo', days: ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sabbath'], amount: 0.25, done: ['2026-12-14', '2026-12-15', '2026-12-16', '2026-12-18'] },
    { id: 'c11', name: 'Set the Table', who: 'bo', days: ['Mon', 'Wed', 'Fri', 'Sabbath'], amount: 0.5, done: ['2026-12-14', '2026-12-16'] },
    { id: 'c12', name: 'Put Toys Away', who: 'deja', days: ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sabbath'], amount: 0.25, done: ['2026-12-14', '2026-12-15', '2026-12-17', '2026-12-18', '2026-12-19'] },
    { id: 'c13', name: 'Water Plants', who: 'deja', days: ['Wed', 'Sabbath'], amount: 0.5, done: ['2026-12-16'] },
  ],
  // Allowance earned in past weeks (oldest first), for the trend bars
  allowanceWeeks: { lyra: [13.5, 14, 11.75, 15, 12.5], talia: [12, 13.25, 14.5, 11, 13], bo: [2.5, 3, 2.75, 3.25, 2], deja: [2.25, 3, 2.5, 3.5, 3] },

  // Profile topics, in page order
  topics: [['food', 'Food', 'fork'], ['fun', 'Fun & Games', 'game'], ['gifts', 'Gifts & Wishlist', 'gift'], ['sizes', 'Sizes', 'shirt'], ['school', 'School', 'school'], ['faith', 'Faith', 'bible'], ['now', 'Right Now', 'star']],
  // Answers keep their dates; older answers stay as a time capsule (old: [age, answer, date]). by: who entered it.
  answers: [
    { who: 'lyra', topic: 'food', q: 'Favorite dinner', a: 'Taco Tuesday', date: '2026-11-02' },
    { who: 'lyra', topic: 'food', q: 'Never serve me', a: 'Mushrooms', date: '2026-10-14' },
    { who: 'lyra', topic: 'fun', q: 'Beach or mountains?', a: 'Mountains', date: '2026-09-20', form: 'this', opts: ['Beach', 'Mountains'] },
    { who: 'lyra', topic: 'fun', q: 'Favorite board game', a: 'Ticket to Ride', date: '2026-12-01', form: 'pick', opts: ['Ticket to Ride', 'Uno', 'Monopoly', 'Clue'] },
    { who: 'lyra', topic: 'fun', q: 'Favorite color', a: 'Teal', date: '2026-08-10', old: [[8, 'Purple', '2022-08-12']] },
    { who: 'lyra', topic: 'gifts', q: 'Wishlist', a: '72-color marker set, crochet hooks, sketchbook', date: '2026-12-05' },
    { who: 'lyra', topic: 'gifts', q: 'Already has', a: 'Instant camera, art easel', date: '2026-12-05' },
    { who: 'lyra', topic: 'sizes', q: 'Shirt', a: 'Youth L', date: '2026-11-20' },
    { who: 'lyra', topic: 'sizes', q: 'Shoe', a: '6', date: '2026-11-20' },
    { who: 'lyra', topic: 'school', q: 'Favorite subject', a: 'Art', date: '2026-09-03', form: 'pick', opts: ['Art', 'Math', 'Science', 'Reading'] },
    { who: 'lyra', topic: 'faith', q: 'Favorite Bible story', a: 'David and Goliath', date: '2026-10-04' },
    { who: 'lyra', topic: 'now', q: 'Obsession', a: 'Crochet', date: '2026-12-10' },
    { who: 'talia', topic: 'food', q: 'Favorite dinner', a: 'Homemade Pizza', date: '2026-11-02' },
    { who: 'talia', topic: 'fun', q: 'Beach or mountains?', a: 'Beach', date: '2026-09-20', form: 'this', opts: ['Beach', 'Mountains'] },
    { who: 'talia', topic: 'fun', q: 'Favorite board game', a: 'Uno', date: '2026-12-01', form: 'pick', opts: ['Ticket to Ride', 'Uno', 'Monopoly', 'Clue'] },
    { who: 'talia', topic: 'gifts', q: 'Wishlist', a: 'Soccer cleats, bracelet kit', date: '2026-12-03' },
    { who: 'talia', topic: 'sizes', q: 'Shirt', a: 'Youth M', date: '2026-11-20' },
    { who: 'talia', topic: 'sizes', q: 'Shoe', a: '5', date: '2026-11-20' },
    { who: 'talia', topic: 'school', q: 'Favorite subject', a: 'Science', date: '2026-09-03', form: 'pick', opts: ['Art', 'Math', 'Science', 'Reading'] },
    { who: 'talia', topic: 'now', q: 'Favorite show', a: 'Wild Kratts', date: '2026-12-02', old: [[9, 'Bluey', '2024-05-01']] },
    { who: 'bo', topic: 'food', q: 'Favorite dinner', a: 'Mac & Cheese', date: '2026-11-08', by: 'jen' },
    { who: 'bo', topic: 'fun', q: 'Dinosaurs or trucks?', a: 'Dinosaurs', date: '2026-10-12', by: 'jen', form: 'this', opts: ['Dinosaurs', 'Trucks'] },
    { who: 'bo', topic: 'gifts', q: 'Wishlist', a: 'Dino dig kit, balance bike', date: '2026-12-01', by: 'ray' },
    { who: 'bo', topic: 'sizes', q: 'Shirt', a: '5T', date: '2026-11-20', by: 'jen' },
    { who: 'bo', topic: 'sizes', q: 'Shoe', a: '11', date: '2026-11-20', by: 'jen' },
    { who: 'deja', topic: 'food', q: 'Favorite dinner', a: 'Spaghetti', date: '2026-11-08', by: 'ray' },
    { who: 'deja', topic: 'fun', q: 'Princesses or animals?', a: 'Animals', date: '2026-10-12', by: 'jen', form: 'this', opts: ['Princesses', 'Animals'] },
    { who: 'deja', topic: 'gifts', q: 'Wishlist', a: 'Play kitchen, stuffed bunny', date: '2026-12-01', by: 'jen' },
    { who: 'deja', topic: 'sizes', q: 'Shirt', a: '4T', date: '2026-11-20', by: 'jen' },
    { who: 'deja', topic: 'sizes', q: 'Shoe', a: '9', date: '2026-11-20', by: 'jen' },
    { who: 'jen', topic: 'food', q: 'Favorite dinner', a: 'Chicken & Rice', date: '2026-10-30' },
    { who: 'jen', topic: 'food', q: 'Coffee or tea?', a: 'Coffee', date: '2026-10-30', form: 'this', opts: ['Coffee', 'Tea'] },
    { who: 'jen', topic: 'fun', q: 'Beach or mountains?', a: 'Beach', date: '2026-09-21', form: 'this', opts: ['Beach', 'Mountains'] },
    { who: 'jen', topic: 'gifts', q: 'Wishlist', a: 'Cozy robe, herb garden kit', date: '2026-12-04' },
    { who: 'jen', topic: 'sizes', q: 'Shirt', a: 'M', date: '2026-11-21' },
    { who: 'jen', topic: 'sizes', q: 'Shoe', a: '8', date: '2026-11-21' },
    { who: 'jen', topic: 'now', q: 'Favorite show', a: 'The Great British Baking Show', date: '2026-12-06' },
    { who: 'ray', topic: 'food', q: 'Favorite dinner', a: 'Beef & Broccoli', date: '2026-10-30' },
    { who: 'ray', topic: 'food', q: 'Coffee or tea?', a: 'Coffee', date: '2026-10-30', form: 'this', opts: ['Coffee', 'Tea'] },
    { who: 'ray', topic: 'fun', q: 'Beach or mountains?', a: 'Mountains', date: '2026-09-21', form: 'this', opts: ['Beach', 'Mountains'] },
    { who: 'ray', topic: 'fun', q: 'Favorite board game', a: 'Clue', date: '2026-12-01', form: 'pick', opts: ['Ticket to Ride', 'Uno', 'Monopoly', 'Clue'] },
    { who: 'ray', topic: 'gifts', q: 'Wishlist', a: 'Cordless drill, fishing lures', date: '2026-12-04' },
    { who: 'ray', topic: 'sizes', q: 'Shirt', a: 'XL', date: '2026-11-21' },
    { who: 'ray', topic: 'sizes', q: 'Shoe', a: '11', date: '2026-11-21' },
  ],
  // Suggested answers: shown on the profile only once that person confirms or corrects them (Jen, Dec 18)
  suggested: [
    { id: 'sa1', about: 'lyra', by: 'talia', topic: 'food', q: 'Favorite snack', a: 'Takis' },
    { id: 'sa2', about: 'jen', by: 'ray', topic: 'now', q: 'Favorite song', a: 'Here Comes the Sun' },
  ],
  // Gift notes: hidden on screen from the person they're about (an honor system, Jen, Dec 18)
  giftNotes: [
    { id: 'g1', about: 'lyra', by: 'jen', text: 'The 72-color marker set from her wishlist', status: 'bought', date: '2026-12-08' },
    { id: 'g2', about: 'lyra', by: 'talia', text: 'Crochet kit with a teal yarn pack', status: 'idea', date: '2026-12-11' },
    { id: 'g3', about: 'jen', by: 'ray', text: 'Spa day with Grandma', status: 'idea', date: '2026-12-02' },
    { id: 'g4', about: 'jen', by: 'lyra', text: 'Crocheted coffee mug cozy', status: 'bought', date: '2026-12-09' },
    { id: 'g5', about: 'ray', by: 'jen', text: 'Fishing lures, the kind he keeps losing', status: 'idea', date: '2026-12-01' },
    { id: 'g6', about: 'talia', by: 'ray', text: 'Soccer cleats, size 5', status: 'bought', date: '2026-12-10' },
    { id: 'g7', about: 'bo', by: 'lyra', text: 'Dinosaur book', status: 'given', date: '2026-11-15' },
  ],
  // Quiz prompts, one at a time. form: this | pick | scale | text
  quiz: [
    { id: 'q1', topic: 'fun', q: 'Summer or winter?', form: 'this', opts: ['Summer', 'Winter'] },
    { id: 'q2', topic: 'food', q: 'Pancakes or waffles?', form: 'this', opts: ['Pancakes', 'Waffles'] },
    { id: 'q3', topic: 'fun', q: 'How much do you like camping?', form: 'scale' },
    { id: 'q4', topic: 'now', q: 'Favorite song right now', form: 'text' },
    { id: 'q5', topic: 'fun', q: 'Best family movie night snack', form: 'pick', opts: ['Popcorn', 'Pizza rolls', 'Candy', 'Nachos'] },
  ],
});
CC.data.answers.forEach((a, i) => { a.id = 'an' + i; });
