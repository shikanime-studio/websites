// @vitest-environment node
import * as fc from "fast-check";
import { assert, describe, expect, it, vi } from "vitest";
import {
  oauthAccessTokens,
  oauthClients,
  oauthRefreshTokens,
  sessions,
} from "../schema";
import { createAuth } from "./auth";
import { openDatabase } from "./database-fixture";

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

const cookieOf = (response: Response) =>
  response.headers
    .getSetCookie()
    .map((cookie) => cookie.split(";")[0])
    .join("; ");

/** One person, signed in on a device for each of the given tokens. */
async function signedInOn(devices: readonly AppTokens[]) {
  const db = openDatabase();
  open.db = db;
  const auth = createAuth();
  await auth.api.signUpEmail({ body: { ...person, name: "Ann" } });
  await db.delete(sessions);
  await db
    .insert(oauthClients)
    .values({ id: "app", clientId: "app", redirectUris: [] });

  const cookies: string[] = [];
  for (const [device, { access, refresh, isKept }] of devices.entries()) {
    const cookie = cookieOf(
      await auth.api.signInEmail({ body: person, asResponse: true }),
    );
    const known = await auth.api.getSession({ headers: { cookie } });
    assert(known);
    const token = (kind: string, at: number) => ({
      id: `${kind}-${String(device)}-${String(at)}`,
      token: `${kind}-${String(device)}-${String(at)}`,
      clientId: "app",
      sessionId: known.session.id,
      userId: known.user.id,
      createdAt: new Date(),
      expiresAt: new Date(Date.now() + 3_600_000),
      scopes: isKept ? ["openid", "offline_access"] : ["openid"],
    });
    for (let at = 0; at < access; at += 1)
      await db.insert(oauthAccessTokens).values(token("access", at));
    for (let at = 0; at < refresh; at += 1)
      await db.insert(oauthRefreshTokens).values(token("refresh", at));
    cookies.push(cookie);
  }

  return {
    db,
    auth,
    /** What the browser of a device sends. */
    from: (device: number) => ({
      headers: { cookie: cookies[device] ?? "" },
    }),
    /** Which devices are let in with the cookie they once got. */
    letIn: () =>
      Promise.all(
        cookies.map(
          async (cookie) =>
            (await auth.api.getSession({ headers: { cookie } })) !== null,
        ),
      ),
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
