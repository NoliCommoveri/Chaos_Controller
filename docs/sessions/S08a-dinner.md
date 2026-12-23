# S08a: Family tab and dinner planner

**Goal.** The Family tab in the app, with tonight's dinner and the dinner planner. Size L. No migration.

**Read.** `docs/plan/04-family.md` ("Days and weeks", "Dinner planner"), `docs/plan/10-write-rules-and-history.md` ("Archiving and deleting"), decisions 141, 148-152, 167-170. Prototype: `js/pages/dinner.js`, `js/pages/family.js`.

## Build, in order

1. Weeks from Sunday to Sabbath, and the day's name, through the whole prototype.
2. Shared markup in `public/js/shared/views-dinner.js`, its styles in `public/css/dinner.css`.
3. `public/js/core/dinner.js`: meals and nights. Two phones may each save the same night, so a night is every record for its date and shows one: an adult's over a kid's.
4. Meals in Archived & Deleted and in backups; Used By for a meal's coming nights and for a person who cooks or helps.
5. The Family tab, with a tile for each screen built so far.

## Not in this session

The quiz card and the other Family tiles (with their screens); a chore tied to dinner; food rules and meal photos (`docs/plan/08-open-questions.md`); likes filled from profiles (S08c).
