import { describe, expect, it } from "vitest";
import {
  answerers,
  botAnswer,
  botDelay,
  botVote,
  plausibleNumber,
} from "../src/lib/testmode/bots";
import {
  ME,
  addBot,
  canStart,
  castBallot,
  createTestRoom,
  currentTestSet,
  setReady,
  showNext,
  startTestRound,
  startVoting,
  submitTestAnswer,
  tally,
  testQuestionFor,
  updateSettings,
} from "../src/lib/testmode/engine";
import type { TestRoom } from "../src/lib/testmode/engine";
import { cleanAnswer } from "../src/lib/local";

function lobby(bots = 3, extra = {}): TestRoom {
  let room = createTestRoom("Tester", { bots, ...extra });
  for (let i = 0; i < bots; i++) room = addBot(room)!;
  for (const p of room.players) room = setReady(room, p.id, true);
  return room;
}
function answerAll(room: TestRoom) {
  const set = currentTestSet(room)!;
  const ids = room.players.map((p) => p.id);
  for (const p of room.players)
    room = submitTestAnswer(
      room,
      p.id,
      botAnswer(set.type, {
        question: testQuestionFor(room, p.id),
        self: p.id,
        players: ids,
      }),
    );
  return room;
}

describe("test-mode bots", () => {
  it("has an answerer for every answer type, producing valid answers", () => {
    const players = ["me", "bot-1", "bot-2"];
    for (const type of ["word", "number", "player"] as const) {
      expect(answerers[type]).toBeTypeOf("function");
      for (let i = 0; i < 30; i++) {
        const answer = botAnswer(type, {
          question: "Hoeveel uur slaap je?",
          self: "bot-1",
          players,
        });
        expect(
          cleanAnswer(type, answer, players),
          `${type}: ${answer}`,
        ).not.toBeNull();
      }
    }
  });
  it("guesses plausible numbers from the question", () => {
    for (let i = 0; i < 40; i++) {
      const scale = plausibleNumber(
        "Op een schaal van 1 tot 10, hoe goed kun je koken?",
      );
      expect(scale).toBeGreaterThanOrEqual(1);
      expect(scale).toBeLessThanOrEqual(10);
      const age = plausibleNumber("Hoe oud was je toen je leerde fietsen?");
      expect(age).toBeLessThan(20);
      const year = plausibleNumber(
        "In welk jaar had je geboren willen worden?",
      );
      expect(year).toBeGreaterThan(1900);
    }
  });
  it("never votes for itself and is faster in fast mode", () => {
    for (let i = 0; i < 30; i++)
      expect(
        botVote({ question: "", self: "b", players: ["a", "b", "c"] }),
      ).not.toBe("b");
    expect(botDelay("fast", "answer", () => 0)).toBeLessThan(
      botDelay("normal", "answer", () => 0),
    );
  });
});

describe("test-mode room", () => {
  it("fills the lobby with bots and only starts when everyone is ready", () => {
    let room = createTestRoom("Tester", { bots: 2 });
    expect(canStart(room)).toBe(false);
    room = addBot(addBot(room)!)!;
    expect(addBot(room)).toBeNull();
    expect(canStart(room)).toBe(false);
    for (const p of room.players) room = setReady(room, p.id, true);
    expect(canStart(room)).toBe(true);
    room = updateSettings(room, { bots: 9 });
    expect(canStart(room)).toBe(false);
    room = updateSettings(room, { bots: 2 });
    expect(room.players).toHaveLength(3);
  });
  it("honours 'make me impostor' and 'make me normal'", () => {
    for (let i = 0; i < 20; i++) {
      expect(
        startTestRound(lobby(4, { role: "impostor" })).impostors,
      ).toContain(ME);
      expect(
        startTestRound(lobby(4, { role: "normal" })).impostors,
      ).not.toContain(ME);
    }
  });
  it("gives all impostors one shared question", () => {
    const room = startTestRound(lobby(8, { impostors: 3 }));
    const text = currentTestSet(room)!.nl;
    for (const p of room.players)
      expect(testQuestionFor(room, p.id)).toBe(
        room.impostors.includes(p.id) ? text.impostor : text.normal,
      );
  });
  it("plays a full round: answers → reveal → secret votes → verdict", () => {
    let room = startTestRound(lobby(3));
    room = answerAll(room);
    expect(room.phase).toBe("answers");
    room = startVoting(showNext(room, true));
    const ids = room.players.map((p) => p.id);
    expect(() => castBallot(room, ME, ME)).toThrow();
    room = castBallot(room, ME, ids[1]);
    expect(() => castBallot(room, ME, ids[2])).toThrow(); // locked
    for (const id of ids.slice(1))
      room = castBallot(room, id, id === ids[1] ? ids[2] : ids[1]);
    expect(room.phase).toBe("verdict");
    expect(room.accused).toBe(tally(room.ballots));
    const next = startTestRound(room);
    expect(next.round).toBe(2);
    expect(next.ballots).toEqual({});
  });
  it("tallies a single top vote or a tie", () => {
    expect(tally({ a: "x", b: "x", c: "y" })).toBe("x");
    expect(tally({ a: "x", b: "y" })).toBe("tie");
  });
});
