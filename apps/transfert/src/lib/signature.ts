import { Option, Redacted, Schema } from "effect";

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
  crypto.subtle.importKey(
    "raw",
    encoder.encode(Redacted.value(secret)),
    algorithm,
    false,
    ["sign", "verify"],
  );

/** What it is for comes first, so that one is never taken for another. */
export type Signed = readonly [purpose: string, ...about: (string | null)[]];

const bytesOf = (signed: Signed) => encoder.encode(JSON.stringify(signed));

export async function sign(
  secret: Redacted.Redacted,
  signed: Signed,
): Promise<string> {
  const signature = await crypto.subtle.sign(
    algorithm,
    await keyOf(secret),
    bytesOf(signed),
  );
  return writeHex(new Uint8Array(signature));
}

export async function isSigned(
  secret: Redacted.Redacted,
  signed: Signed,
  signature: unknown,
): Promise<boolean> {
  const read = readHex(signature);
  return (
    Option.isSome(read) &&
    (await crypto.subtle.verify(
      algorithm,
      await keyOf(secret),
      new Uint8Array(read.value),
      bytesOf(signed),
    ))
  );
}
