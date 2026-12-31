import { capacityIn } from "@shikanime-studio/std/out-of-capacity";
import { Unavailable } from "@shikanime-studio/vfs";
import { Clock, Effect, identity } from "effect";

/** Something that is asked of the database or the storage. */
export const attempt = <A>(run: () => Promise<A>) =>
  Effect.tryPromise({
    try: run,
    catch: identity,
  }).pipe(
    // What broke is for the log, not for whoever asks.
    Effect.tapError((cause) => Effect.logError("The storage:", String(cause))),
    // All but that there is no more for anyone today, which they are told.
    Effect.catch((cause) =>
      Effect.flatMap(Clock.currentTimeMillis, (now) =>
        Effect.fail(
          new Unavailable({
            message:
              capacityIn(cause, now)?.message ?? "The storage did not answer.",
          }),
        ),
      ),
    ),
  );
