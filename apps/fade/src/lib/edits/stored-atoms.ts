import type { AtomRegistry } from "effect/reactivity/AtomRegistry";
import { keepAlive, make } from "effect/reactivity/Atom";

/** How often this page stored edits, and which time was the last of a photo. */
export interface Stored {
  readonly count: number;
  readonly lastOf: ReadonlyMap<string, number>;
}

export const storedAtom = keepAlive(
  make<Stored>({ count: 0, lastOf: new Map() }),
);

/** Edits of this photo were stored, whether made here or on another device. */
export const noteStored = (registry: AtomRegistry, key: string): void =>
  registry.update(storedAtom, ({ count, lastOf }) => ({
    count: count + 1,
    lastOf: new Map(lastOf).set(key, count + 1),
  }));
