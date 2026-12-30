import type { useStudioWords } from "@shikanime-studio/design/i18n";
import { NotAuthorized } from "@shikanime-studio/sdk/not-authorized";
import { NotSignedIn } from "@shikanime-studio/sdk/session";
import { TooFast } from "@shikanime-studio/sdk/too-fast";
import { Cause, Effect, Match, Option, Schema } from "effect";
import { RpcClientError } from "effect/rpc/RpcClientError";
import { ChangeFailed, ChangeLost } from "./failed-change";

/** Better Auth did not answer at all. */
export class AuthAway extends Schema.TaggedError<AuthAway>()("AuthAway", {
  cause: Schema.Defect(),
}) {}

/** Better Auth answered, and said no. */
export class AuthRefused extends Schema.TaggedError<AuthRefused>()(
  "AuthRefused",
  {
    status: Schema.Number,
    /** In the language of the reader, or null where there is no translation. */
    words: Schema.NullOr(Schema.String),
    /** What Better Auth calls it, for the log. */
    code: Schema.NullOr(Schema.String),
  },
) {}

/** What any call can meet, so that no app has to have words for it. */
const CommonError = Schema.Union([
  RpcClientError,
  NotSignedIn,
  NotAuthorized,
  TooFast,
  AuthAway,
  AuthRefused,
  ChangeFailed,
  ChangeLost,
  // An atom that ended without anything in it.
  Schema.instanceOf(Cause.NoSuchElementError),
]);
export type Common = typeof CommonError.Type;
const isCommon = Schema.is(CommonError);

/** The words of the studio in one language. */
export type StudioWords = ReturnType<typeof useStudioWords>;

/** What the page knows, next to the error. */
export interface Reader {
  readonly words: StudioWords;
  readonly isOnline: boolean;
}

/** The server was not reached, or it was, by a page that is too old for it. */
const away = ({ words, isOnline }: Reader, isTooOld: boolean) => {
  if (!isOnline) return words.failedOffline;
  return isTooOld ? words.failedTooOld : words.failedNoAnswer;
};

const refused = (
  { words }: Reader,
  { status, words: own }: AuthRefused,
): string => {
  if (own !== null) return own;
  if (status === 401) return words.failedNotSignedIn;
  if (status === 403) return words.failedNotAllowed;
  return status === 429 ? words.failedTooFast : words.failedUnknown;
};

const commonWords = (reader: Reader) =>
  Match.typeTags<Common, string>()({
    AuthAway: () => away(reader, false),
    AuthRefused: (error) => refused(reader, error),
    ChangeFailed: () => reader.words.failedUnknown,
    ChangeLost: () => away(reader, false),
    NoSuchElementError: () => away(reader, false),
    NotAuthorized: () => reader.words.failedNotAllowed,
    NotSignedIn: () => reader.words.failedNotSignedIn,
    RpcClientError: ({ reason }) =>
      away(reader, reason._tag === "RpcClientDefect"),
    TooFast: () => reader.words.failedTooFast,
  });

/**
 * What to tell someone when something failed: what went wrong, and what helps.
 *
 * `own` has the words for each error that only this feature has. Written with
 * `Match.typeTags`, it does not compile while one is missing. A defect is a
 * mistake of ours, which nobody can be told more about: it is logged.
 */
export function toWords<E>(
  cause: Cause.Cause<E | Common>,
  own: (error: E) => string,
  reader: Reader,
): string {
  const error = Option.getOrNull(Cause.findErrorOption(cause));
  if (error === null) return reader.words.failedUnknown;
  return isCommon(error) ? commonWords(reader)(error) : own(error);
}

/** Puts what nobody has words for in the log, with where it came from. */
export const logDefect = <E>(cause: Cause.Cause<E>): Effect.Effect<void> =>
  Cause.hasDies(cause)
    ? Effect.logError("Something failed in a way nobody planned for", cause)
    : Effect.void;

/** For a feature whose errors all have words already. */
export const nothingOwn = (error: never): never => error;

/** What Better Auth's client comes back with. */
interface AuthAnswer<A> {
  readonly data: A;
  readonly error: {
    readonly status?: number | undefined;
    readonly code?: string | undefined;
    readonly message?: string | undefined;
    /** Only there once `message` is in the reader's language. */
    readonly originalMessage?: unknown;
  } | null;
}

/** Asks Better Auth from a page, with what it refuses as an error. */
export const askAuth = <A>(ask: () => Promise<AuthAnswer<A>>) =>
  Effect.tryPromise({
    try: ask,
    catch: (cause) => new AuthAway({ cause }),
  }).pipe(
    Effect.flatMap(({ data, error }) =>
      error === null
        ? Effect.succeed(data)
        : Effect.fail(
            new AuthRefused({
              status: error.status ?? 0,
              code: error.code ?? null,
              words:
                typeof error.originalMessage === "string"
                  ? (error.message ?? null)
                  : null,
            }),
          ),
    ),
  );
