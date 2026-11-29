import { describe, expect, it } from "vitest";
import { questionSets, topicGroups } from "../src/data/sets";
import {
  allLocalAnswered,
  cleanAnswer,
  freshLocalGame,
  localSetupError,
  questionFor,
  recordAccusation,
  resetLocalSetup,
  restoreLocalGame,
  revealAnswers,
  showNextAnswer,
  startLocalRound,
  startVote,
  submitLocalAnswer,
  currentSet,
} from "../src/lib/local";
import type { LocalGame } from "../src/lib/local";
import { pickSet, questionPool } from "../src/lib/pool";
import type { QuestionSet } from "../src/lib/types";
import { verdict } from "../src/lib/verdict";

function setup(players = 4, locale: "en" | "nl" = "nl"): LocalGame {
  const game = freshLocalGame(locale);
  game.settings.capacity = players;
  game.names = game.names.map((_, i) => `Player ${i + 1}`);
  return game;
}
const answerFor = (game: LocalGame, seat: string) => {
  const type = currentSet(game)!.type;
  return type === "number"
    ? "7"
    : type === "player"
      ? "local-0"
      : `Answer ${seat}`;
};
function answerAll(game: LocalGame) {
  for (const seat of game.current!.order)
    if (!Object.hasOwn(game.answers, seat))
      game = submitLocalAnswer(game, seat, answerFor(game, seat));
  return game;
}
const set = (over: Partial<QuestionSet>): QuestionSet => ({
  id: "x",
  category: "food",
  type: "word",
  pack: "clean",
  difficulty: "medium",
  nl: { normal: "N?", impostor: "I?" },
  ...over,
});

describe("approved question content", () => {
  it("is valid, unique, Dutch-complete and grouped", () => {
    expect(questionSets.length).toBeGreaterThanOrEqual(20);
    expect(new Set(questionSets.map((q) => q.id)).size).toBe(
      questionSets.length,
    );
    const grouped = topicGroups.flatMap((g) => g.categories);
    expect(new Set(grouped).size).toBe(grouped.length);
    for (const q of questionSets) {
      expect(grouped, q.id).toContain(q.category);
      expect(q.nl.normal && q.nl.impostor, q.id).toBeTruthy();
      expect(q.nl.normal).not.toBe(q.nl.impostor);
    }
  });
});

describe("question pool", () => {
  const groups = topicGroups;
  const base = {
    locale: "nl" as const,
    players: 5,
    groups: ["fun", "friends"],
    spicy: false,
    difficulty: "mixed" as const,
  };
  const sets = [
    set({ id: "w", category: "food" }),
    set({ id: "p", category: "friends", type: "player" }),
    set({ id: "s", category: "food", pack: "spicy" }),
    set({
      id: "e",
      category: "food",
      difficulty: "easy",
      en: { normal: "N?", impostor: "I?" },
    }),
    set({ id: "h", category: "food", difficulty: "hard" }),
    set({ id: "o", category: "weird" }),
  ];
  const ids = (o = {}) =>
    questionPool(sets, groups, { ...base, ...o }).map((q) => q.id);
  it("filters by topic group, pack and language", () => {
    expect(ids()).toEqual(["w", "p", "e", "h"]);
    expect(ids({ spicy: true })).toContain("s");
    expect(ids({ locale: "en" })).toEqual(["e"]);
    expect(ids({ groups: ["fantasy"] })).toEqual(["o"]);
  });
  it("leaves player questions out below four players", () => {
    expect(ids({ players: 3 })).not.toContain("p");
    expect(ids({ players: 4 })).toContain("p");
  });
  it("filters by difficulty, relaxing it rather than emptying the pool", () => {
    expect(ids({ difficulty: "easy" })).toEqual(["w", "p", "e"]);
    expect(ids({ difficulty: "hard" })).toEqual(["w", "p", "h"]);
    expect(ids({ difficulty: "hard", locale: "en" })).toEqual(["e"]);
  });
  it("prefers sets unused in the party and unseen on the device", () => {
    const pool = questionPool(sets, groups, base);
    for (let i = 0; i < 30; i++) {
      expect(pickSet(pool, ["w", "p"], ["e"], "mixed").id).toBe("h");
      expect(["e", "h"]).toContain(pickSet(pool, ["w", "p"], [], "mixed").id);
    }
    expect(pool.map((q) => q.id)).toContain(
      pickSet(pool, ["w", "p", "e", "h"], [], "mixed").id,
    );
  });
});

describe("verdict", () => {
  it("lets the group win only when the top-voted player is an impostor", () => {
    expect(verdict(["a"], "a")).toEqual({
      tie: false,
      caught: "a",
      innocentAccused: null,
      escaped: [],
      groupWins: true,
    });
    expect(verdict(["a", "b"], "b")).toMatchObject({
      caught: "b",
      escaped: ["a"],
      groupWins: true,
    });
    expect(verdict(["a"], "c")).toMatchObject({
      caught: null,
      innocentAccused: "c",
      escaped: ["a"],
      groupWins: false,
    });
  });
  it("lets every impostor escape on a tie", () => {
    expect(verdict(["a", "b"], "tie")).toEqual({
      tie: true,
      caught: null,
      innocentAccused: null,
      escaped: ["a", "b"],
      groupWins: false,
    });
  });
});

