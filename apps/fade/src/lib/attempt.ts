import { Effect } from "effect";

/**
 * What `run` gives, or `otherwise` when it throws, with why in the log. For
 * browser storage, which can be full or blocked, where Fade goes on without.
 */
export const attempt = <A>(run: () => A, otherwise: A): A =>
  Effect.try({ try: run, catch: (cause) => cause }).pipe(
    Effect.tapError((cause) => Effect.logDebug("Gone on without", cause)),
    Effect.orElseSucceed(() => otherwise),
    Effect.runSync,
  );
