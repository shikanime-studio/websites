/** What a call to Better Auth from a page comes back with when it is refused. */
export interface AuthError {
  message?: string | undefined;
  /** Only there once `authWords` has put `message` in the reader's language. */
  originalMessage?: unknown;
}

/**
 * Why Better Auth refused, in the language of the reader. What it has no
 * translation for is in English, so the app says it in its own words instead.
 */
export const refusalOf = (error: AuthError, own: string): string =>
  typeof error.originalMessage === "string" && error.message
    ? error.message
    : own;
