import { allGroupIds, questionSets, topicGroups } from "../data/sets";
import {
  MAX_NICKNAME,
  maxImpostors,
  randomInt,
  shuffled,
  validSetup,
} from "./game";
import { nextUsed, pickSet, questionPool } from "./pool";
import type {
  AnswerType,
  DifficultySetting,
  ImpostorSetting,
  Locale,
  Member,
  QuestionSet,
} from "./types";

/**
 * Pass & Play 3.0: one shared phone, no Firebase. The round flows
 * setup → answering → answers (one-by-one reveal) → vote (point on three)
 * → verdict, then straight into the next round.
 */
export const LOCAL_STORAGE_KEY = "sq-pass-play-v2";
export const MAX_WORD_ANSWER = 40;
export type LocalPhase = "setup" | "answering" | "answers" | "vote" | "verdict";
export interface LocalSettings {
  capacity: number;
  impostors: ImpostorSetting;
  groups: string[];
  spicy: boolean;
  difficulty: DifficultySetting;
  locale: Locale;
}
export interface LocalRound {
  id: string;
  setId: string;
  /** Impostor seat ids. All impostors share the set's impostor question. */
  impostors: string[];
  /** Shuffled reveal order of answers. */
  order: string[];
  /** How many answers have been revealed to the group. */
  shown: number;
  /** Top-voted seat id, "tie", or null before the vote is recorded. */
  accused: string | null;
}
export interface LocalGame {
  version: 2;
  phase: LocalPhase;
  settings: LocalSettings;
  names: string[];
  round: number;
  used: string[];
  current: LocalRound | null;
  answers: Record<string, string>;
}
export type LocalErrorCode =
  | "localMissingNames"
  | "localDuplicateNames"
  | "error_setup"
  | "error_pool"
  | "error_answer";
