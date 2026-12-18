# The look

The app should look like its own product, not the plain default that Claude-built apps tend to share. Jen's concept image (`concept.png`, Dec 18, 2026) sets the level of richness: dark purple base, glowing accents, illustrated icons, photo-led dinner cards and large hero numbers. Where the concept and the plan disagree, see "Concept image vs. plan" in `docs/plan/08-open-questions.md`.

## Keep from the concept

- Bottom navigation: Home, Money, Family, More.
- Owner filter chips (All, Joint, each adult, Kids).
- Hero number cards for the headline figure on each screen.
- Dinner cards with a food photo, the day and the cook.
- Progress rings for promotions and goals.
- A color per person, used the same way everywhere, profiles included.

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
- **Readable in daylight.** The glow stays for accents and highlights, never for body text. Text meets normal contrast standards (WCAG AA), with a minimum text size. **Recommendation:** offer a light theme as well. Alternative: dark only, if daylight tests pass.
- **Use a front-end design skill if the session has one**, and read it before designing screens.
- **Check against the concept.** Each prototype screen is compared with the concept image. A screen that could belong to any other app gets redone.

What would justify revisiting: if the richer look slows the app on the family's phones, or makes everyday tasks slower to tap through.

## Files here

- `concept.png`: Jen's concept image, the visual reference.
- Design system and prototype notes are added here as they're made.
