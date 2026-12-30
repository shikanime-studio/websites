// @vitest-environment node
import { Effect } from "effect";
import * as fc from "fast-check";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import * as Callers from "./caller";
import { accessScopes, isAccess, ownScopes } from "./scopes";

const callersOf = (asked: Parameters<typeof Callers.callersOf>[0]) => {
  const find = Callers.callersOf(asked);
  return (headers: Headers) => Effect.runPromise(find(headers));
};
const appsOf = (asked: Parameters<typeof Callers.appsOf>[0]) => {
  const find = Callers.appsOf(asked);
  return (headers: Headers) => Effect.runPromise(find(headers));
};

const access = fc.constantFrom(...Object.keys(accessScopes).filter(isAccess));
const site = fc.webUrl({ validSchemes: ["https"] });
const words = fc.stringMatching(/^[a-z][a-z.:_]{0,20}$/);

const base64url = (bytes: Uint8Array) =>
  btoa(String.fromCharCode(...bytes))
    .replaceAll("+", "-")
    .replaceAll("/", "_")
    .replaceAll("=", "");
const encoded = (value: unknown) =>
  base64url(new TextEncoder().encode(JSON.stringify(value)));
const inSeconds = (offset: number) => Math.floor(Date.now() / 1000) + offset;

const curve = { name: "ECDSA", namedCurve: "P-256" };
let ours: CryptoKeyPair;
let theirs: CryptoKeyPair;

/** What Accounts signs, or someone else with a key of their own. */
async function signed(claims: object, { privateKey } = ours): Promise<string> {
  const body = `${encoded({ alg: "ES256", kid: "ours" })}.${encoded(claims)}`;
  const signature = await crypto.subtle.sign(
    { name: "ECDSA", hash: "SHA-256" },
    privateKey,
    new TextEncoder().encode(body),
  );
  return `${body}.${base64url(new Uint8Array(signature))}`;
}

const bearing = (token: string) =>
  new Headers({ authorization: `Bearer ${token}` });

beforeAll(async () => {
  const newKeys = () =>
    crypto.subtle.generateKey(curve, true, ["sign", "verify"]);
  [ours, theirs] = [await newKeys(), await newKeys()];
  const key = await crypto.subtle.exportKey("jwk", ours.publicKey);
  vi.stubGlobal("fetch", (input: string | URL | Request) => {
    const url = input instanceof Request ? input.url : String(input);
    return Promise.resolve(
      url.includes("unreachable")
        ? new Response(null, { status: 503 })
        : Response.json({ keys: [{ ...key, kid: "ours", alg: "ES256" }] }),
    );
  });
});
afterAll(() => vi.unstubAllGlobals());

const request = fc.record({
  accountsSite: site,
  access,
  site,
  person: fc.uuid(),
  client: words,
  others: fc.array(words),
});

/** What Accounts says when it allows `client` to use the app. */
const claimsOf = ({
  accountsSite,
  access,
  site,
  person,
  client,
  others,
}: typeof request extends fc.Arbitrary<infer Asked> ? Asked : never) => ({
  iss: `${accountsSite}/api/auth`,
  aud: [site, `${accountsSite}/api/auth/oauth2/userinfo`],
  sub: person,
  azp: client,
  client_id: client,
  scope: [...others, accessScopes[access]].join(" "),
  exp: inSeconds(600),
});

