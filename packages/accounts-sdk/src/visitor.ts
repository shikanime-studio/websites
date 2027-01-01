import { StudioUserSchema, Visited } from "@shikanime-studio/sdk/session";
import { Schema } from "effect";
import { Rpc, RpcGroup } from "effect/rpc";

/** Where Accounts answers the calls below. */
export const visitorPath = "/rpc/visitor";

/**
 * What the studio's own site asks of Accounts, as it keeps no accounts itself.
 * The cookies of Accounts say who is there.
 */
export class VisitorRpcs extends RpcGroup.make(
  /** Who is signed in to Accounts, or null. */
  Rpc.make("whoIsHere", { success: Schema.NullOr(StudioUserSchema) }),
  /** Ends their session in Accounts, and in every app that came from it. */
  Rpc.make("signOut", { success: Schema.Void }),
).middleware(Visited) {}

/** A page of the studio's site, and never one of another. */
export const SitePath = Schema.String.check(
  Schema.isMaxLength(200),
  Schema.isPattern(/^\/(?!\/)[\w\-/]*$/),
);

/** Where they sign in, to come back to `path` of the studio's site. */
export const siteSignIn = (accountsSite: string, path: string): string =>
  `${accountsSite}/login?${new URLSearchParams({ site: path }).toString()}`;
