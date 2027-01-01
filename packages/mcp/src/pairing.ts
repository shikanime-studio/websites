import { Effect, Result } from "effect";
import { Hex } from "effect/encoding";

/**
 * How a program and the tab of an app each prove that they know the same
 * secret, without saying it. It keeps other websites from posing as the app,
 * and other programs from posing as the bridge.
 */

const bytesOf = (text: string) => new TextEncoder().encode(text);

/** Something new to prove the secret with, so that no proof works twice. */
export const makeNonce = Effect.sync(() => Hex.random(16));

export interface Nonces {
  readonly bridge: string;
  readonly page: string;
}

const messageOf = (side: keyof Nonces, { bridge, page }: Nonces) =>
  bytesOf(JSON.stringify([side, bridge, page]));

const keyOf = (secret: string) =>
  crypto.subtle.importKey(
    "raw",
    bytesOf(secret),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign", "verify"],
  );

/** What only a side that knows the secret can say. */
export const prove = (secret: string, side: keyof Nonces, nonces: Nonces) =>
  Effect.promise(async () => {
    const proof = await crypto.subtle.sign(
      "HMAC",
      await keyOf(secret),
      messageOf(side, nonces),
    );
    return Hex.encode(new Uint8Array(proof));
  });

export const isProven = (
  secret: string,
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
      await keyOf(secret),
      new Uint8Array(bytes.success),
      messageOf(side, nonces),
    );
  });
