// @vitest-environment node
import type { Signer } from "./testings/signing";
import { Effect } from "effect";
import * as fc from "fast-check";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import {
  assistantAddress,
  assistantApps,
  assistantScopes,
  programsAddress,
  programsClient,
  programsScope,
} from "./assistants";
import * as Callers from "./caller";
import { accessScopes, isAccess, ownScopes } from "./scopes";
import { encoded, inSeconds, makeSigner } from "./testings/signing";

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

let ours: Signer;
let theirs: Signer;
const signed = (claims: object) => ours.signed(claims);

const bearing = (token: string) =>
  new Headers({ authorization: `Bearer ${token}` });

beforeAll(async () => {
  [ours, theirs] = [await makeSigner(), await makeSigner()];
  vi.stubGlobal("fetch", async (input: string | URL | Request) => {
    const url = input instanceof Request ? input.url : String(input);
    return url.includes("unreachable")
      ? new Response(null, { status: 503 })
      : Response.json(await ours.keys());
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

  it("is an assistant only with a token for the address of assistants", async () => {
    await fc.assert(
      fc.asyncProperty(request, async (asked) => {
        const { accountsSite, site, person, client } = asked;
        const find = Callers.assistantsOf({ accountsSite, site, app: "fade" });
        const scope = assistantScopes.fade;
        const read = async (claims: object) => {
          const token = await signed({
            ...claimsOf(asked),
            ...{ aud: assistantAddress(site), scope },
            ...claims,
          });
          return (await Effect.runPromise(find(bearing(token))))?.subject;
        };
        expect(await read({})).toBe(person);
        for (const claims of [
          { aud: site },
          { scope: assistantScopes.boites },
          { sub: client },
        ]) {
          expect(await read(claims)).toBeUndefined();
        }
      }),
    );
  });

  it("is a program of the studio with one token for every app", async () => {
    const app = fc.constantFrom(...assistantApps);
    await fc.assert(
      fc.asyncProperty(request, app, async (asked, app) => {
        const { accountsSite, site, person, client } = asked;
        const find = Callers.assistantsOf({ accountsSite, site, app });
        const own = {
          ...{ aud: programsAddress(accountsSite), scope: programsScope },
          ...{ client_id: programsClient, azp: programsClient },
        };
        const read = async (claims: object) => {
          const all = { ...claimsOf(asked), ...own, ...claims };
          return Effect.runPromise(find(bearing(await signed(all))));
        };
        expect((await read({}))?.subject).toBe(person);
        for (const claims of [
          { aud: assistantAddress(site) },
          { scope: assistantScopes[app] },
          { client_id: client, azp: client },
        ]) {
          expect(await read(claims)).toBeNull();
        }
      }),
    );
  });

  it("is found with keys that are at hand, asking nobody", async () => {
    const { keys } = ours;
    await fc.assert(
      fc.asyncProperty(request, async (asked) => {
        const here = { ...asked, accountsSite: "https://unreachable.test" };
        const callerOf = callersOf({ ...here, keys });
        const found = await callerOf(bearing(await signed(claimsOf(here))));
        expect(found?.subject).toBe(asked.person);
        const forged = await theirs.signed(claimsOf(here));
        expect(await callerOf(bearing(forged))).toBeNull();
      }),
    );
  });

  it("is nobody when Accounts did not sign it", async () => {
    await fc.assert(
      fc.asyncProperty(request, fc.string(), async (asked, text) => {
        const callerOf = callersOf(asked);
        const forged = await theirs.signed(claimsOf(asked));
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
