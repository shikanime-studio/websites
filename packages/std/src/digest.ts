import { Effect } from "effect";

/**
 * The SHA-256 of text or bytes: 32 bytes that are the same only for the same
 * contents. `Hex` and `Base64Url` of Effect write them as text.
 */
export const sha256 = Effect.fnUntraced(function* (
  contents: string | BufferSource,
) {
  const bytes =
    typeof contents === "string"
      ? new TextEncoder().encode(contents)
      : contents;
  const hash = yield* Effect.promise(() =>
    crypto.subtle.digest("SHA-256", bytes),
  );
  return new Uint8Array(hash);
});
