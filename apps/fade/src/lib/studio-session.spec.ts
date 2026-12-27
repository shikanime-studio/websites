import * as fc from "fast-check";
import { describe, expect, it } from "vitest";
import { readSession, signSession } from "./studio-session";

const text = fc.string({ unit: "binary" });
const user = fc.record({
  ...{ id: text, name: text, email: text },
  image: fc.option(text),
});
const secret = fc.string({ minLength: 1 });
const Characters =
  "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_.";

describe("the cookie of a session", () => {
  it("gives back who was signed in, and can be sent as it is", async () => {
    await fc.assert(
      fc.property(secret, user, async (secret, user) => {
        const cookie = await signSession(secret, user);
        expect(cookie).toMatch(/^[\w-]+\.[\w-]+$/);
        expect(await readSession(secret, cookie)).toEqual(user);
      }),
    );
  });

  it("is refused when it was signed with another secret", async () => {
    await fc.assert(
      fc.property(secret, secret, user, async (ours, theirs, user) => {
        fc.pre(ours !== theirs);
        const cookie = await signSession(theirs, user);
        expect(await readSession(ours, cookie)).toBeNull();
      }),
    );
  });

  it("is refused once any of its claims is changed", async () => {
    const other = fc.constantFrom(...Characters);
    await fc.assert(
      fc.property(
        secret,
        user,
        fc.nat(),
        other,
        async (secret, user, n, to) => {
          const cookie = await signSession(secret, user);
          const at = n % cookie.indexOf(".");
          fc.pre(cookie[at] !== to);
          const forged = cookie.slice(0, at) + to + cookie.slice(at + 1);
          expect(await readSession(secret, forged)).toBeNull();
        },
      ),
    );
  });

  it("is no one for whatever else is sent", async () => {
    await fc.assert(
      fc.property(secret, fc.option(text), async (secret, cookie) => {
        expect(await readSession(secret, cookie ?? undefined)).toBeNull();
      }),
    );
  });
});
