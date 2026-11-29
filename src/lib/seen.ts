/** Device-wide list of recently played question set ids (both modes), so a
 * new party on the same phone avoids repeats. Purely a convenience: any
 * storage failure just means no history. */
const KEY = "sq-seen-v1";
const LIMIT = 300;
export function readSeen(): string[] {
  try {
    const value: unknown = JSON.parse(localStorage.getItem(KEY) || "[]");
    return Array.isArray(value)
      ? value.filter((v): v is string => typeof v === "string").slice(-LIMIT)
      : [];
  } catch {
    return [];
  }
}
export function markSeen(id: string) {
  try {
    const next = [...readSeen().filter((v) => v !== id), id].slice(-LIMIT);
    localStorage.setItem(KEY, JSON.stringify(next));
  } catch {
    /* History is optional. */
  }
}
