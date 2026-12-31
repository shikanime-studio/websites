import type { ECDH } from "node:crypto";
import type { PushPolicy } from "../policy";
import { Buffer } from "node:buffer";
import { createECDH, hkdfSync } from "node:crypto";
import { Duration, Redacted } from "effect";

/** Who sends, as the push services of browsers know it (RFC 8292). */
export interface PushSender {
  /** What a page asks its browser with, as base64url. */
  readonly publicKey: string;
  /** The header of one message to `endpoint`. */
  readonly authorize: (endpoint: string, now: number) => Promise<string>;
}

const base64url = (value: ArrayBuffer | string) =>
  Buffer.from(
    typeof value === "string" ? value : new Uint8Array(value),
  ).toString("base64url");

interface SenderOptions extends Pick<PushPolicy, "headerHoldsFor"> {
  /** Whom a push service can turn to. */
  readonly site: string;
}

/** The keys that come from a secret, always the same from the same one. */
function pairOf(secret: Redacted.Redacted) {
  const pair = createECDH("prime256v1");
  pair.setPrivateKey(
    Buffer.from(
      hkdfSync("sha256", Redacted.value(secret), "", "studio web push", 32),
    ),
  );
  return pair;
}

/** The private key, as what signs takes it. */
function signingKey(pair: ECDH): Promise<CryptoKey> {
  const publicKey = pair.getPublicKey();
  return crypto.subtle.importKey(
    "jwk",
    {
      kty: "EC",
      crv: "P-256",
      d: pair.getPrivateKey("base64url"),
      x: publicKey.subarray(1, 33).toString("base64url"),
      y: publicKey.subarray(33).toString("base64url"),
    },
    { name: "ECDSA", namedCurve: "P-256" },
    false,
    ["sign"],
  );
}

/** Who sends, to which push service, and until when that counts. */
const claimsOf = (
  { site, headerHoldsFor }: SenderOptions,
  endpoint: string,
  now: number,
) =>
  [
    { typ: "JWT", alg: "ES256" },
    {
      aud: new URL(endpoint).origin,
      exp: Math.floor(now / 1000) + Duration.toSeconds(headerHoldsFor),
      sub: site,
    },
  ]
    .map((part) => base64url(JSON.stringify(part)))
    .join(".");

const signatureOf = async (key: CryptoKey, said: string) =>
  base64url(
    await crypto.subtle.sign(
      { name: "ECDSA", hash: "SHA-256" },
      key,
      new TextEncoder().encode(said),
    ),
  );

/**
 * Its key comes from the secret that Accounts has already, so there is not one
 * more to look after. With another secret, each page asks its browser again.
 */
export function pushSender(
  secret: Redacted.Redacted,
  options: SenderOptions,
): PushSender {
  const pair = pairOf(secret);
  const publicKey = pair.getPublicKey("base64url");
  const key = signingKey(pair);
  return {
    publicKey,
    authorize: async (endpoint, now) => {
      const said = claimsOf(options, endpoint, now);
      return `vapid t=${said}.${await signatureOf(await key, said)}, k=${publicKey}`;
    },
  };
}
