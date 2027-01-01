import type { Shape } from "./shape";
import { usualListsKept } from "../usual";

/** How a list was when people left it. */
export interface Kept {
  readonly shape: Shape | null;
  /** How high each row is that was drawn once. */
  readonly sizes: Map<number, number>;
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
  const { shape, sizes } = lists.get(name) ?? { shape: null, sizes: [] };
  return { shape, sizes: new Map(sizes) };
};
