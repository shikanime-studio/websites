import { NotAuthorized } from "@shikanime-studio/sdk/not-authorized";
import { Context, Schema } from "effect";
import { Rpc, RpcGroup, RpcMiddleware } from "effect/rpc";

/**
 * How a program of the studio on someone's computer and the open tab of an app
 * know that they belong to the same person. Accounts gives both the same key,
 * and each proves to the other that it has it, without a server in between.
 */

/** Where Accounts answers the call below. */
export const localKeyPath = "/rpc/local-key";

/** 32 bytes in hexadecimal, which nobody can guess. */
export const LocalKeySchema = Schema.String.check(
  Schema.isPattern(/^[0-9a-f]{64}$/),
);

/** What Accounts says of someone's key. */
export const LocalAccessSchema = Schema.Union([
  /** Nobody is signed in to Accounts. */
  Schema.TaggedStruct("SignedOut", {}),
  /** They have let no program in, or took that back. */
  Schema.TaggedStruct("NoProgram", {}),
  Schema.TaggedStruct("Allowed", { key: LocalKeySchema }),
]);
export type LocalAccess = typeof LocalAccessSchema.Type;

/** Whose key it is, or null for who is not signed in. */
export class KeyOwner extends Context.Service<
  KeyOwner,
  { readonly person: string | null }
>()("@shikanime-studio/accounts-sdk/KeyOwner") {}

/**
 * Finds whose key it is: by the token of a program, or by the cookies of
 * Accounts for a page. It refuses a token that does not allow this.
 */
export class KeyAccess extends RpcMiddleware.Service<
  KeyAccess,
  { provides: KeyOwner }
>()("@shikanime-studio/accounts-sdk/KeyAccess", { error: NotAuthorized }) {}

export class LocalKeyRpcs extends RpcGroup.make(
  /** The same key each time, until they take the access back. */
  Rpc.make("localAccess", { success: LocalAccessSchema }),
).middleware(KeyAccess) {}
