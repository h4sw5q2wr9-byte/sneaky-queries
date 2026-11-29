// Move approved question sets from staging into content/approved/questions.json.
// Only run this after the owner has approved the ids.
//   node scripts/approve-questions.mjs <batch> <id> [id...]
//   node scripts/approve-questions.mjs <batch> --all
//   add --dry-run to preview
import { existsSync, readFileSync, writeFileSync } from "node:fs";

const args = process.argv.slice(2);
const dryRun = args.includes("--dry-run");
const [batch, ...rest] = args.filter((a) => a !== "--dry-run");
if (!batch || !rest.length) {
  console.error(
    "Usage: node scripts/approve-questions.mjs <batch> (<id>... | --all) [--dry-run]",
  );
  process.exit(2);
}
const stagingPath = `content/staging/${batch}.json`;
if (!existsSync(stagingPath)) {
  console.error(`No staged batch at ${stagingPath}. Import it first.`);
  process.exit(1);
}
const staging = JSON.parse(readFileSync(stagingPath, "utf8"));
const approvedPath = "content/approved/questions.json";
const approved = existsSync(approvedPath)
  ? JSON.parse(readFileSync(approvedPath, "utf8"))
  : { questions: [] };
const wanted = rest.includes("--all")
  ? staging.questions.map((q) => q.id)
  : rest;
const missing = wanted.filter(
  (id) => !staging.questions.some((q) => q.id === id),
);
if (missing.length) {
  console.error(`Not staged in ${batch}: ${missing.join(", ")}`);
  process.exit(1);
}
const already = new Set(approved.questions.map((q) => q.id));
const clash = wanted.filter((id) => already.has(id));
if (clash.length) {
  console.error(`Already approved (ids are permanent): ${clash.join(", ")}`);
  process.exit(1);
}
const moving = staging.questions
  .filter((q) => wanted.includes(q.id))
  // Warnings and notes are review aids, not game content.
  .map((q) => {
    const game = { ...q, batch };
    delete game.warnings;
    delete game.notes;
    return game;
  });
for (const q of staging.questions.filter((q) => wanted.includes(q.id)))
  for (const w of q.warnings.filter((w) => !w.startsWith("Dutch only")))
    console.log(`  ⚠️ ${q.id}: ${w}`);
console.log(
  `${dryRun ? "Would approve" : "Approving"} ${moving.length}: ${wanted.join(", ")}`,
);
if (dryRun) process.exit(0);
approved.questions = [...approved.questions, ...moving].sort((a, b) =>
  a.id.localeCompare(b.id),
);
staging.questions = staging.questions.filter((q) => !wanted.includes(q.id));
writeFileSync(approvedPath, JSON.stringify(approved, null, 2) + "\n");
writeFileSync(stagingPath, JSON.stringify(staging, null, 2) + "\n");
console.log(
  `Approved total: ${approved.questions.length}. Still staged in ${batch}: ${staging.questions.length}.`,
);
