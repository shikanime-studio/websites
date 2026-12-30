import type { Effect } from "effect";
import { BrowserLock } from "@shikanime-studio/std/browser";
import { Semaphore } from "effect";

/** Runs one thing at a time, and lets the others wait. */
export type Turn = <A, E, R>(
  effect: Effect.Effect<A, E, R>,
) => Effect.Effect<A, E, R>;

/** Within this page. */
export const pageTurn = (): Turn => {
  const semaphore = Semaphore.makeUnsafe(1);
  return (effect) => Semaphore.withPermit(semaphore, effect);
};

/** One turn for each name, within this page. */
export const turnsByName = () => {
  const turns = new Map<string, Turn>();
  return (name: string): Turn => {
    const turn = turns.get(name) ?? pageTurn();
    turns.set(name, turn);
    return turn;
  };
};

/** Across all pages of this site in this browser. */
export const browserTurn = (
  name: string,
  locks: LockManager | undefined = globalThis.navigator?.locks,
): Turn => (locks ? BrowserLock.withLock(locks, name) : pageTurn());
