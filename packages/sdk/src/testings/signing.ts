import type { TokenKeys } from "../signed-token";

/** Signs tokens as Accounts does, for the tests of what checks them. */

const base64url = (bytes: Uint8Array) =>
  btoa(String.fromCharCode(...bytes))
    .replaceAll("+", "-")
    .replaceAll("/", "_")
    .replaceAll("=", "");
/** A part of a token. */
export const encoded = (value: unknown): string =>
  base64url(new TextEncoder().encode(JSON.stringify(value)));

const Curve = { name: "ECDSA", namedCurve: "P-256" };

/** A time from now, as tokens have it. */
export const inSeconds = (offset: number): number =>
  Math.floor(Date.now() / 1000) + offset;

export interface Signer {
  readonly signed: (claims: object) => Promise<string>;
  /** What others check its tokens with. */
  readonly keys: Extract<TokenKeys, () => unknown>;
}

/** One who signs with a key of their own. */
export async function makeSigner(): Promise<Signer> {
  const pair = await crypto.subtle.generateKey(Curve, true, ["sign", "verify"]);
  const key = await crypto.subtle.exportKey("jwk", pair.publicKey);
  return {
    signed: async (claims) => {
      const body = `${encoded({ alg: "ES256", kid: "ours" })}.${encoded(claims)}`;
      const signature = await crypto.subtle.sign(
        { name: "ECDSA", hash: "SHA-256" },
        pair.privateKey,
        new TextEncoder().encode(body),
      );
      return `${body}.${base64url(new Uint8Array(signature))}`;
    },
    keys: () =>
      Promise.resolve({
        keys: [{ ...key, kty: "EC", kid: "ours", alg: "ES256" }],
      }),
  };
}