export class LocalGameError extends Error {
  constructor(public code: LocalErrorCode) {
    super(code);
  }
}
export function freshLocalGame(locale: Locale): LocalGame {
  return {
    version: 2,
    phase: "setup",
    settings: {
      capacity: 4,
      impostors: 1,
      groups: [...allGroupIds],
      spicy: false,
      difficulty: "mixed",
      locale,
    },
    names: Array(10).fill(""),
    round: 0,
    used: [],
    current: null,
    answers: {},
  };
}
export function localMembers(game: LocalGame): Record<string, Member> {
  return Object.fromEntries(
    game.names
      .slice(0, game.settings.capacity)
      .map((nickname, slot) => [
        `local-${slot}`,
        { nickname: nickname.trim(), ready: true, joinedAt: 0, slot },
      ]),
  );
}
export function localPool(
  settings: LocalSettings,
  sets: QuestionSet[] = questionSets,
) {
  return questionPool(sets, topicGroups, {
    locale: settings.locale,
    players: settings.capacity,
    groups: settings.groups,
    spicy: settings.spicy,
    difficulty: settings.difficulty,
  });
}
export function localSetupError(
  game: LocalGame,
  sets: QuestionSet[] = questionSets,
): LocalErrorCode | null {
  if (
    !validSetup(game.settings.capacity, game.settings.impostors) ||
    !game.settings.groups.length
  )
    return "error_setup";
  if (!localPool(game.settings, sets).length) return "error_pool";
  const names = game.names
    .slice(0, game.settings.capacity)
    .map((n) => n.trim());
  if (names.some((n) => !n || n.length > MAX_NICKNAME))
    return "localMissingNames";
  if (new Set(names.map((n) => n.toLocaleLowerCase())).size !== names.length)
    return "localDuplicateNames";
  return null;
}
export function startLocalRound(
  game: LocalGame,
  seen: string[] = [],
  sets: QuestionSet[] = questionSets,
): LocalGame {
  if (!["setup", "verdict"].includes(game.phase))
    throw new LocalGameError("error_setup");
  const error = localSetupError(game, sets);
  if (error) throw new LocalGameError(error);
  const pool = localPool(game.settings, sets);
  const set = pickSet(pool, game.used, seen, game.settings.difficulty);
  const seats = Object.keys(localMembers(game));
  const count =
    game.settings.impostors === "random"
      ? 1 + randomInt(maxImpostors(seats.length))
      : game.settings.impostors;
  return {
    ...game,
    names: game.names.map((n) => n.trim()),
    phase: "answering",
    round: game.round + 1,
    used: nextUsed(pool, game.used, set.id),
    answers: {},
    current: {
      id: crypto.randomUUID(),
      setId: set.id,
      impostors: shuffled(seats).slice(0, count),
      order: shuffled(seats),
      shown: 0,
      accused: null,
    },
  };
}
export function currentSet(
  game: LocalGame,
  sets: QuestionSet[] = questionSets,
): QuestionSet | null {
  return sets.find((q) => q.id === game.current?.setId) ?? null;
}
/** The private question for one seat, identical in form for every role. */
export function questionFor(
  game: LocalGame,
  seat: string,
  sets: QuestionSet[] = questionSets,
): string {
  const set = currentSet(game, sets);
  const text = set?.[game.settings.locale];
  if (!set || !text || !game.current) throw new LocalGameError("error_setup");
  return game.current.impostors.includes(seat) ? text.impostor : text.normal;
}
/** Normalize and validate an answer for the set's answer type. */
export function cleanAnswer(
  type: AnswerType,
  value: string,
  seats: string[],
): string | null {
  const answer = value.trim().replace(/\s+/g, " ");
  if (type === "player") return seats.includes(answer) ? answer : null;
  if (type === "number")
    return /^-?\d{1,7}([.,]\d{1,2})?$/.test(answer)
      ? answer.replace(",", ".")
      : null;
  return answer && answer.length <= MAX_WORD_ANSWER ? answer : null;
}
export function submitLocalAnswer(
  game: LocalGame,
  seat: string,
  answer: string,
  sets: QuestionSet[] = questionSets,
): LocalGame {
  const set = currentSet(game, sets);
  const seats = Object.keys(localMembers(game));
  const clean = set ? cleanAnswer(set.type, answer, seats) : null;
  if (
    game.phase !== "answering" ||
    !game.current ||
    !seats.includes(seat) ||
    Object.hasOwn(game.answers, seat) ||
    clean === null
  )
    throw new LocalGameError("error_answer");
  return { ...game, answers: { ...game.answers, [seat]: clean } };
}
export function allLocalAnswered(game: LocalGame) {
  return (
    !!game.current &&
    Object.keys(localMembers(game)).every((seat) =>
      Object.hasOwn(game.answers, seat),
    )
  );
}
/** Everyone has answered: gather round for the answer reveal. */
export function revealAnswers(game: LocalGame): LocalGame {
  if (game.phase !== "answering" || !allLocalAnswered(game))
    throw new LocalGameError("error_setup");
  return { ...game, phase: "answers" };
}
export function showNextAnswer(game: LocalGame, all = false): LocalGame {
  if (game.phase !== "answers" || !game.current)
    throw new LocalGameError("error_setup");
  const total = game.current.order.length;
  return {
    ...game,
    current: {
      ...game.current,
      shown: all ? total : Math.min(total, game.current.shown + 1),
    },
  };
}
export function startVote(game: LocalGame): LocalGame {
  if (game.phase !== "answers" || !game.current)
    throw new LocalGameError("error_setup");
  return {
    ...game,
    phase: "vote",
    current: { ...game.current, shown: game.current.order.length },
  };
}
/** Record who got the most fingers after "point on three", or a tie. */
export function recordAccusation(
  game: LocalGame,
  accused: string | "tie",
): LocalGame {
  if (
    game.phase !== "vote" ||
    !game.current ||
    (accused !== "tie" && !Object.hasOwn(localMembers(game), accused))
  )
    throw new LocalGameError("error_setup");
  return { ...game, phase: "verdict", current: { ...game.current, accused } };
}
export function resetLocalSetup(game: LocalGame): LocalGame {
  return { ...game, phase: "setup", current: null, answers: {} };
}

const record = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" && value !== null && !Array.isArray(value);
const PHASES: LocalPhase[] = [
  "setup",
  "answering",
  "answers",
  "vote",
  "verdict",
];
const DIFFICULTIES: DifficultySetting[] = ["easy", "mixed", "hard"];
const strings = (value: unknown, max: number) =>
  Array.isArray(value) &&
  value.length <= max &&
  value.every((v) => typeof v === "string");

