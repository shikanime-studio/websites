import type { Effect as Effects, Success } from "effect/Effect";
import type { AccountsOptions, Pass } from "./accounts";
import type { Kept, keyFile } from "./key-file";
import { Clock, Duration, Effect, Semaphore } from "effect";
import { passFor } from "./accounts";

export interface TokenOptions extends AccountsOptions {
  /** A pass this near its end may not last until an app reads it. */
  readonly margin: Duration.Input;
}

interface Held extends Pass {
  /** Whose it is. Somebody else may have signed in since. */
  readonly key: string;
}

/**
 * Gives a token for the apps online, and gets the next one before it ends. It
 * is null for nobody, for who took the access back, and without a connection.
 */
export const makeToken = Effect.fnUntraced(function* (
  { margin, ...options }: TokenOptions,
  { read, write }: Success<typeof keyFile>,
): Effect.fn.Return<Effects<string | null>> {
  const oneByOne = yield* Semaphore.make(1);
  let held: Held | null = null;

  /** Leaves what another program, or another sign-in, kept meanwhile. */
  const replace = Effect.fnUntraced(function* (
    old: Kept,
    renewal: string | null,
  ) {
    const now = yield* read;
    if (now?.renewal === old.renewal) yield* write({ key: old.key, renewal });
  });

  const renew = Effect.fnUntraced(
    function* (kept: Kept, renewal: string) {
      const pass = yield* passFor(options, {
        grant_type: "refresh_token",
        refresh_token: renewal,
      });
      yield* replace(kept, pass.renewal);
      held = { ...pass, key: kept.key };
      return pass.token;
    },
    (effect, kept) =>
      effect.pipe(
        Effect.catchTag("NotGiven", () =>
          // What is kept for this computer goes on without it.
          Effect.as(replace(kept, null), null),
        ),
        Effect.catch((error) =>
          Effect.as(Effect.logDebug("Accounts is out of reach:", error), null),
        ),
      ),
  );

  return Effect.gen(function* () {
    const kept = yield* read;
    if (kept?.renewal == null) return null;
    const now = yield* Clock.currentTimeMillis;
    if (held?.key === kept.key && held.until - Duration.toMillis(margin) > now)
      return held.token;
    return yield* renew(kept, kept.renewal);
  }).pipe(oneByOne.withPermit);
});
