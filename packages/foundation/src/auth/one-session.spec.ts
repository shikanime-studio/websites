// @vitest-environment node
import { AsyncLocalStorage } from "node:async_hooks";
import {
  sessionEndPath,
  SessionEndRpcs,
} from "@shikanime-studio/accounts-sdk/session-end";
import { answerRpc } from "@shikanime-studio/sdk/rpc-server";
import { betterAuth } from "better-auth";
import { memoryAdapter } from "better-auth/adapters/memory";
import { Effect } from "effect";
import * as fc from "fast-check";
import {
  afterAll,
  beforeAll,
  beforeEach,
  describe,
  expect,
  it,
  vi,
} from "vitest";
import { oneSession, sessionEndedPath } from "./one-session";

const accountsSite = "https://accounts.test";
const site = "https://app.test";
const accounts = { accountsSite, clientId: "app" };
const secret = "only-for-the-tests-0123456789-0123456789";
const password = "a-long-password";

type Row = Record<string, unknown>;
const emptyOf = () => ({
  user: [] as Row[],
  session: [] as Row[],
  account: [] as Row[],
  verification: [] as Row[],
});

const base64url = (text: string) =>
  btoa(text).replaceAll("+", "-").replaceAll("/", "_").replaceAll("=", "");
const encoded = (value: unknown) => base64url(JSON.stringify(value));

const sha = { name: "ECDSA", hash: "SHA-256" };
let keys: CryptoKeyPair;

/** What Accounts signs when a session is over, or something like it. */
async function signed(claims: Row, typ = "logout+jwt"): Promise<string> {
  const now = Math.floor(Date.now() / 1000);
  const said = {
    iss: `${accountsSite}/api/auth`,
    aud: accounts.clientId,
    iat: now,
    exp: now + 120,
    events: { "http://schemas.openid.net/event/backchannel-logout": {} },
    ...claims,
  };
  const body = `${encoded({ alg: "ES256", kid: "ours", typ })}.${encoded(said)}`;
  const signature = await crypto.subtle.sign(
    sha,
    keys.privateKey,
    new TextEncoder().encode(body),
  );
  const bytes = new Uint8Array(signature);
  return `${body}.${base64url(String.fromCharCode(...bytes))}`;
}

/** Which sessions Accounts was asked to end, and whether it can be reached. */
const center = { isAway: false, asked: [] as string[] };
const answers = SessionEndRpcs.toLayer({
  endSession: ({ session }) =>
    Effect.sync(() => {
      center.asked.push(session);
    }),
});
// Two servers in one process: what one is doing is not for the other to see.
const elsewhere = AsyncLocalStorage.snapshot();
const network: typeof fetch = async (input, init) => {
  const request = new Request(input, init);
  const { pathname } = new URL(request.url);
  if (pathname === "/api/auth/jwks") {
    const key = await crypto.subtle.exportKey("jwk", keys.publicKey);
    return Response.json({ keys: [{ ...key, kid: "ours", alg: "ES256" }] });
  }
  if (center.isAway) throw new TypeError("Out of reach");
  return pathname === `${sessionEndPath}/`
    ? answerRpc(SessionEndRpcs, answers, request)
    : new Response(null, { status: 404 });
};

beforeAll(async () => {
  keys = await crypto.subtle.generateKey(
    { name: "ECDSA", namedCurve: "P-256" },
    true,
    ["sign", "verify"],
  );
  // Effect looks for it once, and keeps it.
  vi.stubGlobal("fetch", (...asked: Parameters<typeof fetch>) =>
    elsewhere(network, ...asked),
  );
});
beforeEach(() => {
  center.isAway = false;
});
afterAll(() => vi.unstubAllGlobals());

