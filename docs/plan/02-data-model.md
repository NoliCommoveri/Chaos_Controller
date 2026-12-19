# Data model

Every record is one encrypted record in one table, synced the Lifehack way; the Key column says which key locks the table, or how a record's key is chosen (`01-architecture.md`). Every table also gets an `active` flag (archive instead of delete). Which tables carry owners, who may change each table, and the change history kept on every money-key and kids'-money-key record are in `10-write-rules-and-history.md`; how records are locked is in `09-keys-and-phones.md`. This is a sketch for the prototype, not a final schema.

| Table | Key | Main fields | Comes from |
| --- | --- | --- | --- |
| members | Family | name, kind (adult or kid), birthday, color, role, devices | `core/people.js` |
| accounts | Money or Kids' money (kid among owners) | name, kind (checking, savings, card, loan, investment, retirement), retirement type (401(k), IRA) and balance date, owners, last4, limit, apr, dueDay | `core/money.js` |
| bankLinks | Money | SimpleFIN account id, account, hidden | `core/bank.js` |
| transactions | Same as its account | account, date, posted date, payee, amount, pending, category, transfer pair, bill or subscription, quick log, online or in store (and whether an adult set it), review status, source (bank or typed) | new |
| jobs | Money | member, employer, rate, rate kind, pay schedule (work-week start day, weeks per check, days from period close to payday), sites, shift templates (each with its site), pay stub gross and take-home, deposits (account, and amount, percent or remainder, one remainder) | `core/pay.js`, `core/work.js` |
| paydays | Kids' money | member, date (no amounts; written from the jobs' pay schedules by an adult phone) | new |
| shifts | Family | job, job label (a plain name kids can read, since jobs are money-key), site, date, start, end, confirmed (no pay shown) | `core/work.js` |
| shiftExtras | Money | shift, extra per hour for a special assignment (kept apart from the shift, which kids can read) | new |
| retailers | Kids' money (Kids can see on) or Money (off) | name, in-store charge descriptors, online charge descriptors, always online, kids can see (default on); kept by adults | new |
| retailerTotals | Same as its retailer | retailer, day, total (refunds subtracted), written by an adult phone | new |
| bills | Money or Kids' money (Kids can see on) | name, amount, repeat, next due, account (pays it), card or loan account (the card's or loan's own account, for card and loan bills), statement name for each account, parts paid toward the current due date (date, amount, account, bank charge), owners, payer, kids can see (default on) | `core/money.js` |
| billSuggestions | Kids' money | bill or subscription, suggested by, kind (paid, amount changed, not used, note), value, status (waiting, confirmed, declined), answered by | new |
| subscriptions | Money or Kids' money (Kids can see on) | name, amount, repeat, card, users, payer, trial ends, cancel link, statement name, used on (phone, TV, computer), linked app, kids can see (default on) | new, shaped like bills |
| providers | Family | kind, name, phone, address, portal link | `core/contacts.js` |
| providerDetails | Money | provider, policy and account numbers, covers (members), renews, bills, card photos | new |
| callLog | Money | provider, direction, date, duration, note, follow-up | new |
| events | Family | title, date, time, repeat, members, status (tentative, confirmed, done, dropped), remind | `core/events.js` |
| logTypes | Family | name, icon, kind (spending or activity), match words, usual account, place (geofence) | new |
| logs | Family | log type, date, members, time or duration, note | new |
| logMoney | Money | log, amount, account, matched transaction | new |
| placeVisits | Money | place, arrived, left, member (turned into a quick log or dismissed) | new |
| meals | Family | name, tags, who likes it, notes | new |
| dinnerPlan | Family | date, meal, cook, helpers, suggested by, status | new |
| chores | Family | member, title, repeat, done marks, allowance amount | new, repeat from `core/recurrence.js` |
| promotions | Money | offer, account, owner, reward, start, deadline, requirements (kind, target, counted so far), keep-open date, expected payout, payout transaction, status | new |
| appUsage | Family (a kid's usage) or Money (an adult's usage) | member, day, app, minutes (kids' and adults' phones) | new |
| appCategories | Family | app, category (school, games, video, social, tools, communication), linked subscription | new |
| limits | Money | what is measured, member, threshold, period | new |
| profileQuestions | Family | prompt, form (this-or-that, pick, scale, short text), choices, topic, ages, added by | new |
| profileAnswers | Family | member, question, answer, answered on, answered by, suggested by, status (suggested, confirmed) | new |
| giftNotes | Family | about (member), written by, idea, link, status (idea, bought, given) | new |
| gameRounds | Family | date, subject members, players, questions, guesses, scores | new |
