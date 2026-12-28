import { Effect, Semaphore } from "effect";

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

/** Waits for the lock, and answers with what lets go of it. */
const hold = (locks: LockManager, name: string) =>
  Effect.callback<() => void>((resume) => {
    const waiting = new AbortController();
    let letGo = () => {};
    const held = () =>
      new Promise<void>((resolve) => {
        letGo = resolve;
        resume(Effect.succeed(resolve));
      });
    locks
      .request(name, { signal: waiting.signal }, held)
      // Nobody waits for it any more.
      .catch(() => {});
    return Effect.sync(() => {
      waiting.abort();
      letGo();
    });
  });

/** Across all pages of this site in this browser. */
export const browserTurn = (
  name: string,
  locks: LockManager | undefined = globalThis.navigator?.locks,
): Turn => {
  if (!locks) return pageTurn();
  return (effect) =>
    Effect.uninterruptibleMask((restore) =>
      Effect.flatMap(restore(hold(locks, name)), (letGo) =>
        Effect.ensuring(restore(effect), Effect.sync(letGo)),
      ),
    );
};