// Restore only validated structure. Private UI state (selected player, the
// revealed card, drafts) is never persisted, so a refresh always returns to
// the neutral name cards. Version-1 saves from 2.0 are discarded.
export function restoreLocalGame(
  serialized: string | null,
  sets: QuestionSet[] = questionSets,
): LocalGame | null {
  if (!serialized) return null;
  try {
    const raw: unknown = JSON.parse(serialized);
    if (
      !record(raw) ||
      raw.version !== 2 ||
      !PHASES.includes(raw.phase as LocalPhase) ||
      !record(raw.settings)
    )
      return null;
    const s = raw.settings;
    if (
      typeof s.capacity !== "number" ||
      !Number.isInteger(s.capacity) ||
      ![1, 2, 3, "random"].includes(s.impostors as number | string) ||
      !validSetup(s.capacity, s.impostors as ImpostorSetting) ||
      !["en", "nl"].includes(String(s.locale)) ||
      !DIFFICULTIES.includes(s.difficulty as DifficultySetting) ||
      typeof s.spicy !== "boolean" ||
      !strings(s.groups, allGroupIds.length) ||
      !(s.groups as string[]).length ||
      (s.groups as string[]).some((g) => !allGroupIds.includes(g))
    )
      return null;
    if (
      !strings(raw.names, 10) ||
      (raw.names as string[]).length !== 10 ||
      (raw.names as string[]).some((n) => n.length > MAX_NICKNAME) ||
      typeof raw.round !== "number" ||
      !Number.isInteger(raw.round) ||
      raw.round < 0 ||
      !strings(raw.used, 10000)
    )
      return null;
    const game: LocalGame = {
      version: 2,
      phase: raw.phase as LocalPhase,
      settings: {
        capacity: s.capacity,
        impostors: s.impostors as ImpostorSetting,
        groups: [...new Set(s.groups as string[])],
        spicy: s.spicy,
        difficulty: s.difficulty as DifficultySetting,
        locale: s.locale as Locale,
      },
      names: raw.names as string[],
      round: raw.round,
      used: [...new Set(raw.used as string[])],
      current: null,
      answers: {},
    };
    if (game.phase === "setup") return game;
    const c = raw.current;
    const seats = Object.keys(localMembers(game));
    if (
      localSetupError(game, sets) ||
      game.round < 1 ||
      !record(c) ||
      typeof c.id !== "string" ||
      !c.id ||
      c.id.length > 64 ||
      typeof c.setId !== "string" ||
      !strings(c.impostors, 3) ||
      !strings(c.order, 10) ||
      typeof c.shown !== "number" ||
      !Number.isInteger(c.shown) ||
      !record(raw.answers)
    )
      return null;
    const set = sets.find((q) => q.id === c.setId);
    const impostors = c.impostors as string[];
    const order = c.order as string[];
    if (
      !set?.[game.settings.locale] ||
      !impostors.length ||
      impostors.length > maxImpostors(game.settings.capacity) ||
      new Set(impostors).size !== impostors.length ||
      impostors.some((id) => !seats.includes(id)) ||
      (game.settings.impostors !== "random" &&
        impostors.length !== game.settings.impostors) ||
      order.length !== seats.length ||
      new Set(order).size !== seats.length ||
      order.some((id) => !seats.includes(id)) ||
      c.shown < 0 ||
      c.shown > seats.length ||
      !(
        c.accused === null ||
        c.accused === "tie" ||
        (typeof c.accused === "string" && seats.includes(c.accused))
      )
    )
      return null;
    for (const [seat, answer] of Object.entries(raw.answers)) {
      if (
        !seats.includes(seat) ||
        typeof answer !== "string" ||
        cleanAnswer(set.type, answer, seats) !== answer
      )
        return null;
      game.answers[seat] = answer;
    }
    game.current = {
      id: c.id,
      setId: set.id,
      impostors,
      order,
      shown: c.shown,
      accused: c.accused as string | null,
    };
    if (game.phase !== "answering" && !allLocalAnswered(game)) return null;
    if ((game.phase === "verdict") !== (game.current.accused !== null))
      return null;
    return game;
  } catch {
    return null;
  }
}
