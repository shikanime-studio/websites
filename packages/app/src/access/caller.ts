import type { Access } from "./scopes";
import { verifyJwsAccessToken } from "better-auth/oauth2";
import { Option, Schema } from "effect";
import { accessScopes } from "./scopes";

/** An app that asks for something in someone's name. */
export interface Caller {
  /** The app, as Accounts knows it. */
  readonly app: string;
  /** The person, as Accounts knows them. */
  readonly subject: string;
  /** What it showed. Accounts says more about the person to who has it. */
  readonly token: string;
}

const Text = Schema.String.check(Schema.isMinLength(1));
const readClaims = Schema.decodeUnknownOption(
  Schema.Struct({
    sub: Text,
    client_id: Text,
    scope: Text,
    // Only for who also proves to hold a key, which nobody asks for here.
    cnf: Schema.optional(Schema.Never),
  }),
);

const Bearer = /^Bearer ([\w.~+/-]+=*)$/i;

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

type Keys = Parameters<typeof verifyJwsAccessToken>[1]["jwksFetch"];

/**
 * Finds who asks this app for something, from the token that Accounts gave the
 * other app. `null` for a token that is missing, old, made for another app or
 * that does not allow this. It throws when Accounts can't be asked for its
 * keys, which says nothing about the token.
 */
export function callersOf({
  accountsSite,
  access,
  site,
  keys = `${accountsSite}/api/auth/jwks`,
}: {
  accountsSite: string;
  /** What the token has to allow. */
  access: Access;
  /** Where this app lives, which its tokens name. */
  site: string;
  /** The keys of Accounts, for Accounts itself: it can't call its address. */
  keys?: Keys;
}) {
  const options = {
    jwksFetch: keys,
    verifyOptions: { issuer: `${accountsSite}/api/auth`, audience: site },
  };
  return async (headers: Headers): Promise<Caller | null> => {
    const [, token] = Bearer.exec(headers.get("authorization") ?? "") ?? [];
    // A token that is not signed has not even the form of one that is.
    if (token?.split(".").length !== 3) return null;
    try {
      const claims = readClaims(await verifyJwsAccessToken(token, options));
      if (Option.isNone(claims)) return null;
      const { sub, client_id, scope } = claims.value;
      return scope.split(" ").includes(accessScopes[access])
        ? { app: client_id, subject: sub, token }
        : null;
    } catch (error) {
      if (isRefusal(error)) return null;
      throw error;
    }
  };
}
