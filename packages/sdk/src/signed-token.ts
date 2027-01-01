import { verifyJwsAccessToken } from "better-auth/oauth2";
import { Effect, Option, Schema } from "effect";
import { AppAway } from "./ask";

const Text = Schema.String.check(Schema.isMinLength(1));

/**
 * How a signed token starts. Better Auth breaks on one that starts otherwise,
 * with an error that looks like one of our own.
 */
const readHeader = Schema.decodeUnknownOption(
  Schema.StringFromBase64Url.pipe(
    Schema.decodeTo(Schema.fromJsonString(Schema.Struct({ alg: Text }))),
  ),
);

/** What is wrong with the token itself, and not with asking for the keys. */
const isRefusal = Schema.is(
  Schema.Struct({
    code: Schema.Literals([
      "ERR_JOSE_ALG_NOT_ALLOWED",
      "ERR_JOSE_NOT_SUPPORTED",
      "ERR_JWKS_NO_MATCHING_KEY",
      "ERR_JWS_INVALID",
      "ERR_JWS_SIGNATURE_VERIFICATION_FAILED",
      "ERR_JWT_CLAIM_VALIDATION_FAILED",
      "ERR_JWT_EXPIRED",
      "ERR_JWT_INVALID",
    ]),
  }),
);

export type TokenKeys = Parameters<typeof verifyJwsAccessToken>[1]["jwksFetch"];

/** Where a token comes from, and what it is for. */
export interface Signed {
  readonly accountsSite: string;
  /** Who has to read it. */
  readonly audience: string;
  /** The kind that its header has to say, when there is more than one. */
  readonly typ?: string;
  /** The keys of Accounts, for Accounts itself: it can't call its address. */
  readonly keys?: TokenKeys | undefined;
}

/**
 * What a token says that Accounts signed, not yet read. `null` for one that is
 * old, or signed by or for others. `AppAway` is Accounts that can't be asked for
 * its keys, which says nothing about the token.
 */
export const readSigned = (
  token: string,
  {
    accountsSite,
    audience,
    typ,
    keys = `${accountsSite}/api/auth/jwks`,
  }: Signed,
): Effect.Effect<unknown, AppAway> => {
  const [header, ...rest] = token.split(".");
  // A token that is not signed has not even the form of one that is.
  if (rest.length !== 2 || Option.isNone(readHeader(header))) {
    return Effect.succeed(null);
  }
  const issuer = `${accountsSite}/api/auth`;
  return Effect.tryPromise({
    try: () =>
      verifyJwsAccessToken(token, {
        jwksFetch: keys,
        verifyOptions: { issuer, audience, ...(typ !== undefined && { typ }) },
      }),
    catch: (cause) => cause,
  }).pipe(
    Effect.catch((cause) =>
      isRefusal(cause)
        ? Effect.succeed(null)
        : Effect.fail(new AppAway({ cause })),
    ),
  );
};
