# Start here

For Claude, at the start of every session. This page and `CLAUDE.md` are the only required reading. Open everything else only when the task points to it, so the session spends its tokens on the work.

1. **`CLAUDE.md`**: the rules. Always.
2. **`docs/STATUS.md`**: what's built and what's next.
3. **`docs/sessions/README.md`**: find the session being worked on (or the one Jen names), then open **its file**. It lists the plan files to read. Read those, not the whole plan.
4. **A request outside a session**: `docs/plan/README.md` has one line per plan file; open only the one the request touches.
5. **Jen's answers**: `docs/plan/decisions.md`. Search it for the topic; don't read it top to bottom.
6. **The code**: `docs/code-map.md`, then the top comment of the file you need.
7. **The look**: `docs/design/README.md` and the prototype, when a screen is built or changed.

Not required reading: `docs/log/` (open a session's log only when the history of something matters).

## Where things go

| Kind of thing | Where | Rule |
|---|---|---|
| What people can do today | `README.md` | Only what's merged and live. No plans, no history. |
| Rules for Claude | `CLAUDE.md` | Rules only, under 150 lines. Changed only with Jen's yes. |
| Where things stand | `docs/STATUS.md` | One line per item, linking to the detail. Rewritten, not appended. |
| How the code is laid out | `docs/code-map.md` | One line per folder or file that matters. |
| The plan, by topic | `docs/plan/NN-topic.md` | Current plan only. Under about 150 lines; split when bigger. |
| Built plans | `docs/plan/done/` | Moved here once fully built. |
| Jen's answers | `docs/plan/decisions.md` | Numbered, dated, newest at the bottom. Also change the plan file it belongs to. |
| One session's goal | `docs/sessions/SNN-name.md` | Short. Pointers to the plan, not copies of it. |
| What a session did | `docs/log/SNN.md` | Written at the end of the session. Never rewritten. |
| Dashboard steps for Jen | `docs/setup.md` | Click paths with exact menu and button names, in order. |
| The look | `docs/design/` | Prototype notes and mockups. |

A new feature gets a new plan file (or a section in the one it belongs to) and a session file, never one long document. File names are lowercase with hyphens.