/** An app, and one person who signs in with these sessions of Accounts. */
async function appWith(origins: ReadonlyArray<string | null>) {
  const rows = emptyOf();
  const auth = betterAuth({
    baseURL: site,
    secret,
    database: memoryAdapter(rows),
    emailAndPassword: {
      enabled: true,
      // Its own way is slow on purpose.
      password: {
        hash: (password) => Promise.resolve(password),
        verify: ({ hash, password }) => Promise.resolve(hash === password),
      },
    },
    rateLimit: { enabled: false },
    plugins: [oneSession(accounts, { within: "1 second" })],
  });
  const email = "ann@example.com";
  const { user } = await auth.api.signUpEmail({
    body: { email, password, name: "Ann" },
  });
  rows.session.length = 0;
  const account: Row = {
    id: "theirs",
    providerId: "accounts",
    accountId: "ann",
    userId: user.id,
  };
  rows.account.push(account);
  const cookies: string[] = [];
  for (const origin of origins) {
    const claims = encoded(origin === null ? {} : { sid: origin });
    account.idToken = `header.${claims}.signature`;
    const { headers } = await auth.api.signInEmail({
      body: { email, password },
      returnHeaders: true,
    });
    cookies.push(
      headers
        .getSetCookie()
        .map((c) => c.split(";")[0])
        .join("; "),
    );
  }
  const post = (path: string, init: RequestInit) =>
    auth.handler(
      new Request(`${site}/api/auth${path}`, { method: "POST", ...init }),
    );
  return {
    signOut: (at: number) =>
      post("/sign-out", {
        headers: { cookie: cookies[at] ?? "", origin: site },
      }),
    hear: (token: string) =>
      post(sessionEndedPath, {
        body: new URLSearchParams({ logout_token: token }),
      }),
    /** Whether each sign-in still lets them in. */
    letIn: () =>
      Promise.all(
        cookies.map(
          async (cookie) =>
            (await auth.api.getSession({ headers: { cookie } })) !== null,
        ),
      ),
  };
}

const origin = fc.stringMatching(/^[A-Za-z0-9]{32}$/);
const origins = fc.array(origin, { minLength: 1, maxLength: 3 });

describe("signing out of an app", () => {
  it("asks Accounts to end the session that this one came from", async () => {
    await fc.assert(
      fc.asyncProperty(origins, fc.nat(), async (origins, pick) => {
        center.asked = [];
        const app = await appWith(origins);
        const at = pick % origins.length;
        expect((await app.signOut(at)).status).toBe(200);
        expect(center.asked).toEqual([origins[at]]);
        expect(await app.letIn()).toEqual(origins.map((_, one) => one !== at));
      }),
      { numRuns: 10 },
    );
  }, 60_000);

  it("ends nothing, and says so, while Accounts is away", async () => {
    center.isAway = true;
    const app = await appWith(["a-session-of-accounts"]);
    expect((await app.signOut(0)).status).toBe(503);
    expect(await app.letIn()).toEqual([true]);
  });

  it("needs no Accounts for who did not come from there", async () => {
    center.isAway = true;
    const app = await appWith([null]);
    expect((await app.signOut(0)).status).toBe(200);
    expect(await app.letIn()).toEqual([false]);
  });
});

describe("a session of Accounts that is over", () => {
  it("ends those of the app that came from it, and no others", async () => {
    await fc.assert(
      fc.asyncProperty(origins, fc.nat(), async (origins, pick) => {
        const app = await appWith(origins);
        const over = origins[pick % origins.length] ?? "";
        const answer = await app.hear(await signed({ sid: over }));
        expect(answer.status).toBe(200);
        expect(await app.letIn()).toEqual(origins.map((one) => one !== over));
      }),
      { numRuns: 10 },
    );
  }, 60_000);

  it("is only believed when Accounts says so, to this app", async () => {
    const sid = "a-session-of-accounts";
    const app = await appWith([sid]);
    const wrong = [
      "not a token",
      await signed({ sid, aud: "another" }),
      await signed({ sid, iss: "https://elsewhere.test" }),
      await signed({ sid, exp: 1 }),
      await signed({ sid, events: {} }),
      await signed({ sid }, "JWT"),
      await signed({}),
      (await signed({ sid })).slice(0, -8),
    ];
    for (const token of wrong) {
      expect((await app.hear(token)).status).toBe(400);
    }
    expect(await app.letIn()).toEqual([true]);
  });
});
