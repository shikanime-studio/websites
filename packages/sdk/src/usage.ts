import { limits } from "@shikanime-studio/flags/plans";
import { Context, Schema, Struct } from "effect";
import { Rpc, RpcGroup, RpcMiddleware } from "effect/rpc";
import { NotAuthorized } from "./not-authorized";

/**
 * How much of an app someone uses, and how much they may. Accounts shows it for
 * all apps in one page, and each app answers for its own.
 */

/**
 * What Accounts signs into the token that it asks with. It is in no list that
 * an app can ask for, so only Accounts has such a token.
 */
export const usageScope = "accounts.usage.read";

/** Where each app answers the call below. */
export const usagePath = "/rpc/usage";

const Bytes = Schema.Int.check(Schema.isGreaterThanOrEqualTo(0));

/** Something that a plan limits. */
export const LimitedUse = Schema.TaggedStruct("Limited", {
  limit: Schema.Literals(Struct.keys(limits)),
  used: Bytes,
  most: Bytes,
});

/** Files in someone's own Google Drive, where Google says how much fits. */
export const GoogleUse = Schema.TaggedStruct("Google", {
  /** Null when Google does not answer. It counts what is not ours too. */
  room: Schema.NullOr(
    Schema.Struct({ used: Bytes, most: Schema.NullOr(Bytes) }),
  ),
});

export const Use = Schema.Union([LimitedUse, GoogleUse]);
export type UseType = (typeof Use)["Type"];

/** Who it is about, as Accounts knows them. */
export class UsagePerson extends Context.Service<
  UsagePerson,
  { readonly subject: string }
>()("@shikanime-studio/sdk/UsagePerson") {}

/** Refuses everyone but Accounts. */
export class UsageAccess extends RpcMiddleware.Service<
  UsageAccess,
  { provides: UsagePerson }
>()("@shikanime-studio/sdk/UsageAccess", { error: NotAuthorized }) {}

export class UsageRpcs extends RpcGroup.make(
  Rpc.make("usage", { success: Schema.Array(Use) }),
).middleware(UsageAccess) {}
