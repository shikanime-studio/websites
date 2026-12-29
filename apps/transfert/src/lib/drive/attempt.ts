import { Unavailable } from "@shikanime-studio/vfs";
import { Effect } from "effect";

/** Something the drive asks its database or its storage. */
export const attempt = <A>(run: () => Promise<A>) =>
  Effect.tryPromise({
    try: run,
    catch: (cause) => new Unavailable({ message: String(cause) }),
  }).pipe(
    // What broke is for the log, not for whoever asks.
    Effect.tapError(({ message }) => Effect.logError("The drive:", message)),
    Effect.mapError(
      () => new Unavailable({ message: "The drive did not answer." }),
    ),
  );
