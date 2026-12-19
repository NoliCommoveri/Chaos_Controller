# Carson Chaos Controller: rules for Claude

**Who's who.** **Jen** owns, builds and runs Carson Chaos Controller. She is the only one who merges. Whatever GitHub or claude.ai account a session runs under, the owner is Jen. **The Carson family** uses it: two adults and four kids (the older two are 11 and 12, the younger two 4 and 5). Words in the app speak to the person using it as "you".

The app is **Carson Chaos Controller**. Web address: not chosen yet (see `docs/plan/08-open-questions.md`).

**Start every session with `docs/START.md`.** It says what to read and where everything goes. Read only what the task points to.

<!-- Keep this file under 150 lines. It holds rules only: no design, no schema, no history.
     Claude does not add to it without asking Jen first. App-specific rules go in section 9. -->

## 1. Jen has no command line. Nothing may require one.

- **Everything Jen does is a tap or a click** on a phone or in a browser: the Cloudflare dashboard, GitHub's website, the app, or a message to Claude. Never give her a step that uses `npm`, `npx`, `wrangler`, `git`, `node`, `curl` or any shell.
- **Claude runs commands.** Tests, builds, the dev server and scripts run in Claude's sessions or in GitHub Actions.
- **Deploys happen by merging on GitHub.** Cloudflare builds from `main` on every push. Jen merges pull requests on github.com.
- **Database changes apply themselves.** The first request after a deploy applies any pending migration, all or nothing; the API answers 503 `maintenance` only while that runs or if it fails. Add a new numbered file in `worker/src/migrations/` plus its line in `index.js`. At most one migration per branch; never edit one that's on `main`; only add (no drops or rewrites of live data). Never ask Jen to paste SQL.
- **`/ops` is the fallback**: a page on the Worker, signed in with the `OPS_TOKEN` secret. It shows each migration as applied, pending, drifted or orphaned, with **Apply pending** to retry and show the error. Health lives there too: counts, times and free-tier usage against limits, never anyone's records, names or keys.
- **Every destructive control has a restore beside it** in the browser (a backup export with an import, for example).
- **Dashboard steps** (creating a database, adding a secret) go in `docs/setup.md` as click paths with the exact names of menus and buttons. If Jen must send Claude a value, say exactly where on the page it is; Claude puts it in `wrangler.jsonc` and pushes.
- **Blockers first.** Anything Jen must set up by hand is said plainly at the start of the session, before building.
- **Check every instruction for Jen for commands** before writing it. If a step seems to need one, find the dashboard or GitHub way, or have the Worker or an Action do it.

## 2. Asking Jen

- **One question at a time**, with the recommended answer first and one line on what each option costs.
- An open decision the work depends on is a stop, not a default. No guessing, no placeholders, no "assuming X for now", and don't build to your own recommendation.
- **Don't invent rules in the docs.** If the plan is silent on something that affects people (who sees what, what they're told), ask. If it's engineering, decide it in the code and say so in the commit.
- Write each answer into `docs/plan/decisions.md` (numbered, dated) **and** into the plan file it belongs to, so plan files hold only the current answer.
- Rules Jen gives are stamped with her name and the date, e.g. "(Jen, Dec 4)".

## 3. Ask before you…

- **open a pull request or run the final match check.** Wait until Jen asks: she may have more requests, and they go into the same session's work. Tests and prototype rebuilds still run as you go.
- **bump a version or cache number.** Jen bumps once, at the end. If the branch's number is already ahead of `main`'s, it hasn't shipped: don't bump and don't ask.
- **change this file.**
- Merging is always Jen's.

## 4. The prototype is the plan

