import { readdirSync, readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import {
  hasNumericCue,
  hasPlayerCue,
  parseDelimited,
  reviewReport,
  similarity,
  validateRows,
} from "../scripts/lib/question-import.mjs";

const categories = JSON.parse(
  readFileSync("content/categories.json", "utf8"),
) as {
  id: string;
}[];
const HEADER =
  "id\tcategory\tanswer_type\tnormal_en\timpostor_en\tnormal_nl\timpostor_nl\tdifficulty\tpack";
const context = (extra = {}) => ({
  categories: categories.map((c) => c.id),
  approvedIds: new Set<string>(),
  otherStagedIds: new Set<string>(),
  existing: [],
  ...extra,
});
const run = (text: string, extra = {}) =>
  validateRows(parseDelimited(text).rows, context(extra));
const row = (cells: Partial<Record<string, string>>) =>
  [
    cells.id ?? "t001",
    cells.category ?? "food",
    cells.type ?? "word",
    cells.normal_en ?? "What's the best snack?",
    cells.impostor_en ?? "What do you eat at the cinema?",
    cells.normal_nl ?? "Wat is de beste snack?",
    cells.impostor_nl ?? "Wat eet je in de bioscoop?",
    cells.difficulty ?? "medium",
    cells.pack ?? "clean",
  ].join("\t");

describe("parseDelimited", () => {
  it("detects tab, semicolon and comma and handles quotes", () => {
    expect(parseDelimited("a\tb\n1\t2").delimiter).toBe("\t");
    expect(parseDelimited("a;b\n1;2").delimiter).toBe(";");
    const csv = parseDelimited('﻿a,b\r\n"x, ""y""",2\r\n"multi\nline",3\n\n');
    expect(csv.delimiter).toBe(",");
    expect(csv.rows.map((r) => r.fields)).toEqual([
      ["a", "b"],
      ['x, "y"', "2"],
      ["multi\nline", "3"],
    ]);
    expect(csv.rows[2].line).toBe(3);
  });
});

describe("validateRows", () => {
  it("accepts a valid Dutch-and-English row", () => {
    const r = run(`${HEADER}\n${row({})}`);
    expect(r.rejected).toEqual([]);
    expect(r.accepted[0]).toMatchObject({
      id: "t001",
      type: "word",
      nl: { normal: "Wat is de beste snack?" },
      en: { impostor: "What do you eat at the cinema?" },
      warnings: [],
    });
  });
  it("accepts Dutch-only rows with an informational note", () => {
    const r = run(`${HEADER}\n${row({ normal_en: "", impostor_en: "" })}`);
    expect(r.accepted[0].en).toBeUndefined();
    expect(r.accepted[0].warnings).toEqual([
      "Dutch only: English still to be written.",
    ]);
  });
  it("reports missing columns", () => {
    const r = run("id\tcategory\nx\tfood");
    expect(r.headerErrors.join(" ")).toMatch(/answer_type/);
  });
  it("rejects bad enums, ids, half English and duplicates", () => {
    const r = run(
      [
        HEADER,
        row({ id: "Bad Id" }),
        row({ id: "t002", category: "school" }),
        row({ id: "t003", type: "essay" }),
        row({ id: "t004", difficulty: "insane", pack: "nsfw" }),
        row({ id: "t005", impostor_en: "" }),
        row({ id: "t006", impostor_nl: "" }),
        row({ id: "t007" }),
        row({ id: "t007" }),
        row({ id: "t008", impostor_nl: "wat is de beste snack?" }),
        row({ id: "t009", normal_nl: "Wat ".repeat(40) + "?" }),
      ].join("\n"),
    );
    const errors = Object.fromEntries(
      r.rejected.map((x) => [x.id, x.errors.join(" ")]),
    );
    expect(errors["Bad Id"]).toMatch(/lowercase/);
    expect(errors.t002).toMatch(/Unknown category/);
    expect(errors.t003).toMatch(/answer_type/);
    expect(errors.t004).toMatch(/difficulty.*pack/);
    expect(errors.t005).toMatch(/both questions, or neither/);
    expect(errors.t006).toMatch(/Dutch normal and impostor/);
    expect(errors.t007).toMatch(/Duplicate id/);
    expect(errors.t008).toMatch(/identical/);
    expect(errors.t009).toMatch(/max 120/);
    expect(r.accepted.map((q) => q.id)).toEqual(["t007"]);
  });
  it("rejects ids that are already approved or staged elsewhere", () => {
    const r = run(`${HEADER}\n${row({ id: "a1" })}\n${row({ id: "b2" })}`, {
      approvedIds: new Set(["a1"]),
      otherStagedIds: new Set(["b2"]),
    });
    expect(r.rejected.map((x) => x.errors[0])).toEqual([
      'id "a1" is already approved; ids are permanent, use a new one.',
      'id "b2" is already staged from another batch.',
    ]);
  });
  it("requires a clear numeric answer for number questions", () => {
    for (const ok of [
      "Hoeveel uur slaap je?",
      "Hoe vaak druk je op snooze?",
      "Op een schaal van 1 tot 10, hoe goed kun je koken?",
      "In welk jaar had je geboren willen worden?",
      "Hoe oud was je toen je leerde fietsen?",
      "Na hoeveel dates stel je iemand voor aan je ouders?",
      "On a scale of 1 to 10, how good are you at singing?",
      "At what age did you get your first phone?",
      "Which year would you travel to?",
    ])
      expect(hasNumericCue(ok), ok).toBe(true);
    const r = run(
      `${HEADER}\n${row({ type: "number", normal_nl: "Wat is je lievelingsgetal?", impostor_nl: "Hoeveel jassen heb je?", normal_en: "", impostor_en: "" })}`,
    );
    expect(r.rejected[0].errors).toEqual([
      "NL normal has no clear numeric answer for a number question.",
    ]);
  });
  it("requires player questions to ask about someone in the group", () => {
    expect(hasPlayerCue("Wie hier komt het vaakst te laat?")).toBe(true);
    expect(hasPlayerCue("Who here sends the longest messages?")).toBe(true);
    const r = run(
      `${HEADER}\n${row({ type: "player", normal_nl: "Wat is je favoriete kleur?", normal_en: "", impostor_en: "", impostor_nl: "Wie hier is het grappigst?" })}`,
    );
    expect(r.rejected[0].errors[0]).toMatch(/person in the group/);
  });
  it("warns about yes/no phrasing, numbers in word sets and near-duplicates", () => {
    const r = run(
      [
        HEADER,
        row({
          id: "w1",
          normal_nl: "Ben je bang voor spinnen?",
          normal_en: "",
          impostor_en: "",
        }),
        row({
          id: "w2",
          normal_nl: "Hoeveel jassen heb je?",
          normal_en: "",
          impostor_en: "",
        }),
        row({
          id: "w3",
          normal_nl: "Wat is de lekkerste snack ooit",
          normal_en: "",
          impostor_en: "",
        }),
      ].join("\n"),
      {
        existing: [{ id: "old", nl: { normal: "Wat is de lekkerste snack?" } }],
      },
    );
    const w = Object.fromEntries(
      r.accepted.map((q) => [q.id, q.warnings.join(" ")]),
    );
    expect(w.w1).toMatch(/yes\/no/);
    expect(w.w2).toMatch(/number question/);
    expect(w.w3).toMatch(/question mark/);
    expect(w.w3).toMatch(/Similar to old/);
  });
  it("renders a review report listing rejections and warnings", () => {
    const r = run(
      `${HEADER}\n${row({})}\n${row({ id: "x", category: "nope" })}`,
    );
    const md = reviewReport("test-batch", r, { food: "🍟 Eten" });
    expect(md).toContain("**1 staged**, **1 rejected**");
    expect(md).toContain("Unknown category");
    expect(md).toContain("### 🍟 Eten");
  });
  it("scores similarity on content words", () => {
    expect(similarity("Wat is de beste snack?", "Wat is de beste snack?")).toBe(
      1,
    );
    expect(similarity("Hoeveel uur slaap je?", "Welk dier lijkt op jou?")).toBe(
      0,
    );
  });
});

describe("repository content", () => {
  it("has unique categories and valid, non-overlapping staged/approved ids", () => {
    const ids = categories.map((c) => c.id);
    expect(new Set(ids).size).toBe(ids.length);
    const files = [
      ...readdirSync("content/staging")
        .filter((f) => f.endsWith(".json"))
        .map((f) => `content/staging/${f}`),
      ...readdirSync("content/approved")
        .filter((f) => f.endsWith(".json"))
        .map((f) => `content/approved/${f}`),
    ];
    const all = files.flatMap(
      (f) =>
        JSON.parse(readFileSync(f, "utf8")).questions as {
          id: string;
          category: string;
          nl: { normal: string; impostor: string };
        }[],
    );
    expect(all.length).toBeGreaterThan(0);
    expect(new Set(all.map((q) => q.id)).size).toBe(all.length);
    const rejected = JSON.parse(readFileSync("content/rejected.json", "utf8"))
      .questions as { id: string }[];
    for (const r of rejected)
      expect(
        all.map((q) => q.id),
        `${r.id} was rejected`,
      ).not.toContain(r.id);
    for (const q of all) {
      expect(ids).toContain(q.category);
      expect(q.nl.normal && q.nl.impostor).toBeTruthy();
    }
  });
});
