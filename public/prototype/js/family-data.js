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

  // Activities (decisions 57, 131, 171, 172), as public/js/shared/activity-figures.js has them. entries: who took part and
  // who added it (by), newest first; the last days by hand, two years before them made up below.
  activities: [
    { id: 'wake', name: 'Wake-Up', icon: 'sun', kind: 'time',
      entries: [{ id: 'lg1', date: '2026-12-19', who: ['lyra'], time: '07:42', by: 'lyra' }, { id: 'lg2', date: '2026-12-19', who: ['talia'], time: '07:51', by: 'talia' }, { id: 'lg3', date: '2026-12-18', who: ['bo'], time: '06:40', by: 'lyra' }] },
    { id: 'games', name: 'Family Board Games', icon: 'game', kind: 'count',
      entries: [{ id: 'lg4', date: '2026-12-15', who: ['jen', 'ray', 'lyra', 'talia', 'bo', 'deja'], note: 'Ticket to Ride', by: 'jen' }, { id: 'lg5', date: '2026-12-08', who: ['jen', 'ray', 'lyra', 'talia', 'bo', 'deja'], note: 'Guessing game', by: 'jen' }, { id: 'lg6', date: '2026-12-02', who: ['jen', 'ray', 'lyra', 'talia', 'bo', 'deja'], note: 'Uno', by: 'jen' }] },
    { id: 'park', name: 'Park Trips', icon: 'tree', kind: 'count',
      entries: [{ id: 'lg7', date: '2026-12-13', who: ['jen', 'bo', 'deja'], note: '', by: 'jen' }, { id: 'lg8', date: '2026-12-05', who: ['jen', 'ray', 'lyra', 'talia', 'bo', 'deja'], note: '', by: 'jen' }] },
    { id: 'reading', name: 'Reading Time', icon: 'book', kind: 'duration', each: true, subjects: [],
      entries: [{ id: 'lg9', date: '2026-12-18', who: ['lyra'], min: 45, by: 'lyra' }, { id: 'lg10', date: '2026-12-18', who: ['talia'], min: 30, by: 'talia' }, { id: 'lg11', date: '2026-12-17', who: ['bo'], min: 15, by: 'lyra' }] },
    { id: 'bible', name: 'Bible Study', icon: 'bible', kind: 'duration', subjects: [],
      entries: [{ id: 'lg12', date: '2026-12-17', who: ['jen', 'ray', 'lyra', 'talia', 'bo', 'deja'], min: 30, by: 'jen' }, { id: 'lg13', date: '2026-12-13', who: ['jen', 'lyra', 'talia'], min: 40, by: 'jen' }] },
    { id: 'school', name: 'Schoolwork', icon: 'school', kind: 'duration', each: true,
      subjects: ['Math', 'Language Arts', 'Science', 'History', 'Spanish'].map((name) => ({ id: name, name })),
      entries: [{ id: 'lg14', date: '2026-12-19', who: ['lyra'], min: 50, subject: 'Math', by: 'lyra' }, { id: 'lg15', date: '2026-12-19', who: ['talia'], min: 40, subject: 'Science', by: 'talia' }, { id: 'lg16', date: '2026-12-18', who: ['bo', 'deja'], min: 30, subject: 'Language Arts', by: 'jen' }] },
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

  // Answers keep their dates: each is a record of its own, and older ones stay as a time capsule. by: who entered it.
  // Topics and the starter questions are public/js/shared/questions.js.
  answers: [
    { who: 'lyra', topic: 'food', q: 'Favorite dinner', a: 'Taco Tuesday', date: '2026-11-02' },
    { who: 'lyra', topic: 'food', q: 'Never serve me', a: 'Mushrooms', date: '2026-10-14' },
    { who: 'lyra', topic: 'fun', q: 'Beach or mountains?', a: 'Mountains', date: '2026-09-20', form: 'this', opts: ['Beach', 'Mountains'] },
    { who: 'lyra', topic: 'fun', q: 'Favorite board game', a: 'Ticket to Ride', date: '2026-12-01', form: 'pick', opts: ['Ticket to Ride', 'Uno', 'Monopoly', 'Clue'] },
    { who: 'lyra', topic: 'fun', q: 'Favorite color', a: 'Teal', date: '2026-08-10' },
    { who: 'lyra', topic: 'fun', q: 'Favorite color', a: 'Purple', date: '2022-08-12' },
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
    { who: 'talia', topic: 'now', q: 'Favorite show', a: 'Wild Kratts', date: '2026-12-02' },
    { who: 'talia', topic: 'now', q: 'Favorite show', a: 'Bluey', date: '2024-10-01' },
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
    { id: 'sa3', about: 'bo', by: 'talia', topic: 'food', q: 'Favorite snack', a: 'Goldfish crackers' },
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
  // The guessing game: what each phone sent in the one going on, and finished ones (public/js/shared/game-figures.js)
  gameMoves: [],
  gameRounds: [
    { id: 'gm2', game: 'go2', date: '2026-12-08', at: 2, round: 'all', scores: [{ lead: 'lyra', with: [], n: 5 }, { lead: 'jen', with: ['bo'], n: 4 }, { lead: 'talia', with: [], n: 4 }, { lead: 'ray', with: ['deja'], n: 2 }] },
    { id: 'gm1', game: 'go1', date: '2026-11-24', at: 1, round: 'one', subject: 'jen', scores: [{ lead: 'ray', with: ['deja'], n: 3 }, { lead: 'talia', with: ['bo'], n: 3 }, { lead: 'lyra', with: [], n: 2 }, { lead: 'jen', with: [], n: 0 }] },
  ],
  // The family's own questions (decision 174); the starter ones join them below
  questions: [
    { id: 'q1', by: 'lyra', topic: 'fun', q: 'Zoo or aquarium?', form: 'this', opts: ['Zoo', 'Aquarium'], ages: 0 },
    { id: 'q2', by: 'jen', topic: 'food', q: 'Favorite Sunday breakfast', form: 'pick', opts: ['Biscuits', 'French toast', 'Eggs', 'Cereal'], ages: 0 },
  ],
});
CC.data.answers.forEach((a, i) => { a.id = 'an' + i; });
// With the starter questions, once their file has loaded (js/pages/family.js)
CC.data.addStarters = (start) => { CC.data.questions.push(...start.map((x, i) => ({ id: 'sq' + i, ...x }))); };