describe("who asks an app for something", () => {
  it("is the app and the person that Accounts put in the token", async () => {
    await fc.assert(
      fc.asyncProperty(request, async (asked) => {
        const token = await signed(claimsOf(asked));
        expect(await callersOf(asked)(bearing(token))).toEqual({
          app: asked.client,
          subject: asked.person,
          token,
        });
      }),
    );
  });

  it("is nobody with a token for something else", async () => {
    const spoiled = fc.constantFrom<
      (asked: { site: string; others: string[] }) => object
    >(
      () => ({ exp: inSeconds(-60) }),
      () => ({ iss: "https://elsewhere.test/api/auth" }),
      ({ site }) => ({ aud: `${site}.elsewhere.test` }),
      () => ({ aud: undefined }),
      ({ others }) => ({ scope: others.join(" ") || undefined }),
      () => ({ cnf: { jkt: "a-key" } }),
      () => ({ sub: undefined }),
      () => ({ sub: "" }),
      () => ({ azp: undefined, client_id: undefined }),
    );
    await fc.assert(
      fc.asyncProperty(request, spoiled, async (asked, spoil) => {
        fc.pre(!asked.others.includes(accessScopes[asked.access]));
        const token = await signed({ ...claimsOf(asked), ...spoil(asked) });
        expect(await callersOf(asked)(bearing(token))).toBeNull();
      }),
    );
  });

  it("is an app in its own name only with a token of its own", async () => {
    await fc.assert(
      fc.asyncProperty(request, async (asked) => {
        fc.pre(!asked.others.includes(ownScopes.boxes));
        const { accountsSite, site, client, person } = asked;
        const appOf = appsOf({ accountsSite, site, access: "boxes" });
        const scope = [...asked.others, ownScopes.boxes].join(" ");
        const read = async (claims: object) => {
          const headers = bearing(
            await signed({ ...claimsOf(asked), ...claims }),
          );
          return [
            await appOf(headers),
            (await callersOf(asked)(headers))?.subject ?? null,
          ];
        };
        const both = `${scope} ${accessScopes[asked.access]}`;
        expect(await read({ sub: client, scope })).toEqual([client, null]);
        // It is for nobody, whatever else it allows.
        expect(await read({ sub: client, scope: both })).toEqual([
          client,
          null,
        ]);
        expect(await read({ sub: person, scope: both })).toEqual([
          null,
          person,
        ]);
        expect(await read({ sub: client })).toEqual([null, null]);
      }),
    );
  });

  it("is found with keys that are at hand, asking nobody", async () => {
    const key = await crypto.subtle.exportKey("jwk", ours.publicKey);
    const keys = () =>
      Promise.resolve({
        keys: [{ ...key, kty: "EC", kid: "ours", alg: "ES256" }],
      });
    await fc.assert(
      fc.asyncProperty(request, async (asked) => {
        const here = { ...asked, accountsSite: "https://unreachable.test" };
        const callerOf = callersOf({ ...here, keys });
        const found = await callerOf(bearing(await signed(claimsOf(here))));
        expect(found?.subject).toBe(asked.person);
        const forged = await signed(claimsOf(here), theirs);
        expect(await callerOf(bearing(forged))).toBeNull();
      }),
    );
  });

  it("is nobody when Accounts did not sign it", async () => {
    await fc.assert(
      fc.asyncProperty(request, fc.string(), async (asked, text) => {
        const callerOf = callersOf(asked);
        const forged = await signed(claimsOf(asked), theirs);
        const unsigned = `${encoded({ alg: "none" })}.${encoded(claimsOf(asked))}.`;
        for (const token of [forged, unsigned, encoded(text)]) {
          expect(await callerOf(bearing(token))).toBeNull();
        }
        expect(await callerOf(new Headers())).toBeNull();
      }),
    );
  });

  it("is nobody with something that only looks like a token", async () => {
    const part = fc.stringMatching(/^[\w-]{0,12}$/);
    const header = fc.oneof(part, fc.jsonValue().map(encoded));
    const token = fc.tuple(header, part, part).map((parts) => parts.join("."));
    await fc.assert(
      fc.asyncProperty(request, token, async (asked, token) => {
        // Nobody has to be asked to see that.
        const away = { ...asked, accountsSite: "https://unreachable.test" };
        expect(await callersOf(away)(bearing(token))).toBeNull();
      }),
    );
  });

  it("is not known while Accounts does not answer", async () => {
    await fc.assert(
      fc.asyncProperty(request, async (asked) => {
        const away = { ...asked, accountsSite: "https://unreachable.test" };
        const token = await signed(claimsOf(away));
        const error = await Effect.runPromise(
          Effect.flip(Callers.callersOf(away)(bearing(token))),
        );
        expect(error._tag).toBe("AppAway");
      }),
      { numRuns: 5 },
    );
  });
});
