import { Deferred, Effect } from "effect";

/**
 * Runs one thing at a time under a name, across all pages of this site in this
 * browser, in the order that they asked. The others wait.
 */
export const withLock =
  (locks: LockManager, name: string) =>
  <A, E, R>(effect: Effect.Effect<A, E, R>): Effect.Effect<A, E, R> =>
    Effect.uninterruptibleMask((restore) =>
      Effect.gen(function* () {
        const waiting = new AbortController();
        const over = yield* Deferred.make<void>();
        const held = Effect.callback<void>((resume) => {
          locks
            .request(name, { signal: waiting.signal }, () => {
              resume(Effect.void);
              // The browser can still give it to who was called off just
              // before. It is over then, so the lock is let go at once.
              // eslint-disable-next-line no-restricted-syntax
              return Effect.runPromise(Deferred.await(over));
            })
            // Called off while it waited.
            .catch(() => {});
        });
        const letGo = Effect.andThen(
          Effect.sync(() => waiting.abort()),
          Deferred.succeed(over, undefined),
        );
        return yield* Effect.ensuring(
          restore(Effect.andThen(held, effect)),
          letGo,
        );
      }),
    );
