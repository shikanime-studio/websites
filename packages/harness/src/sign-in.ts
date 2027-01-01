import { Effect, Layer, Redacted, Schema } from "effect";
import { Digest, SecureRandom } from "effect/crypto";
import { Base64Url } from "effect/encoding";
import { failedAs, failureOf } from "./internal/answer-status";
import { Access, ProviderId } from "./own-key";

/**
 * Getting a key by signing in at a provider, with nothing to copy. The person
 * goes to a page of the provider, which sends them back to a page of the app with
 * a code. Only who began the sign-in can change that code for a key, so it is
 * worth nothing to a server that sees it.
 */

/** What the app keeps from the start of a sign-in to its end. */
export const Begun = Schema.Struct({
  provider: ProviderId,
  /** The page of the app that the provider sends the person back to. */
  returnTo: Schema.String,
  /** Shows the provider that the end belongs to the start. */
  verifier: Schema.RedactedFromValue(Schema.String),
  /** Shows the app the same: someone else's link back has another one. */
  state: Schema.NonEmptyString,
});
export type Begun = typeof Begun.Type;

/**
 * The person came back without a code, or with one that is not of a start here,
 * or the provider could not go on.
 */
export class SignInFailed extends Schema.TaggedError<SignInFailed>()(
  "SignInFailed",
  { reason: Schema.Literals(["calledOff", "notBegun", "broken"]) },
) {}

const secret = Effect.map(
  Effect.flatMap(SecureRandom.SecureRandom, (random) => random.randomBytes(32)),
  Base64Url.encode,
);

const layer = Layer.mergeAll(
  SecureRandom.layerWebCrypto,
  Digest.layerWebCrypto,
);

/** Where an app has to serve its `clientDocument`. */
export const clientPath = "/.well-known/oauth-cimd";

/** The app is known by the address of that document, so it needs no account. */
const clientOf = (returnTo: string) => new URL(clientPath, returnTo).href;

/** What the app says of itself to providers that ask its site who it is. */
export const clientDocument = (name: string, returnTo: string) => ({
  client_id: clientOf(returnTo),
  client_name: name,
  client_uri: new URL("/", returnTo).href,
  redirect_uris: [returnTo],
  token_endpoint_auth_method: "none",
});

/**
 * Starts a sign-in, after which the person comes back to `returnTo`. It holds
 * until it has ended well, so an app can lead there more than once with the same
 * one, from any of its tabs.
 */
export const begin = Effect.fn("SignIn.begin")(function* (
  provider: ProviderId,
  returnTo: string,
) {
  const verifier = Redacted.make(yield* secret);
  const begun: Begun = { provider, returnTo, verifier, state: yield* secret };
  return begun;
}, Effect.provide(layer));

/** Where to send the person. */
export const addressOf = Effect.fn("SignIn.addressOf")(function* ({
  provider,
  returnTo,
  verifier,
  state,
}: Begun) {
  const digest = yield* Effect.flatMap(Digest.Digest, (digests) =>
    digests.digest(
      Digest.sha256,
      new TextEncoder().encode(Redacted.value(verifier)),
    ),
  );
  const proof = {
    code_challenge: Base64Url.encode(digest),
    code_challenge_method: "S256",
    state,
  };
  switch (provider) {
    case "openrouter":
      return `https://openrouter.ai/auth?${new URLSearchParams({
        callback_url: returnTo,
        ...proof,
      })}`;
    case "huggingface":
      return `https://huggingface.co/oauth/authorize?${new URLSearchParams({
        client_id: clientOf(returnTo),
        redirect_uri: returnTo,
        response_type: "code",
        // Only to ask models, and nothing of what the person has there.
        scope: "openid inference-api",
        ...proof,
      })}`;
  }
}, Effect.provide(layer));

/** Changes the code for the key, each in the way of the provider. */
const exchange = (
  { provider, returnTo, verifier }: Begun,
  code: string,
): readonly [address: string, sent: RequestInit] => {
  const code_verifier = Redacted.value(verifier);
  switch (provider) {
    case "openrouter":
      return [
        "https://openrouter.ai/api/v1/auth/keys",
        {
          headers: { "content-type": "application/json" },
          body: JSON.stringify({
            ...{ code, code_verifier, code_challenge_method: "S256" },
          }),
        },
      ];
    case "huggingface":
      return [
        "https://huggingface.co/oauth/token",
        {
          body: new URLSearchParams({
            ...{ grant_type: "authorization_code", code, code_verifier },
            ...{ client_id: clientOf(returnTo), redirect_uri: returnTo },
          }),
        },
      ];
  }
};

const Returned = Schema.Struct({
  code: Schema.NonEmptyString,
  state: Schema.String,
});
const readReturned = Schema.decodeUnknownEffect(Returned);

const Given = Schema.Union([
  Schema.Struct({ key: Schema.String }),
  Schema.Struct({ access_token: Schema.String }),
]);
const readGiven = Schema.decodeUnknownEffect(Given);
const readAccess = Schema.decodeEffect(Access);

/** Why the person came back without a code. */
const whyNoCode = (search: URLSearchParams) => {
  const error = search.get("error") ?? "access_denied";
  return error === "access_denied" ? "calledOff" : "broken";
};

/**
 * Ends one of the sign-ins that began here, with the search part of the address
 * that the person came back to.
 */
export const end = Effect.fn("SignIn.end")(function* (
  all: ReadonlyArray<Begun>,
  search: string,
) {
  const returned = new URLSearchParams(search);
  const { code, state } = yield* readReturned(
    Object.fromEntries(returned),
  ).pipe(
    Effect.mapError(() => new SignInFailed({ reason: whyNoCode(returned) })),
  );
  const begun = all.find((one) => one.state === state);
  if (!begun) {
    return yield* Effect.fail(new SignInFailed({ reason: "notBegun" }));
  }
  const [address, sent] = exchange(begun, code);
  const response = yield* Effect.tryPromise({
    try: (signal) => fetch(address, { method: "POST", ...sent, signal }),
    catch: () => failedAs("away"),
  });
  if (!response.ok)
    return yield* Effect.flatMap(failureOf(response), Effect.fail);
  return yield* Effect.tryPromise(() => response.json()).pipe(
    Effect.flatMap(readGiven),
    Effect.flatMap((given) =>
      readAccess({
        provider: begun.provider,
        key: "key" in given ? given.key : given.access_token,
      }),
    ),
    Effect.mapError(() => failedAs("unreadable")),
  );
});
