import { randomInt } from "./game";
import type {
  DifficultySetting,
  Locale,
  QuestionSet,
  TopicGroup,
} from "./types";

export interface PoolOptions {
  locale: Locale;
  players: number;
  groups: string[];
  spicy: boolean;
  difficulty: DifficultySetting;
}
/** Player questions only work when there are enough people to choose from. */
export const MIN_PLAYERS_FOR_PLAYER_QUESTIONS = 4;
const allowed: Record<DifficultySetting, string[]> = {
  easy: ["easy", "medium"],
  mixed: ["easy", "medium", "hard"],
  hard: ["medium", "hard"],
};

/** Every set that may be played with these settings. If the difficulty
 * filter alone would leave nothing, difficulty is relaxed rather than
 * blocking the game. */
export function questionPool(
  sets: QuestionSet[],
  groups: TopicGroup[],
  options: PoolOptions,
): QuestionSet[] {
  const categories = new Set(
    groups
      .filter((g) => options.groups.includes(g.id))
      .flatMap((g) => g.categories),
  );
  const base = sets.filter(
    (q) =>
      !!q[options.locale] &&
      categories.has(q.category) &&
      (q.pack === "clean" || options.spicy) &&
      (q.type !== "player" ||
        options.players >= MIN_PLAYERS_FOR_PLAYER_QUESTIONS),
  );
  const filtered = base.filter((q) =>
    allowed[options.difficulty].includes(q.difficulty),
  );
  return filtered.length ? filtered : base;
}

/** Pick a set: prefer ones unused in this party and unseen on this device,
 * then unused in this party, then anything. Mixed difficulty weights medium
 * sets double. */
export function pickSet(
  pool: QuestionSet[],
  used: string[],
  seen: string[],
  difficulty: DifficultySetting,
): QuestionSet {
  if (!pool.length) throw new Error("pool");
  const fresh = pool.filter(
    (q) => !used.includes(q.id) && !seen.includes(q.id),
  );
  const unused = pool.filter((q) => !used.includes(q.id));
  const candidates = fresh.length ? fresh : unused.length ? unused : pool;
  const weight = (q: QuestionSet) =>
    difficulty === "mixed" && q.difficulty === "medium" ? 2 : 1;
  const total = candidates.reduce((sum, q) => sum + weight(q), 0);
  let n = randomInt(total);
  for (const q of candidates) {
    n -= weight(q);
    if (n < 0) return q;
  }
  return candidates[candidates.length - 1];
}

/** Party history: forget only this pool's ids once the pool is exhausted. */
export function nextUsed(pool: QuestionSet[], used: string[], id: string) {
  const exhausted = pool.every((q) => used.includes(q.id));
  return [
    ...(exhausted ? used.filter((u) => !pool.some((q) => q.id === u)) : used),
    id,
  ];
}
