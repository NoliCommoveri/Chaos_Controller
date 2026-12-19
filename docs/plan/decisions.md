# Decisions

Jen's answers, numbered and dated, newest at the bottom. Each one is also written into the plan file it belongs to.

1. **Separate app.** The household app is separate from Lifehack, which stays untouched. (Jen, Dec 18, 2026) → `01-architecture.md`
2. **The app's job.** Help the family see where money and time are being wasted, and keep shared family life organized. Money is the top priority. (Jen, Dec 18, 2026) → `00-overview.md`
3. **Adults see everything.** Both adults have full access to everything, including each other's individual accounts. (Jen, Dec 18, 2026) → `01-architecture.md`
4. **Android.** Both adults use Android phones; a native Android app is acceptable. (Jen, Dec 18, 2026) → `01-architecture.md`
5. **Phone features wanted.** Call logging matched to providers, geofencing, app usage time, and reading email to track free trials and when they end. (Jen, Dec 18, 2026) → `06-phone-and-waste.md`, `03-money.md`
6. **Usage time's two jobs.** Checking whether subscriptions are used, and the kids' screen time. (Jen, Dec 18, 2026) → `06-phone-and-waste.md`
7. **Dinner planner.** The kids want a dinner schedule planner. (Jen, Dec 18, 2026) → `04-family.md`
8. **Activities, tentative plans and promotions.** Log activities (wake-up time, board games, park trips, reading, Bible study and similar), remind about tentatively planned things, and track bank and rewards promotions with requirements and deadlines. Several promotions are running now. (Jen, Dec 18, 2026) → `04-family.md`, `03-money.md`
9. **Name.** The app is called Carson Chaos Controller. (Jen, Dec 18, 2026) → `CLAUDE.md`, `00-overview.md`
10. **Profiles.** A profile page per person with likes and dislikes, filled in a little at a time by short quiz prompts, used for gift ideas and for family games like the Newlywed Game. Asked for by the kids. (Jen, Dec 18, 2026) → `05-profiles.md`
11. **Gift notes are an honor system.** Notes about a person are hidden from them on screen, not by keys. (Jen, Dec 18, 2026) → `05-profiles.md`, `CLAUDE.md`
12. **Adults have profiles too.** (Jen, Dec 18, 2026) → `05-profiles.md`
13. **Suggested profile answers.** Anyone can suggest an answer on someone else's profile; it shows only once that person confirms or corrects it. (Jen, Dec 18, 2026) → `05-profiles.md`
14. **Change history for money records only.** Money-key tables keep old values from the first sync; family-key tables keep only the latest. (Jen, Dec 18, 2026) → `01-architecture.md`
15. **Kids see kids' money and most bills.** Kids see their own and their siblings' accounts and money, and most bills, parents' bills included, as part of learning to run a household. Kids never see an adult account's balance. (Jen, Dec 18, 2026) → `01-architecture.md`, `04-family.md`
16. **Kids can see switch on bills.** Each bill has a Kids can see switch, on by default; adults turn it off for private bills. (Jen, Dec 18, 2026) → `03-money.md`, `01-architecture.md`
17. **Kids suggest bill changes, adults confirm.** On bills they can see, kids can mark paid, flag a changed amount or add a note; each waits for an adult's yes. (Jen, Dec 18, 2026) → `03-money.md`, `01-architecture.md`
18. **Subscriptions work like bills for kids.** Same Kids can see switch (on by default) and the same suggest-and-confirm; kids can also flag one as not used. (Jen, Dec 18, 2026) → `03-money.md`, `01-architecture.md`
19. **Kids see paydays as dates only.** Paydays show on kids' calendars with whose payday, never amounts. (Jen, Dec 18, 2026) → `04-family.md`, `03-money.md`
20. **Kids see totals from what they can see.** Totals like "Bills due this month" on kids' screens add up only kid-visible bills and subscriptions; totals that need an adult balance stay adults-only. (Jen, Dec 18, 2026) → `04-family.md`, `03-money.md`
21. **Kids see screen time, theirs and siblings'.** Kids' usage, with full history, is visible to every kid, not one-way to the adults. (Jen, Dec 18, 2026) → `06-phone-and-waste.md`, `04-family.md`, `01-architecture.md`
22. **No geofences on kids' phones.** Geofences run on the adults' phones only. (Jen, Dec 18, 2026) → `06-phone-and-waste.md`
23. **No login for the 4- and 5-year-olds for now.** Adults and the older kids log for them; they play the guessing game in pass-the-phone mode. (Jen, Dec 18, 2026) → `04-family.md`, `01-architecture.md`
24. **Retailer totals for everyone.** Adults and kids see total spent at the family's regular retailers over a date range they choose ("Past 7 days: Walmart $423.09, Amazon $167.99"). (Jen, Dec 18, 2026) → `03-money.md`, `04-family.md`
25. **Retailer list kept by adults.** Only retailers the adults add are counted, each with a Kids can see switch, on by default. (Jen, Dec 19, 2026) → `03-money.md`
26. **Retailer totals are built with bills and subscriptions** (build step 8). (Jen, Dec 19, 2026) → `07-build-order.md`
27. **Older kids' phones are Android, supervised with Family Link.** The app installs from GitHub once a parent turns on Apps from unknown sources for that phone in Family Link. (Jen, Dec 19, 2026) → `01-architecture.md`
28. **Change history on every money record.** Tables under the kids' money key keep history too, not only adults-only money tables; this replaces the scope of decision 14. (Jen, Dec 19, 2026) → `01-architecture.md`
29. **Adults' screen time is tracked.** All apps on both adults' phones, not only subscription-linked ones; both adults see each other's. (Jen, Dec 19, 2026) → `06-phone-and-waste.md`, `02-data-model.md`, `07-build-order.md`
30. **Adults' screen time is adults only.** Kids see their own and their siblings' screen time, never the adults'. (Jen, Dec 19, 2026) → `01-architecture.md`, `02-data-model.md`, `06-phone-and-waste.md`
31. **No domain; free tier.** The app stays on a free Cloudflare address. No domain is bought, so Gmail forwarding for trial emails is out. (Jen, Dec 19, 2026) → `03-money.md`, `08-open-questions.md`
32. **Trial emails deferred; trials typed in.** Trial end dates are typed in when signing up, with a reminder before the end. Reading trial emails is a deferred module, to revisit later. (Jen, Dec 19, 2026) → `03-money.md`, `07-build-order.md`
33. **One SimpleFIN connection for the family.** Both adults' banks are linked into one connection (about $15 a year), not one per adult. (Jen, Dec 19, 2026) → `03-money.md`, `01-architecture.md`, `02-data-model.md`, `07-build-order.md`
34. **Both adults see every arrival.** Geofence arrivals from either adult's phone are visible to both adults, whether or not they become a quick log. (Jen, Dec 19, 2026) → `06-phone-and-waste.md`
35. **Two reminders per tentative plan.** "Still on?" a few days ahead and the day before; then the plan stays tentative with no more reminders. (Jen, Dec 19, 2026) → `04-family.md`
36. **Family Link enforces screen-time limits; this app only reports.** (Jen, Dec 19, 2026) → `06-phone-and-waste.md`
37. **Dark by default, light theme as a choice.** The dark purple look is the default; a light theme can be chosen in settings. (Jen, Dec 19, 2026) → `docs/design/README.md`
38. **Recovery code.** A recovery code shown once at setup, printed or written down, unlocks every key on a new phone if both adult phones are lost. (Jen, Dec 19, 2026) → `01-architecture.md`, `07-build-order.md`
39. **No import from Lifehack.** The family doesn't use Lifehack; only its code is reused. Current bills, cards and promotions are typed in. (Jen, Dec 19, 2026) → `03-money.md`
40. **Android app built late.** The Android shell and screen-time collection come just before quick logs and place arrivals (build step 10); until then everyone uses the web app in Chrome. (Jen, Dec 19, 2026) → `07-build-order.md`, `01-architecture.md`, `06-phone-and-waste.md`
41. **Design system approved.** Fonts, colors and light in both themes, person colors, glossy icons, spacing, corners and motion as shown on the design system page, at the concept image's full richness. (Jen, Dec 19, 2026) → `docs/design/README.md`
42. **Person 6 is electric silver**, replacing lime, so no two person colors are green. (Jen, Dec 19, 2026) → `docs/design/README.md`
43. **The Worker sees who, not what.** To check writes, the server sees each record's kind, its owners' member numbers, who last changed it and each phone's role (adult or kid); never names or contents. Signed records were not chosen. (Jen, Dec 19, 2026) → `09-keys-and-phones.md`, `10-write-rules-and-history.md`
44. **Either adult adds or removes phones, alone.** The other adult sees a notice. (Jen, Dec 19, 2026) → `09-keys-and-phones.md`
45. **Change history shows who and when.** Each old value on a money record shows who changed it and the date; kids see this on records they can see. (Jen, Dec 19, 2026) → `10-write-rules-and-history.md`
46. **Kids add their own cash entries.** A kid can add and change hand-typed entries on accounts they own; adults can change or archive any of them. (Jen, Dec 19, 2026) → `10-write-rules-and-history.md`
47. **A new recovery code any time.** Either adult can make a new recovery code in Settings; the old one stops working at once. (Jen, Dec 19, 2026) → `09-keys-and-phones.md`
48. **The app's own marks, not real logos.** Services and stores show a glossy tile in a color of the app's choosing with the first letter of the name, not the companies' logos. (Jen, Dec 19, 2026) → `docs/design/README.md`
49. **Household Balance is the adults' checking.** Home's headline number adds up the checking accounts the adults own (joint and each adult's), with no savings, cards or kids' accounts. Adults only. (Jen, Dec 19, 2026) → `03-money.md`
50. **A kid's Home leads with their own card.** In the hero spot, where adults see Household Balance, a kid sees their own card (avatar, name). Their Money tab holds what kids may see: kids' accounts and transactions, bills and subscriptions marked visible, retailer totals. (Jen, Dec 19, 2026) → `04-family.md`
51. **Who's who, and their colors.** Jen (adult) silver, Ray (adult) blue, Lyra (12) teal, Talia (11) pink, Bo (5) orange, Deja (4) yellow. (Jen, Dec 19, 2026) → `docs/design/README.md`, `00-overview.md`
52. **Pay types: hourly, salary, overtime and holiday.** Overtime past 40 hours a week at 1.5×, holiday pay at a set rate. No tips. (Jen, Dec 19, 2026) → `03-money.md`
53. **Non-bank rewards get their own tab.** Bank Promotions has two tabs, Bank Bonuses and Rewards; rewards show a points or cashback balance per card or store. (Jen, Dec 19, 2026) → `03-money.md`
54. **Kids don't see who or what pays a bill.** On a bill or subscription kids can see, the kid view shows neither the account or card that pays it nor the payer. (Jen, Dec 19, 2026) → `03-money.md`, `04-family.md`
55. **No points in Kids' Corner.** No points, rewards or "My Rewards"; Kids' Corner shows the kid's schedule, activities and chores. (Jen, Dec 19, 2026) → `04-family.md`, `08-open-questions.md`
56. **Bible study is a duration.** Logged in minutes, like reading. (Jen, Dec 19, 2026) → `04-family.md`
57. **Starting activities: the concept's five.** Wake-up time, Family board games, Park trips, Reading time, Bible study; the family adds more later. (Jen, Dec 19, 2026) → `04-family.md`
58. **A finished guessing game counts as Family board games.** It logs one board-games entry with the players. (Jen, Dec 19, 2026) → `05-profiles.md`
59. **"Possibly Unused", not "Unused Subscriptions".** The waste view's row counts only phone-only subscriptions with no phone use; subscriptions used on a TV or laptop go to the monthly "Still worth it?" review. (Jen, Dec 19, 2026) → `06-phone-and-waste.md`
60. **"Convenience Runs" replaces "Impulse Shopping".** Quick-logged stops at places the adults pick, counted and totaled per place. (Jen, Dec 19, 2026) → `06-phone-and-waste.md`
61. **An over-limit card where the concept has a tip.** The waste view shows a factual card for each item over a limit (for example "Over limit: Games · Lyra, 12.5 hrs of 10 this week"), no advice. (Jen, Dec 19, 2026) → `06-phone-and-waste.md`
62. **Starting limits: Dining Out $150 a month, Games 10 hours a week per kid.** Nothing else is limited until an adult sets it. (Jen, Dec 19, 2026) → `06-phone-and-waste.md`
63. **Settings keeps "Data & Sync".** The row stays as the concept shows it ("Last Sync: Just now"), an exception to the rule against describing the plumbing. (Jen, Dec 19, 2026) → `docs/design/README.md`
64. **Waste View stays under More.** The concept shows it under the Money tab; it stays on the More tab. (Jen, Dec 19, 2026) → `docs/design/README.md`
65. **Flagged subscriptions go to "Still worth it?".** A subscription someone marked as not used (a kid's flag once an adult says yes) joins the monthly "Still worth it?" review, first in the list, showing who flagged it. (Jen, Dec 19, 2026) → `06-phone-and-waste.md`
66. **Balances include what's pending.** Household Balance and each account row on Accounts show the posted balance plus pending deposits minus pending charges, which is what the banks make available; Money's "Left after bills" follows it. On a card, a pending charge adds to what's owed. (Jen, Dec 19, 2026) → `03-money.md`
67. **Retirement accounts on Accounts, in their own group.** 401(k)s and IRAs show in a Retirement group at the end of the Accounts screen, with a Retirement filter chip; each shows its type and the date of its balance. (Jen, Dec 19, 2026) → `03-money.md`, `02-data-model.md`
68. **Retirement accounts are adults only.** Kids never see them, like any adult account. (Jen, Dec 19, 2026) → `03-money.md`
69. **Retirement counts only toward its own total.** The Retirement group shows its total; Household Balance and Left after bills stay checking only. (Jen, Dec 19, 2026) → `03-money.md`
70. **Accounts filter and group by kind, not by person.** Adults get All, Checking, Savings, Cards, Loans, Retirement and Kids, as chips and as groups in that order, each group highest balance first. The family shares all money and expenses, so there's no filter by person; whose name is on an account stays on its row and in its details. (Jen, Dec 19, 2026) → `03-money.md`, `00-overview.md`
71. **Loan bills link to their loan account and the account that pays them.** A mortgage or car loan bill names both, as Lifehack links cards, so payments against the due bill can be found; a payment found in the paying account shows as "Payment found" until Mark Paid. (Jen, Dec 19, 2026) → `03-money.md`, `02-data-model.md`
72. **A payment on the loan's own account marks the bill paid by itself**, as Lifehack does for cards. (Jen, Dec 19, 2026) → `03-money.md`
73. **Days overdue.** An unpaid bill past its due date shows how many days overdue it is, and still counts in Bills due this month until it's paid. (Jen, Dec 19, 2026) → `03-money.md`
74. **Bills paid in parts, from any account.** A bill keeps its name on each account's bank statement, so parts paid from different accounts are found whatever their amount. Until paid in full it shows "Paid $X of $Y · $Z left", stays due and overdue, and only what's left counts in Bills due; each part goes in History with its account. Mark Paid asks amount, account and date. (Jen, Dec 19, 2026) → `03-money.md`, `02-data-model.md`
75. **Credit card bills work like loan bills.** Each card bill names its card account; a payment on the card, or one found by statement name, marks the bill paid whatever the amount. A payment recorded from a card's or loan's own account shows in History as coming from the account the money left. (Jen, Dec 19, 2026) → `03-money.md`, `02-data-model.md`
