import { Clock, Effect, Semaphore } from "effect";

/** What lets a page ask Boites, for some minutes. */
interface Lasting {
  readonly token: string;
  /** For how much longer, in milliseconds. */
  readonly lasts: number;
}

/** A request that begins now should not find it expired. */
const Margin = 30_000;

/**
 * Keeps what lets this page reach files in Boites, in memory only, and asks for
 * another one when it is old.
 */
export const makeRenewed = <A extends Lasting, E, R>(
  ask: Effect.Effect<A, E, R>,
) => {
  let kept: (A & { readonly until: number }) | null = null;
  const forget: Effect.Effect<void> = Effect.sync(() => {
    kept = null;
  });
  const renew = Effect.gen(function* () {
    const now = yield* Clock.currentTimeMillis;
    const given = yield* ask;
    kept = { ...given, until: now + given.lasts };
    return kept;
  }).pipe(Effect.tapError(() => forget));

  /** Many requests can need it at once, and one of them asks. */
  const turn = Semaphore.makeUnsafe(1);
  return {
    current: turn.withPermit(
      Effect.gen(function* () {
        const now = yield* Clock.currentTimeMillis;
        return kept !== null && kept.until - Margin > now ? kept : yield* renew;
      }),
    ),
    /** Whether it was there the last time, for what can't wait. */
    isKept: (): boolean => kept !== null,
    forget,
  };
};
