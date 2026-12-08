import { Schema } from "effect";
import { Rpc, RpcGroup } from "effect/rpc";

// eslint-disable-next-line unicorn/throw-new-error -- Schema error class declaration, not a throw site
export class Unauthorized extends Schema.TaggedError<Unauthorized>()(
  "Unauthorized",
  {},
) {}

export const AuthorizedClientData = Schema.Struct({
  clientId: Schema.String,
  name: Schema.NullOr(Schema.String),
  scopes: Schema.Array(Schema.String),
  authorizedAt: Schema.NullOr(Schema.String),
});

export type AuthorizedClient = (typeof AuthorizedClientData)["Type"];

export const group = RpcGroup.make(
  Rpc.make("isSignedIn", { success: Schema.Boolean }),
  Rpc.make("requireSession", {
    success: Schema.Boolean,
    error: Unauthorized,
  }),
  Rpc.make("listAuthorizedClients", {
    success: Schema.Array(AuthorizedClientData),
    error: Unauthorized,
  }),
  Rpc.make("revokeClientAccess", {
    payload: Schema.Struct({ clientId: Schema.NonEmptyString }),
    success: Schema.Void,
    error: Unauthorized,
  }),
);
