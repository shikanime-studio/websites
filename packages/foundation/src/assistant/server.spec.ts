// @vitest-environment node
import type { Signer } from "@shikanime-studio/sdk/testings/signing";
import {
  assistantAddress,
  assistantApps,
  assistantHeader,
  assistantScopes,
} from "@shikanime-studio/sdk/assistants";
import { inSeconds, makeSigner } from "@shikanime-studio/sdk/testings/signing";
import { Layer } from "effect";
import * as fc from "fast-check";
import { beforeAll, describe, expect, it } from "vitest";
import { roomPath } from "./room-address";
import { answerAssistants } from "./server";

const accountsSite = "https://accounts.test";
const Page = "https://claude.ai/oauth/claude-code-client-metadata";

const app = fc.constantFrom(...assistantApps);
const person = fc.uuid();
const siteOfApp = (name: string) => `https://${name}.test`;

let accounts: Signer;
let stranger: Signer;
beforeAll(async () => {
  [accounts, stranger] = [await makeSigner(), await makeSigner()];
});

type App = (typeof assistantApps)[number];

/** An app, and what reached the rooms of its people. */
function appCalled(name: App, signedIn: string | null = null) {
  const reached: Array<{ person: string; request: Request }> = [];
  const site = siteOfApp(name);
  const answer = (path: string, init?: RequestInit) =>
    answerAssistants(new Request(`${site}${path}`, init), {
      ...{ app: name, accountsSite, site, telemetry: Layer.empty },
      keys: accounts.keys,
      personOf: () => Promise.resolve(signedIn),
      roomOf: (person) => ({
        fetch: (request) => {
          reached.push({ person, request });
          return Promise.resolve(new Response("from the room"));
        },
      }),
    });
  const ask = (token?: string) =>
    answer("/mcp", {
      method: "POST",
      headers: {
        cookie: "session=secret",
        ...(token && { authorization: `Bearer ${token}` }),
      },
      body: "what it asks",
    });
  return { answer, ask, reached };
}

const claimsFor = (name: App, subject: string) => ({
  iss: `${accountsSite}/api/auth`,
  aud: assistantAddress(siteOfApp(name)),
  sub: subject,
  azp: Page,
  client_id: Page,
  scope: assistantScopes[name],
  exp: inSeconds(600),
});

describe("the address of an app for assistants", () => {
  it("brings an assistant to the room of who let it in, without their keys", async () => {
    await fc.assert(
      fc.asyncProperty(app, person, async (name, subject) => {
        const { ask, reached } = appCalled(name);
        const token = await accounts.signed(claimsFor(name, subject));
        expect(await (await ask(token))?.text()).toBe("from the room");
        const [only] = reached;
        expect(reached).toHaveLength(1);
        expect(only?.person).toBe(subject);
        expect(await only?.request.text()).toBe("what it asks");
        expect(only?.request.headers.get(assistantHeader)).toBe("Claude");
        expect(only?.request.headers.has("authorization")).toBe(false);
        expect(only?.request.headers.has("cookie")).toBe(false);
      }),
      { numRuns: 20 },
    );
  });

  it("says where to sign in to any other, and brings it nowhere", async () => {
    await fc.assert(
      fc.asyncProperty(app, app, person, async (name, other, subject) => {
        fc.pre(name !== other);
        const { ask, reached } = appCalled(name);
        const claims = claimsFor(name, subject);
        const tokens = [
          undefined,
          "anything",
          await stranger.signed(claims),
          await accounts.signed(claimsFor(other, subject)),
          await accounts.signed({ ...claims, exp: inSeconds(-600) }),
        ];
        for (const token of tokens) {
          const answer = await ask(token);
          expect(answer?.status).toBe(401);
          expect(answer?.headers.get("www-authenticate")).toContain(
            `resource_metadata="${siteOfApp(name)}/.well-known/oauth-protected-resource/mcp"`,
          );
        }
        expect(reached).toHaveLength(0);
      }),
      { numRuns: 20 },
    );
  });

  it("tells how to sign in to anyone who reads it", async () => {
    for (const name of assistantApps) {
      const { answer } = appCalled(name);
      for (const path of ["", "/mcp"]) {
        const told = await answer(
          `/.well-known/oauth-protected-resource${path}`,
        );
        expect(await told?.json()).toMatchObject({
          resource: assistantAddress(siteOfApp(name)),
          authorization_servers: [`${accountsSite}/api/auth`],
          scopes_supported: [assistantScopes[name], "offline_access"],
        });
      }
    }
  });

  it("keeps no line open for an assistant that only listens", async () => {
    const { answer } = appCalled("fade");
    expect((await answer("/mcp"))?.status).toBe(405);
  });

  it("leaves every other address to the app", async () => {
    await fc.assert(
      fc.asyncProperty(fc.webPath(), async (path) => {
        expect(await appCalled("fade").answer(`/other${path}`)).toBeNull();
      }),
    );
  });
});

describe("the way of a tab to its room", () => {
  const upgrade = (origin: string) => ({
    headers: { upgrade: "websocket", origin },
  });

  it("is open to who is signed in, from a page of the app alone", async () => {
    await fc.assert(
      fc.asyncProperty(person, fc.domain(), async (subject, elsewhere) => {
        const { answer, reached } = appCalled("fade", subject);
        const refused = await answer(roomPath, upgrade(`https://${elsewhere}`));
        expect(refused?.status).toBe(403);
        expect(reached).toHaveLength(0);
        await answer(roomPath, upgrade(siteOfApp("fade")));
        expect(reached.map(({ person }) => person)).toEqual([subject]);
      }),
    );
  });

  it("is closed to who is signed out", async () => {
    const { answer, reached } = appCalled("fade");
    const refused = await answer(roomPath, upgrade(siteOfApp("fade")));
    expect(refused?.status).toBe(401);
    expect(reached).toHaveLength(0);
  });
});
