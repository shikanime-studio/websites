import type { ReadError, WriteError } from "./errors";
import type { Again } from "./usual";
import { Effect, Schedule, Schema } from "effect";
import { ReadErrors, Unavailable, WriteErrors } from "./errors";
import { usualAgain } from "./usual";

/** What the clients of a server that keeps files have in common. */

const isWriteError = Schema.is(Schema.Union(WriteErrors));
const isReadError = Schema.is(Schema.Union(ReadErrors));

/** What is not an answer of a server is a server that did not answer. */
export const unavailable = (cause: unknown) =>
  new Unavailable({ message: String(cause) });
/** What broke down there is not the browser of who asks. */
const fromThere = <E extends WriteError>(error: E): E | Unavailable =>
  error._tag === "Unavailable" && error.where
    ? new Unavailable({ message: error.message })
    : error;
export const asWriteError = (cause: unknown): WriteError =>
  isWriteError(cause) ? fromThere(cause) : unavailable(cause);
export const asReadError = (cause: unknown): ReadError =>
  isReadError(cause) ? fromThere(cause) : unavailable(cause);

/** What the browser knows for sure. No other place says anything. */
const isOffline = () => globalThis.navigator?.onLine === false;

/** For what does no harm when it is done twice. */
export const patiently = <A, R>(
  request: Effect.Effect<A, unknown, R>,
  { pause, times }: Again = usualAgain,
) =>
  request.pipe(
    Effect.mapError(asWriteError),
    Effect.retry({
      schedule: Schedule.exponential(pause),
      times,
      while: ({ _tag }) => _tag === "Unavailable",
    }),
  );

/**
 * The same, for what someone waits for, and that is done on their device when
 * there is no connection. It is tried only once then.
 */
export const patientlyOnline = <A, R>(
  request: Effect.Effect<A, unknown, R>,
  again: Again = usualAgain,
) =>
  Effect.suspend(() =>
    isOffline()
      ? Effect.mapError(request, asWriteError)
      : patiently(request, again),
  );
