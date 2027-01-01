import type { Access } from "@shikanime-studio/sdk/scopes";
import type { Duration } from "effect";
import { accessProviderOf } from "@shikanime-studio/sdk/scopes";
import { Effect, Schema } from "effect";
import { usualBegin } from "../usual";

/** Better Auth of the app did not say where to go. */
export class BeginFailed extends Schema.TaggedError<BeginFailed>()(
  "BeginFailed",
  { cause: Schema.Defect() },
) {}

const Started = Schema.Struct({ url: Schema.String });
const readStarted = Schema.decodeUnknownEffect(Started);

/** Signing in to this app, or allowing it something in another one. */
export type Wanted = "account" | Access;

const doorOf = (wanted: Wanted) =>
  wanted === "account"
    ? { path: "/api/auth/sign-in/social", provider: "accounts" }
    : { path: "/api/auth/link-social", provider: accessProviderOf(wanted) };

/**
 * Where Accounts asks someone for it. They come back to `back`, which has an
 * `error` in its address when they said no.
 */
export const beginAt = (
  wanted: Wanted,
  back: string,
  { within = usualBegin }: { readonly within?: Duration.Input } = {},
): Effect.Effect<string, BeginFailed> => {
  const { path, provider } = doorOf(wanted);
  const refused = `${back}${back.includes("?") ? "&" : "?"}error=refused`;
  return Effect.tryPromise(async (signal) => {
    const answer = await fetch(path, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        provider,
        callbackURL: back,
        errorCallbackURL: refused,
        disableRedirect: true,
      }),
      signal,
    });
    const body: unknown = await answer.json();
    return body;
  }).pipe(
    Effect.flatMap(readStarted),
    Effect.timeout(within),
    Effect.map(({ url }) => url),
    Effect.mapError((cause) => new BeginFailed({ cause })),
  );
};
