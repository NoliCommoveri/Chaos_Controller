# S08b: Activity log

**Goal.** The Activity Log in the app: one-tap logging with who took part, trends by month and year, and the list of activities adults keep. Size L. No migration.

**Read.** `docs/plan/04-family.md` ("Activity log"), `docs/plan/10-write-rules-and-history.md` ("Archiving and deleting"), decisions 56-58, 131, 140, 171-173. Prototype: `js/pages/activities.js`.

## Build, in order

1. Figures worked out from entries in `public/js/shared/activity-figures.js`, for the app and the prototype, in place of the prototype's fixed ones.
2. Shared markup in `public/js/shared/views-activities.js`, styles in `public/css/activity.css`.
3. `public/js/core/activities.js`: activities (`logType`) and entries (`log`). An adult's phone saves the six starting activities, with ids made from their names so two phones save one list.
4. Activities and entries in Archived & Deleted and in backups.
5. Activities, beside the +, for adults.
6. Family Activities on Home and the Family tab.

## Not in this session

Spending logs and their amounts (quick logs); wake-up times suggested from phone use (Android app); My Activities (Kids' Corner); the guessing game's entry (S08d); Alexa.
