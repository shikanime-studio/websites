import { Unavailable } from "@shikanime-studio/vfs";
import { Effect } from "effect";

/** Something that is asked of the database or the storage. */
export const attempt = <A>(run: () => Promise<A>) =>
  Effect.tryPromise({
    try: run,
    catch: (cause) => new Unavailable({ message: String(cause) }),
  }).pipe(
    // What broke is for the log, not for whoever asks.
    Effect.tapError(({ message }) => Effect.logError("The storage:", message)),
    Effect.mapError(
      () => new Unavailable({ message: "The storage did not answer." }),
    ),
  );
