import { createContext, useContext, useEffect, useRef } from "react";

/**
 * What the top-left button of the app does on the current screen.
 * - "back": go to the previous step of this screen (e.g. setup steps).
 * - "leave": the player is in a game; leaving asks for confirmation.
 * Screens that register nothing get the default "back to Home".
 */
export type TopActionKind = "back" | "leave";
export interface TopAction {
  kind: TopActionKind;
  run?: () => void;
}
export const TopActionContext = createContext<
  (action: TopAction | null) => void
>(() => {});

/** Register the top-left action while this component is mounted. */
export function useTopAction(kind: TopActionKind | null, run?: () => void) {
  const set = useContext(TopActionContext);
  const latest = useRef(run);
  useEffect(() => {
    latest.current = run;
  });
  const hasRun = !!run;
  useEffect(() => {
    if (!kind) return;
    set({
      kind,
      run: hasRun ? () => latest.current?.() : undefined,
    });
    return () => set(null);
  }, [kind, hasRun, set]);
}
