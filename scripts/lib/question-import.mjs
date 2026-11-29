// Pure helpers for importing question sets from CSV/TSV. No file access here,
// so everything is unit-testable (tests/content-import.test.ts).

export const TYPES = ["word", "number", "player"];
export const DIFFICULTIES = ["easy", "medium", "hard"];
export const PACKS = ["clean", "spicy"];
export const REQUIRED_COLUMNS = [
  "id",
  "category",
  "answer_type",
  "normal_nl",
  "impostor_nl",
  "difficulty",
  "pack",
];
export const OPTIONAL_COLUMNS = ["normal_en", "impostor_en", "notes"];
export const MAX_LENGTH = 120;
export const NEAR_DUPLICATE = 0.5;

/** Split delimited text into rows of fields. Handles quotes, "" escapes,
 * CRLF, a UTF-8 BOM, and newlines inside quoted fields. The delimiter is
 * detected from the header line: tab, then semicolon, then comma. */
export function parseDelimited(text) {
  const source = text.replace(/^\uFEFF/, "");
  const header = source.split(/\r?\n/, 1)[0] ?? "";
  const delimiter = header.includes("\t")
    ? "\t"
    : header.includes(";")
      ? ";"
      : ",";
  const rows = [];
  let row = [];
  let field = "";
  let quoted = false;
  let line = 1;
  let rowLine = 1;
  for (let i = 0; i < source.length; i++) {
    const c = source[i];
    if (quoted) {
      if (c === '"' && source[i + 1] === '"') {
        field += '"';
        i++;
      } else if (c === '"') quoted = false;
      else {
        if (c === "\n") line++;
        field += c;
      }
    } else if (c === '"' && field === "") quoted = true;
    else if (c === delimiter) {
      row.push(field);
      field = "";
    } else if (c === "\n" || c === "\r") {
      if (c === "\r" && source[i + 1] === "\n") i++;
      row.push(field);
      rows.push({ line: rowLine, fields: row });
      row = [];
      field = "";
      line++;
      rowLine = line;
    } else field += c;
  }
  if (field !== "" || row.length) {
    row.push(field);
    rows.push({ line: rowLine, fields: row });
  }
  return {
    delimiter,
    rows: rows.filter((r) => r.fields.some((f) => f.trim() !== "")),
  };
}

const clean = (value) => (value ?? "").replace(/\s+/g, " ").trim();

// A number question needs a clear numeric answer. These cues cover counts,
// scales, years, ages, durations and frequencies in both languages.
const NUMERIC_CUES = [
  /\bhoeveel(ste)?\b/i,
  /\bhoe vaak\b/i,
  /\bhoe oud\b/i,
  /\bhoe lang\b/i,
  /\bhoe ver\b/i,
  /\bhoe laat\b/i,
  /\b(in )?welk jaar\b/i,
  /\bschaal van\b/i,
  /\bop welke leeftijd\b/i,
  /\bwelk cijfer\b/i,
  /\bhow (many|much|often|old|long|far)\b/i,
  /\b(in )?(what|which) year\b/i,
  /\bscale of\b/i,
  /\bat what age\b/i,
  /\bwhat time\b/i,
  /\bhow many times\b/i,
];
// A player question asks the group to pick one of the people present.
const PLAYER_CUES = [
  /\bwie\b/i,
  /\bwelke speler\b/i,
  /\bwho\b/i,
  /\bwhich (of you|of us|player|person here)\b/i,
];
// Yes/no openers make answers useless for deduction.
const YES_NO = [
  /^(ben|heb|wil|kun|zou|ga|doe|vind|mag|moet)\s+(je|jij)\b/i,
  /^(do|does|did|are|is|have|has|would|could|can|will)\s+(you|anyone|someone)\b/i,
];

export const hasNumericCue = (text) => NUMERIC_CUES.some((r) => r.test(text));
export const hasPlayerCue = (text) => PLAYER_CUES.some((r) => r.test(text));

