import type { ProviderId } from "./own-key";
import { Effect, Layer, Redacted, Schema } from "effect";
import { Digest, SecureRandom } from "effect/crypto";
import { Base64Url } from "effect/encoding";
import { failedAs, failureOf } from "./internal/answer-status";
import { OwnKey, providers } from "./own-key";

/**
 * Getting a key by signing in at a provider, with nothing to copy. The person
 * goes to a page of the provider, which sends them back to a page of the app with
 * a code. Only who began the sign-in can change that code for a key, so it is
 * worth nothing to a server that sees it.
 */

const provider = "openrouter" satisfies ProviderId;
const Site = "https://openrouter.ai";

/** What the app keeps from the start of a sign-in to its end. */
export const Begun = Schema.Struct({
  /** Shows the provider that the end belongs to the start. */
  verifier: Schema.RedactedFromValue(Schema.String),
  /** Shows the app the same: someone else's link back has another one. */
  state: Schema.NonEmptyString,
});
export type Begun = typeof Begun.Type;

/** The person came back without a code, or with one that is not of this start. */
export class SignInFailed extends Schema.TaggedError<SignInFailed>()(
  "SignInFailed",
  { reason: Schema.Literals(["calledOff", "notBegun"]) },
) {}

const secret = Effect.map(
  Effect.flatMap(SecureRandom.SecureRandom, (random) => random.randomBytes(32)),
  Base64Url.encode,
);

const layer = Layer.mergeAll(
  SecureRandom.layerWebCrypto,
  Digest.layerWebCrypto,
);

/**
 * Starts a sign-in. It holds until it has ended well, so an app can lead there more
 * than once with the same one, from any of its tabs.
 */
export const begin: Effect.Effect<Begun> = Effect.gen(function* () {
  return { verifier: Redacted.make(yield* secret), state: yield* secret };
}).pipe(Effect.provide(layer), Effect.withSpan("SignIn.begin"));

/** Where to send the person, who comes back to `returnTo`. */
export const addressOf = Effect.fn("SignIn.addressOf")(function* (
  { verifier, state }: Begun,
  returnTo: string,
) {
  const challenge = yield* Effect.flatMap(Digest.Digest, (digests) =>
    digests.digest(
      Digest.sha256,
      new TextEncoder().encode(Redacted.value(verifier)),
    ),
  );
  const search = new URLSearchParams({
    callback_url: returnTo,
    code_challenge: Base64Url.encode(challenge),
    code_challenge_method: "S256",
    state,
  });
  return `${Site}/auth?${search}`;
}, Effect.provide(layer));

const Returned = Schema.Struct({
  code: Schema.NonEmptyString,
  state: Schema.String,
});
const readReturned = Schema.decodeUnknownEffect(Returned);

const Given = Schema.Struct({ key: Schema.String });
const readGiven = Schema.decodeUnknownEffect(Given);
const readOwn = Schema.decodeEffect(OwnKey);

/**
 * Ends the sign-in with the search part of the address that the person came back
 * to. The key begins with the first model of the provider.
 */
export const end = Effect.fn("SignIn.end")(function* (
  begun: Begun | null,
  search: string,
) {
  const { code, state } = yield* readReturned(
    Object.fromEntries(new URLSearchParams(search)),
  ).pipe(Effect.mapError(() => new SignInFailed({ reason: "calledOff" })));
  if (state !== begun?.state) {
    return yield* Effect.fail(new SignInFailed({ reason: "notBegun" }));
  }
  const response = yield* Effect.tryPromise({
    try: (signal) =>
      fetch(`${Site}/api/v1/auth/keys`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          code,
          code_verifier: Redacted.value(begun.verifier),
          code_challenge_method: "S256",
        }),
        signal,
      }),
    catch: () => failedAs("away"),
  });
  if (!response.ok) return yield* Effect.flip(failureOf(response));
  return yield* Effect.tryPromise(() => response.json()).pipe(
    Effect.flatMap(readGiven),
    Effect.flatMap(({ key }) =>
      readOwn({ provider, model: providers[provider].models[0].id, key }),
    ),
    Effect.mapError(() => failedAs("unreadable")),
  );
});
