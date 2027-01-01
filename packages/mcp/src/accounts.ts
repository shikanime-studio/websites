import type { Duration } from "effect";
import { programsClient } from "@shikanime-studio/sdk/assistants";
import { Clock, Effect, Schema } from "effect";
import { FetchHttpClient } from "effect/http";

/** What a program asks Accounts for, to speak for who is signed in. */

export interface AccountsOptions {
  readonly accountsSite: string;
  /** For Accounts to answer. */
  readonly accounts: Duration.Input;
}

/** Accounts says no, such as to a sign-in that was taken back. */
export class NotGiven extends Schema.TaggedError<NotGiven>()("NotGiven", {}) {}

const Tokens = Schema.Struct({
  access_token: Schema.NonEmptyString,
  expires_in: Schema.Finite,
  refresh_token: Schema.NonEmptyString,
});

/** What lets a program in everywhere, for a few minutes. */
export interface Pass {
  readonly token: string;
  /** When it ends, in milliseconds since 1970. */
  readonly until: number;
  /** Gets the next one, once. */
  readonly renewal: string;
}

/**
 * Gives a pass for a code or for the renewal of the last one. It fails with
 * `NotGiven` only when Accounts refuses, and otherwise with what went wrong on
 * the way there.
 */
export const passFor = Effect.fnUntraced(function* (
  { accountsSite, accounts }: AccountsOptions,
  grant: Readonly<Record<string, string>>,
) {
  const send = yield* FetchHttpClient.Fetch;
  const asked = yield* Clock.currentTimeMillis;
  const response = yield* Effect.tryPromise((signal) =>
    send(`${accountsSite}/api/auth/oauth2/token`, {
      method: "POST",
      body: new URLSearchParams({ client_id: programsClient, ...grant }),
      signal,
    }),
  ).pipe(Effect.timeout(accounts));
  if (response.status === 400 || response.status === 401) {
    return yield* new NotGiven();
  }
  const said = yield* Effect.tryPromise((): Promise<unknown> =>
    response.json(),
  );
  const given = yield* Schema.decodeUnknownEffect(Tokens)(said);
  return {
    token: given.access_token,
    until: asked + given.expires_in * 1000,
    renewal: given.refresh_token,
  } satisfies Pass;
});
