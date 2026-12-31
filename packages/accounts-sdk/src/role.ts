import { Schema } from "effect";

/**
 * What someone can be in the studio. It imports no file of this package, so
 * that the scripts of Accounts can read it with Node alone.
 */
export const RoleSchema = Schema.Literals([
  "user",
  "support",
  "developer",
  "admin",
]);
export type Role = typeof RoleSchema.Type;

/** What a role can allow in another app than Accounts, as thing and action. */
export const StudioRightSchema = Schema.Literals(["ticket:treat"]);
export type StudioRight = typeof StudioRightSchema.Type;