// Two years of entries before those above, the same each time
(() => {
  const { activities } = globalThis.CC.data;
  const all = ['jen', 'ray', 'lyra', 'talia', 'bo', 'deja'];
  let seed = 7, n = 0;
  const r = (k) => { seed = (seed * 16807) % 2147483647; return seed % k; };
  const day = new Date('2025-01-01T12:00');
  const add = (id, date, who, by, more) => { const a = activities.find((x) => x.id === id); if (date < a.entries.at(-1).date) (a.past ||= []).unshift({ id: `ls${++n}`, date, who, ...more, by }); };
  const WAKE = { jen: 370, ray: 345, lyra: 440, talia: 455, bo: 410, deja: 425 };
  for (; day < new Date('2026-12-19T12:00'); day.setDate(day.getDate() + 1)) {
    const date = `${day.getFullYear()}-${String(day.getMonth() + 1).padStart(2, '0')}-${String(day.getDate()).padStart(2, '0')}`, w = day.getDay(), m = day.getMonth(), late = date >= '2026-12-01' ? 12 : 0;
    all.forEach((p, i) => { if (w === i % 7 || (late && w === (i + 3) % 7)) { const t = WAKE[p] + late + r(17) - 8; add('wake', date, [p], ['bo', 'deja'].includes(p) ? 'lyra' : p, { time: `${String(Math.floor(t / 60)).padStart(2, '0')}:${String(t % 60).padStart(2, '0')}` }); } });
    if (w === 2 && r(10) < 6) add('games', date, all, 'jen', { note: ['Uno', 'Ticket to Ride', 'Sorry!', 'Scrabble'][r(4)] });
    if (w === 0 && r(10) < 6) add('park', date, ['jen', 'bo', 'deja'], 'jen', { note: '' });
    if (w % 2) { add('reading', date, ['lyra'], 'lyra', { min: 40 + 5 * r(4) }); if (r(5)) add('reading', date, ['talia'], 'talia', { min: 25 + 5 * r(4) }); }
    if (w === 4) add('reading', date, ['bo', 'deja'], 'lyra', { min: 15 });
    if (w === 3 && r(4)) add('bible', date, all, 'jen', { min: 20 + 5 * r(4) });
    if (w > 0 && w < 6 && (m < 5 || m > 7)) {
      const subject = (k) => ['Math', 'Language Arts', 'Science', 'History', 'Spanish', 'Math', 'Language Arts'][(day.getDate() + k) % 7];
      add('school', date, ['lyra'], 'lyra', { min: 95 + 5 * r(5), subject: subject(0) }); add('school', date, ['talia'], 'talia', { min: 80 + 5 * r(5), subject: subject(2) });
      add('school', date, ['bo', 'deja'], 'jen', { min: 25, subject: w % 2 ? 'Language Arts' : 'Math' });
    }
  }
  for (const a of activities) { a.entries.push(...(a.past || [])); delete a.past; }
})();
