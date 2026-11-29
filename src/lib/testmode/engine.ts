import { allGroupIds, questionSets, topicGroups } from "../../data/sets";
import { maxImpostors, randomInt, shuffled, validSetup } from "../game";
import { cleanAnswer } from "../local";
import { nextUsed, pickSet, questionPool } from "../pool";
import type { ImpostorSetting, Locale, QuestionSet } from "../types";
import { verdict } from "../verdict";
import { BOT_NAMES } from "./bots";

/**
 * Solo test mode: a fully local stand-in for an online room. One human ("me")
 * plays with 2–9 bots through the online flow:
 * lobby → answering → answers → voting → verdict. No Firebase is involved.
 */
export const ME = "me";
export const MIN_BOTS = 2;
export const MAX_BOTS = 9;
export type TestPhase =
  | "lobby"
  | "answering"
  | "answers"
  | "voting"
  | "verdict";
export type TestSpeed = "normal" | "fast";
export type MyRole = "impostor" | "normal" | "random";
export interface TestSettings {
  bots: number;
  speed: TestSpeed;
  role: MyRole;
  impostors: ImpostorSetting;
  locale: Locale;
}
export interface TestPlayer {
  id: string;
  name: string;
  slot: number;
  bot: boolean;
  ready: boolean;
}
export interface TestRoom {
  phase: TestPhase;
  settings: TestSettings;
  players: TestPlayer[];
  round: number;
  used: string[];
  setId: string | null;
  impostors: string[];
  answers: Record<string, string>;
  order: string[];
  shown: number;
  /** voter id → suspect id. A cast ballot is final. */
  ballots: Record<string, string>;
  accused: string | null;
}
export class TestModeError extends Error {}

export function createTestRoom(
  myName: string,
  settings: Partial<TestSettings> = {},
): TestRoom {
  return {
    phase: "lobby",
    settings: {
      bots: 3,
      speed: "normal",
      role: "random",
      impostors: 1,
      locale: "nl",
      ...settings,
    },
    players: [{ id: ME, name: myName, slot: 0, bot: false, ready: false }],
    round: 0,
    used: [],
    setId: null,
    impostors: [],
    answers: {},
    order: [],
    shown: 0,
    ballots: {},
    accused: null,
  };
}

const playerCount = (room: TestRoom) => room.players.length;

/** Change lobby settings; extra bots leave if the count goes down. */
export function updateSettings(
  room: TestRoom,
  patch: Partial<TestSettings>,
): TestRoom {
  const settings = { ...room.settings, ...patch };
  settings.bots = Math.max(MIN_BOTS, Math.min(MAX_BOTS, settings.bots));
  const players = room.players.filter((p) => !p.bot || p.slot <= settings.bots);
  if (
    settings.impostors !== "random" &&
    settings.impostors > maxImpostors(settings.bots + 1)
  )
    settings.impostors = maxImpostors(settings.bots + 1) as 1 | 2 | 3;
  return { ...room, settings, players };
}

/** The next bot walks into the lobby (or null when everyone is there). */
export function addBot(room: TestRoom): TestRoom | null {
  const bots = room.players.filter((p) => p.bot).length;
  if (room.phase !== "lobby" || bots >= room.settings.bots) return null;
  const slot = bots + 1;
  return {
    ...room,
    players: [
      ...room.players,
      {
        id: `bot-${slot}`,
        name: BOT_NAMES[slot - 1],
        slot,
        bot: true,
        ready: false,
      },
    ],
  };
}

export function setReady(room: TestRoom, id: string, ready: boolean): TestRoom {
  return {
    ...room,
    players: room.players.map((p) => (p.id === id ? { ...p, ready } : p)),
  };
}

export function canStart(room: TestRoom) {
  return (
    room.phase === "lobby" &&
    room.players.filter((p) => p.bot).length === room.settings.bots &&
    room.players.every((p) => p.ready) &&
    validSetup(playerCount(room), room.settings.impostors)
  );
}

export function testPool(room: TestRoom, sets: QuestionSet[] = questionSets) {
  return questionPool(sets, topicGroups, {
    locale: room.settings.locale,
    players: playerCount(room),
    groups: allGroupIds,
    spicy: false,
    difficulty: "mixed",
  });
}

