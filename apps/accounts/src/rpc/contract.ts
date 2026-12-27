import { SignedIn } from "@shikanime-studio/app/auth/session";
import { Schema } from "effect";
import { Rpc, RpcGroup } from "effect/rpc";

export const AuthorizedClientData = Schema.Struct({
  clientId: Schema.String,
  name: Schema.NullOr(Schema.String),
  scopes: Schema.Array(Schema.String),
  authorizedAt: Schema.NullOr(Schema.String),
});

export type AuthorizedClient = (typeof AuthorizedClientData)["Type"];

/** What only the owner of the account may see and do. */
export const group = RpcGroup.make(
  Rpc.make("listAuthorizedClients", {
    success: Schema.Array(AuthorizedClientData),
  }),
  Rpc.make("revokeClientAccess", {
    payload: Schema.Struct({ clientId: Schema.NonEmptyString }),
    success: Schema.Void,
  }),
).middleware(SignedIn);
