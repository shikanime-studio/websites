import type { AccountsClient } from "../auth/server";
import { Clock, Effect, Schema } from "effect";

const Token = Schema.Struct({
  access_token: Schema.NonEmptyString,
  expires_in: Schema.Number,
});

/** A token is not used for its last minute, as a call takes a moment. */
const margin = 60_000;

/**
 * The token with which an app's server speaks to Accounts in its own name, for
 * what is not about someone who is signed in.
 */
export function ownToken(
  { accountsSite, clientId, clientSecret }: AccountsClient,
  scope: string,
  send: typeof fetch = (input, init) => fetch(input, init),
) {
  // Only the value is kept from one request to the next: a Worker can't wait
  // for what another request asked.
  let kept: { token: string; until: number } | null = null;

  const ask = Effect.gen(function* () {
    const answer = yield* Effect.tryPromise((signal) =>
      send(`${accountsSite}/api/auth/oauth2/token`, {
        method: "POST",
        body: new URLSearchParams({
          grant_type: "client_credentials",
          client_id: clientId,
          client_secret: clientSecret,
          scope,
        }),
        signal,
      }).then((response): Promise<unknown> => response.json()),
    );
    const { access_token: token, expires_in: seconds } =
      yield* Schema.decodeUnknownEffect(Token)(answer);
    const now = yield* Clock.currentTimeMillis;
    kept = { token, until: now + seconds * 1000 - margin };
    return token;
  });

  return {
    /** The last one while it lasts, or a new one. */
    token: Effect.flatMap(Clock.currentTimeMillis, (now) =>
      kept && kept.until > now ? Effect.succeed(kept.token) : ask,
    ),
    /** After a refusal: Accounts may no longer take the one that is kept. */
    forget: Effect.sync(() => {
      kept = null;
    }),
  };
}
