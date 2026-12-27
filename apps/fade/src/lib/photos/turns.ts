import { Deferred, Effect } from "effect";

/** Work that takes turns: a few at once, and the nearest first. */
export interface Turns {
  /**
   * Waits for a turn to do this. The distance is asked for at each turn, so
   * that it can change meanwhile. What is infinitely far keeps waiting.
   */
  readonly take: <A, E, R>(
    work: Effect.Effect<A, E, R>,
    distance: () => number,
  ) => Effect.Effect<A, E, R>;
  /** Asks for the distances again. Call it when some of them have changed. */
  readonly look: () => void;
}

interface Waiting {
  readonly distance: () => number;
  readonly turn: Deferred.Deferred<void>;
}

export function makeTurns(atOnce: number): Turns {
  // A set gives them back in the order they came, which settles a draw.
  const waiting = new Set<Waiting>();
  let free = atOnce;

  const nearest = (): Waiting | undefined => {
    let found: Waiting | undefined;
    let least = Infinity;
    for (const one of waiting) {
      const distance = one.distance();
      if (distance < least) [found, least] = [one, distance];
    }
    return found;
  };
  const look = () => {
    while (free > 0) {
      const next = nearest();
      if (!next) return;
      waiting.delete(next);
      free--;
      Deferred.doneUnsafe(next.turn, Effect.void);
    }
  };
  const release = Effect.sync(() => {
    free++;
    look();
  });

  return {
    look,
    take: (work, distance) =>
      Effect.uninterruptibleMask((restore) =>
        Effect.suspend(() => {
          const one: Waiting = { distance, turn: Deferred.makeUnsafe() };
          waiting.add(one);
          look();
          return restore(Deferred.await(one.turn)).pipe(
            // It may have been given its turn at the same moment.
            Effect.onInterrupt(() =>
              Effect.suspend(() =>
                waiting.delete(one) ? Effect.void : release,
              ),
            ),
            Effect.andThen(Effect.ensuring(restore(work), release)),
          );
        }),
      ),
  };
}
