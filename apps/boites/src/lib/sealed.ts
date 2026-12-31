import type { Redacted } from "effect";
import { Signature } from "@shikanime-studio/std";
import { Effect } from "effect";

/**
 * Text that is handed out and comes back later. Boites does not keep it: only
 * this server can have signed it, for one purpose.
 */

const Sealed = /^([\w-]+)~([0-9a-f]+)$/i;

/** `text` is of letters, digits, `-` and `_`. */
export const seal = (
  secret: Redacted.Redacted,
  purpose: string,
  text: string,
) =>
  Effect.map(
    Signature.sign(secret, [purpose, text]),
    (signature) => `${text}~${signature}`,
  );

/** The text, when this server sealed it for this purpose. */
export const unseal = Effect.fnUntraced(function* (
  secret: Redacted.Redacted,
  purpose: string,
  sealed: string,
) {
  const [, text, signature] = Sealed.exec(sealed) ?? [];
  if (text === undefined) return null;
  const isOurs = yield* Signature.isSigned(secret, [purpose, text], signature);
  return isOurs ? text : null;
});
