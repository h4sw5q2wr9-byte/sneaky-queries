# M0 report: question audit and first batch

## 1. Audit of the 1.0 question library (100 sets)

The 1.0 sets each had an original question and three variants: **I1 opposite**, **I2 balanced/shifted**, **I3 totally different**. Under the 3.0 rules, every set gets **one** impostor question with the same answer type and overlapping answers, and that question is shared by all impostors.

**Verdict:** 60 sets reworked (in `inbox/audit-existing.tsv`, staged as `audit-existing`) and 40 dropped.

### Common problems found

- **I3 "totally different" exposed the impostor in almost every set.** Example: "a good excuse to leave a group chat" vs "something you forget to charge". It's used nowhere in the rework.
- **I1 "opposite" mostly produced obvious joke answers.** Example: best vs worst pizza topping. It survives only where the answer space is identical and only the feeling differs. Example: favourite vs most useless school subject (au026).
- **I2 "balanced" was the best source** and is the basis of most reworks, usually rewritten so typical answers overlap more.
- **Sentence-answer questions** ("What's a good first message…", "How do you break an awkward silence…") don't work with short answers and were dropped.
- **School-only and childish framing** (school bag, principal, homework, school trip) was dropped or rewritten for teens and adults.
- **Five 1.0 number sets overlapped Charlie's batch** (sleep, shower, tabs, notifications, gift budget). Charlie's versions are better, so the 1.0 ones were dropped.

### Reworked (60)

Each staged row has a `Reworked from <old id>` note. The import flagged one near-duplicate: au042 (always in your bag) vs au012 (always on your sandwich). It's a false positive, since the two only share the words "zit er altijd". The mix is 54 word, 6 number and 0 player sets. 1.0 had no player-type questions and none of the old sets converted naturally, so player sets come from Charlie. All 60 are `clean`, and all have Dutch and English.

Sets to look at first, because they're the strongest reworks:

| id | Why |
|---|---|
| au006 | Best pizza topping → secretly loved topping |
| au026 | Favourite → most useless school subject |
| au032 | Rewatch film → sick-day film |
| au047 | Time-machine year → birth year you'd have liked (number) |
| au050 | Alarms → snooze presses (number) |
| au053 | Days without phone → days without showering (number) |
| au060 | Purple's smell → new perfume |

### Dropped (40) and why

| 1.0 id(s) | Reason |
|---|---|
| social-001, social-005, social-010, party-006, party-010, love-006, love-009 | Answers need a sentence (excuses, messages, "how would you…"). |
| social-006, social-008, person-004, person-006, person-007, person-008, person-009 | Too abstract; answers are vague and don't overlap. |
| food-007, party-004, party-005, party-007, culture-007, culture-010, weird-005, weird-006, weird-008, weird-010 | Weak or one-joke questions; no believable impostor variant. |
| love-007, love-010 | Awkward for mixed groups; little to compare. |
| opinions-007 | Duplicates au004's rainy-day impostor. |
| opinions-009, whatif-009 | Covered better by Charlie (ch016 apps, ch020 chores). |
| opinions-010, whatif-006, whatif-010 | School-only framing. |
| party-001 | Near-duplicate of au003 (what to bring). |
| whatif-003 | Duplicates Charlie's desert-island set (ch014). |
| whatif-004 | Talking-cat answers are sentences. |
| numbers-004, numbers-007, numbers-008, numbers-009, numbers-010 | Duplicated by Charlie's better number sets (ch006, ch007, ch001, ch006, ch003). |

The 1.0 file `src/data/questions.ts` is untouched; the live game keeps using it until M1.

## 2. Charlie's batch 01 (first real import)

`charlie-batch-01`: **25 staged, 0 rejected, 0 warnings**. The mix is 9 word, 10 number and 6 player sets; 20 clean and 5 spicy. All 25 have English.

The validator found no problems. These are my editorial notes, for you and Charlie to decide on:

- **ch020** (chore you put off → chore you hate): the two questions are almost the same, so it may be impossible to deduce. Raise it to `hard`, or make the impostor more distinct, e.g. "Which chore do you secretly enjoy?".
- **ch005** (Sinterklaas age): great in Dutch. In English, "stopped believing in Sinterklaas" only works for Dutch players; consider "Santa" in the English text.
- **ch002** (apps vs contacts): contacts usually run much higher (hundreds) than apps (dozens), so `easy` is right.
- **ch006** (notifications vs phone tabs): both can be 0 or 500+, so it's a coin flip; `hard` is right. Keep an eye on it in playtesting.
- **ch024** (drinks before dancing → before texting your ex): funny. Spicy is the right pack because it involves alcohol.
- **ch018** (song everyone here knows → song for your own party): strong for groups of friends.
- **ch013** (who gets your unlocked phone → who do you call at 3 AM): excellent. Trust questions make the best discussions.

