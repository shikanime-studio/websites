import type { ReadError, WriteError } from "./errors";
import { Effect, Schedule, Schema } from "effect";
import { ReadErrors, Unavailable, WriteErrors } from "./errors";

/** What the clients of a server that keeps files have in common. */

const isWriteError = Schema.is(Schema.Union(WriteErrors));
const isReadError = Schema.is(Schema.Union(ReadErrors));

/** What is not an answer of a server is a server that did not answer. */
export const unavailable = (cause: unknown) =>
  new Unavailable({ message: String(cause) });
export const asWriteError = (cause: unknown): WriteError =>
  isWriteError(cause) ? cause : unavailable(cause);
export const asReadError = (cause: unknown): ReadError =>
  isReadError(cause) ? cause : unavailable(cause);

/** Again after 0.5, 1, 2 and 4 seconds, for a network that comes and goes. */
const Patience = Schedule.exponential("500 millis");
const Retries = 4;
/** For what does no harm when it is done twice. */
export const patiently = <A, R>(request: Effect.Effect<A, unknown, R>) =>
  request.pipe(
    Effect.mapError(asWriteError),
    Effect.retry({
      schedule: Patience,
      times: Retries,
      while: ({ _tag }) => _tag === "Unavailable",
    }),
  );
