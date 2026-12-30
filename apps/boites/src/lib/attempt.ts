import { Unavailable } from "@shikanime-studio/vfs";
import { Effect } from "effect";

/** Something that Boites asks its database or its storage. */
export const attempt = <A>(run: () => Promise<A>) =>
  Effect.tryPromise({
    try: run,
    catch: (cause) => new Unavailable({ message: String(cause) }),
  }).pipe(
    // What broke is for the log, not for whoever asks.
    Effect.tapError(({ message }) => Effect.logError("Boites:", message)),
    Effect.mapError(
      () => new Unavailable({ message: "Boites did not answer." }),
    ),
  );

/** Whether D1 refused a row that is there already. */
function isTwice(cause: unknown): boolean {
  for (let error = cause; error instanceof Error; error = error.cause) {
    if (error.message.includes("UNIQUE constraint failed")) return true;
  }
  return false;
}

/** The same for what may be there already: then it changes nothing. */
export const attemptOnce = (run: () => Promise<unknown>) =>
  attempt(() =>
    run().then(
      () => "done" as const,
      (cause: unknown) => {
        if (isTwice(cause)) return "taken" as const;
        throw cause;
      },
    ),
  );
