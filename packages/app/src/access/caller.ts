import type { UsableApp } from "./scopes";
import { verifyBearerToken } from "better-auth/oauth2";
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
  Schema.Struct({ sub: Text, client_id: Text }),
);

const Bearer = /^Bearer ([\w.~+/-]+=*)$/i;

const Refusal = Schema.Struct({ statusCode: Schema.Literals([401, 403]) });
const isRefusal = Schema.is(Refusal);

/**
 * Finds who asks `app` for something, from the token that Accounts gave the
 * other app. `null` for a token that is missing, old, made for another app or
 * that does not allow this. It throws when Accounts can't be asked for its
 * keys, which says nothing about the token.
 */
export function callersOf({
  accountsSite,
  app,
  site,
}: {
  accountsSite: string;
  app: UsableApp;
  /** Where this app lives, which its tokens name. */
  site: string;
}) {
  const issuer = `${accountsSite}/api/auth`;
  return async (headers: Headers): Promise<Caller | null> => {
    const [, token] = Bearer.exec(headers.get("authorization") ?? "") ?? [];
    if (token === undefined) return null;
    try {
      const claims = await verifyBearerToken(token, {
        jwksUrl: `${issuer}/jwks`,
        verifyOptions: { issuer, audience: site },
        requiredScopes: [accessScopes[app]],
      });
      return Option.match(readClaims(claims), {
        onNone: () => null,
        onSome: ({ sub, client_id }) => ({
          app: client_id,
          subject: sub,
          token,
        }),
      });
    } catch (error) {
      if (isRefusal(error)) return null;
      throw error;
    }
  };
}
