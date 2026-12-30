import { Schema } from "effect";

/** What a call to Better Auth from a page comes back with when it is refused. */
export const AuthErrorSchema = Schema.Struct({
  message: Schema.optional(Schema.String),
  /** Only there once `authWords` has put `message` in the reader's language. */
  originalMessage: Schema.optional(Schema.Unknown),
});
export type AuthError = typeof AuthErrorSchema.Type;

/**
 * Why Better Auth refused, in the language of the reader. What it has no
 * translation for is in English, so the app says it in its own words instead.
 */
export const refusalOf = (error: AuthError, own: string): string =>
  typeof error.originalMessage === "string" && error.message
    ? error.message
    : own;
