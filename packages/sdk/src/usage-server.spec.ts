// @vitest-environment node
import type { UseType } from "./usage";
import { limits } from "@shikanime-studio/flags/plans";
import { Effect, Schema, Struct } from "effect";
import * as fc from "fast-check";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { askApp } from "./ask";
import { accessScopes, studioScopes } from "./scopes";
import { UsageRpcs, usageScope, Use } from "./usage";
import { answerUsage } from "./usage-server";

const accountsSite = "https://accounts.test";
const site = "https://app.test";

const base64url = (bytes: Uint8Array) =>
  btoa(String.fromCharCode(...bytes))
    .replaceAll("+", "-")
    .replaceAll("/", "_")
    .replaceAll("=", "");
const encoded = (value: unknown) =>
  base64url(new TextEncoder().encode(JSON.stringify(value)));

let pair: CryptoKeyPair;
let jwks: { keys: Array<JsonWebKey & { kid: string }> };

/** A token as Accounts signs it. */
async function signed(claims: object): Promise<string> {
  const body = `${encoded({ alg: "ES256", kid: "k" })}.${encoded({
    iss: `${accountsSite}/api/auth`,
    aud: site,
    client_id: "accounts",
    exp: Math.floor(Date.now() / 1000) + 60,
    ...claims,
  })}`;
  const signature = await crypto.subtle.sign(
    { name: "ECDSA", hash: "SHA-256" },
    pair.privateKey,
    new TextEncoder().encode(body),
  );
  return `${body}.${base64url(new Uint8Array(signature))}`;
}

const bytes = fc.nat(2 ** 40);
const use: fc.Arbitrary<UseType> = fc.oneof(
  fc.record({
    _tag: fc.constant("Limited" as const),
    limit: fc.constantFrom(...Struct.keys(limits)),
    used: bytes,
    most: bytes,
  }),
  fc.record({
    _tag: fc.constant("Google" as const),
    room: fc.option(fc.record({ used: bytes, most: fc.option(bytes) })),
  }),
);

/** What the app says of people, and whom it was asked about. */
let uses: readonly UseType[] = [];
let asked: string[] = [];

beforeAll(async () => {
  pair = await crypto.subtle.generateKey(
    { name: "ECDSA", namedCurve: "P-256" },
    true,
    ["sign", "verify"],
  );
  const key = await crypto.subtle.exportKey("jwk", pair.publicKey);
  jwks = { keys: [{ ...key, kid: "k" }] };
  vi.stubGlobal("fetch", (input: string | URL | Request, init?: RequestInit) =>
    answerUsage(new Request(input, init), {
      accountsSite,
      site,
      keys: () => Promise.resolve(jwks),
      usesOf: (subject) =>
        Effect.sync(() => {
          asked.push(subject);
          return uses;
        }),
    }),
  );
});
afterAll(() => vi.unstubAllGlobals());

const ask = async (claims: object) => {
  const token = await signed(claims);
  return Effect.runPromise(
    askApp(
      UsageRpcs,
      { url: `${site}/rpc/usage`, token, within: "5 seconds" },
      (app) => app.usage(),
    ).pipe(
      Effect.catchTag("NotAuthorized", ({ _tag }) => Effect.succeed(_tag)),
    ),
  );
};

describe("how much someone uses", () => {
  it("is told to Accounts as it is, for the person in the token", async () => {
    await fc.assert(
      fc.asyncProperty(fc.uuid(), fc.array(use), async (sub, some) => {
        [uses, asked] = [some, []];
        expect(await ask({ sub, scope: usageScope })).toEqual(some);
        expect(asked).toEqual([sub]);
        expect(some.every(Schema.is(Use))).toBe(true);
      }),
      { numRuns: 30 },
    );
  });

  it("is told to no app, whatever people allowed it", async () => {
    expect(studioScopes).not.toContain(usageScope);
    const scopes = fc.subarray(Object.values(accessScopes));
    await fc.assert(
      fc.asyncProperty(fc.uuid(), scopes, async (sub, scopes) => {
        asked = [];
        const scope = ["openid", ...scopes].join(" ");
        expect(await ask({ sub, scope })).toBe("NotAuthorized");
        expect(asked).toEqual([]);
      }),
      { numRuns: 20 },
    );
  });

  it("is not told with a token for another app", async () => {
    const aud = "https://other.test";
    expect(await ask({ sub: "a", scope: usageScope, aud })).toBe(
      "NotAuthorized",
    );
  });
});
