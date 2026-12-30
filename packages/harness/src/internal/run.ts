import type { Effect } from "effect";

/**
 * Runs an effect for a library that waits for promises. It comes from a
 * `FiberSet`, so nothing goes on once the conversation is closed.
 */
export type Run = <A, E>(
  effect: Effect.Effect<A, E>,
  options?: Effect.RunOptions & {
    readonly propagateInterruption?: boolean | undefined;
  },
) => Promise<A>;
