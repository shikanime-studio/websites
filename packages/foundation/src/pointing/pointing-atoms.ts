import type { Whereabouts } from "./whereabouts";
import { make, writable } from "effect/reactivity/Atom";

/** What is pointed at: a result that is marked, or the one that was chosen. */
export interface Pointed {
  readonly where: Whereabouts;
  readonly state: "marked" | "chosen";
}

export type PointAction =
  | {
      readonly _tag: "mark" | "choose";
      /** Undefined for what is nowhere on the page. */
      readonly where: Whereabouts | undefined;
    }
  | { readonly _tag: "end" };

/**
 * The search closes as something is chosen, so what it marks, or no longer
 * marks, never takes the place of that.
 */
export function point(
  now: Pointed | null,
  action: PointAction,
): Pointed | null {
  if (action._tag === "end") return null;
  if (action._tag === "mark" && now?.state === "chosen") return now;
  if (!action.where) return null;
  return {
    where: action.where,
    state: action._tag === "mark" ? "marked" : "chosen",
  };
}

const currentAtom = make<Pointed | null>(null);

/** What the search points at. */
export const pointedAtom = writable(
  (get) => get(currentAtom),
  (ctx, action: PointAction) =>
    ctx.set(currentAtom, point(ctx.get(currentAtom), action)),
);
