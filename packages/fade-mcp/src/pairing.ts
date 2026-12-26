import { Effect, Result } from "effect";
import { Hex } from "effect/encoding";

/**
 * The code that a user copies from the assistant into Fade. It keeps other
 * websites from posing as Fade, and other programs from posing as the bridge.
 */

/** No I, L, O or U, which are easily taken for others. */
const Alphabet = "0123456789ABCDEFGHJKMNPQRSTVWXYZ";
const Length = 16;

const GroupOfFour = /(.{4})(?=.)/g;
const Separator = /[\s-]/g;
const LikeOne = /[IL]/g;

const bytesOf = (text: string) => new TextEncoder().encode(text);

export const makeCode = Effect.sync(() =>
  // 256 is a multiple of 32, so every letter is as likely as the others.
  Array.from(
    crypto.getRandomValues(new Uint8Array(Length)),
    (byte) => Alphabet[byte % 32],
  ).join(""),
);

/** Something new to prove the code with, so that no proof works twice. */
export const makeNonce = Effect.sync(() => Hex.random(16));

/** In groups of four, to read it. */
export const showCode = (code: string): string =>
  code.replaceAll(GroupOfFour, "$1-");

/** A code as it was typed or pasted, or `null` when it cannot be one. */
export function readCode(text: string): string | null {
  const code = text
    .toUpperCase()
    .replaceAll(Separator, "")
    .replaceAll("O", "0")
    .replaceAll(LikeOne, "1");
  const isCode =
    code.length === Length && [...code].every((c) => Alphabet.includes(c));
  return isCode ? code : null;
}

export interface Nonces {
  readonly bridge: string;
  readonly page: string;
}

const messageOf = (side: keyof Nonces, { bridge, page }: Nonces) =>
  bytesOf(JSON.stringify([side, bridge, page]));

const keyOf = (code: string) =>
  crypto.subtle.importKey(
    "raw",
    bytesOf(code),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign", "verify"],
  );

/** What only a side that knows the code can say. */
export const prove = (code: string, side: keyof Nonces, nonces: Nonces) =>
  Effect.promise(async () => {
    const proof = await crypto.subtle.sign(
      "HMAC",
      await keyOf(code),
      messageOf(side, nonces),
    );
    return Hex.encode(new Uint8Array(proof));
  });

export const isProven = (
  code: string,
  side: keyof Nonces,
  nonces: Nonces,
  proof: string,
) =>
  Effect.promise(async () => {
    const bytes = Hex.decode(proof);
    if (Result.isFailure(bytes)) return false;
    // Takes as long for every wrong proof.
    return crypto.subtle.verify(
      "HMAC",
      await keyOf(code),
      new Uint8Array(bytes.success),
      messageOf(side, nonces),
    );
  });
