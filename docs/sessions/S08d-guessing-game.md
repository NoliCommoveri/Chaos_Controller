# S08d: Guessing game

**Goal.** The guessing game in the app, everyone on their own phone; the prototype changes from pass-the-phone to match. Size L. No migration.

**Read.** `docs/plan/05-profiles.md` (Family guessing game), `docs/plan/10-write-rules-and-history.md`, decisions 58, 96, 97, 102, 177-180. Prototype: `js/pages/game.js`.

## Build, in order

1. The rules in `public/js/shared/game-figures.js`: teams, questions, and where a game stands from everyone's moves.
2. Shared markup in `views-game.js`, styles in `public/css/game.css`.
3. `public/js/core/game.js`: moves and finished games, using only what a kid's phone may add.
4. The page, asking for others' moves while it's open; the card on Home, Family and Profiles.
5. Archived & Deleted and backups.
6. The prototype, where the other players move by themselves.

## Not in this session

Relatives playing through their link (with extended family); notifications of an invitation (with the Android app).
