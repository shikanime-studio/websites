/**
 * The page where they sign in, or what takes them there. Null on that page,
 * which greys the key.
 */
export type SignIn = string | (() => void | Promise<void>) | null;

/** What a key to sign in does, for Astryx's `Button`. */
export function wayIn(signIn: SignIn) {
  if (signIn === null) return { isDisabled: true };
  return typeof signIn === "string"
    ? { href: signIn }
    : { clickAction: signIn };
}
