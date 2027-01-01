import type { AccountsClient } from "./accounts-client";
import { Clock, Duration, Effect, Redacted, Schema } from "effect";
import { FetchHttpClient } from "effect/http";
import { usualTokenMargin } from "./usual";

const Token = Schema.Struct({
  access_token: Schema.NonEmptyString,
  expires_in: Schema.Number,
});

/** Accounts gave this app no token, or none that can be read. */
export class NoOwnToken extends Schema.TaggedError<NoOwnToken>()("NoOwnToken", {
  cause: Schema.Defect(),
}) {}

export interface OwnToken {
  /** The one at hand, or a new one when that is about to end. */
  readonly get: Effect.Effect<string, NoOwnToken>;
  /** For one that is refused, although it is not over. */
  readonly forget: Effect.Effect<void>;
}

/** A token for what an app does in its own name, with nobody signed in. */
export function ownToken({
  accounts: { accountsSite, clientId, clientSecret },
  scope,
  site,
  margin = usualTokenMargin,
}: {
  readonly accounts: AccountsClient;
  readonly scope: string;
  /** The app that is asked. It can then check the token without Accounts. */
  readonly site?: string;
  /** How long before its end a token is no longer used. */
  readonly margin?: Duration.Input;
}): OwnToken {
  // Only the value is kept from one request to the next: a Worker can't wait
  // for what another request asked.
  let kept: { token: string; until: number } | null = null;

  const ask = Effect.gen(function* () {
    const send = yield* FetchHttpClient.Fetch;
    const secret = yield* clientSecret;
    const answer = yield* Effect.tryPromise((signal) =>
      send(`${accountsSite}/api/auth/oauth2/token`, {
        method: "POST",
        body: new URLSearchParams({
          grant_type: "client_credentials",
          client_id: clientId,
          client_secret: Redacted.value(secret),
          scope,
          ...(site !== undefined && { resource: site }),
        }),
        signal,
      }).then((response): Promise<unknown> => response.json()),
    );
    const { access_token: token, expires_in: seconds } =
      yield* Schema.decodeUnknownEffect(Token)(answer);
    const now = yield* Clock.currentTimeMillis;
    kept = { token, until: now + seconds * 1000 - Duration.toMillis(margin) };
    return token;
  }).pipe(Effect.mapError((cause) => new NoOwnToken({ cause })));

  return {
    get: Effect.flatMap(Clock.currentTimeMillis, (now) =>
      kept && kept.until > now ? Effect.succeed(kept.token) : ask,
    ),
    forget: Effect.sync(() => {
      kept = null;
    }),
  };
}