const STOP = new Set(
  (
    "de het een en van in op te je jij jou jouw je is wat welk welke wie hoe " +
    "waar zou zijn met voor aan als om bij er dat die dan of the a an and of " +
    "to in on you your is what which who how where would be with for at as " +
    "it do does that this most best"
  ).split(" "),
);
export function tokens(text) {
  return new Set(
    text
      .toLowerCase()
      .normalize("NFD")
      .replace(/[̀-ͯ]/g, "")
      .replace(/[^a-z0-9 ]+/g, " ")
      .split(" ")
      .filter((t) => t.length > 1 && !STOP.has(t)),
  );
}
export function similarity(a, b) {
  const x = tokens(a);
  const y = tokens(b);
  if (!x.size || !y.size) return 0;
  let shared = 0;
  for (const t of x) if (y.has(t)) shared++;
  return shared / (x.size + y.size - shared);
}

/**
 * Validate parsed rows.
 * @param rows parseDelimited().rows (first row is the header)
 * @param context { categories: string[], approvedIds: Set, otherStagedIds: Set,
 *                  existing: {id, nl: {normal}}[] } for duplicate checks
 * @returns { headerErrors, accepted, rejected }
 */
export function validateRows(rows, context) {
  const [head, ...body] = rows;
  const headerErrors = [];
  if (!head)
    return { headerErrors: ["The file is empty."], accepted: [], rejected: [] };
  const columns = head.fields.map((f) => clean(f).toLowerCase());
  for (const name of REQUIRED_COLUMNS)
    if (!columns.includes(name)) headerErrors.push(`Missing column "${name}".`);
  const unknown = columns.filter(
    (c) => c && !REQUIRED_COLUMNS.includes(c) && !OPTIONAL_COLUMNS.includes(c),
  );
  if (unknown.length)
    headerErrors.push(`Unknown column(s): ${unknown.join(", ")}.`);
  if (headerErrors.length) return { headerErrors, accepted: [], rejected: [] };

  const accepted = [];
  const rejected = [];
  const seen = new Set();
  for (const { line, fields } of body) {
    const get = (name) => clean(fields[columns.indexOf(name)]);
    const errors = [];
    const warnings = [];
    const id = get("id");
    const category = get("category");
    const type = get("answer_type").toLowerCase();
    const difficulty = get("difficulty").toLowerCase();
    const pack = get("pack").toLowerCase();
    const nl = { normal: get("normal_nl"), impostor: get("impostor_nl") };
    const en = { normal: get("normal_en"), impostor: get("impostor_en") };

    if (
      fields.length > columns.length &&
      fields.slice(columns.length).some((f) => f.trim())
    )
      errors.push(
        "More fields than columns (check for an unquoted separator).",
      );
    if (!id) errors.push("Missing id.");
    else if (!/^[a-z0-9][a-z0-9_-]{1,31}$/.test(id))
      errors.push(`id "${id}" must be 2–32 lowercase letters, digits, - or _.`);
    else if (seen.has(id)) errors.push(`Duplicate id "${id}" in this file.`);
    else if (context.approvedIds.has(id))
      errors.push(
        `id "${id}" is already approved; ids are permanent, use a new one.`,
      );
    else if (context.otherStagedIds.has(id))
      errors.push(`id "${id}" is already staged from another batch.`);
    if (id) seen.add(id);

    if (!context.categories.includes(category))
      errors.push(`Unknown category "${category}".`);
    if (!TYPES.includes(type))
      errors.push(`answer_type "${type}" must be ${TYPES.join(" / ")}.`);
    if (!DIFFICULTIES.includes(difficulty))
      errors.push(
        `difficulty "${difficulty}" must be ${DIFFICULTIES.join(" / ")}.`,
      );
    if (!PACKS.includes(pack))
      errors.push(`pack "${pack}" must be ${PACKS.join(" / ")}.`);

    if (!nl.normal || !nl.impostor)
      errors.push("Dutch normal and impostor questions are both required.");
    const hasEn = !!(en.normal || en.impostor);
    if (hasEn && (!en.normal || !en.impostor))
      errors.push("English must have both questions, or neither.");

    const languages = [["NL", nl], ...(hasEn ? [["EN", en]] : [])];
    for (const [lang, q] of languages) {
      for (const [role, text] of Object.entries(q)) {
        if (text.length > MAX_LENGTH)
          errors.push(
            `${lang} ${role} is ${text.length} characters (max ${MAX_LENGTH}).`,
          );
        if (text && !/[?…]$/.test(text))
          warnings.push(`${lang} ${role} doesn't end with a question mark.`);
        if (text && type === "word" && YES_NO.some((r) => r.test(text)))
          warnings.push(`${lang} ${role} looks like a yes/no question.`);
      }
      if (
        q.normal &&
        q.impostor &&
        q.normal.toLowerCase() === q.impostor.toLowerCase()
      )
        errors.push(`${lang} normal and impostor are identical.`);
      if (type === "number")
        for (const [role, text] of Object.entries(q))
          if (text && !hasNumericCue(text))
            errors.push(
              `${lang} ${role} has no clear numeric answer for a number question.`,
            );
      if (type === "player")
        for (const [role, text] of Object.entries(q))
          if (text && !hasPlayerCue(text))
            errors.push(
              `${lang} ${role} doesn't ask about a person in the group.`,
            );
      if (type === "word")
        for (const [role, text] of Object.entries(q))
          if (text && hasNumericCue(text))
            warnings.push(
              `${lang} ${role} asks for a number; should this be a number question?`,
            );
    }
    if (!hasEn) warnings.push("Dutch only: English still to be written.");

    const question = {
      id,
      category,
      type,
      pack,
      difficulty,
      nl,
      ...(hasEn ? { en } : {}),
      ...(get("notes") ? { notes: get("notes") } : {}),
    };
    if (errors.length) {
      rejected.push({ line, id, errors, warnings });
      continue;
    }
    for (const other of [...context.existing, ...accepted]) {
      const score = similarity(nl.normal, other.nl.normal);
      if (score >= NEAR_DUPLICATE)
        warnings.push(
          `Similar to ${other.id} (${Math.round(score * 100)}%): "${other.nl.normal}"`,
        );
    }
    accepted.push({ ...question, warnings, line });
  }
  return { headerErrors, accepted, rejected };
}

