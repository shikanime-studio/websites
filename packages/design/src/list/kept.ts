import type { Shape } from "./shape";
import { usualListsKept } from "../usual";

/** How a list was when people left it. */
export interface Kept {
  readonly shape: Shape | null;
  /** How high each row is that was drawn once. */
  readonly sizes: Map<number, number>;
  /** How far it had moved, at each place in the history of the browser. */
  readonly moved: ReadonlyMap<string, number>;
}

const lists = new Map<string, Kept>();

/** Keeps how a list was, and forgets the one that was left first. */
export function keep(name: string, kept: Kept): void {
  lists.delete(name);
  lists.set(name, kept);
  const [oldest] = lists.keys();
  if (lists.size > usualListsKept && oldest !== undefined) lists.delete(oldest);
}

/** How it was, so that it is as long again, and the way back finds its place. */
export const keptOf = (name: string): Kept => {
  const { shape, sizes, moved } = lists.get(name) ?? {
    ...{ shape: null, sizes: [], moved: new Map<string, number>() },
  };
  return { shape, sizes: new Map(sizes), moved };
};

/** The place in the history of the browser, as the router calls it. */
export function placeInHistory(): string | null {
  const state: unknown = window.history.state;
  if (typeof state !== "object" || state === null) return null;
  if (!("__TSR_key" in state)) return null;
  return typeof state.__TSR_key === "string" ? state.__TSR_key : null;
}

/** With how far it had moved, where people may come back to. */
export const withMoved = (
  moved: Kept["moved"],
  place: string | null,
  by: number,
): Kept["moved"] => {
  if (place === null) return moved;
  const others = Array.from(moved).filter(([other]) => other !== place);
  return new Map([...others, [place, by] as const].slice(-usualListsKept));
};
