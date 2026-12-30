import { askAuth } from "@shikanime-studio/foundation/failure";
import { Effect, Schema } from "effect";
import { authClient } from "./auth-client";

const Registered = Schema.Struct({
  client_id: Schema.NonEmptyString,
  client_secret: Schema.NonEmptyString,
});

/** Without a secret in its answer, Better Auth is not what we know. */
const secretOf = <A>(name: string, ask: Parameters<typeof askAuth<A>>[0]) =>
  askAuth(ask).pipe(
    Effect.flatMap((data) =>
      Effect.orDie(Schema.decodeUnknownEffect(Registered)(data)),
    ),
    Effect.map(({ client_id: id, client_secret: secret }) => ({
      name,
      id,
      secret,
    })),
  );

/** Registers an app that signs people in, as those of the studio do. */
export const registerApp = (name: string, addresses: string[]) =>
  secretOf(name, () =>
    authClient.oauth2.createClient({
      client_name: name,
      redirect_uris: addresses,
      scope: "openid profile email offline_access",
      token_endpoint_auth_method: "client_secret_post",
      grant_types: ["authorization_code", "refresh_token"],
      response_types: ["code"],
    }),
  );

/** Gives an app a new secret, and ends the one it has. */
export const renewSecret = (name: string, clientId: string) =>
  secretOf(name, () =>
    authClient.oauth2.client.rotateSecret({ client_id: clientId }),
  );
