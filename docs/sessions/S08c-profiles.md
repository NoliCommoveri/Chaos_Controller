# S08c: Profiles

**Goal.** Profiles in the app: everyone's page, the quiz, suggested answers, and gift lookup with gift notes. Size L. No migration.

**Read.** `docs/plan/05-profiles.md` (all but the guessing game), `docs/plan/10-write-rules-and-history.md`, decisions 10-13, 104, 116, 126, 143, 174-176. Prototype: `js/pages/profiles.js`, `questions.js`, `gifts.js`.

## Build, in order

1. Starter questions and topics in `public/js/shared/questions.js`; newest answers and the next question in `profile-figures.js`.
2. Shared markup in `views-profiles.js` and `views-questions.js`, styles in `public/css/profile.css`.
3. `public/js/core/profiles.js`: questions, answers, suggestions and gift notes.
4. Archived & Deleted and backups.
5. Profiles on the Family tab; the quiz card on Home, Family and Profiles, and on the page of a kid without a phone.
6. Who likes it on a meal's form.

## Not in this session

The guessing game and its link on Profiles (S08d); the quiz in Kids' Corner (with Kids' Corner); questionnaire links for relatives.
