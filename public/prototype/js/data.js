/* Sample data for the prototype: the Carson family, accounts, transactions, bills, subscriptions,
   retailers, promotions, rewards and jobs. "Today" is Dec 19, 2026. Names and colors: decision 51.
   Plan: docs/plan/03-money.md, docs/plan/04-family.md */
(globalThis.CC ||= {}).data = {
  today: '2026-12-19',

  // color: person color token (p1 blue, p2 pink, p3 orange, p4 teal, p5 yellow, p6 silver)
  people: [
    { id: 'jen', name: 'Jen', birthday: '1984-04-12', adult: true, color: 'p6', login: true },
    { id: 'ray', name: 'Ray', birthday: '1982-09-03', adult: true, color: 'p1', login: true },
    { id: 'lyra', name: 'Lyra', birthday: '2014-06-14', age: 12, color: 'p4', login: true },
    { id: 'talia', name: 'Talia', birthday: '2015-08-22', age: 11, color: 'p2', login: true },
    { id: 'bo', name: 'Bo', birthday: '2021-05-09', age: 5, color: 'p3', login: false },
    { id: 'deja', name: 'Deja', birthday: '2022-10-02', age: 4, color: 'p5', login: false },
  ],

  // kind: checking | savings | card | loan | retirement. Card and loan balances are amounts owed. Retirement: adults only,
  // type and the balance's date (decisions 67-69). bank: posted balance; pending comes
  // from the account's pending transactions (js/view.js).
  accounts: [
    { id: 'a1', name: 'Checking', kind: 'checking', owners: ['jen', 'ray'], bank: 2430.17 },
    { id: 'a2', name: 'Savings', kind: 'savings', owners: ['jen', 'ray'], bank: 5210.24 },
    { id: 'a3', name: 'Checking', kind: 'checking', owners: ['jen'], bank: 1684.30 },
    { id: 'a4', name: 'Credit Card', kind: 'card', owners: ['jen'], bank: 1243.67 },
    { id: 'a5', name: 'Checking', kind: 'checking', owners: ['ray'], bank: 1120.48 },
    { id: 'a6', name: 'Credit Card', kind: 'card', owners: ['ray'], bank: 602.95 },
    { id: 'a7', name: 'Savings', kind: 'savings', owners: ['lyra', 'jen'], bank: 245.67 },
    { id: 'a8', name: 'Savings', kind: 'savings', owners: ['talia', 'ray'], bank: 188.40 },
    { id: 'a9', name: 'Savings', kind: 'savings', owners: ['bo', 'jen'], bank: 64.00 },
    { id: 'a11', name: 'Maple Family Clinic', kind: 'retirement', type: '401(k)', owners: ['jen'], bank: 38412.55, asOf: '2026-12-18' },
    { id: 'a12', name: 'Roth IRA', kind: 'retirement', type: 'Roth IRA', owners: ['jen'], bank: 12860.10, asOf: '2026-12-18' },
    { id: 'a13', name: 'Sentinel Security', kind: 'retirement', type: '401(k)', owners: ['ray'], bank: 24975.32, asOf: '2026-12-17' },
    { id: 'a10', name: 'Savings', kind: 'savings', owners: ['deja', 'ray'], bank: 52.50 },
    { id: 'a14', name: 'Cornerstone Mortgage', kind: 'loan', icon: 'home', provider: 'pv9', owners: ['jen', 'ray'], bank: 186940.12 },
    { id: 'a15', name: 'Summit Auto Loan', kind: 'loan', icon: 'car', provider: 'pv8', owners: ['jen', 'ray'], bank: 14382.40 },
    // Cash envelopes are accounts of kind cash (decision 132): typed-in moves, ATM withdrawals as transfers in
    { id: 'a16', name: 'Emergency Fund', kind: 'cash', owners: ['jen', 'ray'], bank: 400.00 },
    { id: 'a17', name: 'Gifts', kind: 'cash', owners: ['jen', 'ray'], bank: 120.00 },
    { id: 'a18', name: 'Piggy Bank', kind: 'cash', owners: ['lyra'], bank: 37.25 },
  ],

  // Household Balance over the past 30 days (adults' checking, posted plus pending), for the sparkline
  householdTrend: [5114.71, 5090.2, 5140.8, 5022.1, 4988.4, 5060.3, 5110.9, 5080.2, 4960.5, 5030.7, 5170.4, 5120.6, 5098.3, 5190.2, 5001.48],
  householdChange: 120.24,

  // kind: income | spending | transfer. typed: entered by hand (by: who), such as cash; the rest come from the bank. icon: its category's (decision 164). match: what it's matched to.
  transactions: [
    { id: 't1', date: '2026-12-18', account: 'a5', name: 'Paycheck – Ray', cat: 'Direct Deposit', kind: 'income', amount: 1528.00, icon: 'income' },
    { id: 't2', date: '2026-12-17', account: 'a1', name: "Sam's Club", cat: 'Shopping', kind: 'spending', amount: -94.87, icon: 'cart' },
    { id: 't3', date: '2026-12-16', account: 'a3', name: 'Taco Bell', cat: 'Dining', kind: 'spending', amount: -23.47, icon: 'fork', match: 'Quick log: Taco Bell', pending: true },
    { id: 't4', date: '2026-12-15', account: 'a1', name: 'City Water', cat: 'Utility', kind: 'spending', amount: -48.20, icon: 'drop', match: 'Bill: City Water' },
    { id: 't5', date: '2026-12-15', account: 'a3', name: 'Paycheck – Jen', cat: 'Direct Deposit', kind: 'income', amount: 1310.00, icon: 'income' },
    { id: 't6', date: '2026-12-14', account: 'a1', name: 'Transfer to Savings', cat: 'Transfer', kind: 'transfer', amount: -200.00, icon: 'transfer' },
    { id: 't7', date: '2026-12-13', account: 'a4', name: 'Amazon', cat: 'Shopping', kind: 'spending', amount: -67.93, icon: 'cart', where: 'online' },
    { id: 't8', date: '2026-12-11', account: 'a6', name: 'Walmart', cat: 'Shopping', kind: 'spending', amount: -156.32, icon: 'cart', where: 'store' },
    { id: 't9', date: '2026-12-10', account: 'a4', name: 'Netflix', cat: 'Subscription', kind: 'spending', amount: -15.99, icon: 'bill', match: 'Subscription: Netflix', pending: true },
    { id: 't10', date: '2026-12-15', account: 'a7', name: 'Allowance', cat: 'Deposit', kind: 'income', amount: 10.00, icon: 'income' },
    { id: 't11', date: '2026-12-15', account: 'a8', name: 'Allowance', cat: 'Deposit', kind: 'income', amount: 10.00, icon: 'income' },
    { id: 't12', date: '2026-12-13', account: 'a7', name: 'Target', cat: 'Shopping', kind: 'spending', amount: -18.50, icon: 'cart' },
    { id: 't13', date: '2026-12-08', account: 'a9', name: 'Birthday Money', cat: 'Deposit', kind: 'income', amount: 25.00, icon: 'income' },
    { id: 't14', date: '2026-12-06', account: 'a8', name: 'Book Fair', cat: 'Shopping', kind: 'spending', amount: -12.00, icon: 'cart' },
    { id: 't16', date: '2026-12-18', account: 'a1', name: 'Costco Gas', cat: 'Gas', kind: 'spending', amount: -50.00, icon: 'cart', pending: true },
    { id: 't18', date: '2026-12-18', account: 'a1', name: 'Summit Auto Loan Pmt', cat: 'Loan Payment', kind: 'transfer', amount: -200.00, icon: 'coins', pending: true },
    { id: 't23', date: '2026-12-16', account: 'a5', name: 'CARDMEMBER SERV WEB PYMT', cat: 'Card Payment', kind: 'transfer', amount: -300.00, icon: 'card' },
    { id: 't24', date: '2026-12-17', account: 'a6', name: 'Payment – Thank You', cat: 'Card Payment', kind: 'transfer', amount: 300.00, icon: 'card' },
    { id: 't21', date: '2026-12-15', account: 'a5', name: 'SUMMIT AUTO LN WEB PMT', cat: 'Loan Payment', kind: 'transfer', amount: -189.24, icon: 'coins' },
    { id: 't22', date: '2026-12-16', account: 'a15', name: 'Payment Received', cat: 'Loan Payment', kind: 'transfer', amount: 189.24, icon: 'coins' },
    { id: 't19', date: '2026-12-01', account: 'a1', name: 'Cornerstone Mtg Payment', cat: 'Loan Payment', kind: 'transfer', amount: -1650.00, icon: 'coins' },
    { id: 't20', date: '2026-12-01', account: 'a14', name: 'Payment Received', cat: 'Loan Payment', kind: 'transfer', amount: 1650.00, icon: 'coins' },
    { id: 't17', date: '2026-12-19', account: 'a5', name: 'Mobile Deposit', cat: 'Deposit', kind: 'income', amount: 40.00, icon: 'income', pending: true },
    { id: 't15', date: '2026-12-01', account: 'a10', name: 'Allowance', cat: 'Deposit', kind: 'income', amount: 5.00, icon: 'income' },
    // Cash (decision 132): an ATM withdrawal moved into an envelope, and a kid's typed-in cash
    { id: 't25', date: '2026-12-12', account: 'a1', name: 'ATM Withdrawal', cat: 'Transfer', kind: 'transfer', amount: -100.00, icon: 'transfer' },
    { id: 't26', date: '2026-12-12', account: 'a16', name: 'Cash from ATM', cat: 'Transfer', kind: 'transfer', amount: 100.00, icon: 'transfer', typed: true, by: 'jen' },
    { id: 't27', date: '2026-12-09', account: 'a18', name: 'Babysitting', cat: 'Deposit', kind: 'income', amount: 20.00, icon: 'income', typed: true, by: 'lyra' },
  ],

  // Bills. provider: who it's owed to (decision 123). repeat: monthly | yearly. kids: the Kids can see switch.
  bills: [
    { id: 'b1', name: 'Electric Company', icon: 'bolt', amount: 124.17, repeat: 'Monthly', due: '2026-12-20', account: 'a1', provider: 'pv3', payer: 'ray', kids: true,
      history: [['2026-11-20', 118.42], ['2026-10-20', 109.80]] },
    { id: 'b2', name: 'City Water', icon: 'drop', amount: 48.20, repeat: 'Monthly', due: '2027-01-15', account: 'a1', provider: 'pv4', payer: 'ray', kids: true, paid: '2026-12-15',
      history: [['2026-12-15', 48.20], ['2026-11-15', 46.90]] },
    { id: 'b3', name: 'Internet', icon: 'wifi', amount: 79.99, repeat: 'Monthly', due: '2026-12-23', account: 'a5', provider: 'pv5', payer: 'ray', kids: true,
      history: [['2026-11-23', 79.99], ['2026-10-23', 79.99, 'a0']] },
    { id: 'b4', name: 'Phone', icon: 'phone', amount: 140.00, repeat: 'Monthly', due: '2026-12-27', account: 'a4', payer: 'jen', kids: true,
      history: [['2026-11-27', 140.00], ['2026-10-27', 140.00]] },
    { id: 'b5', name: 'Car Insurance', icon: 'shield', amount: 612.00, repeat: 'Yearly', due: '2026-12-28', account: 'a3', provider: 'pv1', payer: 'jen', kids: false,
      history: [['2025-12-28', 584.00]] },
    // toAccount: the card or loan account the bill pays; a payment it shows is recorded by itself (decisions 72, 75).
    // statements: the name the charge has on each account's bank statement, for finding payments (decision 74).
    { id: 'b6', name: 'Mortgage', icon: 'home', amount: 1650.00, repeat: 'Monthly', due: '2026-12-01', account: 'a1', toAccount: 'a14', statements: { a1: 'CORNERSTONE MTG' }, provider: 'pv9', payer: 'jen', kids: false,
      history: [['2026-11-01', 1650.00], ['2026-10-01', 1650.00]] },
    { id: 'b8', name: 'Trash Pickup', icon: 'bill', amount: 32.50, repeat: 'Monthly', due: '2026-12-12', account: 'a5', payer: 'ray', kids: true,
      history: [['2026-11-14', 32.50], ['2026-10-12', 32.50]] },
    { id: 'b9', name: 'Credit Card – Jen', icon: 'card', amount: 1243.67, repeat: 'Monthly', due: '2026-12-22', account: 'a3', toAccount: 'a4', statements: { a3: 'CARDMEMBER SERV' }, payer: 'jen', kids: false,
      history: [['2026-11-21', 1108.40, 'a3'], ['2026-10-22', 964.12, 'a3']] },
    { id: 'b10', name: 'Credit Card – Ray', icon: 'card', amount: 640.18, repeat: 'Monthly', due: '2026-12-24', account: 'a5', toAccount: 'a6', statements: { a5: 'CARDMEMBER SERV' }, payer: 'ray', kids: false,
      history: [['2026-11-24', 512.30, 'a5']] },
    { id: 'b7', name: 'Car Loan', icon: 'car', amount: 389.24, repeat: 'Monthly', due: '2026-12-20', account: 'a1', toAccount: 'a15', statements: { a1: 'SUMMIT AUTO', a5: 'SUMMIT AUTO LN' }, payer: 'ray', kids: false,
      history: [['2026-11-20', 389.24], ['2026-10-20', 389.24]] },
  ],

  // Subscriptions. mark: the app's own mark (decision 48). trialEnds: typed in at sign-up.
  subs: [
    { id: 's1', name: 'Netflix', mark: '#e0203a', amount: 15.99, next: '2027-01-10', account: 'a4', payer: 'jen', users: ['jen', 'ray', 'lyra', 'talia', 'bo', 'deja'], kids: true, used: 'TV, phones', app: 'Netflix' },
    { id: 's2', name: 'Disney+', mark: '#1f5fe0', amount: 13.99, next: '2027-01-10', account: 'a6', payer: 'ray', users: ['lyra', 'talia', 'bo', 'deja'], kids: true, used: 'TV', app: 'Disney+' },
    { id: 's3', name: 'Adobe Express', mark: '#d9283a', amount: 9.99, next: '2027-02-01', account: 'a4', payer: 'jen', users: ['jen'], kids: false, used: 'Laptop', app: 'Adobe Express' },
    { id: 's4', name: 'Spotify Family', mark: '#1db954', amount: 19.99, was: 16.99, next: '2026-12-29', account: 'a6', payer: 'ray', users: ['jen', 'ray', 'lyra', 'talia'], kids: true, used: 'Phones', app: 'Spotify' },
    { id: 's5', name: 'Hulu', mark: '#18b876', amount: 9.99, next: '2026-12-26', trialEnds: '2026-12-26', account: 'a6', payer: 'ray', users: ['jen', 'ray'], kids: true, used: 'TV', app: 'Hulu' },
    { id: 's6', name: 'Paramount+', mark: '#2a6af0', amount: 7.99, canceled: '2026-11-30', account: 'a4', payer: 'jen', users: ['jen', 'ray'], kids: true, used: 'TV' },
  ],

  // Kids' suggestions waiting for an adult's yes
  suggestions: [
    { id: 'sg1', by: 'lyra', item: 's4', kind: 'notUsed' },
    { id: 'sg2', by: 'talia', item: 'b3', kind: 'note', text: 'Router light is red again' },
  ],

  // Retailers the adults list. Totals per date range, from every family account, refunds subtracted.
  retailers: [
    { id: 'r1', name: 'Walmart', mark: '#2a7de1', words: ['WAL-MART', 'WM SUPERCENTER'], online: ['WALMART.COM', 'WM.COM'], kids: true, totals: { d7: 423.09, month: 802.17, d30: 1210.44, year: 11840.22 } },
    { id: 'r2', name: 'Amazon', mark: '#f08a1c', words: ['AMZN', 'AMAZON'], alwaysOnline: true, kids: true, totals: { d7: 167.99, month: 311.42, d30: 498.10, year: 5210.77 } },
    { id: 'r3', name: "Sam's Club", mark: '#1f5fb4', words: ["SAM'S CLUB", 'SAMSCLUB'], online: ['SAMSCLUB.COM'], kids: true, totals: { d7: 94.87, month: 288.40, d30: 402.15, year: 4120.60 } },
    { id: 'r4', name: 'Target', mark: '#d9283a', words: ['TARGET'], online: ['TARGET.COM'], kids: true, totals: { d7: 18.50, month: 142.06, d30: 236.88, year: 2310.45 } },
    { id: 'r5', name: 'Total Wine', mark: '#7a2a4a', words: ['TOTAL WINE'], kids: false, totals: { d7: 0, month: 48.99, d30: 48.99, year: 512.30 } },
  ],

  // Bank promotions. status: progress | looksMet | paid | missed
  promos: [
    { id: 'pr1', title: 'Earn $200 Bonus', bank: 'Summit Bank', offer: 'Open a new savings account and deposit $1,000 within 90 days.',
      account: 'a2', owner: 'jen', reward: 200, start: '2026-12-15', deadline: '2027-03-15', keepOpen: '2027-06-15', payout: '2027-04-15', status: 'progress',
      reqs: [{ kind: 'Deposits', done: 650, target: 1000, money: true }] },
    { id: 'pr2', title: '$300 Checking Bonus', bank: 'Harbor Credit Union', offer: '$2,000 in direct deposits and 10 debit purchases within 60 days.',
      account: 'a5', owner: 'ray', reward: 300, start: '2026-11-30', deadline: '2027-01-29', keepOpen: '2027-05-29', payout: '2027-02-28', status: 'progress',
      reqs: [{ kind: 'Direct deposits', done: 1500, target: 2000, money: true }, { kind: 'Debit purchases', done: 6, target: 10, behind: true }],
      fee: 'Monthly fee $12 after May 29, 2027' },
    { id: 'pr3', title: '$150 Savings Bonus', bank: 'Summit Bank', account: 'a2', owner: 'jen', reward: 150, start: '2026-06-01', deadline: '2026-08-30', keepOpen: '2026-12-30', status: 'paid', paidOn: '2026-10-02',
      reqs: [{ kind: 'Balance held', done: 5000, target: 5000, money: true }] },
    { id: 'pr4', title: '$250 Checking Bonus', bank: 'Harbor Credit Union', account: 'a5', owner: 'ray', reward: 250, start: '2026-02-01', deadline: '2026-04-30', keepOpen: '2026-10-30', status: 'paid', paidOn: '2026-06-05',
      reqs: [{ kind: 'Direct deposits', done: 2500, target: 2500, money: true }] },
    { id: 'pr5', title: '$100 Bonus', bank: 'Lakeside Bank', account: 'a3', owner: 'jen', reward: 100, start: '2026-05-01', deadline: '2026-07-31', status: 'missed',
      reqs: [{ kind: 'Debit purchases', done: 11, target: 15 }] },
  ],

  // Non-bank rewards (decision 53): points or cashback per card or store
  rewards: [
    { id: 'rw1', name: 'Credit Card', owner: 'jen', account: 'a4', kind: 'Cashback', balance: 42.18, money: true, icon: 'card' },
    { id: 'rw2', name: 'Credit Card', owner: 'ray', account: 'a6', kind: 'Points', balance: 18450, icon: 'card' },
    { id: 'rw3', name: "Sam's Club", owner: 'ray', kind: 'Club cash', balance: 18.75, money: true, mark: '#1f5fb4' },
    { id: 'rw4', name: 'Target', owner: 'jen', kind: 'Circle earnings', balance: 6.20, money: true, mark: '#d9283a' },
  ],

  // Jobs. Pay types: hourly, salary, overtime, holiday (decision 52). Each job's pay schedule comes from one
  // sample check (decision 79); checks lists each upcoming check's work dates and payday. stub: one real pay
  // stub, whose take-home share of gross is used for estimates (decision 80). log: pay is worked out from the
  // shift log (decisions 76-78); jobs without it keep a set estimate in gross and takeHome. deposits: the
  // accounts each check's take-home goes to, as a set amount, a percent or the remainder (decision 82).
  jobs: [
    { id: 'j1', paidChecks: 23, owner: 'ray', name: 'Sentinel Security', title: 'Armed officer', type: 'Hourly', rate: 24.50, schedule: 'Every other Friday', every: 'Every other week',
      overtime: '1.5× past 40 hrs/week', holiday: '1.5× on holidays', paydays: ['2027-01-01', '2027-01-15', '2027-01-29'],
      sample: { from: '2026-11-28', to: '2026-12-11', paid: '2026-12-18' },
      checks: [['2026-12-12', '2026-12-25', '2027-01-01'], ['2026-12-26', '2027-01-08', '2027-01-15']],
      stub: { date: '2026-12-18', gross: 2205.00, takeHome: 1598.00 },
      period: { regular: 80, overtime: 4, holiday: 8 }, gross: 2205.00, takeHome: 1598.00,
      deposits: [{ account: 'a5', kind: 'rest' }],
      sites: ['Harbor Medical', 'Port Terminal', 'City Hall'],
      shifts: [['Day shift', '7:00 AM–3:30 PM', 'Mon–Fri', 'Harbor Medical'], ['Saturday', '8:00 AM–12:00 PM', 'Some Saturdays', 'Port Terminal']] },
    { id: 'j3', paidChecks: 7, owner: 'ray', name: 'Ironside Protection', title: 'Armed officer', type: 'Hourly', rate: 17.25, schedule: 'Every other Thursday', every: 'Every other week',
      overtime: '1.5× past 40 hrs/week', paydays: ['2026-12-24', '2027-01-07', '2027-01-21'], log: true,
      sample: { from: '2026-11-19', to: '2026-12-02', paid: '2026-12-10' },
      checks: [['2026-12-03', '2026-12-16', '2026-12-24'], ['2026-12-17', '2026-12-30', '2027-01-07']],
      stub: { date: '2026-12-10', gross: 498.75, takeHome: 436.41 },
      deposits: [{ account: 'a8', kind: 'amount', value: 25 }, { account: 'a5', kind: 'rest' }],
      sites: ['Lakeside Mall', 'First Street Bank'],
      shifts: [['Overnight', '10:00 PM–2:00 AM', 'Tue, Thu', 'Lakeside Mall'], ['Weekend', '10:00 PM–4:00 AM', 'Sat', 'First Street Bank']] },
    { id: 'j2', paidChecks: 21, owner: 'jen', name: 'Maple Family Clinic', title: 'Office manager', type: 'Salary', salary: 45000, schedule: '15th and last day of the month', every: 'Twice a month',
      holiday: 'Paid holidays', paydays: ['2026-12-31', '2027-01-15', '2027-01-29'],
      sample: { from: '2026-12-01', to: '2026-12-15', paid: '2026-12-15' },
      checks: [['2026-12-16', '2026-12-31', '2026-12-31'], ['2027-01-01', '2027-01-15', '2027-01-15']],
      stub: { date: '2026-12-15', gross: 1875.00, takeHome: 1310.00 },
      gross: 1875.00, takeHome: 1310.00,
      deposits: [{ account: 'a2', kind: 'amount', value: 150 }, { account: 'a1', kind: 'percent', value: 40 }, { account: 'a3', kind: 'rest' }],
      shifts: [['Office', '8:30 AM–5:00 PM', 'Mon–Thu']] },
  ],

  // Shift log (decisions 76-77): each shift's date, start and end (24-hour). confirmed: false on a past date
  // means it waits to be confirmed and isn't counted; on today or later it's a planned shift.
  // Each names its site from its job's sites (decision 86); extra is a special assignment's differential per hour (decision 87).
  shiftLog: [
    { id: 's1', job: 'j3', date: '2026-12-03', start: '22:00', end: '02:00', site: 'Lakeside Mall', confirmed: true },
    { id: 's2', job: 'j3', date: '2026-12-05', start: '22:00', end: '04:00', site: 'First Street Bank', confirmed: true },
    { id: 's3', job: 'j3', date: '2026-12-08', start: '22:00', end: '02:00', site: 'Lakeside Mall', confirmed: true },
    { id: 's4', job: 'j3', date: '2026-12-10', start: '22:00', end: '02:30', site: 'Lakeside Mall', confirmed: true },
    { id: 's5', job: 'j3', date: '2026-12-12', start: '20:00', end: '04:00', site: 'First Street Bank', confirmed: true },
    { id: 's6', job: 'j3', date: '2026-12-15', start: '22:00', end: '02:00', site: 'Lakeside Mall', confirmed: false },
    { id: 's7', job: 'j3', date: '2026-12-17', start: '22:00', end: '02:00', site: 'Lakeside Mall', confirmed: true },
    { id: 's8', job: 'j3', date: '2026-12-18', start: '22:00', end: '02:30', site: 'Lakeside Mall', confirmed: true },
    { id: 's9', job: 'j3', date: '2026-12-19', start: '22:00', end: '04:00', site: 'First Street Bank', confirmed: false },
    { id: 's10', job: 'j3', date: '2026-12-22', start: '22:00', end: '02:00', site: 'Lakeside Mall', extra: 2, confirmed: false },
    { id: 's11', job: 'j3', date: '2026-12-24', start: '22:00', end: '02:00', site: 'Lakeside Mall', confirmed: false },
    { id: 's12', job: 'j3', date: '2026-12-26', start: '22:00', end: '04:00', site: 'First Street Bank', confirmed: false },
    { id: 's13', job: 'j3', date: '2026-12-29', start: '22:00', end: '02:00', site: 'Lakeside Mall', confirmed: false },
    { id: 's14', job: 'j1', date: '2026-12-14', start: '07:00', end: '15:30', site: 'Harbor Medical', confirmed: true },
    { id: 's15', job: 'j1', date: '2026-12-15', start: '07:00', end: '15:30', site: 'Harbor Medical', confirmed: true },
    { id: 's16', job: 'j1', date: '2026-12-16', start: '07:00', end: '15:30', site: 'City Hall', confirmed: true },
    { id: 's17', job: 'j1', date: '2026-12-17', start: '07:00', end: '15:30', site: 'Harbor Medical', confirmed: true },
    { id: 's18', job: 'j1', date: '2026-12-18', start: '07:00', end: '15:30', site: 'Harbor Medical', confirmed: true },
    { id: 's19', job: 'j1', date: '2026-12-21', start: '07:00', end: '15:30', site: 'Harbor Medical', confirmed: false },
    { id: 's20', job: 'j1', date: '2026-12-22', start: '07:00', end: '15:30', site: 'Harbor Medical', confirmed: false },
    { id: 's21', job: 'j1', date: '2026-12-23', start: '07:00', end: '15:30', site: 'Harbor Medical', confirmed: false },
  ],

  // SimpleFIN: the connection, and accounts it sent that nobody has added yet (decision 156)
  bank: {
    state: { connected: true, status: 'warning', accounts: 14, codes: 'con.auth' }, lastCheck: 'Today, 4:12 PM',
    messages: [{ name: 'Harbor Credit Union', msg: 'Your attention is needed at this institution\'s website', code: 'con.auth' }],
    attention: [{ name: 'Harbor Credit Union', signIn: true }],
    accounts: [
      { id: 'bk1', name: 'Holiday Savings', org: 'Summit Bank', bank: 310.00, kind: 'savings' },
      { id: 'bk2', name: 'Visa 4417', org: 'Harbor Credit Union', bank: 86.20, kind: 'card' },
      { id: 'bk3', name: 'Share 0001', org: 'Harbor Credit Union', bank: 5.00, kind: 'checking', hidden: true },
    ],
  },

  // Archived and deleted records (js/records.js). An archived account still names the payments made from it.
  removed: [
    { kind: 'account', state: 'archived', at: '2026-11-02', by: 'ray', index: 5, rec: { id: 'a0', name: 'Lakeside Checking', kind: 'checking', owners: ['ray'], bank: 0 } },
    { kind: 'sub', state: 'archived', at: '2026-10-11', by: 'jen', index: 6, rec: { id: 's0', name: 'Peacock', mark: '#f2c316', amount: 7.99, next: '2026-11-04', account: 'a4', payer: 'jen', users: ['jen', 'ray'], kids: true, used: 'TV' } },
    { kind: 'transaction', state: 'archived', at: '2026-12-10', by: 'lyra', index: 40, rec: { id: 't0', date: '2026-12-09', account: 'a18', name: 'Babysitting', cat: 'Deposit', kind: 'income', amount: 20.00, icon: 'income', typed: true, by: 'lyra' } },
    { kind: 'bill', state: 'deleted', at: '2026-12-12', by: 'jen', index: 10, rec: { id: 'b0', name: 'Trash Pickup', icon: 'bill', amount: 32.50, repeat: 'Monthly', due: '2026-12-12', account: 'a1', payer: 'jen', kids: true, history: [] } },
  ],

  // Home tiles and calendar items that S03 and S04 build out
  upcomingEvents: [{ date: '2026-12-25', name: 'Christmas', icon: 'gift' }],
  calendarCount: 12,
  wasteMonth: 271,
};
