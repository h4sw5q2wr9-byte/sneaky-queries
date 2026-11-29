import { randomInt } from "../game";
import type { AnswerType } from "../types";

/**
 * Bot "brains" for solo test mode. Each answer type has its own answerer,
 * so a new answer type (emoji, multiple choice, drawing…) only needs one
 * more entry in `answerers`.
 */
export interface BotContext {
  /** The bot's own question text (normal or impostor). */
  question: string;
  /** The bot's own seat id. */
  self: string;
  /** Every seat id in the room, including the bot. */
  players: string[];
  /** Random integer in [0, max). Injectable for tests. */
  random?: (max: number) => number;
}
export type BotAnswerer = (ctx: BotContext) => string;

export const BOT_NAMES = [
  "Bram",
  "Lotte",
  "Sem",
  "Fenna",
  "Jesse",
  "Noor",
  "Milan",
  "Saar",
  "Daan",
];

const WORDS = [
  "Pizza",
  "Bitterballen",
  "Frikandel",
  "Netflix",
  "Instagram",
  "WhatsApp",
  "Spotify",
  "Amsterdam",
  "Het strand",
  "Thuis",
  "Mijn bed",
  "Koffie",
  "Een kat",
  "Een hond",
  "Pannenkoeken",
  "Stroopwafels",
  "Afwassen",
  "Stofzuigen",
  "Harry Potter",
  "Friends",
  "Mario Kart",
  "Kroket",
  "Een picknick",
  "Het park",
  "Bowlen",
  "Karaoke",
  "Chocola",
  "Mijn telefoon",
  "Oplader",
  "Sleutels",
];

const pick = <T>(items: T[], random: (max: number) => number) =>
  items[random(items.length)];
const between = (lo: number, hi: number, random: (max: number) => number) =>
  lo + random(hi - lo + 1);

/** A plausible number for the question, guessed from its wording. */
export function plausibleNumber(
  question: string,
  random: (max: number) => number = randomInt,
): number {
  const q = question.toLowerCase();
  if (/schaal van 1 tot 10|scale of 1 to 10/.test(q))
    return between(2, 9, random);
  if (/hoe oud|how old|leeftijd|at what age/.test(q))
    return between(4, 14, random);
  if (/jaar|year/.test(q) && /welk|which|what/.test(q))
    return between(1960, 2040, random);
  if (/minuten|minutes/.test(q)) return between(3, 45, random);
  if (/uur|hours/.test(q)) return between(2, 10, random);
  if (/dagen|days/.test(q)) return between(1, 7, random);
  if (/euro/.test(q)) return 5 * between(2, 20, random);
  if (/landen|countries/.test(q)) return between(2, 25, random);
  if (/apps|contacten|contacts|tabbladen|tabs|meldingen|notifications/.test(q))
    return between(5, 120, random);
  return between(1, 12, random);
}

export const answerers: Record<AnswerType, BotAnswerer> = {
  word: ({ random = randomInt }) => pick(WORDS, random),
  number: ({ question, random = randomInt }) =>
    String(plausibleNumber(question, random)),
  player: ({ players, random = randomInt }) => pick(players, random),
};

export function botAnswer(type: AnswerType, ctx: BotContext): string {
  return answerers[type](ctx);
}

/** Bots vote for a random other player. */
export function botVote({
  self,
  players,
  random = randomInt,
}: BotContext): string {
  return pick(
    players.filter((p) => p !== self),
    random,
  );
}

/** Delay before a bot acts, in ms. */
export function botDelay(
  speed: "normal" | "fast",
  kind: "join" | "ready" | "answer" | "vote",
  random: (max: number) => number = randomInt,
): number {
  const ranges = {
    join: [400, 1400],
    ready: [600, 2200],
    answer: [2500, 9000],
    vote: [1500, 5000],
  } as const;
  const [lo, hi] = ranges[kind];
  const ms = between(lo, hi, random);
  return speed === "fast" ? Math.round(ms / 6) : ms;
}
