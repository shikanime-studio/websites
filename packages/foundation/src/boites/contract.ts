import { SignedIn } from "@shikanime-studio/sdk/session";
import { Schema } from "effect";
import { Rpc, RpcGroup } from "effect/rpc";

/** Where the server of an app answers its own pages about Boites. */
export const boitesPath = "/rpc/boites";

/** They did not let the app use their files in Boites, or not any more. */
export class NotAllowed extends Schema.TaggedError<NotAllowed>()(
  "NotAllowed",
  {},
) {}

/** Accounts did not renew it. Why is in the logs of the server. */
export class AccountsAway extends Schema.TaggedError<AccountsAway>()(
  "AccountsAway",
  {},
) {}

const AccessSchema = Schema.Struct({
  /** For Boites and nothing else, and for some minutes. */
  token: Schema.NonEmptyString,
  /** For how much longer, in milliseconds. */
  lasts: Schema.Finite,
  /** Whose files they are, by their id in Accounts. */
  person: Schema.NonEmptyString,
});
export type Access = typeof AccessSchema.Type;

/**
 * What a page needs to ask Boites itself. Files go straight there, and not
 * through the server of the app.
 */
export class BoitesAccessRpcs extends RpcGroup.make(
  Rpc.make("access", {
    success: AccessSchema,
    error: Schema.Union([NotAllowed, AccountsAway]),
  }),
).middleware(SignedIn) {}
