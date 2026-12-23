/* What profiles work out from their records, for the app and the prototype: each question's newest answer with the
   ones before it, which question the quiz asks next, whose suggestions wait, and who a meal is a favorite of.
   A question: { id, by, q, ask, form: this | pick | scale | text, opts, topic, ages, role }. An answer: { id, who, topic,
   q, question (its question's id), a, form, opts, role, date, at, by (who entered it for them) }.
   Plan: docs/plan/05-profiles.md */
(() => {
  const CC = (globalThis.CC ||= {});
  const P = (CC.profile = {});
  const AGAIN = 365, SKIPPED = 30; // days before an answered or a skipped question is asked again
  const low = (s) => String(s ?? '').trim().toLowerCase();
  const days = (a, b) => Math.round((new Date(b + 'T12:00') - new Date(a + 'T12:00')) / 864e5);
  P.same = (a, b) => low(a) === low(b);
  // The question that has these words, if one does
  P.match = (questions, q) => questions.find((x) => low(x.q) === low(q) || (x.ask && low(x.ask) === low(q)));
  P.newest = (a, b) => b.date.localeCompare(a.date) || (b.at || 0) - (a.at || 0);
  // Each person's questions once: the newest answer, with the older ones under it as `old`, newest first
  P.latest = (answers, who) => {
    const out = new Map(), words = new Map();
    // One typed by hand belongs with those the quiz asked in the same words
    for (const a of answers) if (a.question) words.set(low(a.q), a.question);
    for (const a of answers.filter((x) => x.who === who).sort(P.newest)) {
      const key = a.question || words.get(low(a.q)) || low(a.q);
      if (out.has(key)) out.get(key).old.push(a); else out.set(key, { ...a, old: [] });
    }
    return [...out.values()];
  };
  // How a new answer is kept: by the question it answers, when there is one. was: the answer it follows, which still
  // knows its question once that's off the list
  P.answer = (questions, { topic, q, a }, was) => {
    const m = P.match(questions, q) || (was && P.same(was.q, q) && was.question && { ...was, id: was.question });
    return { topic, q: m ? m.q : q, a, ...(m && { question: m.id, form: m.form, opts: m.opts, ...(m.role && { role: m.role }) }) };
  };
  const old = (p) => p.adult || p.age >= 11;
  const suits = (x, p) => !x.ages || old(p);
  // The next question for p: never answered or answered long ago, topic by topic in turn, the family's own first.
  // skipped: { question id: the day it was skipped }; passed: ids left for later on this visit
  P.next = ({ questions, answers, p, today, skipped = {}, passed = [] }) => {
    const mine = P.latest(answers, p.id), topics = CC.questions.TOPICS.map(([k]) => k), turn = {};
    const list = questions.filter((x) => {
      const a = mine.find((y) => y.question === x.id || low(y.q) === low(x.q));
      return suits(x, p) && !(a && days(a.date, today) < AGAIN) && !(skipped[x.id] && days(skipped[x.id], today) < SKIPPED);
    }).sort((a, b) => !!b.by - !!a.by).map((x) => ({ x, n: (turn[x.topic] = (turn[x.topic] ?? -1) + 1) }))
      .sort((a, b) => a.n - b.n || topics.indexOf(a.x.topic) - topics.indexOf(b.x.topic)).map((y) => y.x);
    return list.find((x) => !passed.includes(x.id)) || list[0] || null;
  };
  // Everyone whose favorite dinner has this meal's name (decision 176)
  P.favorites = (answers, people, name) => (low(name) ? people.filter((p) => P.latest(answers, p.id).some((a) => (a.role === 'dinner' || low(a.q) === 'favorite dinner') && low(a.a) === low(name))).map((p) => p.id) : []);
  P.role = (list, role, q) => list.find((a) => a.role === role || low(a.q) === q);
})();
