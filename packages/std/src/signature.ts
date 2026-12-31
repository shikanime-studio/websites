import { Effect, Option, Redacted, Schema } from "effect";

/**
 * What only this server can have written, so that it can hand something out and
 * believe it when it comes back, without keeping it.
 */

const encoder = new TextEncoder();
const algorithm = { name: "HMAC", hash: "SHA-256" };

const Hex = Schema.Uint8ArrayFromHex;
const readHex = Schema.decodeUnknownOption(Hex);
const writeHex = Schema.encodeSync(Hex);

const keyOf = (secret: Redacted.Redacted) =>
  Effect.promise(() =>
    crypto.subtle.importKey(
      "raw",
      encoder.encode(Redacted.value(secret)),
      algorithm,
      false,
      ["sign", "verify"],
    ),
  );

/** What it is for comes first, so that one is never taken for another. */
export type Signed = readonly [purpose: string, ...about: (string | null)[]];

const bytesOf = (signed: Signed) => encoder.encode(JSON.stringify(signed));

/** The signature of this server, in hexadecimal. */
export const sign = Effect.fnUntraced(function* (
  secret: Redacted.Redacted,
  signed: Signed,
) {
  const key = yield* keyOf(secret);
  const signature = yield* Effect.promise(() =>
    crypto.subtle.sign(algorithm, key, bytesOf(signed)),
  );
  return writeHex(new Uint8Array(signature));
});

/** Whether this server signed it, for this and nothing else. */
export const isSigned = Effect.fnUntraced(function* (
  secret: Redacted.Redacted,
  signed: Signed,
  signature: unknown,
) {
  const read = readHex(signature);
  if (Option.isNone(read)) return false;
  const key = yield* keyOf(secret);
  return yield* Effect.promise(() =>
    crypto.subtle.verify(
      algorithm,
      key,
      new Uint8Array(read.value),
      bytesOf(signed),
    ),
  );
});