## 3. Proposed M1 starter pool (20 sets)

A balanced pool for the first Pass & Play playtest: 6 number, 5 player, 7 word and 2 spicy sets. **Not approved yet.** Approve, change or replace any of these.

| Type | ids |
|---|---|
| number | ch004, ch005, ch007, au047, au050, au053 |
| player (4+ players) | ch009, ch010, ch011, ch012, ch013 |
| word | ch015, ch016, ch019, au006, au016, au017, au032 |
| spicy (only with the Spicy pack on) | ch021 (player), ch023 (word) |

Once you approve, I run:

```
node scripts/approve-questions.mjs charlie-batch-01 ch004 ch005 ch007 ch009 ch010 ch011 ch012 ch013 ch015 ch016 ch019 ch021 ch023
node scripts/approve-questions.mjs audit-existing au006 au016 au017 au032 au047 au050 au053
```

Note: with 3 players the player sets drop out of the pool (including ch021), which leaves 14 sets: 13 clean plus ch023 when Spicy is on.

## 4. Owner decisions (approved)

- **ch020**: impostor question changed to "Which chore do you secretly enjoy?" / "Welk klusje vind je stiekem leuk?" (still `medium`). Edited in `inbox/charlie-batch-01.tsv`.
- **ch005**: English changed to "How old were you when you stopped believing in Santa?". Dutch unchanged.
- The **20-set starter pool** in section 3 was approved as listed and moved to `approved/questions.json`.
- **au006** (pizza): the "secretly love" impostor question was too close to the normal one, so the impostor could never be caught. It is changed to "Which pizza topping would you never order?" / "Welke pizzatopping zou je nooit bestellen?" and is now `medium` (was `hard`). The pool table in section 1 still describes the original rework.
- **au032** (film): replaced by the owner. Normal: "Welke film kun je eindeloos opnieuw kijken?" / "Which movie could you rewatch endlessly?". Impostor: "Welke film zou je iedereen aanraden?" / "Which movie would you recommend to everyone?". Word, medium, clean.
- **ch019** (live): impostor question changed to "Welke snack bestel je als iemand anders betaalt?" / "Which snack do you order when someone else is paying?" (hard), so it no longer assumes everyone goes out.
- **ch014** (staged): impostor question changed to "Wat is jouw ultieme troosteten?" / "What's your ultimate comfort food?" (medium).

## 5. Charlie's batch 02 (staged, not approved)

`charlie-batch-02`: **25 staged, 0 rejected**. The mix is 12 word, 7 number and 6 player sets; 21 clean and 4 spicy; all with English. The new categories `what_if` and `opinions` validate.

### Issues to decide on before approving

| Set | Issue | Suggestion |
|---|---|---|
| **ch028** | Its normal question is the same as **au053**, which is live ("Hoeveel dagen kun je zonder je telefoon?"). | Drop ch028, or swap it in for au053. |
| **ch038** | Its impostor ("…superkracht… om stiekem mensen te pranken") is almost the same as staged **au039**'s impostor. | Approve only one of the two. |
| **ch042** | Its normal question ("Zonder welke uitvinding kun je niet leven?") is word for word staged **au025**'s impostor. | Approve only one of the two. |
| **ch037** | Its impostor ("Wat eet je het liefst om middernacht?") overlaps staged **au007** (midnight snack). | Minor. Fine if au007 stays unapproved. |
| **ch036** | The Dutch grammar is off: "…dat **ze** ongelijk hebben" after "Wie…". | "Wie hier geeft nooit toe dat die ongelijk heeft?" |
| **ch040** | Cutest animal vs. animal to cuddle: the answers are practically the same, so it may be impossible to deduce. | Keep `hard`, or make the impostor further away ("Welk dier zou je als huisdier willen?"). |

The tool's other warnings are false alarms. ch029 vs ch004 only share "op een schaal van 1 tot 10". ch033 vs au055 only share "de beste leraar", and one is a player question while the other is about animals.

New-rule check (everyone has an answer right away): no clear problems. ch027 (concert ticket for your favourite artist) is borderline but answerable.

### Owner decisions on batch 02 (approved)

- **ch028** dropped: duplicate of au053. Recorded in `content/rejected.json` so the id is never reused.
- **ch038**, **ch042** and **ch037** kept. **au039**, **au025** and **au007** skipped and moved out of staging.
- **ch036**: Dutch impostor fixed to "Wie hier geeft nooit toe dat die ongelijk heeft?".
- **ch040**: kept as is, `hard`. The pet question wasn't used because ch015 already has it.
- The other 24 batch 02 sets are approved, bringing the approved pool to **44 sets**.
