// @vitest-environment node
import {
  assistantAddress,
  assistantApps,
  assistantScopes,
} from "@shikanime-studio/sdk/assistants";
import { assistantsOf } from "@shikanime-studio/sdk/caller";
import { ownScopes, signInScopes } from "@shikanime-studio/sdk/scopes";
import { siteOf } from "@shikanime-studio/sdk/site";
import { Effect } from "effect";
import * as fc from "fast-check";
import {
  afterEach,
  assert,
  beforeEach,
  describe,
  expect,
  it,
  vi,
} from "vitest";
import { oauthResources } from "../schema";
import { openDatabase } from "../testings/database";
import { visitor } from "../testings/visitor";
import { readPage } from "./assistants";
import { createAuth } from "./auth";
import { SITE } from "./config";

const open = vi.hoisted(() => ({ db: undefined as unknown }));

vi.mock("../platform", () => ({
  openDatabase: () => open.db,
  told: {
    BETTER_AUTH_SECRET: "only-for-the-tests-0123456789-0123456789",
    GOOGLE_CLIENT_SECRET: "only-for-the-tests",
  },
}));

const Page = "https://claude.ai/oauth/claude-code-client-metadata";
const Back = "http://localhost:4567/callback";

/** The page of an assistant, as Claude Code has it. */
const pageAt = (address: string) => ({
  client_id: address,
  client_name: "Claude Code",
  client_uri: new URL(address).origin,
  redirect_uris: ["http://localhost/callback", "http://127.0.0.1/callback"],
  grant_types: ["authorization_code", "refresh_token"],
  response_types: ["code"],
  application_type: "native",
  token_endpoint_auth_method: "none",
});

const web = vi.fn<typeof fetch>((address) =>
  Promise.resolve(Response.json(pageAt(String(address)))),
);

/** Someone who is signed in, with an assistant that wants to be let in. */
const visit = () => visitor({ client: Page, back: Back });

beforeEach(() => {
  open.db = openDatabase();
  web.mockClear();
  vi.stubGlobal("fetch", web);
});
afterEach(() => vi.unstubAllGlobals());

/** Where a refusal shows: in the answer, or on the way back. */
const refusalIn = async (answer: Response) =>
  new URL(answer.headers.get("location") ?? SITE, SITE).searchParams.get(
    "error",
  ) ?? (answer.ok ? null : await answer.text());

describe("an assistant on the list", () => {
  it("is let in to one app, and to no other", async () => {
    const { auth, ask, allow, exchange } = await visit();
    const site = siteOf("fade", undefined, true);
    const resource = assistantAddress(site);
    const scope = `${assistantScopes.fade} offline_access`;

    const asked = await ask({ scope, resource });
    expect(asked.headers.get("location")).toContain("/consent?");
    const back = await allow(asked);
    expect(back.href).toContain(Back);

    const code = back.searchParams.get("code");
    assert(code);
    const tokens = await exchange(code, resource);
    expect(tokens.refresh_token).toBeDefined();
    expect(tokens.expires_in).toBeLessThanOrEqual(600);

    const headers = new Headers({
      authorization: `Bearer ${tokens.access_token}`,
    });
    const keys = () => auth.api.getJwks();
    for (const app of assistantApps) {
      const caller = await Effect.runPromise(
        assistantsOf({
          app,
          site: siteOf(app, undefined, true),
          accountsSite: SITE,
          keys,
        })(headers),
      );
      expect(caller?.app ?? null).toBe(app === "fade" ? Page : null);
    }
  });

  it("gets nothing that only our apps may ask for", async () => {
    const { ask } = await visit();
    for (const own of Object.values(ownScopes)) {
      const answer = await ask({
        scope: `${assistantScopes.fade} ${own}`,
        resource: assistantAddress(siteOf("fade", undefined, true)),
      });
      expect(await refusalIn(answer)).toBe("invalid_scope");
    }
  });

  it("is sent back only where its page says", async () => {
    const { ask } = await visit();
    const answer = await ask({
      back: "https://example.com/callback",
      scope: assistantScopes.fade,
      resource: assistantAddress(siteOf("fade", undefined, true)),
    });
    expect(answer.headers.get("location") ?? "").not.toContain(
      "https://example.com/callback?code",
    );
    expect(await refusalIn(answer)).not.toBeNull();
  });
});

describe("any other assistant", () => {
  it("is not let in, and its page is never read", async () => {
    const { ask } = await visit();
    await fc.assert(
      fc.asyncProperty(
        fc.domain().filter((site) => !site.endsWith("claude.ai")),
        async (site) => {
          const answer = await ask({
            client: `https://${site}/oauth/client.json`,
            scope: assistantScopes.fade,
            resource: assistantAddress(siteOf("fade", undefined, true)),
          });
          expect(await refusalIn(answer)).not.toBeNull();
        },
      ),
      { numRuns: 10 },
    );
    expect(web).not.toHaveBeenCalled();
  });
});

describe("what Accounts says to assistants", () => {
  it("has what they look for before they sign in", async () => {
    const answer = await createAuth().handler(
      new Request(`${SITE}/.well-known/oauth-authorization-server/api/auth`),
    );
    expect(await answer.json()).toMatchObject({
      issuer: `${SITE}/api/auth`,
      client_id_metadata_document_supported: true,
      code_challenge_methods_supported: ["S256"],
      token_endpoint_auth_methods_supported: expect.arrayContaining(["none"]),
    });
  });
});

describe("the addresses of the apps", () => {
  it("are all known, those of the real apps included", async () => {
    const kept = await openDatabase().select().from(oauthResources);
    const scopes = new Map(
      kept.map(({ identifier, allowedScopes }) => [identifier, allowedScopes]),
    );
    for (const app of assistantApps) {
      expect(
        scopes.get(assistantAddress(siteOf(app, undefined, false))),
      ).toEqual([...signInScopes, assistantScopes[app]]);
    }
  });
});

describe("the page of an assistant", () => {
  it("is not read where it leads on to", async () => {
    web.mockResolvedValueOnce(Response.redirect("https://example.com/", 302));
    expect((await readPage(Page)).status).toBe(502);
    expect(web).toHaveBeenCalledOnce();
  });

  it("is read from nowhere but the makers that are known", async () => {
    await fc.assert(
      fc.asyncProperty(fc.webUrl(), async (address) => {
        expect((await readPage(address)).ok).toBe(false);
      }),
    );
    expect(web).not.toHaveBeenCalled();
  });
});
