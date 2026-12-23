# Profiles

A profile page for every member, adults and kids alike, holding likes, dislikes, sizes and wishlist. It is filled in a little at a time through short quiz prompts. Profiles are for looking each other up (buying a gift, planning a dinner) and for a family guessing game. All profile tables are under the family key. Profiles, answers and gift notes belong to people, the same list that holds extended family and friends (Jen, Dec 19).

Settled by Jen: profiles for every member, adults included; quiz prompts a little at a time; gift lookup; a family guessing game; gift notes as an honor system; suggested answers that the person confirms (decisions 10–13). The rest of this file is the **Recommendation** for the prototype, to be checked there.

## Profile page

- In the person's color, with their avatar.
- Answers grouped by topic: food, fun and games, gifts and wishlist, sizes, school, faith, and "right now" (current favorite show, song, obsession).
- Each topic folds into its heading with its count of answers and its icon; a tap opens it in place, and several can be open at once. The person's card, the buttons and suggested answers sit above the topics (Jen, Dec 19).
- **Answers keep their dates.** Each answer is its own record, like a chore completion; one changed the day it was given is corrected in place. The page shows the latest; older answers stay as a time capsule ("Age 8: favorite color purple").
- The 4- and 5-year-olds have answers entered for them; each answer records who entered it. Their pages show adults the suggested answers to settle and, once none wait, a quiz card with questions for their age (decision 175).
- One suggested answer shows at a time, with how many wait.

## Quiz prompts

- A one-question card on Home and in Kids' Corner, with Answer, Skip and Not now, plus a "3 more?" button. Never a reminder or a nag.
- Question forms: this-or-that, pick from a list, 1–5 scale, short text. A list is a drop-down, so the card is the same height however many choices it has.
- A starter set of 100 questions, tagged by topic and for all ages or 11 and up (`public/js/shared/questions.js`). The family's own are asked first.
- **Questions**, at the top right of Profiles, is where everyone adds questions; kids change the ones they added, adults change or remove any (decision 174).
- A skipped question comes back after 30 days, an answered one after a year. Not now puts the card away for the day on that phone.

## Gift lookup

"Shopping for [name]?" gathers likes, wishlist, sizes, "right now" answers and "already has" into one view.

- **Folded to fit** (Jen, Dec 19): the wishlist stays open; Likes, Sizes, Right Now and Already Has each fold into their heading with their count and icon, as on profile pages, opening in place on tap; Gift Notes stays open.
- **Gift notes** are ideas someone writes about another person ("Emma would love the art kit"), with a status of idea, bought or given.
- A gift note is hidden on screen from the person it's about. This is an honor system, not encryption: the notes sit under the family key like the rest of the profile (Jen, Dec 18).

## Family guessing game

A "how well do you know each other" game, in the spirit of the Newlywed Game.

- Up to 8 questions, only this-or-that and list questions the subject has already answered; with several subjects, they take turns.
- Multiple choice: "What would Jamie pick: beach or mountains?" Wrong choices for list questions come from other members' answers, so they sound plausible, then from the list.
- **Everyone plays on their own phone**, quiz-show style: each question shows on every player's phone at once, everyone answers on their own, then the answer is revealed (Jen, Dec 19).
- **Starting one**: the starter picks the round, the players and a teammate for each younger kid. Each picked person has a card with Join and Decline on Home, Family and Profiles; the starter sees who is in and taps Start with at least two teams in (decision 179). Only who had joined by then plays.
- The 4- and 5-year-olds, who have no login (decision 23), each team up with an adult or older kid: one answer and one score per team (Jen, Dec 19).
- **Each question**: the person it's about doesn't guess, but a younger kid's teammate still does (decision 181). A first answer stands. It reveals itself once every team has answered, or when the starter taps Reveal; the starter taps Next, then Finish (decision 180).
- The starter or an adult can end a game early; it leaves no scores. One nobody has touched for an hour is over.
- An invitation reaches a phone with the app open on Home, Family or Profiles within about 15 seconds; a move in the game, within about 2. While Home shows a game, its quiz card makes room.
- Rounds: one person ("Know Mom"), the kids, the adults, or everyone.
- **Past Games**, folded on the game's page, lists finished games with their winners, everyone tied at the top included; a tap shows all scores (decision 182). Adults can archive or delete one.
- A finished game logs one "Family board games" entry with the players, and the game points at that entry (Jen, Dec 19).
- Extended family and friends can be round subjects and join through their questionnaire link (`11-extended-family.md`, Jen, Dec 19).

## Write rules

- Each person answers and edits their own profile. Adults can answer for the 4- and 5-year-olds.
- Others can suggest an answer for someone ("I think Emma's favorite is…"). It shows on the profile only once that person confirms or corrects it (Jen, Dec 18). Their buttons are **Correct** and **Not quite**, which asks for the correct answer (Jen, Dec 22). Suggested answers sit in the same suggestions list as bill and dinner suggestions (Jen, Dec 19).
- Anyone can write a gift note about anyone else.

## Ties to other features

- A meal's form starts with Who likes it picked for anyone whose Favorite dinner is that meal's name, capitals aside; saving keeps it (decision 176).
- Finished games count as Family board games, toward activities and the "time well spent" side of the waste view.
