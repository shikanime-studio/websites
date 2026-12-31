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

const bytesOfKey = async (key: CryptoKey) =>
  new Uint8Array(await crypto.subtle.exportKey("raw", key));

/** The secret that only the two browsers' keys give together. */
async function agree(
  ours: CryptoKey,
  theirs: Uint8Array<ArrayBuffer>,
): Promise<Uint8Array<ArrayBuffer>> {
  const theirKey = await crypto.subtle.importKey(
    "raw",
    theirs,
    curve,
    false,
    [],
  );
  return new Uint8Array(
    await crypto.subtle.deriveBits(
      { name: "ECDH", public: theirKey },
      ours,
      256,
    ),
  );
}

/** `text` as the only part of a message, which its last byte says. */
async function encrypt(
  text: string,
  salt: Uint8Array<ArrayBuffer>,
  secret: Uint8Array<ArrayBuffer>,
): Promise<Uint8Array> {
  const [key, iv] = await Promise.all([
    derive(salt, secret, utf8("Content-Encoding: aes128gcm\0"), 16),
    derive(salt, secret, utf8("Content-Encoding: nonce\0"), 12),
  ]);
  const hidden = await crypto.subtle.encrypt(
    { name: "AES-GCM", iv },
    await crypto.subtle.importKey("raw", key, "AES-GCM", false, ["encrypt"]),
    new Uint8Array(Buffer.concat([utf8(text), Buffer.from([2])])),
  );
  return new Uint8Array(hidden);
}

/** What stands before the message: how to read it (RFC 8188). */
function headerOf(salt: Uint8Array, ours: Uint8Array): Buffer {
  const size = Buffer.alloc(4);
  size.writeUInt32BE(4096);
  return Buffer.concat([salt, size, Buffer.from([ours.length]), ours]);
}

/** What makes a message its own. */
export interface Once {
  readonly keys: CryptoKeyPair;
  readonly salt: Uint8Array<ArrayBuffer>;
}

const makeOnce = async (): Promise<Once> => ({
  keys: await crypto.subtle.generateKey(curve, true, ["deriveBits"]),
  salt: crypto.getRandomValues(new Uint8Array(16)),
});

/**
 * `text` as only that browser can read it, not the push service on the way
 * (RFC 8291). The keys and the salt are new for each message, except in a test.
 */
export async function sealed(
  text: string,
  { publicKey, auth }: PushKeys,
  once?: Once,
): Promise<Uint8Array<ArrayBuffer>> {
  const { keys, salt } = once ?? (await makeOnce());
  const theirs = bytesOf(publicKey);
  const ours = await bytesOfKey(keys.publicKey);
  const shared = await agree(keys.privateKey, theirs);
  const both = Buffer.concat([utf8("WebPush: info\0"), theirs, ours]);
  const secret = await derive(bytesOf(auth), shared, new Uint8Array(both), 32);
  const hidden = await encrypt(text, salt, secret);
  return new Uint8Array(Buffer.concat([headerOf(salt, ours), hidden]));
}
