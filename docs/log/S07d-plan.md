# S07d planning (Dec 23, 2026)

- Asked for: a plan for the next build. It was merchants and logged purchases in one session; Jen stopped it because several tables answered the same question, who the family shops with, pays or calls.
- Jen's answers: decisions 186-194. Decisions 188 (employers) and 189 (Dining Out) were drawn from her rule in 186 and told to her, not asked separately.
- The check of every table and screen found: merchants and providers were the same thing twice; statement names on bills repeated charge descriptors; subscriptions, employers and Eating Out's place were typed text; Dining Out was both a category and a setting; a saved place had to have a merchant, which Home doesn't.
- Also removed from the data model: a loan or card bill's own provider, a promotion's bank and owner, a quick log's own amount and account.
- Engineering choices: a business is locked with the kids' money key or the money key by Kids can see, which every phone can follow; a location takes its business's key, and Home the money key; an employer added from a job starts with Kids can see off; a business's category is read, not copied onto its charges.
- Two sessions: S07d (businesses, prototype and app together, which Jen said is not to be split, decision 194) and S07d-2 (logged purchases). Nothing built. README and STATUS now say the guessing game is live.
