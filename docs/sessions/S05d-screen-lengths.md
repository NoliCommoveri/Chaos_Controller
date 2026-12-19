# S05d: Prototype screens under 1250px

## Goal

Bring every prototype screen and tab under the 1250px limit at every phone width (decision 84), in the adults' and the kids' views, without dropping anything a screen shows. Jobs & Pay first (about 6,000px), then the rest longest first.

No app code: the app isn't built yet. Can run alongside S06.

## Read

- `CLAUDE.md` section 4 (the rule), `docs/design/README.md` ("Screen length")
- The prototype screen being fixed, and the plan file its top comment names
- For how Jen's other apps do it (read only): Lifehack's `docs/MONEY-SCREEN-PLAN.md` and its `foldrow` pattern; Feast Planner's decisions 66, 69, 71 and 103

## Done

Part 1 (`docs/log/S05d.md`): Jobs & Pay, the job pages and Shift Log (decisions 85, 88, 89), plus job sites and special assignments (86, 87). Reuse their fold heading (`.sec-h.fold`, a heading with a count and an arrow) and Show More.

## Screens still over (from `node tools/lengths.cjs` and `node tools/lengths.cjs lyra`, Dec 19)

- Adults: Transactions, Lyra's profile, Waste View › Details, Providers, Bills & Subscriptions, Accounts, Talia's profile, Jen's profile, Places, Screen Time, Bank Promotions, Shopping for Lyra?, Waste View › Trends, Ray's profile.
- Kids (Lyra): her own profile, Screen Time, Talia's, Jen's and Ray's profiles.

## Ask Jen, one at a time

- For each screen, the proposed split before building it: what becomes a tile with its own page, what becomes chips or tabs, what folds and under which heading with which count. Show it as a picture of the screen at phone width.

## Done when

- `node tools/lengths.cjs` and `node tools/lengths.cjs lyra` list nothing over.
- Every changed screen checked at 320–430px in dark and light, screenshots sent to Jen, artifact republished to its existing address. Tests pass.
