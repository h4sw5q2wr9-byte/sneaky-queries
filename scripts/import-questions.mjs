// Import a question batch (CSV/TSV, Charlie's column format) into staging.
//   node scripts/import-questions.mjs content/inbox/charlie-batch-01.tsv
// Valid rows go to content/staging/<batch>.json; every row, including rejected
// ones, is listed in content/staging/<batch>.review.md. Nothing reaches the
// game until scripts/approve-questions.mjs is run for approved ids.
import { existsSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import { basename, extname, join } from "node:path";
import {
  parseDelimited,
  reviewReport,
  validateRows,
} from "./lib/question-import.mjs";

const file = process.argv[2];
if (!file) {
  console.error("Usage: node scripts/import-questions.mjs <file.csv|file.tsv>");
  process.exit(2);
}
const batch = basename(file, extname(file));
const categories = JSON.parse(readFileSync("content/categories.json", "utf8"));
const approvedPath = "content/approved/questions.json";
const approved = existsSync(approvedPath)
  ? JSON.parse(readFileSync(approvedPath, "utf8")).questions
  : [];
// Ids the owner turned down are permanent too and may not be reused.
const rejectedPath = "content/rejected.json";
const rejectedIds = existsSync(rejectedPath)
  ? JSON.parse(readFileSync(rejectedPath, "utf8")).questions.map((q) => q.id)
  : [];
const otherStaged = readdirSync("content/staging")
  .filter((f) => f.endsWith(".json") && f !== `${batch}.json`)
  .flatMap(
    (f) =>
      JSON.parse(readFileSync(join("content/staging", f), "utf8")).questions,
  );

const { rows } = parseDelimited(readFileSync(file, "utf8"));
const result = validateRows(rows, {
  categories: categories.map((c) => c.id),
  approvedIds: new Set([...approved.map((q) => q.id), ...rejectedIds]),
  otherStagedIds: new Set(otherStaged.map((q) => q.id)),
  existing: [...approved, ...otherStaged],
});
const names = Object.fromEntries(
  categories.map((c) => [c.id, `${c.emoji} ${c.nl}`]),
);
writeFileSync(
  `content/staging/${batch}.review.md`,
  reviewReport(batch, result, names) + "\n",
);
if (!result.headerErrors.length)
  writeFileSync(
    `content/staging/${batch}.json`,
    JSON.stringify(
      {
        batch,
        source: file,
        questions: result.accepted.map((q) => {
          const staged = { ...q };
          delete staged.line;
          return staged;
        }),
      },
      null,
      2,
    ) + "\n",
  );
console.log(
  result.headerErrors.length
    ? `File rejected: ${result.headerErrors.join(" ")}`
    : `${batch}: ${result.accepted.length} staged, ${result.rejected.length} rejected.`,
);
for (const r of result.rejected)
  console.log(`  ✗ ${r.id || "(no id)"} line ${r.line}: ${r.errors.join(" ")}`);
console.log(`Review: content/staging/${batch}.review.md`);
process.exit(result.headerErrors.length ? 1 : 0);
