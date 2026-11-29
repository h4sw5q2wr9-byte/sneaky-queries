# Question content

```
content/
  categories.json        allowed category ids with Dutch/English names
  questions-guide.md     how to write a good set (read this first)
  template.tsv           empty file with the right columns
  inbox/                 raw batches exactly as delivered (CSV/TSV)
  staging/               validated, NOT in the game: <batch>.json + <batch>.review.md
  approved/questions.json  owner-approved sets; the game reads only this (from M1)
  M0-REPORT.md           audit of the 1.0 questions and the first batch review
```

```sh
node scripts/import-questions.mjs content/inbox/<batch>.tsv   # validate → staging + review report
node scripts/approve-questions.mjs <batch> <id> [id...]       # only after owner approval
node scripts/approve-questions.mjs <batch> --all --dry-run    # preview
```

The 1.0 question file `src/data/questions.ts` stays in use by the current game until M1 switches the game to `approved/questions.json`.