describe("Pass & Play lifecycle", () => {
  it("requires names, distinct names and a non-empty pool", () => {
    expect(localSetupError(freshLocalGame("nl"))).toBe("localMissingNames");
    const game = setup();
    game.names[0] = " Alice ";
    game.names[1] = "alice";
    expect(localSetupError(game)).toBe("localDuplicateNames");
    const empty = setup();
    empty.settings.groups = [];
    expect(localSetupError(empty)).toBe("error_setup");
    expect(localSetupError(setup(), [])).toBe("error_pool");
  });
  it("gives every impostor the same impostor question and everyone else the normal one", () => {
    const game = setup(7);
    game.settings.impostors = 3;
    const round = startLocalRound(game);
    const text = currentSet(round)!.nl;
    const seats = round.current!.order;
    expect(round.current!.impostors).toHaveLength(3);
    for (const seat of seats)
      expect(questionFor(round, seat)).toBe(
        round.current!.impostors.includes(seat) ? text.impostor : text.normal,
      );
  });
  it("never deals player questions to three players", () => {
    for (let i = 0; i < 40; i++)
      expect(currentSet(startLocalRound(setup(3)))!.type).not.toBe("player");
  });
  it("validates answers per type", () => {
    const seats = ["local-0", "local-1", "local-2"];
    expect(cleanAnswer("word", "  Frikandel  speciaal ", seats)).toBe(
      "Frikandel speciaal",
    );
    expect(cleanAnswer("word", "x".repeat(41), seats)).toBeNull();
    expect(cleanAnswer("word", "   ", seats)).toBeNull();
    expect(cleanAnswer("number", "7,5", seats)).toBe("7.5");
    expect(cleanAnswer("number", "1994", seats)).toBe("1994");
    expect(cleanAnswer("number", "seven", seats)).toBeNull();
    expect(cleanAnswer("player", "local-2", seats)).toBe("local-2");
    expect(cleanAnswer("player", "local-7", seats)).toBeNull();
  });
  it("locks answers, then reveals, votes and records a verdict", () => {
    let game = startLocalRound(setup());
    const seat = game.current!.order[0];
    game = submitLocalAnswer(game, seat, answerFor(game, seat));
    expect(() =>
      submitLocalAnswer(game, seat, answerFor(game, seat)),
    ).toThrow();
    for (const bad of ["unknown", "__proto__", "toString"])
      expect(() => submitLocalAnswer(game, bad, "7")).toThrow();
    expect(() => revealAnswers(game)).toThrow();
    game = answerAll(game);
    expect(allLocalAnswered(game)).toBe(true);
    game = revealAnswers(game);
    game = showNextAnswer(game);
    expect(game.current!.shown).toBe(1);
    game = showNextAnswer(game, true);
    expect(game.current!.shown).toBe(4);
    game = startVote(game);
    expect(() => recordAccusation(game, "local-9")).toThrow();
    game = recordAccusation(game, "tie");
    expect(game.phase).toBe("verdict");
    const next = startLocalRound(game);
    expect(next.round).toBe(2);
    expect(next.current!.setId).not.toBe(game.current!.setId);
    expect(next.answers).toEqual({});
    expect(resetLocalSetup(next).phase).toBe("setup");
  });
  it("restores every phase from storage but rejects tampering and 2.0 saves", () => {
    let game = startLocalRound(setup());
    const check = (g: LocalGame) =>
      expect(restoreLocalGame(JSON.stringify(g))).toEqual(g);
    check(setup());
    check(game);
    game = revealAnswers(answerAll(game));
    check(showNextAnswer(game));
    game = startVote(game);
    check(game);
    check(recordAccusation(game, game.current!.order[1]));
    // eslint-disable-next-line @typescript-eslint/no-explicit-any -- raw JSON tampering
    const tampered = (mutate: (raw: Record<string, any>) => void) => {
      const raw = JSON.parse(JSON.stringify(game));
      mutate(raw);
      return restoreLocalGame(JSON.stringify(raw));
    };
    expect(tampered((r) => (r.version = 1))).toBeNull();
    expect(tampered((r) => (r.current.setId = "nope"))).toBeNull();
    expect(tampered((r) => (r.current.impostors = []))).toBeNull();
    expect(tampered((r) => (r.current.impostors = ["local-9"]))).toBeNull();
    expect(tampered((r) => (r.answers["local-0"] = "x".repeat(99)))).toBeNull();
    expect(tampered((r) => (r.phase = "verdict"))).toBeNull();
    expect(tampered((r) => (r.settings.groups = ["school"]))).toBeNull();
    expect(restoreLocalGame("{not json")).toBeNull();
  });
});
