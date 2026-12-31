import { Schema } from "effect";

/**
 * What someone can be in the studio. It imports no file of this package, so
 * that the scripts of Accounts can read it with Node alone.
 */
export const RoleSchema = Schema.Literals(["user", "developer", "admin"]);
export type Role = typeof RoleSchema.Type;
