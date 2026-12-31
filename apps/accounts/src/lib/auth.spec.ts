// @vitest-environment node
import * as fc from "fast-check";
import { assert, describe, expect, it, vi } from "vitest";
import {
  oauthAccessTokens,
  oauthClients,
  oauthRefreshTokens,
  sessions,
} from "../schema";
import { cookieOf } from "../testings/cookies";
import { openDatabase } from "../testings/database";
import { createAuth } from "./auth";

const open = vi.hoisted(() => ({ db: undefined as unknown }));

vi.mock("cloudflare:workers", () => ({
  env: {
    BETTER_AUTH_SECRET: "only-for-the-tests-0123456789-0123456789",
    GOOGLE_CLIENT_SECRET: "only-for-the-tests",
  },
}));
vi.mock("./db", () => ({ createD1Database: () => open.db }));

const person = { email: "ann@example.com", password: "a-long-password" };

/** What an app got while someone was signed in on a device. */
const appTokens = fc.record({
  access: fc.nat({ max: 2 }),
  refresh: fc.nat({ max: 2 }),
  isKept: fc.boolean(),
});
type AppTokens = typeof appTokens extends fc.Arbitrary<infer T> ? T : never;

/** Each token that an app got from a session, of both kinds. */
const rowsOf = (
  { access, refresh, isKept }: AppTokens,
  device: number,
  { session, user }: { session: { id: string }; user: { id: string } },
) => {
  const tokens = (kind: string, count: number) =>
    Array.from({ length: count }, (_, at) => {
      const id = [kind, device, at].join("-");
      return {
        id,
        token: id,
        clientId: "app",
        sessionId: session.id,
        userId: user.id,
        createdAt: new Date(),
        expiresAt: new Date(Date.now() + 3_600_000),
        scopes: isKept ? ["openid", "offline_access"] : ["openid"],
      };
    });
  return {
    access: tokens("access", access),
    refresh: tokens("refresh", refresh),
  };
};

/** Accounts with one person, who is signed in nowhere, and one app. */
async function accountsOfAnn() {
  const db = openDatabase();
  open.db = db;
  const auth = createAuth();
  await auth.api.signUpEmail({ body: { ...person, name: "Ann" } });
  await db.delete(sessions);
  await db
    .insert(oauthClients)
    .values({ id: "app", clientId: "app", redirectUris: [] });
  return { db, auth };
}

/** Signs in on one more device, where an app gets these tokens. */
async function signInOn(
  { db, auth }: Awaited<ReturnType<typeof accountsOfAnn>>,
  device: number,
  tokens: AppTokens,
): Promise<string> {
  const answer = await auth.api.signInEmail({ body: person, asResponse: true });
  const cookie = cookieOf(answer.headers);
  const known = await auth.api.getSession({ headers: { cookie } });
  assert(known);
  const { access, refresh } = rowsOf(tokens, device, known);
  if (access.length > 0) await db.insert(oauthAccessTokens).values(access);
  if (refresh.length > 0) await db.insert(oauthRefreshTokens).values(refresh);
  return cookie;
}

/** One person, signed in on a device for each of the given tokens. */
async function signedInOn(devices: readonly AppTokens[]) {
  const accounts = await accountsOfAnn();
  const { auth } = accounts;
  const cookies: string[] = [];
  for (const [device, tokens] of devices.entries()) {
    cookies.push(await signInOn(accounts, device, tokens));
  }
  const isLetIn = async (cookie: string) =>
    (await auth.api.getSession({ headers: { cookie } })) !== null;
  return {
    ...accounts,
    /** What the browser of a device sends. */
    from: (device: number) => ({
      headers: { cookie: cookies[device] ?? "" },
    }),
    /** Which devices are let in with the cookie they once got. */
    letIn: () => Promise.all(cookies.map(isLetIn)),
  };
}

describe("a session that ended", () => {
  it(
    "lets nobody in, whatever the apps got from it",
    () =>
      fc.assert(
        fc.asyncProperty(
          fc.array(fc.tuple(appTokens, fc.boolean()), {
            minLength: 1,
            maxLength: 4,
          }),
          async (devices) => {
            const { auth, from, letIn } = await signedInOn(
              devices.map(([tokens]) => tokens),
            );
            for (const [at, [, leaves]] of devices.entries())
              if (leaves) await auth.api.signOut(from(at));
            expect(await letIn()).toEqual(devices.map(([, leaves]) => !leaves));
          },
        ),
        { numRuns: 25 },
      ),
    60_000,
  );

  it(
    "ends on every device but the one that asks",
    () =>
      fc.assert(
        fc.asyncProperty(
          fc.array(appTokens, { minLength: 1, maxLength: 4 }),
          fc.nat(),
          async (devices, pick) => {
            const { auth, from, letIn } = await signedInOn(devices);
            const asking = pick % devices.length;
            await auth.api.revokeOtherSessions(from(asking));
            expect(await letIn()).toEqual(
              devices.map((_, at) => at === asking),
            );
          },
        ),
        { numRuns: 25 },
      ),
    60_000,
  );

  it(
    "takes back what the apps got, but what they may keep",
    () =>
      fc.assert(
        fc.asyncProperty(appTokens, async (tokens) => {
          const { auth, from, db } = await signedInOn([tokens]);
          await auth.api.signOut(from(0));
          const [access, refresh] = await Promise.all([
            db.select().from(oauthAccessTokens),
            db.select().from(oauthRefreshTokens),
          ]);
          expect(access).toHaveLength(tokens.access);
          expect(refresh).toHaveLength(tokens.refresh);
          expect(access.every(({ revoked }) => revoked !== null)).toBe(true);
          expect(
            refresh.every(
              ({ revoked }) => (revoked === null) === tokens.isKept,
            ),
          ).toBe(true);
        }),
        { numRuns: 25 },
      ),
    60_000,
  );
});
