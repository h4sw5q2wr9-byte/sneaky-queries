# Writing Sneaky Queries questions

A question set is **one normal question** (most players) and **one impostor question** (the 1–3 impostors, who all get the same one). Nobody knows which one they got. The fun only works if the impostor's answer *could* have been an answer to the normal question.

## The golden rules

1. **Same answer type.** Both questions are answered with a word/short phrase, a number, or a player in the room.
2. **Overlapping answers.** The most common answers to both questions should overlap. Test it: say three likely answers to each. If none are shared, it's too easy.
3. **Not identical.** If every answer fits both questions equally, deduction is impossible. There must be *some* answers that only make sense for one of them.
4. **Short answers.** Ask for a thing, a place, a name, a number. Avoid questions that need a sentence ("How do you…?", "Why…?").
5. **No yes/no questions.** "Do you…?" / "Ben je…?" gives everyone the same two answers.
6. **Everyone can answer.** No questions only some people can answer (pets, siblings, a car), unless the answer can be "none / 0".
7. **Don't assume everyone does a certain activity.** Not everyone dances, sings along, drinks, drives, games or has a partner. "Van welk liedje ga je dansen?" leaves out people who don't dance, and their answer gives them away for the wrong reason. Ask about things everyone has an opinion on ("Welk liedje kent iedereen?"), or phrase it so not doing it is a normal answer.
8. **Everyone has an answer right away.** No situational questions that many players can't answer on the spot ("Wat eet je als je ziek bent?", "Wat doe je na een concert?"). If someone has to think "that never happens to me", the question is out.
9. **No questions that single someone out** in a hurtful way, especially player questions. Teasing, yes; humiliating, no.

## Answer types

| Type | Players answer with | Good for | Example |
|---|---|---|---|
| `word` | a short word or phrase (max ~40 characters) | things, places, songs, food | *Welke app open je 's ochtends als eerste?* → *Welke app zou je als allerlaatste verwijderen?* |
| `number` | a number | counts, scales, ages, years, minutes, euros | *Op een schaal van 1 tot 10, hoe goed kun je koken?* → *…zingen?* |
| `player` | one person in the room | group stories, teasing | *Wie hier komt het vaakst te laat?* → *Wie hier valt als eerste in slaap op een feestje?* |

- **Number questions** need a clear numeric answer: *Hoeveel…*, *Hoe vaak…*, *Hoe oud…*, *Hoe lang…*, *In welk jaar…*, *Op een schaal van 1 tot 10…*, *Op welke leeftijd…* (and the English equivalents). Keep both questions in a similar range: "minutes in the shower" (5–15) vs "hours on your phone" (2–6) is too easy.
- **Player questions** must ask about someone in the group (*Wie…*, *Who…*). They are only used with **4 or more players**.

## Difficulty

| Level | Meaning |
|---|---|
| `easy` | The answer ranges overlap a bit; an alert group will usually catch the impostor. |
| `medium` | Typical answers overlap; the impostor can bluff their way out. |
| `hard` | Nearly the same answer space; only small details give the impostor away. |

## Packs

- `clean`: fine for anyone, any party.
- `spicy`: 18+: dating, exes, drinking, mild cheek. Only used when the host switches the Spicy pack on. Still no harassment, nothing explicit.

## File format

One row per set, tab-, comma- or semicolon-separated, with this header (any column order):

```
id	category	answer_type	normal_en	impostor_en	normal_nl	impostor_nl	difficulty	pack
```

- `id`: unique and permanent, lowercase letters/digits/`-`/`_`, 2–32 characters (e.g. `ch026`). Never reuse an id, even for a deleted question.
- `category`: one of the ids in `content/categories.json`.
- Dutch (`normal_nl`, `impostor_nl`) is required. English is optional but must be both-or-neither.
- Max 120 characters per question. End with a question mark.
- Optional extra column `notes` for anything the reviewer should know.

A blank template is in `content/template.tsv`.

## What happens to your file

1. `node scripts/import-questions.mjs content/inbox/<file>` checks every row. Rows with errors are **rejected** with the reason; rows with doubts are **staged with a warning** (e.g. a near-duplicate of an existing question).
2. The review report lands in `content/staging/<file>.review.md`.
3. **Nothing is in the game until the owner approves it.** Approved sets are moved by `node scripts/approve-questions.mjs <batch> <ids…>`.