/** Deal a round. "Make me impostor / normal" is honoured exactly. */
export function startTestRound(
  room: TestRoom,
  sets: QuestionSet[] = questionSets,
): TestRoom {
  if (room.phase !== "verdict" && !canStart(room))
    throw new TestModeError("not ready");
  const pool = testPool(room, sets);
  const set = pickSet(pool, room.used, [], "mixed");
  const ids = room.players.map((p) => p.id);
  const count =
    room.settings.impostors === "random"
      ? 1 + randomInt(maxImpostors(ids.length))
      : room.settings.impostors;
  const others = shuffled(ids.filter((id) => id !== ME));
  const impostors =
    room.settings.role === "impostor"
      ? [ME, ...others.slice(0, count - 1)]
      : room.settings.role === "normal"
        ? others.slice(0, count)
        : shuffled(ids).slice(0, count);
  return {
    ...room,
    phase: "answering",
    round: room.round + 1,
    used: nextUsed(pool, room.used, set.id),
    setId: set.id,
    impostors,
    answers: {},
    order: shuffled(ids),
    shown: 0,
    ballots: {},
    accused: null,
  };
}

export function currentTestSet(
  room: TestRoom,
  sets: QuestionSet[] = questionSets,
) {
  return sets.find((q) => q.id === room.setId) ?? null;
}

export function testQuestionFor(
  room: TestRoom,
  id: string,
  sets: QuestionSet[] = questionSets,
): string {
  const text = currentTestSet(room, sets)?.[room.settings.locale];
  if (!text) throw new TestModeError("no question");
  return room.impostors.includes(id) ? text.impostor : text.normal;
}

export function submitTestAnswer(
  room: TestRoom,
  id: string,
  answer: string,
  sets: QuestionSet[] = questionSets,
): TestRoom {
  const set = currentTestSet(room, sets);
  const ids = room.players.map((p) => p.id);
  const clean = set ? cleanAnswer(set.type, answer, ids) : null;
  if (
    room.phase !== "answering" ||
    !ids.includes(id) ||
    Object.hasOwn(room.answers, id) ||
    clean === null
  )
    throw new TestModeError("answer");
  const answers = { ...room.answers, [id]: clean };
  const done = ids.every((p) => Object.hasOwn(answers, p));
  // Like an online host, the room moves on as soon as everyone has answered.
  return { ...room, answers, phase: done ? "answers" : "answering" };
}

export function showNext(room: TestRoom, all = false): TestRoom {
  if (room.phase !== "answers") throw new TestModeError("phase");
  return {
    ...room,
    shown: all
      ? room.order.length
      : Math.min(room.order.length, room.shown + 1),
  };
}

export function startVoting(room: TestRoom): TestRoom {
  if (room.phase !== "answers") throw new TestModeError("phase");
  return { ...room, phase: "voting", shown: room.order.length };
}

/** Top-voted player, or "tie" when the top vote is shared. */
export function tally(ballots: Record<string, string>): string | "tie" {
  const counts = new Map<string, number>();
  for (const target of Object.values(ballots))
    counts.set(target, (counts.get(target) || 0) + 1);
  const sorted = [...counts].sort((a, b) => b[1] - a[1]);
  if (!sorted.length || (sorted[1] && sorted[1][1] === sorted[0][1]))
    return "tie";
  return sorted[0][0];
}

export function castBallot(
  room: TestRoom,
  voter: string,
  target: string,
): TestRoom {
  const ids = room.players.map((p) => p.id);
  if (
    room.phase !== "voting" ||
    !ids.includes(voter) ||
    !ids.includes(target) ||
    voter === target ||
    Object.hasOwn(room.ballots, voter)
  )
    throw new TestModeError("ballot");
  const ballots = { ...room.ballots, [voter]: target };
  if (!ids.every((id) => Object.hasOwn(ballots, id)))
    return { ...room, ballots };
  return { ...room, ballots, phase: "verdict", accused: tally(ballots) };
}

export function testVerdict(room: TestRoom) {
  return verdict(room.impostors, room.accused ?? "tie");
}

export function backToLobby(room: TestRoom): TestRoom {
  return {
    ...room,
    phase: "lobby",
    setId: null,
    impostors: [],
    answers: {},
    order: [],
    shown: 0,
    ballots: {},
    accused: null,
    players: room.players.map((p) => ({ ...p, ready: p.bot })),
  };
}
