import { Buffer } from "node:buffer";

/** What a browser gives with its address, as base64url. */
export interface PushKeys {
  readonly publicKey: string;
  readonly auth: string;
}

const curve = { name: "ECDH", namedCurve: "P-256" };
const utf8 = (text: string) => new TextEncoder().encode(text);
const bytesOf = (text: string) =>
  new Uint8Array(Buffer.from(text, "base64url"));

async function derive(
  salt: Uint8Array<ArrayBuffer>,
  from: Uint8Array<ArrayBuffer>,
  info: Uint8Array<ArrayBuffer>,
  length: number,
): Promise<Uint8Array<ArrayBuffer>> {
  const key = await crypto.subtle.importKey("raw", from, "HKDF", false, [
    "deriveBits",
  ]);
  return new Uint8Array(
    await crypto.subtle.deriveBits(
      { name: "HKDF", hash: "SHA-256", salt, info },
      key,
      length * 8,
    ),
  );
}

/**
 * `text` as only that browser can read it, not the push service on the way
 * (RFC 8291). The keys and the salt are new for each message, except in a test.
 */
export async function sealed(
  text: string,
  { publicKey, auth }: PushKeys,
  once?: { keys: CryptoKeyPair; salt: Uint8Array<ArrayBuffer> },
): Promise<Uint8Array<ArrayBuffer>> {
  const theirs = bytesOf(publicKey);
  const keys =
    once?.keys ??
    (await crypto.subtle.generateKey(curve, true, ["deriveBits"]));
  const salt = once?.salt ?? crypto.getRandomValues(new Uint8Array(16));
  const ours = new Uint8Array(
    await crypto.subtle.exportKey("raw", keys.publicKey),
  );
  const shared = new Uint8Array(
    await crypto.subtle.deriveBits(
      {
        name: "ECDH",
        public: await crypto.subtle.importKey("raw", theirs, curve, false, []),
      },
      keys.privateKey,
      256,
    ),
  );
  const both = new Uint8Array(
    Buffer.concat([utf8("WebPush: info\0"), theirs, ours]),
  );
  const secret = await derive(bytesOf(auth), shared, both, 32);
  const [key, iv] = await Promise.all([
    derive(salt, secret, utf8("Content-Encoding: aes128gcm\0"), 16),
    derive(salt, secret, utf8("Content-Encoding: nonce\0"), 12),
  ]);
  const hidden = await crypto.subtle.encrypt(
    { name: "AES-GCM", iv },
    await crypto.subtle.importKey("raw", key, "AES-GCM", false, ["encrypt"]),
    // The last byte says that nothing follows.
    new Uint8Array(Buffer.concat([utf8(text), Buffer.from([2])])),
  );
  const size = Buffer.alloc(4);
  size.writeUInt32BE(4096);
  return new Uint8Array(
    Buffer.concat([
      salt,
      size,
      Buffer.from([ours.length]),
      ours,
      new Uint8Array(hidden),
    ]),
  );
}
