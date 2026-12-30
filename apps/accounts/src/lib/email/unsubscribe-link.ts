import { Buffer } from "node:buffer";
import { createHmac, hkdfSync, timingSafeEqual } from "node:crypto";
import { Redacted } from "effect";

/** The links that end someone's emails without a sign-in. */
export interface Unsubscribing {
  /** The last part of the address of their page. */
  readonly tokenOf: (userId: string) => string;
  /** Whose token it is, or null for one that Accounts did not make. */
  readonly ownerOf: (token: string) => string | null;
}

/**
 * Its key comes from the secret that Accounts has already. A token can do no
 * more than end the emails, so it stays good for as long as an email is kept.
 */
export function unsubscribeLinks(secret: Redacted.Redacted): Unsubscribing {
  const key = Buffer.from(
    hkdfSync(
      "sha256",
      Redacted.value(secret),
      "",
      "studio email unsubscribe",
      32,
    ),
  );
  const signatureOf = (userId: string) =>
    createHmac("sha256", key).update(userId).digest();
  return {
    tokenOf: (userId) =>
      [Buffer.from(userId), signatureOf(userId)]
        .map((part) => part.toString("base64url"))
        .join("."),
    ownerOf: (token) => {
      const [name, signature, ...more] = token.split(".");
      if (!name || !signature || more.length > 0) return null;
      const userId = Buffer.from(name, "base64url").toString();
      const given = Buffer.from(signature, "base64url");
      const right = signatureOf(userId);
      return given.length === right.length && timingSafeEqual(given, right)
        ? userId
        : null;
    },
  };
}
