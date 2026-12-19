# Code map

One line per folder or file that matters.

| Path | What it is |
| --- | --- |
| `public/css/tokens.css` | Design tokens: fonts, colors for both themes, person colors, spacing, corners, motion |
| `public/fonts/` | Sora and Manrope, served from the site |
| `public/design-system.html` | Design system review page, built from the tokens |
| `tests/tokens.test.js` | Contrast check on every text color and ground, both themes |
| `public/prototype/` | Clickable prototype (the plan): `index.html`, `css/proto.css`, `js/app.js` shell, `js/ui.js` shared pieces, `js/icons.js`, `js/data.js` sample data, `js/view.js` who sees what, `js/pages/` one file per screen |
| `tests/prototype.test.js` | Who sees what in the prototype: kids never get adult accounts, pay, promotions or who pays a bill |
| `tools/stage-prototype.cjs` | Copies the prototype with tokens and fonts into one folder for the claude.ai artifact |