/** Markdown review report for one batch. */
export function reviewReport(batch, result, categoryNames) {
  const { accepted, rejected, headerErrors } = result;
  const out = [`# Review: ${batch}`, ""];
  if (headerErrors.length) {
    out.push("## File problems", "", ...headerErrors.map((e) => `- ${e}`), "");
    return out.join("\n");
  }
  const warned = accepted.filter((q) =>
    q.warnings.some((w) => !w.startsWith("Dutch only")),
  );
  const count = (key, value) => accepted.filter((q) => q[key] === value).length;
  out.push(
    `**${accepted.length} staged**, **${rejected.length} rejected**, ${warned.length} staged with warnings.`,
    "",
    `Types: ${TYPES.map((t) => `${t} ${count("type", t)}`).join(" · ")}. ` +
      `Difficulty: ${DIFFICULTIES.map((d) => `${d} ${count("difficulty", d)}`).join(" · ")}. ` +
      `Packs: ${PACKS.map((p) => `${p} ${count("pack", p)}`).join(" · ")}. ` +
      `With English: ${accepted.filter((q) => q.en).length}.`,
    "",
    "Nothing here is in the game until it is approved.",
    "",
  );
  if (rejected.length) {
    out.push("## Rejected (fix and re-import)", "");
    for (const r of rejected)
      out.push(
        `- **${r.id || "(no id)"}** (line ${r.line}): ${r.errors.join(" ")}`,
      );
    out.push("");
  }
  const byCategory = new Map();
  for (const q of accepted)
    byCategory.set(q.category, [...(byCategory.get(q.category) || []), q]);
  out.push("## Staged", "");
  for (const [category, list] of byCategory) {
    out.push(`### ${categoryNames[category] || category}`, "");
    for (const q of list) {
      out.push(
        `- **${q.id}** · ${q.type} · ${q.difficulty} · ${q.pack}`,
        `  - NL: ${q.nl.normal} → *${q.nl.impostor}*`,
      );
      if (q.en) out.push(`  - EN: ${q.en.normal} → *${q.en.impostor}*`);
      if (q.notes) out.push(`  - Note: ${q.notes}`);
      for (const w of q.warnings.filter((w) => !w.startsWith("Dutch only")))
        out.push(`  - ⚠️ ${w}`);
    }
    out.push("");
  }
  return out.join("\n");
}
