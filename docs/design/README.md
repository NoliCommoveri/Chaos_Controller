# The look

The app should look like its own product, not the plain default that Claude-built apps tend to share. Jen's concept image (`concept.png`, Dec 18, 2026) sets the level of richness: dark purple base, glowing accents, illustrated icons, photo-led dinner cards and large hero numbers. Where the concept and the plan disagree, see "Concept image vs. plan" in `docs/plan/08-open-questions.md`.

## Keep from the concept

- Bottom navigation: Home, Money, Family, More. Waste View is under More, not Money as the concept shows (Jen, Dec 19).
- Owner filter chips (All, Joint, each adult, Kids).
- Hero number cards for the headline figure on each screen.
- Dinner cards with a food photo, the day and the cook.
- Progress rings for promotions and goals.
- A color per person, used the same way everywhere, profiles included.
- Settings rows as the concept shows them: Family Members, Notifications, Security & Privacy, App Preferences, Data & Sync ("Last Sync: Just now", Jen, Dec 19), then About.

## Avoid (the generic default)

- Screens made only of identical rounded white or grey cards in a list.
- The system font alone, with no display font for numbers and headings.
- One accent color used for everything.
- Every screen sharing the same layout regardless of what it shows.
- Emoji standing in for icons.
- A look that could be mistaken for Lifehack or any other app in the family.

## Asks for the build sessions

- **Design system before screens.** A display font for numbers and headings plus a readable body font; color tokens including person colors; an icon set and illustration style; spacing, corner and motion rules. Reviewed by Jen before screens are built.
- **Each area gets its own character within the system.** Money is dense and numeric, with sparklines and charts. Family is warmer, with photos and illustration. Kids' Corner has bigger touch targets and a more playful look. Profiles and the guessing game lean playful too.
- **Real charts, not just numbers.** Balance sparklines, promotion rings, weekly trend bars for activities and screen time.
- **Readable in daylight.** The glow stays for accents and highlights, never for body text. Text meets normal contrast standards (WCAG AA), with a minimum text size. Dark is the default, with a light theme as a choice in settings (Jen, Dec 19).
- **Use a front-end design skill if the session has one**, and read it before designing screens.
- **Check against the concept.** Each prototype screen is compared with the concept image. A screen that could belong to any other app gets redone.

What would justify revisiting: if the richer look slows the app on the family's phones, or makes everyday tasks slower to tap through.

## The design system

Approved by Jen (Dec 19). The tokens are in `public/css/tokens.css`; the review page is `public/design-system.html` (on claude.ai as "Carson Chaos Controller design system").

- **Fonts:** Sora for headings and big numbers, Manrope for everything else, with even-width digits for money. Served from the site so the app works offline.
- **Colors and light:** a deep violet night at the concept's full richness: electric violet rims and soft shadows on cards, vivid violet gradient hero cards with a sheen, glowing violet-to-cyan chart lines and rings, glossy glowing buttons, chips and active tab. Light keeps the same effects on a pale lavender ground. Never simplified (Jen, Dec 19). Every text color passes WCAG AA on every ground and on hero cards, in both themes, checked by a test.
- **Person colors:** six, one per member, in both themes, with a metal sheen for silver avatars: Jen silver, Ray blue, Lyra teal, Talia pink, Bo orange, Deja yellow (Jen, Dec 19).
- **Service and store marks:** the app's own, not real logos: a glossy tile in a chosen color with the name's first letter (Jen, Dec 19).
- **Icons:** glossy and shaded, after the concept: gradient bodies lit from the top, a white sheen, a darker shadow side and a drop shadow. Larger glowing illustrations for screen headers and empty states.
- **Spacing, corners, touch:** 4px steps; corners 8, 12, 18 and 26px plus pills; tap targets 44px, 56px in Kids' Corner.
- **Motion:** taps 120ms, panels 200ms; no counting numbers or animated charts; off with reduce motion.

## The prototype

`public/prototype/` (on claude.ai as "Carson Chaos Controller Prototype"). Plain scripts, no build step.

- **Shell:** `js/app.js` routes plain `#names` (`#accounts`, `#later-calendar`), draws the top bar and bottom navigation, and keeps each screen's filters, scroll and focus. Above the phone, **View as** switches between the four people with logins (adult and kid views) and **Theme** between dark and light.
- **Adding screens (S03, S04):** a file in `js/pages/` that registers `CC.pages.<name>` with `tab`, `title`, optional `back`, `right`, `adultOnly`, and `render(c)` / `bind(main, c)`; add its script tag to `index.html`. The More tab's tiles are in `js/pages/later.js`.
- **More tab (S04):** `js/pages/waste.js`, `screen.js`, `places.js`, `providers.js`, `settings.js`, with their sample data in `js/data-phone.js`, who-sees-what in `js/view-phone.js` (tested in `tests/prototype-phone.test.js`), charts in `js/ui-phone.js`, icons in `public/js/shared/icons-phone.js` and styles in `public/css/phone.css`. Settings' theme choice and the Theme switch above the phone follow each other.
- **Before a phone is open (S06b-2):** `js/pages/start.js` with `css/start.css`, reached from **View as** (New phone, Locked phone). A page with `bare` has no bottom navigation; `args` lists its sub-screens for the length check. PIN 000000 counts as incorrect.
- **Shared with the app** (`public/js/shared/`, `public/css/`), so a change shows in both: `views.js` (the setup, lock, phones, people and Settings screens), `sheets.js` (pop-ups and toasts), `ui.js` (formats, rows, chips, tabs, hero cards, sparklines, rings, meters, the Kids can see switch, marks, avatars), `app.css`, `icons.js` (the design system's glossy icons plus new ones in the same style).
- **Editing:** the pencil at the top left of an item's pop-up (`sheet(title, html, onBind, onEdit)`) opens its form filled in (decision 147). Only people who may change the item see it. A page about one item (a job) has it after Back (`edit` and `canEdit` on the page).
- **Archive and Delete:** `js/records.js` holds the rules (what uses a record, what may be deleted, restore), `js/records-ui.js` the buttons, the Used By step, Archived & Deleted, and the form pieces (`CC.form`). A new kind of record gets an entry in `KINDS`. Look a record up with `CC.find`, which still answers for archived ones; lists read the data directly.
- **App icon:** Jen's CHAOS picture, `public/icons/` (decision 145); `icon-maskable-512.png` is the version Android trims.
- **Family screens (S03):** their data, who-sees-what rules, icons and styles sit in their own files (`js/family-*.js`, `css/family.css`) beside the shared ones. Dinner cards use real food photos in `img/food/`.
- **Sample data:** `js/data.js`, "today" Dec 19, 2026. **Who sees what:** `js/view.js`, checked by `tests/prototype.test.js`.
- **Screen length (decision 84):** no screen longer than 1250px at any phone width; pop-ups and forms are exempt. Well over becomes tiles that open their own page, or filter chips or tabs; slightly over folds a section into a heading with a count that opens on tap. `node tools/lengths.cjs [viewer]` lists every screen and tab over it.
- **Side by side:** `node tools/side-by-side.cjs <dir> [dark|light] [viewer] [width]` writes one picture per concept screen with the prototype screen it maps to.
- **Publishing:** `node tools/stage-prototype.cjs <dir>` copies it with the tokens and fonts beside it, ready to republish to the same artifact.

## Files here

- `concept.png`: Jen's concept image, the visual reference.
