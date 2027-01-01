import { createHash, randomBytes } from "node:crypto";
import { Schema } from "effect";
import { createAuth } from "../lib/auth";
import { SITE } from "../lib/config";
import { cookieOf } from "./cookies";

const person = { email: "ann@example.com", password: "a-long-password" };

const Redirect = Schema.Struct({ url: Schema.String });
export const Tokens = Schema.Struct({
  access_token: Schema.String,
  expires_in: Schema.Number,
  refresh_token: Schema.optionalKey(Schema.String),
});

interface Program {
  /** How Accounts knows what asks. */
  readonly client: string;
  /** Where it gets its answer. */
  readonly back: string;
}

interface Asked extends Partial<Program> {
  readonly scope: string;
  readonly resource?: string;
}

const proof = () => {
  const verifier = randomBytes(32).toString("base64url");
  const challenge = createHash("sha256").update(verifier).digest("base64url");
  return { verifier, challenge };
};

/** Someone who is signed in, with a program that asks to be let in. */
export async function visitor(program: Program) {
  const auth = createAuth();
  const signedUp = await auth.api.signUpEmail({
    body: { ...person, name: "Ann" },
    asResponse: true,
  });
  const cookie = cookieOf(signedUp.headers);
  const { verifier, challenge } = proof();

  const ask = ({ scope, resource, ...own }: Asked) => {
    const { client, back } = { ...program, ...own };
    const query = new URLSearchParams({
      client_id: client,
      redirect_uri: back,
      response_type: "code",
      code_challenge: challenge,
      code_challenge_method: "S256",
      state: "anything",
      scope,
      ...(resource !== undefined && { resource }),
    });
    return auth.handler(
      new Request(`${SITE}/api/auth/oauth2/authorize?${query}`, {
        headers: { cookie },
      }),
    );
  };

  /** Says yes on the page that the program was sent to. */
  const allow = async (asked: Response) => {
    const { search } = new URL(asked.headers.get("location") ?? "", SITE);
    const answer = await auth.handler(
      new Request(`${SITE}/api/auth/oauth2/consent`, {
        method: "POST",
        headers: { cookie, origin: SITE, "content-type": "application/json" },
        body: JSON.stringify({ accept: true, oauth_query: search.slice(1) }),
      }),
    );
    const { url } = Schema.decodeUnknownSync(Redirect)(await answer.json());
    return new URL(url);
  };

  const exchange = async (code: string, resource?: string) => {
    const answer = await auth.handler(
      new Request(`${SITE}/api/auth/oauth2/token`, {
        method: "POST",
        body: new URLSearchParams({
          grant_type: "authorization_code",
          client_id: program.client,
          redirect_uri: program.back,
          code_verifier: verifier,
          code,
          ...(resource !== undefined && { resource }),
        }),
      }),
    );
    return Schema.decodeUnknownSync(Tokens)(await answer.json());
  };

  const renew = (renewal: string) =>
    auth.handler(
      new Request(`${SITE}/api/auth/oauth2/token`, {
        method: "POST",
        body: new URLSearchParams({
          grant_type: "refresh_token",
          client_id: program.client,
          refresh_token: renewal,
        }),
      }),
    );
  return { auth, cookie, ask, allow, exchange, renew };
}
