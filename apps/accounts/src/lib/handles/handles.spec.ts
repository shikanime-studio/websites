// @vitest-environment node
import {
  handleLength,
  reservedHandles,
} from "@shikanime-studio/accounts-sdk/handle";
import { Effect } from "effect";
import * as fc from "fast-check";
import { describe, expect, it, vi } from "vitest";
import { createAuth } from "../auth";
import { openDatabase } from "../database-fixture";
import { handleOf, holderOf } from "./handles";

const open = vi.hoisted(() => ({ db: undefined as unknown }));

vi.mock("cloudflare:workers", () => ({
  env: {
    BETTER_AUTH_SECRET: "only-for-the-tests-0123456789-0123456789",
    GOOGLE_CLIENT_SECRET: "only-for-the-tests",
  },
}));
vi.mock("../db", () => ({ createD1Database: () => open.db }));

const names = ["ann", "ben"] as const;
type Name = (typeof names)[number];

/** Two people who are signed in, and what each can ask Better Auth. */
async function accountsWithTwo() {
  const db = openDatabase();
  open.db = db;
  const auth = createAuth();
  const person = async (name: Name) => {
    const { headers, response } = await auth.api.signUpEmail({
      body: {
        name,
        email: `${name}@example.com`,
        password: "a-long-password",
      },
      returnHeaders: true,
    });
    const cookie = headers
      .getSetCookie()
      .map((value) => value.split(";")[0])
      .join("; ");
    return { id: response.user.id, cookie };
  };
  const people = { ann: await person("ann"), ben: await person("ben") };
  const ask = (path: string, body: unknown, cookie = "") => {
    const { origin } = new URL(auth.options.baseURL);
    return auth.handler(
      new Request(`${origin}/api/auth${path}`, {
        method: "POST",
        headers: { "content-type": "application/json", cookie, origin },
        body: JSON.stringify(body),
      }),
    );
  };
  return { db, people, ask };
}

/** Few, so that both want the same one often. */
const wanted = fc.constantFrom("mika", "mika-2", "0-0", "zz");
const typed = fc.oneof(
  { weight: 6, arbitrary: wanted },
  { weight: 2, arbitrary: wanted.map((name) => ` ${name.toUpperCase()} `) },
  fc.constantFrom(...reservedHandles),
  fc.constantFrom("", "a", "é", "a.b", "a_b", "a b", "x".repeat(49)),
  fc.string(),
);
const rule = /^[a-z0-9-]+$/;
const isAllowed = (handle: string) =>
  rule.test(handle) &&
  handle.length >= handleLength.least &&
  handle.length <= handleLength.most &&
  !reservedHandles.has(handle);

describe("choosing a handle", () => {
  it("gives one to each, and never the same to two", async () => {
    await fc.assert(
      fc.asyncProperty(
        fc.array(fc.tuple(fc.constantFrom(...names), typed), { maxLength: 6 }),
        async (choices) => {
          const { db, people, ask } = await accountsWithTwo();
          const model = new Map<Name, string>();
          for (const [who, text] of choices) {
            const handle = text.trim().toLowerCase();
            const isFree = names.every(
              (name) => name === who || model.get(name) !== handle,
            );
            const { status } = await ask(
              "/update-user",
              { username: text },
              people[who].cookie,
            );
            const isGiven = isAllowed(handle) && isFree;
            expect(status, `${who} asks for "${text}"`).toBe(
              isGiven ? 200 : 400,
            );
            if (isGiven) model.set(who, handle);

            for (const name of names) {
              const theirs = model.get(name) ?? null;
              const { id } = people[name];
              expect(await Effect.runPromise(handleOf(db, id))).toBe(theirs);
              if (theirs) {
                expect(await Effect.runPromise(holderOf(db, theirs))).toBe(id);
              }
            }
          }
        },
      ),
      { numRuns: 25 },
    );
  }, 60_000);

  it("keeps out what is not even text", async () => {
    const { db, people, ask } = await accountsWithTwo();
    await fc.assert(
      fc.asyncProperty(
        fc.oneof(
          fc.integer({ min: 1 }),
          fc.constant(true),
          fc.array(wanted, { minLength: 1 }),
          fc.record({ name: wanted }),
        ),
        async (username) => {
          await ask("/update-user", { username }, people.ann.cookie);
          expect(
            await Effect.runPromise(handleOf(db, people.ann.id)),
          ).toBeNull();
        },
      ),
      { numRuns: 10 },
    );
  });

  it("is for who is signed in, and tells strangers nothing", async () => {
    const { db, people, ask } = await accountsWithTwo();
    await ask("/update-user", { username: "mika" }, people.ann.cookie);
    await fc.assert(
      fc.asyncProperty(wanted, async (username) => {
        expect((await ask("/update-user", { username })).status).toBe(401);
        const password = "a-long-password";
        for (const [path, body] of [
          ["/is-username-available", { username }],
          ["/sign-in/username", { username, password }],
        ] as const) {
          expect((await ask(path, body)).status).toBe(404);
        }
      }),
      { numRuns: 10 },
    );
    const kept = [people.ann, people.ben].map(({ id }) => handleOf(db, id));
    expect(await Effect.runPromise(Effect.all(kept))).toEqual(["mika", null]);
  });
});
