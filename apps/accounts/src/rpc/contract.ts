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

/** An app that can ask people for their account, for who looks after it. */
export const RegisteredAppData = Schema.Struct({
  clientId: Schema.String,
  name: Schema.NullOr(Schema.String),
  redirects: Schema.Array(Schema.String),
  /** Who registered it, or null for one of the studio's own. */
  maker: Schema.NullOr(Schema.String),
  /** Only who it belongs to can give it a new secret. */
  isOwn: Schema.Boolean,
  isOn: Schema.Boolean,
});
export type RegisteredApp = (typeof RegisteredAppData)["Type"];

/** Their role does not allow it, or not for this app. */
export class NotAllowed extends Schema.TaggedError<NotAllowed>()(
  "NotAllowed",
  {},
) {}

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
  Rpc.make("listApps", {
    success: Schema.Array(RegisteredAppData),
    error: NotAllowed,
  }),
  Rpc.make("switchApp", {
    payload: Schema.Struct({
      clientId: Schema.NonEmptyString,
      isOn: Schema.Boolean,
    }),
    success: Schema.Void,
    error: NotAllowed,
  }),
).middleware(SignedIn);
