import { SignedIn } from "@shikanime-studio/app/auth/session";
import { oneTapApps } from "@shikanime-studio/app/one-tap";
import { Schema, Struct } from "effect";
import { Rpc, RpcGroup } from "effect/rpc";

export const AuthorizedClientData = Schema.Struct({
  clientId: Schema.String,
  name: Schema.NullOr(Schema.String),
  scopes: Schema.Array(Schema.String),
  authorizedAt: Schema.NullOr(Schema.String),
});

export type AuthorizedClient = (typeof AuthorizedClientData)["Type"];

/** The studio's own apps, which one tap lets use the account. */
export const OneTapApp = Schema.Literals(Struct.keys(oneTapApps));

/** What only the owner of the account may see and do. */
export const group = RpcGroup.make(
  Rpc.make("listAuthorizedClients", {
    success: Schema.Array(AuthorizedClientData),
  }),
  Rpc.make("allowApp", {
    payload: Schema.Struct({ app: OneTapApp }),
    success: Schema.Void,
  }),
  Rpc.make("revokeClientAccess", {
    payload: Schema.Struct({ clientId: Schema.NonEmptyString }),
    success: Schema.Void,
  }),
).middleware(SignedIn);
