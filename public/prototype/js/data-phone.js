/* Sample data for the More tab's screens: waste view, screen time, places and quick logs, providers and
   calls, phones and settings. Kept apart from js/data.js so parallel sessions don't collide. "Today" is
   Dec 19, 2026. Plan: docs/plan/06-phone-and-waste.md, docs/plan/03-money.md ("Quick logs and matching"),
   docs/plan/09-keys-and-phones.md */
(() => {
  const d = globalThis.CC.data;

  // A phone-only subscription with no phone use: the waste view's "Possibly Unused" (decision 59)
  d.subs.push({ id: 's7', name: 'Audible', mark: '#f2a516', amount: 14.95, next: '2027-01-05', account: 'a4', payer: 'jen', users: ['jen'], kids: false, used: 'Phone', app: 'Audible', phoneOnly: true });
  // Several subscriptions from one company, told apart by who uses them (decision 146)
  const more = (id, name, mark, amount, next, account, payer, users, used) => d.subs.push({ id, name, mark, amount, next, account, payer, users, kids: true, used });
  more('s8', 'Claude', '#d97757', 20, '2027-01-04', 'a4', 'jen', ['jen'], 'Laptop, phone');
  more('s9', 'Claude', '#d97757', 20, '2027-01-12', 'a6', 'ray', ['ray'], 'Laptop');
  more('s10', 'Claude', '#d97757', 20, '2027-01-19', 'a4', 'jen', ['jen', 'ray'], 'Laptop');
  more('s11', 'Xbox', '#107c10', 14.99, '2027-01-08', 'a6', 'ray', ['ray'], 'Xbox');
  more('s12', 'Xbox', '#107c10', 14.99, '2027-01-08', 'a6', 'ray', ['lyra'], 'Xbox');
  more('s13', 'Xbox', '#107c10', 9.99, '2027-01-15', 'a6', 'ray', ['talia'], 'Xbox');

  // Phone minutes in the last 30 days, per subscription app; null where it's used off the phone too
  d.subUse = { s1: null, s2: null, s3: null, s4: 1860, s5: null, s7: 0, s8: 420, s9: null, s10: null, s11: null, s12: null, s13: null };

  // Limits the adults set (decision 62 starting values). per: month | week; who: family | each kid
  d.limits = [
    { id: 'l1', what: 'Dining Out', kind: 'money', amount: 150, per: 'month', who: 'Family' },
    { id: 'l2', what: 'Games', kind: 'time', hours: 10, per: 'week', who: 'Each kid' },
  ];

  // Waste view, this month (money key). Convenience runs: places the adults pick (decision 60).
  d.waste = {
    dining: [
      { place: 'Taco Bell', mark: '#7b3fe4', times: 4, total: 58.40 },
      { place: 'Pizza Hut', mark: '#e0203a', times: 2, total: 38.96 },
      { place: 'Chick-fil-A', mark: '#d9283a', times: 1, total: 15.00 },
    ],
    convenience: [
      { place: 'QuikTrip', mark: '#e0203a', times: 5, total: 41.30 },
      { place: 'Dollar General', mark: '#f2c316', times: 3, total: 27.75 },
      { place: 'Walgreens', mark: '#d9283a', times: 2, total: 27.75 },
    ],
    fees: [
      { name: 'Card interest', where: 'Credit Card · Jen', date: '2026-12-12', amount: 32.21 },
      { name: 'Late fee', where: 'Credit Card · Ray', date: '2026-12-05', amount: 15.00 },
    ],
    // Trials that became paid with no decision
    trialsPaid: [],
    // Month totals for the Trends tab, oldest first
    months: [['Jul', 318.40], ['Aug', 296.12], ['Sep', 341.75], ['Oct', 289.60], ['Nov', 305.18], ['Dec', 271.32]],
  };

  // Screen time per phone, hours per category. kids' under the family key, adults' under the money key.
  // weeks: last 8 weeks of totals, oldest first. lastMonth: average weekly hours last month.
  d.screen = {
    cats: [['school', 'School'], ['games', 'Games'], ['video', 'Video'], ['social', 'Social'], ['tools', 'Tools'], ['comm', 'Communication'], ['unsorted', 'Unsorted']],
    counts: ['games', 'video', 'social'], // categories the adults chose to count
    people: {
      lyra: { week: { school: 9.5, games: 12.5, video: 6.0, social: 2.5, tools: 1.0, comm: 1.5, unsorted: 0.5 }, weeks: [17, 19, 18, 21, 24, 26, 27, 33.5], lastMonth: 20,
        apps: [['Minecraft', 'games', 8.5], ['Khan Academy', 'school', 6.0], ['YouTube', 'video', 6.0], ['Roblox', 'games', 4.0], ['Duolingo', 'school', 3.5], ['Pinterest', 'social', 2.5], ['Messages', 'comm', 1.5], ['Calculator', 'tools', 1.0], ['Sky Guide', 'unsorted', 0.5]] },
      talia: { week: { school: 8.0, games: 6.5, video: 5.0, social: 0, tools: 0.5, comm: 2.0, unsorted: 0 }, weeks: [20, 19, 21, 20, 18, 22, 21, 22], lastMonth: 20.5, accessOff: '2026-12-17',
        apps: [['Khan Academy', 'school', 5.0], ['YouTube Kids', 'video', 5.0], ['Toca Boca', 'games', 4.0], ['Epic Books', 'school', 3.0], ['Minecraft', 'games', 2.5], ['Messages', 'comm', 2.0], ['Camera', 'tools', 0.5]] },
      jen: { adult: true, week: { school: 0, games: 3.0, video: 4.5, social: 7.0, tools: 3.5, comm: 4.0, unsorted: 0 }, weeks: [24, 23, 25, 22, 21, 23, 22, 22], lastMonth: 23,
        apps: [['Facebook', 'social', 5.0], ['Netflix', 'video', 4.5], ['Messages', 'comm', 4.0], ['Candy Crush', 'games', 3.0], ['Instagram', 'social', 2.0], ['Banking', 'tools', 2.0], ['Maps', 'tools', 1.5]] },
      ray: { adult: true, week: { school: 0, games: 6.0, video: 7.5, social: 2.0, tools: 2.5, comm: 3.0, unsorted: 1.0 }, weeks: [18, 20, 19, 21, 20, 22, 23, 22], lastMonth: 20,
        apps: [['YouTube', 'video', 7.5], ['Clash Royale', 'games', 6.0], ['Messages', 'comm', 3.0], ['Spotify', 'tools', 2.5], ['Reddit', 'social', 2.0], ['Fishbrain', 'unsorted', 1.0]] },
    },
  };

  // Saved places (adults' phones only), each with its in-store charge descriptors, and arrivals, seen by both adults (decision 34)
  d.places = [
    { id: 'pl1', name: "Sam's Club", where: 'Elm St', words: ["SAM'S CLUB", 'SAMSCLUB'], mark: '#1f5fb4' },
    { id: 'pl2', name: 'Taco Bell', where: 'Main St', words: ['TACO BELL'], mark: '#7b3fe4' },
    { id: 'pl3', name: 'QuikTrip', where: 'Hwy 9', words: ['QUIKTRIP'], mark: '#e0203a' },
    { id: 'pl4', name: 'Pizza Hut', where: 'Oak Ave', words: ['PIZZA HUT'], mark: '#e0203a' },
    { id: 'pl5', name: 'Walgreens', where: '5th St', words: ['WALGREENS'], mark: '#d9283a' },
    { id: 'pl6', name: 'Dollar General', where: 'Route 4', words: ['DOLLAR GENERAL'], mark: '#f2c316' },
  ];
  // status: logged | dismissed | open (prompted, not answered)
  d.arrivals = [
    { id: 'ar1', place: 'pl3', who: 'ray', date: '2026-12-19', time: '8:12 AM', status: 'open' },
    { id: 'ar2', place: 'pl1', who: 'jen', date: '2026-12-17', time: '5:40 PM', status: 'logged' },
    { id: 'ar3', place: 'pl2', who: 'jen', date: '2026-12-16', time: '12:15 PM', status: 'logged' },
    { id: 'ar4', place: 'pl5', who: 'ray', date: '2026-12-15', time: '6:05 PM', status: 'dismissed' },
    { id: 'ar5', place: 'pl3', who: 'ray', date: '2026-12-14', time: '7:58 AM', status: 'open' },
  ];
  // Quick log buttons (family key: kids can tap them too) and recent logs. amount: money key.
  d.quickButtons = ['pl2', 'pl1', 'pl3', 'pl4', 'pl5', 'pl6'];
  d.quickLogs = [
    { id: 'q1', place: 'pl1', who: 'jen', date: '2026-12-17', amount: 94.87, charge: 't2' },
    { id: 'q2', place: 'pl2', who: 'jen', date: '2026-12-16', amount: 23.47, charge: 't3' },
    { id: 'q3', place: 'pl3', who: 'lyra', date: '2026-12-15', amount: null, charge: null },
    { id: 'q4', place: 'pl4', who: 'ray', date: '2026-12-12', amount: null, charge: null },
  ];
  // Matching review (adults): suggested log ↔ charge pairs, and charges with no log
  d.matches = [
    { id: 'm1', log: 'q3', charge: { name: 'QUIKTRIP #0412', date: '2026-12-15', amount: -8.62 } },
    { id: 'm2', log: 'q4', charge: { name: 'PIZZA HUT 3381', date: '2026-12-13', amount: -21.48 } },
  ];
  // A retailer's charge its wording doesn't settle, with no log or arrival near it: online or in store? (decision 111)
  d.whereReview = [{ id: 'w1', retailer: 'r1', charge: { name: 'WM SUPERCENTER', date: '2026-12-18', amount: -48.16 } }];
  d.unlogged = [{ id: 'u1', place: 'pl3', charge: { name: 'QUIKTRIP #0412', date: '2026-12-11', amount: -12.40 } }];

  // Providers. General part (family key): kind, name, phone, address, portal. Details (money key).
  d.providers = [
    { id: 'pv1', kind: 'Insurance', name: 'Lakeshore Auto Insurance', icon: 'shield', phone: '(555) 201-4400', address: '400 Harbor Rd', portal: 'lakeshoreauto.example',
      details: { policy: 'LA-88213-04', covers: ['jen', 'ray'], renews: '2026-12-28', cards: 2 } },
    { id: 'pv2', kind: 'Insurance', name: 'Prairie Health Plan', icon: 'shield', phone: '(555) 318-2000', address: '12 Commerce Way', portal: 'prairiehealth.example',
      details: { policy: 'PHP-4471902', covers: ['jen', 'ray', 'lyra', 'talia', 'bo', 'deja'], renews: '2027-01-01', cards: 6 } },
    { id: 'pv3', kind: 'Utilities', name: 'Electric Company', icon: 'bolt', phone: '(555) 640-1100', address: '900 Power Ln', portal: 'electric.example',
      details: { policy: 'Acct 3301-77825' } },
    { id: 'pv4', kind: 'Utilities', name: 'City Water', icon: 'drop', phone: '(555) 640-2300', address: 'City Hall, 1 Main St', portal: 'citywater.example',
      details: { policy: 'Acct 55-1902' } },
    { id: 'pv5', kind: 'Utilities', name: 'Brightline Fiber', icon: 'wifi', phone: '(555) 772-9000', address: '55 Tower Rd', portal: 'brightline.example',
      details: { policy: 'Acct BF-220931' } },
    { id: 'pv6', kind: 'Doctors', name: 'Riverbend Pediatrics', icon: 'heart', phone: '(555) 455-3200', address: '210 River St, Suite 4', portal: 'riverbendpeds.example',
      details: { policy: 'Patients: Lyra, Talia, Bo, Deja', covers: ['lyra', 'talia', 'bo', 'deja'] } },
    { id: 'pv7', kind: 'Doctors', name: 'Bright Smile Dental', icon: 'heart', phone: '(555) 455-8810', address: '78 Maple Ave', portal: 'brightsmile.example',
      details: { covers: ['jen', 'ray', 'lyra', 'talia', 'bo', 'deja'] } },
    { id: 'pv8', kind: 'Loans', name: 'Summit Auto Loan', icon: 'bank', phone: '(555) 920-6100', address: '1 Summit Plaza', portal: 'summitbank.example',
      details: { policy: 'Loan 7781-220', covers: ['jen', 'ray'] } },
    { id: 'pv9', kind: 'Loans', name: 'Cornerstone Mortgage', icon: 'home', phone: '(555) 920-7700', address: '300 Keystone Blvd', portal: 'cornerstone.example',
      details: { policy: 'Loan 0045-91833', covers: ['jen', 'ray'] } },
  ];
  // Calls matched to providers (money key). dir: out | in | missed
  d.calls = [
    { id: 'c1', provider: 'pv8', dir: 'out', who: 'jen', date: '2026-12-18', time: '10:14 AM', mins: 12, note: 'Payoff quote sent', follow: '2026-12-25' },
    { id: 'c2', provider: 'pv1', dir: 'in', who: 'ray', date: '2026-12-17', time: '2:30 PM', mins: 6, note: 'Renewal price goes up $28', follow: '2026-12-22' },
    { id: 'c3', provider: 'pv6', dir: 'missed', who: 'jen', date: '2026-12-16', time: '9:05 AM', mins: 0 },
    { id: 'c4', provider: 'pv5', dir: 'out', who: 'ray', date: '2026-12-12', time: '7:45 PM', mins: 23, note: 'Router replacement shipped' },
    { id: 'c5', provider: 'pv2', dir: 'out', who: 'jen', date: '2026-12-03', time: '11:20 AM', mins: 18, note: 'New cards for 2027 mailed' },
  ];

  // Phones and settings
  d.phones = [
    { id: 'ph1', who: 'jen', name: "Jen's phone", role: 'Adult', added: '2026-12-01', synced: 'Just now' },
    { id: 'ph2', who: 'ray', name: "Ray's phone", role: 'Adult', added: '2026-12-01', synced: 'Today, 9:12 AM' },
    { id: 'ph3', who: 'lyra', name: "Lyra's phone", role: 'Kid', added: '2026-12-02', synced: 'Today, 7:58 AM' },
    { id: 'ph4', who: 'talia', name: "Talia's phone", role: 'Kid', added: '2026-12-02', synced: 'Yesterday, 8:40 PM' },
  ];
  d.phoneNotices = []; // a phone the other adult added or removed, shown on Home until closed (decision 44)
  d.recoveryMade = '2026-12-01';
  // The latest backup, and what it holds that the app no longer does (decision 155). In the prototype, Restore reads
  // this in place of a file.
  d.lastBackup = '2026-12-05';
  d.backup = { made: '2026-12-05', items: [
    { kind: 'meal', deleted: '2026-12-09', rec: { id: 'm91', name: 'Tuna Casserole', tags: ['Pasta'], likes: ['ray'] } },
    { kind: 'meal', deleted: '2026-12-09', rec: { id: 'm92', name: 'Stuffed Peppers', tags: ['Beef'], likes: ['jen'] } },
    { kind: 'provider', deleted: '2026-12-11', rec: { id: 'pv91', kind: 'Doctors', name: 'Lakeside Eye Care', icon: 'heart', phone: '(555) 455-6120', address: '31 Pier St', portal: 'lakesideeye.example', details: { covers: ['jen', 'lyra'] } } },
  ] };

  // Home's Waste View tile: this month's total
  const sum = (l) => l.reduce((n, x) => n + (x.total ?? x.amount), 0);
  const unused = d.subs.filter((s) => s.phoneOnly && d.subUse[s.id] === 0 && !s.canceled);
  d.wasteMonth = Math.round((sum(d.waste.dining) + sum(unused) + sum(d.waste.fees) + sum(d.waste.convenience)) * 100) / 100;
})();
