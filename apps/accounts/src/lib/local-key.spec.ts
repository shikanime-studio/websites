// @vitest-environment node
import {
  localKeyPath,
  LocalKeyRpcs,
} from "@shikanime-studio/accounts-sdk/local-key";
import { askApp } from "@shikanime-studio/sdk/ask";
import {
  assistantApps,
  assistantScopes,
  programsAddress,
  programsClient,
  programsScope,
} from "@shikanime-studio/sdk/assistants";
import { assistantsOf } from "@shikanime-studio/sdk/caller";
import { siteOf } from "@shikanime-studio/sdk/site";
import { Effect, Schema } from "effect";
import { FetchHttpClient } from "effect/http";
import * as fc from "fast-check";
import { assert, beforeEach, describe, expect, it, vi } from "vitest";
import { handleLocalKey } from "../rpc/local-key";
import { openDatabase } from "../testings/database";
import { Tokens, visitor } from "../testings/visitor";
import { SITE } from "./config";

const open = vi.hoisted(() => ({ db: undefined as unknown }));

vi.mock("../platform", () => ({
  openDatabase: () => open.db,
  told: {
    BETTER_AUTH_SECRET: "only-for-the-tests-0123456789-0123456789",
    GOOGLE_CLIENT_SECRET: "only-for-the-tests",
  },
}));

vi.mock("./telemetry", async () => {
  const { Layer } = await import("effect");
  return { telemetry: Layer.empty };
});

beforeEach(() => {
  open.db = openDatabase();
});

const back = "http://127.0.0.1:45678/callback";
const visit = () => visitor({ client: programsClient, back });
type Visit = Awaited<ReturnType<typeof visit>>;

/** What Accounts gives who shows these, as a program or a page asks it. */
const accessFor = (shown: { token?: string; cookie?: string }) =>
  askApp(
    LocalKeyRpcs,
    { url: `${SITE}${localKeyPath}`, token: shown.token, within: "5 seconds" },
    (accounts) => accounts.localAccess(),
  ).pipe(
    Effect.provideService(FetchHttpClient.Fetch, (input, init) => {
      const request = new Request(input, init);
      if (shown.cookie) request.headers.set("cookie", shown.cookie);
      return handleLocalKey(request);
    }),
    Effect.runPromise,
  );

const keyFor = async (shown: Parameters<typeof accessFor>[0]) => {
  const access = await accessFor(shown);
  assert(access._tag === "Allowed");
  return access.key;
};

/** Signs a program in, which is asked for a yes only when it has none. */
async function signIn({ ask, allow, exchange }: Visit) {
  const asked = await ask({
    scope: `${programsScope} offline_access`,
    resource: programsAddress(SITE),
  });
  const location = asked.headers.get("location") ?? "";
  const isAsked = location.includes("/consent?");
  const code = (
    isAsked ? await allow(asked) : new URL(location)
  ).searchParams.get("code");
  assert(code);
  const { access_token: token, refresh_token } = await exchange(code);
  return { token, renewal: refresh_token, isAsked };
}

describe("the key of someone's programs and tabs", () => {
  it("is the same for both, once they let a program in", async () => {
    const visited = await visit();
    const { cookie } = visited;
    expect(await accessFor({ cookie })).toEqual({ _tag: "NoProgram" });

    const { token } = await signIn(visited);
    const key = await keyFor({ token });
    expect(key).toMatch(/^[0-9a-f]{64}$/);
    expect(await keyFor({ cookie })).toBe(key);

    // Another program on the computer needs no other yes.
    const again = await signIn(visited);
    expect(again.isAsked).toBe(false);
    expect(await keyFor({ token: again.token })).toBe(key);
  });

  it("is another one after the access was taken back", async () => {
    const { revokeClientAccessFor } = await import("../rpc/handlers");
    const visited = await visit();
    const { auth, cookie } = visited;
    const { token, renewal } = await signIn(visited);
    const key = await keyFor({ cookie });
    const session = await auth.api.getSession({
      headers: new Headers({ cookie }),
    });
    assert(session);

    await revokeClientAccessFor(programsClient, session.user.id);
    expect(await accessFor({ cookie })).toEqual({ _tag: "NoProgram" });
    // The token may last a little longer, and gets no key any more.
    expect(await accessFor({ token })).toEqual({ _tag: "NoProgram" });
    assert(renewal);
    expect((await visited.renew(renewal)).status).toBe(400);

    const { token: later } = await signIn(visited);
    const other = await keyFor({ token: later });
    expect(other).not.toBe(key);
  });

  it("is nobody's without a sign-in, and a wrong token never helps", async () => {
    expect(await accessFor({})).toEqual({ _tag: "SignedOut" });
    const visited = await visit();
    await signIn(visited);
    await fc.assert(
      fc.asyncProperty(fc.stringMatching(/^[\w-]{1,60}$/), async (token) => {
        // Not even beside cookies that would do.
        await expect(
          accessFor({ token, cookie: visited.cookie }),
        ).rejects.toThrow();
      }),
      { numRuns: 20 },
    );
  });
});

describe("the studio's programs", () => {
  it("use every app as who let them in, and go on doing so", async () => {
    const visited = await visit();
    const { token, renewal } = await signIn(visited);
    assert(renewal);
    const again = await visited.renew(renewal);
    const next = Schema.decodeUnknownSync(Tokens)(await again.json());
    // Another program may have read the same renewal a moment ago.
    const late = await visited.renew(renewal);
    // A second later, `expires_in` is one less.
    expect(await late.json()).toMatchObject({
      access_token: next.access_token,
      refresh_token: next.refresh_token,
    });

    const keys = () => visited.auth.api.getJwks();
    for (const shown of [token, next.access_token]) {
      const headers = new Headers({ authorization: `Bearer ${shown}` });
      for (const app of assistantApps) {
        const site = siteOf(app, undefined, true);
        const caller = await Effect.runPromise(
          assistantsOf({ app, site, accountsSite: SITE, keys })(headers),
        );
        expect(caller?.app).toBe(programsClient);
      }
    }
  });

  it("can ask for nothing but this, and are sent back to this computer", async () => {
    const { ask } = await visit();
    const resource = programsAddress(SITE);
    const wrong = [
      { scope: `${programsScope} ${assistantScopes.fade}`, resource },
      { scope: programsScope, resource, back: "https://example.com/callback" },
    ];
    for (const asked of wrong) {
      const answer = await ask(asked);
      const location = answer.headers.get("location") ?? "";
      expect(location).not.toContain("/consent?");
      expect(location).not.toContain("code=");
    }
  });
});