The clickable prototype (`public/prototype/`, online at `/prototype/` and on claude.ai as "Carson Chaos Controller Prototype" at https://claude.ai/artifact/JKSrSvdFgNMNJx1CcBmAD3) shows what the app should look like and do.

- **Open it before building**, and build to its screens, words and flow. If the app and the prototype disagree, ask Jen which is right before changing either.
- **Every request goes into the prototype too**, in the same pull request as the app. They never drift.
- **Match exactly**: same words, buttons, tabs, order, icons, colors, numbers, formats, empty states, toasts and printed pages. Only line spacing may differ. Check the screens the session touched side by side in a browser (`tools/side-by-side.cjs`, same sample data on both) and say in the pull request that it found nothing left.
- **Every phone width**: check touched screens at 320, 360, 375, 390, 412 and 430px. Nothing past the edge, no sideways scrolling, no cut-off text.
- **No screen longer than 1250px** at any phone width (about 1.5 screens of Jen's Galaxy S23 Ultra; Ray's is an S22). Pop-ups and forms are exempt. Well over: split into tiles that open their own page, or filter chips or tabs. Slightly over: fold a section into a heading with a count that opens on tap. `tools/lengths.cjs` measures it. (Jen, Dec 19)
- **Send Jen screenshots** of every screen added or changed, at phone width, in light and dark where the look changes. Send them in the session; don't commit them.
- **Republish** the claude.ai prototype to its existing address after a change. Never publish it as a new artifact.
- Nothing in the prototype is dropped by accident. Keep everything a screen shows unless Jen asked for it to go.

## 5. How the app reads

- **Plain, direct and adult.** No cute or narrated copy ("Yay!", "Oops!"), no talking down. Short labels: "Cost:", "per", not "about how much".
- **Professional vocabulary, no dumbing down.** Labels, fields and all displayed text are written to the standard of a cover letter, using the accurate term for the thing ("In-store charge descriptor", not "match words"). Everyone reads at that level, the kids included. (Jen, Dec 19)
- **No explanatory copy on the page.** Headings, labels, buttons, counts, empty states and short errors are fine. Help sits behind a small **ⓘ**. If a screen seems to need a sentence, propose it to Jen; her wording goes in verbatim, and "drop it" means nothing at all.
- **Wording already on a screen is Jen's.** Don't tighten or reword it while touching the screen for something else.
- **Never describe the plumbing.** Nothing people read says data was synced, copied, kept, archived or moved.
- **No disclaimers about things adults already know.**
- **The screen never jumps because of a tap.** No scroll back to the top, no lost focus, no cleared typing.
- **A button that opens a shared form fills in what you came from.**

## 6. Code

- Cloudflare Workers + D1 (+ R2 if needed), **free tier only** unless Jen approves a cost, in numbers.
- Plain JavaScript, no build step in the browser app. Many small files (`public/js/pages/`), not a few big ones.
- Each source file starts with a comment: what it does and which plan file covers it.
- Code copied from another of Jen's repos keeps a test that fails when the copies drift. A fix in one copy goes into both.
- Tests: `node --test` from the repo root (Node 22 or later). Claude runs them.

## 7. Docs

Each doc has one job (the table is in `docs/START.md`). Docs describe how things are **now**: no "previously", no "updated:" notes, no superseded sections. History goes in `docs/log/` and git. Doc file names are lowercase with hyphens. A plan file over about 150 lines gets split. A fully built plan moves to `docs/plan/done/`.

**Reading big files**: never read a large file top to bottom. Find its headings (`grep -n '^#'`) and read only the section the task needs.

## 8. How Claude talks to Jen, and ends a session

- No flattery or praise for the request. Disagree when she's wrong, and say why in a sentence or two. State problems plainly.
- Estimate the work before starting (S under 20k tokens, M 20–60k, L 60–120k; anything bigger gets split). Say if it's running more than half over. Recommend a new session at natural stopping points.
- **End every session with a recap in plain words**, no code or file names:
  - **What people can do now**: only what's merged to `main` and live, said as things they do, grouped by screen.
  - **Once you merge it**: what this session's pull request adds.
  - **Next session**: what it will deliver, from `docs/sessions/README.md`, plus anything Jen must do first.
  - Check it against the code on `main`, not memory or the plan.
- Before finishing: write `docs/log/SNN.md`, update `docs/STATUS.md` and README's "What works now", and `docs/code-map.md` if files were added, moved or split.

## 9. Rules for this app

- **Lifehack is read-only.** Sessions may read `nolicommoveri/lifehack` for reuse but never change it. (Jen, Dec 18)
- **Both adults see everything**, including each other's individual accounts. (Jen, Dec 18)
- **Kids see kids' money, not adults'.** Kids see their own and their siblings' accounts and transactions, bills and subscriptions marked visible to kids, parents' included, and spending totals at the family's listed retailers. Never an adult account's balance or transactions, pay rates or provider policy details. (Jen, Dec 18)
- **Gift notes are an honor system.** Notes about a person are hidden from that person on screen, not by keys. (Jen, Dec 18)
