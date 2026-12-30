import { betterAuth } from "better-auth";
import { memoryAdapter } from "better-auth/adapters/memory";
import { Effect, Redacted } from "effect";
import * as fc from "fast-check";
import { describe, expect, it } from "vitest";
import { cookiePrefixOf } from "../auth/cookie-prefix";
import { signInLimits, studioIdentity } from "../auth/server";
import { bySession } from "./askers";

const Site = "https://sorties.shikanime.studio";
const Secret = "a secret that is long enough for this";

/** A real server of Better Auth, with cookies and limits as every app has. */
const authWith = (rateLimit = {}) =>
  betterAuth({
    baseURL: Site,
    secret: Secret,
    database: memoryAdapter({
      user: [],
      session: [],
      account: [],
      verification: [],
      rateLimit: [],
    }),
    emailAndPassword: { enabled: true },
    advanced: {
      cookiePrefix: cookiePrefixOf(Site),
      ipAddress: { ipAddressHeaders: ["cf-connecting-ip"] },
    },
    rateLimit: { ...signInLimits, ...rateLimit },
  });

const cookieOfSomeone = async () => {
  const answer = await authWith().api.signUpEmail({
    body: { name: "Ada", email: "ada@example.com", password: "a password" },
    asResponse: true,
  });
  const cookies = answer.headers.getSetCookie();
  return cookies.map((cookie) => cookie.split(";")[0]).join("; ");
};

describe("who asks, by their session", () => {
  const asker = bySession({
    site: Site,
    secret: Effect.succeed(Redacted.make(Secret)),
  });

  it("is known by what Better Auth signed, always the same", async () => {
    const cookie = await cookieOfSomeone();
    const known = await asker(new Headers({ cookie }));
    expect(known).toMatch(/^session .+/);
    expect(await asker(new Headers({ cookie }))).toBe(known);
    const other = await asker(new Headers({ cookie: await cookieOfSomeone() }));
    expect(other).not.toBe(known);
  });

  it("is nobody with a session that they made up", async () => {
    const cookie = await cookieOfSomeone();
    const [name = "", value = ""] = cookie.split("=");
    const [, signature = ""] = decodeURIComponent(value).split(".");
    await fc.assert(
      fc.asyncProperty(fc.string(), fc.string(), async (token, made) => {
        for (const forged of [
          `${token}.${signature}`,
          `${token}.${made}`,
          made,
        ]) {
          const headers = new Headers({
            cookie: `${name}=${encodeURIComponent(forged)}`,
          });
          expect(await asker(headers)).toBeNull();
        }
      }),
    );
    expect(await asker(new Headers())).toBeNull();
  });
});

describe("the limit of Better Auth", () => {
  const server = () => {
    const auth = authWith({ enabled: true, storage: "memory" });
    const { handlers } = studioIdentity(() => auth);
    return (path: string, address: string, body?: unknown) =>
      (body === undefined ? handlers.GET : handlers.POST)({
        request: new Request(`${Site}/api/auth${path}`, {
          headers: {
            "cf-connecting-ip": address,
            origin: Site,
            "content-type": "application/json",
          },
          ...(body !== undefined && {
            method: "POST",
            body: JSON.stringify(body),
          }),
        }),
      });
  };

  it("lets an address try to sign in 3 times, then says when to return", async () => {
    const ask = server();
    const attempt = { email: "ada@example.com", password: "wrong password" };
    const tryFrom = (address: string) =>
      ask("/sign-in/email", address, attempt);
    for (let count = 0; count < 3; count++) {
      expect((await tryFrom("192.0.2.1")).status).toBe(401);
    }
    const held = await tryFrom("192.0.2.1");
    expect(held.status).toBe(429);
    expect(Number(held.headers.get("retry-after"))).toBeGreaterThan(0);
    expect(Number(held.headers.get("retry-after"))).toBeLessThanOrEqual(10);
    expect((await tryFrom("192.0.2.2")).status).toBe(401);
  });

  it("never holds up what every page and every server asks", async () => {
    const ask = server();
    const free = ["/get-session", "/jwks", "/.well-known/openid-configuration"];
    for (const path of free) {
      for (let count = 0; count <= signInLimits.max; count++) {
        expect((await ask(path, "192.0.2.3")).status).not.toBe(429);
      }
    }
  });
});
