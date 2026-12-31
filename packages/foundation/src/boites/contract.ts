import { SignedIn } from "@shikanime-studio/sdk/session";
import { Schema } from "effect";
import { Rpc, RpcGroup } from "effect/rpc";
import { AccountsAway, NotAllowed } from "../access/contract";

/** Where the server of an app answers its own pages about Boites. */
export const boitesPath = "/rpc/boites";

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
