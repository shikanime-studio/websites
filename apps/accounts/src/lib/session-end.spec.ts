// @vitest-environment node
import { AsyncLocalStorage } from "node:async_hooks";
import {
  endedSession,
  endSession,
  sessionEndPath,
} from "@shikanime-studio/accounts-sdk/session-end";
import { Effect } from "effect";
import * as fc from "fast-check";
import {
  afterAll,
  assert,
  beforeAll,
  beforeEach,
  describe,
  expect,
  it,
  vi,
} from "vitest";
import { handleSessionEnd } from "../rpc/session-end";
import { oauthAccessTokens, oauthClients, sessions } from "../schema";
import { cookieOf } from "../testings/cookies";
import { openDatabase } from "../testings/database";
import { createAuth } from "./auth";
import { SITE } from "./config";

const open = vi.hoisted(() => ({ db: undefined as unknown }));

vi.mock("../platform", () => ({
  openDatabase: () => open.db,
  tracing: {},
  told: {
    BETTER_AUTH_SECRET: "only-for-the-tests-0123456789-0123456789",
    GOOGLE_CLIENT_SECRET: "only-for-the-tests",
  },
}));

const person = { email: "ann@example.com", password: "a-long-password" };
const appNames = ["fade", "links", "sorties"] as const;

/** What each app was told, by its address. */
const told: Array<{ app: string; token: string }> = [];
const broken = new Set<string>();

/** The network: the keys of Accounts, and apps that listen. */
// Two servers in one process: what one is doing is not for the other to see.
const elsewhere = AsyncLocalStorage.snapshot();
const network: typeof fetch = async (input, init) => {
  // Cloudflare refuses this one, where Node does not.
  if (init?.redirect === "error") throw new TypeError("Invalid redirect value");
  const request = new Request(input, init);
  if (request.url === `${SITE}/api/auth/jwks`) {
    return Response.json(await createAuth().api.getJwks());
  }
  if (request.url === `${SITE}${sessionEndPath}/`) {
    return handleSessionEnd(request);
  }
  const app = new URL(request.url).hostname.replace(".test", "");
  if (broken.has(app)) throw new TypeError("Out of reach");
  const token = new URLSearchParams(await request.text()).get("logout_token");
  told.push({ app, token: token ?? "" });
  return Response.json({});
};
afterAll(() => vi.unstubAllGlobals());

beforeEach(() => {
  told.length = 0;
  broken.clear();
});

const db = openDatabase();
beforeAll(async () => {
  vi.stubGlobal("fetch", (...asked: Parameters<typeof fetch>) =>
    elsewhere(network, ...asked),
  );
  open.db = db;
  await createAuth().api.signUpEmail({ body: { ...person, name: "Ann" } });
  await db.insert(oauthClients).values(
    appNames.map((app) => ({
      id: app,
      clientId: app,
      redirectUris: [],
      backchannelLogoutUri: `https://${app}.test/ended`,
    })),
  );
});

/** Ann, signed in on one device for each list of the apps she uses there. */
async function annOn(devices: ReadonlyArray<readonly string[]>) {
  await db.delete(oauthAccessTokens);
  await db.delete(sessions);
  told.length = 0;
  const auth = createAuth();
  const ids: string[] = [];
  const cookies: string[] = [];
  for (const apps of devices) {
    const answer = await auth.api.signInEmail({
      body: person,
      asResponse: true,
    });
    const cookie = cookieOf(answer.headers);
    const known = await auth.api.getSession({ headers: { cookie } });
    assert(known);
    for (const app of apps) {
      await db.insert(oauthAccessTokens).values({
        id: crypto.randomUUID(),
        token: crypto.randomUUID(),
        clientId: app,
        sessionId: known.session.id,
        userId: known.user.id,
        createdAt: new Date(),
        // Long over: the app is told all the same.
        expiresAt: new Date(0),
        scopes: ["openid"],
      });
    }
    ids.push(known.session.id);
    cookies.push(cookie);
  }
  const stillOpen = async () =>
    (await db.select().from(sessions)).map((s) => s.id);
  return { auth, ids, cookies, open: stillOpen };
}

/** What the server of an app asks when someone signs out there. */
const ask = (session: string) =>
  Effect.runPromise(endSession({ accountsSite: SITE }, session));

/** Which session each app was told of, as the app reads it. */
const heard = () =>
  Promise.all(
    told.map(async ({ app, token }) => ({
      app,
      session: await Effect.runPromise(
        endedSession(token, { accountsSite: SITE, clientId: app }),
      ),
    })),
  );

const devices = fc.array(fc.subarray([...appNames]), {
  minLength: 1,
  maxLength: 3,
});
const byApp = (a: { app: string }, b: { app: string }) =>
  a.app.localeCompare(b.app);

describe("a session that an app ends", () => {
  it("is over here and told to each app of it, and no other one is", async () => {
    await fc.assert(
      fc.asyncProperty(devices, fc.nat(), async (devices, pick) => {
        const { ids, open } = await annOn(devices);
        const at = pick % devices.length;
        const session = ids[at] ?? "";
        await ask(session);
        expect((await open()).toSorted()).toEqual(
          ids.filter((id) => id !== session).toSorted(),
        );
        expect((await heard()).toSorted(byApp)).toEqual(
          (devices[at] ?? []).map((app) => ({ app, session })).toSorted(byApp),
        );
      }),
      { numRuns: 15 },
    );
  }, 60_000);

  it("is told the same way when they sign out of Accounts itself", async () => {
    const { auth, ids, cookies } = await annOn([["fade", "links"], ["fade"]]);
    await auth.api.signOut({ headers: { cookie: cookies[0] ?? "" } });
    expect((await heard()).toSorted(byApp)).toEqual([
      { app: "fade", session: ids[0] },
      { app: "links", session: ids[0] },
    ]);
  });

  it("is over although an app can't be reached", async () => {
    const { ids, open } = await annOn([appNames]);
    broken.add("links");
    await ask(ids[0] ?? "");
    expect(await open()).toEqual([]);
    expect(told.map(({ app }) => app).toSorted()).toEqual(["fade", "sorties"]);
  });

  it("changes nothing when there is none of that name", async () => {
    await fc.assert(
      fc.asyncProperty(fc.uuid(), async (unknown) => {
        const { ids, open } = await annOn([["fade"]]);
        await ask(unknown);
        expect(await open()).toEqual(ids);
        expect(told).toEqual([]);
      }),
      { numRuns: 3 },
    );
  });

  it("can't be read by another app than the one it was told to", async () => {
    const { ids } = await annOn([["fade"]]);
    await ask(ids[0] ?? "");
    const [{ token } = { token: "" }] = told;
    const read = (clientId: string) =>
      Effect.runPromise(endedSession(token, { accountsSite: SITE, clientId }));
    expect(await read("fade")).toBe(ids[0]);
    expect(await read("links")).toBeNull();
  });
});

it("does not open the call that ends a session to the network", async () => {
  await annOn([]);
  const answer = await createAuth().handler(
    new Request(`${SITE}/api/auth/end-session`, { method: "POST" }),
  );
  expect(answer.status).toBe(404);
});
