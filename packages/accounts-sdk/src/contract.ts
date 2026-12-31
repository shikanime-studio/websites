import { SignedIn } from "@shikanime-studio/sdk/session";
import { Schema, Struct } from "effect";
import { Rpc, RpcGroup } from "effect/rpc";
import { CreditClosed } from "./credit";
import { DeviceSchema, DeviceStateSchema, PushAddress } from "./devices";
import {
  AddressRefused,
  EmailNewsChoiceSchema,
  EmailNewsSchema,
  EmailUnavailable,
} from "./email-news";
import { oneTapApps } from "./one-tap";
import {
  AddedEurosSchema,
  CheckoutSchema,
  CreditFull,
  OwnCreditSchema,
  PaymentsAway,
} from "./own-credit";
import { AppUsage } from "./usage";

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
export class AccountsRpcs extends RpcGroup.make(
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
  /** Whether people find them by their name. */
  Rpc.make("findable", { success: Schema.Boolean }),
  Rpc.make("setFindable", {
    payload: Schema.Struct({ findable: Schema.Boolean }),
    success: Schema.Void,
  }),
  /** What they use of each app that has limits. */
  Rpc.make("getUsage", { success: Schema.Array(AppUsage) }),
  /** What they have to pay with, and what it went to. */
  Rpc.make("getCredit", { success: OwnCreditSchema }),
  /** Starts a payment, and says where Stripe takes it. */
  Rpc.make("addCredit", {
    payload: Schema.Struct({ euros: AddedEurosSchema }),
    success: CheckoutSchema,
    error: Schema.Union([CreditClosed, CreditFull, PaymentsAway]),
  }),
  /** Whether a browser shows news when no app is open. */
  Rpc.make("getDevice", {
    payload: Schema.Struct({ endpoint: Schema.NullOr(PushAddress) }),
    success: DeviceStateSchema,
  }),
  Rpc.make("keepDevice", { payload: DeviceSchema, success: Schema.Void }),
  Rpc.make("forgetDevice", {
    payload: Schema.Struct({ endpoint: PushAddress }),
    success: Schema.Void,
  }),
  /** Whether they get news by email too. */
  Rpc.make("getEmailNews", { success: EmailNewsSchema }),
  Rpc.make("setEmailNews", {
    payload: EmailNewsChoiceSchema,
    success: Schema.Void,
    error: Schema.Union([AddressRefused, EmailUnavailable]),
  }),
).middleware(SignedIn) {}
