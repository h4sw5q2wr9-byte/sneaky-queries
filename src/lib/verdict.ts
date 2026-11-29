/** Round outcome. The group wins only if the single top-voted player is an
 * impostor. A tied top vote convicts nobody, so every impostor escapes. */
export interface Verdict {
  tie: boolean;
  caught: string | null;
  innocentAccused: string | null;
  escaped: string[];
  groupWins: boolean;
}
export function verdict(impostors: string[], accused: string | "tie"): Verdict {
  if (accused === "tie")
    return {
      tie: true,
      caught: null,
      innocentAccused: null,
      escaped: impostors,
      groupWins: false,
    };
  const caught = impostors.includes(accused) ? accused : null;
  return {
    tie: false,
    caught,
    innocentAccused: caught ? null : accused,
    escaped: impostors.filter((id) => id !== accused),
    groupWins: !!caught,
  };
}
