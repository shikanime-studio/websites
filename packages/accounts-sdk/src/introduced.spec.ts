// @vitest-environment node
import { Buffer } from "node:buffer";
import { Effect } from "effect";
import * as fc from "fast-check";
import { beforeAll, expect, it } from "vitest";
import { introducedTo } from "./introduced";
import { introductionScope } from "./introduction";

const accountsSite = "https://accounts.test";
const site = "https://support.test";

const base64url = (bytes: Uint8Array) =>
  Buffer.from(bytes).toString("base64url");
const encoded = (value: unknown) =>
  base64url(new TextEncoder().encode(JSON.stringify(value)));
const inSeconds = (offset: number) => Math.floor(Date.now() / 1000) + offset;

let pair: CryptoKeyPair;
let jwks: { keys: Array<JsonWebKey & { kid: string }> };

beforeAll(async () => {
  pair = await crypto.subtle.generateKey(
    { name: "ECDSA", namedCurve: "P-256" },
    true,
    ["sign", "verify"],
  );
  const key = await crypto.subtle.exportKey("jwk", pair.publicKey);
  jwks = { keys: [{ ...key, kid: "k", alg: "ES256" }] };
});

/** What the app makes of claims that Accounts signed. */
async function read(claims: object) {
  const body = `${encoded({ alg: "ES256", kid: "k" })}.${encoded(claims)}`;
  const signature = await crypto.subtle.sign(
    { name: "ECDSA", hash: "SHA-256" },
    pair.privateKey,
    new TextEncoder().encode(body),
  );
  const token = `${body}.${base64url(new Uint8Array(signature))}`;
  const find = introducedTo({
    accountsSite,
    site,
    keys: () => Promise.resolve(jwks),
  });
  return Effect.runPromise(
    find(new Headers({ authorization: `Bearer ${token}` })),
  );
}

const person = fc.record({
  sub: fc.uuid(),
  name: fc.string({ unit: "grapheme" }),
  email: fc.emailAddress(),
});

const signedFor = (who: object) => ({
  iss: `${accountsSite}/api/auth`,
  aud: site,
  client_id: "accounts",
  scope: introductionScope,
  exp: inSeconds(60),
  ...who,
});

it("knows whom Accounts introduced", async () => {
  await fc.assert(
    fc.asyncProperty(person, async (who) => {
      const { sub: subject, name, email } = who;
      expect(await read(signedFor(who))).toEqual({ subject, name, email });
    }),
    { numRuns: 30 },
  );
});

it("knows nobody by a token for something else", async () => {
  const spoiled = fc.constantFrom<object>(
    { aud: "https://other.test" },
    { exp: inSeconds(-60) },
    { iss: "https://elsewhere.test/api/auth" },
    { scope: "openid profile email" },
    { email: undefined },
  );
  await fc.assert(
    fc.asyncProperty(person, spoiled, async (who, change) => {
      expect(await read({ ...signedFor(who), ...change })).toBeNull();
    }),
    { numRuns: 30 },
  );
});
