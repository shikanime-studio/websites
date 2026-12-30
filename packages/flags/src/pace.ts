import { Effect } from "effect";

/** The part of Cloudflare's rate limiting binding that is used. */
export interface Pace {
  limit: (asked: { key: string }) => Promise<{ success: boolean }>;
}

/**
 * Whether someone asks for more than the pace that `ratelimits` of
 * `wrangler.jsonc` sets, against bursts. Cloudflare counts in each of its
 * places apart and not to the last one, so it is no way to count what a plan
 * allows: `takeUse` is. Without an answer nobody is held up.
 */
export const isTooFast = (
  pace: Pace | undefined,
  person: string,
): Effect.Effect<boolean> =>
  pace
    ? Effect.tryPromise(() => pace.limit({ key: person })).pipe(
        Effect.map(({ success }) => !success),
        Effect.tapError((error) => Effect.logError("No pace:", error)),
        Effect.orElseSucceed(() => false),
      )
    : Effect.succeed(false);
