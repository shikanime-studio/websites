// @vitest-environment node
import { readdirSync } from "node:fs";
import { reservedHandles } from "@shikanime-studio/accounts-sdk/handle";
import { Handles } from "@shikanime-studio/accounts-sdk/handles";
import { AppAway } from "@shikanime-studio/sdk/ask";
import { Effect, Layer, Option } from "effect";
import * as fc from "fast-check";
import { describe, expect, it } from "vitest";
import * as schema from "../../schema";
import { Database } from "../database";
import { openDatabase } from "../database-fixture";
import { handleOfUser, pageOwner } from "./handles";

const now = new Date(0);
const dates = { createdAt: now, updatedAt: now };

/** Few, so that people often want the one that somebody else had. */
const handles = ["mika", "mika-2", "ren"] as const;
const users = ["a", "b", "c"] as const;
type User = (typeof users)[number];
/** Who never came by Accounts, as someone from before it. */
const Unlinked: User = "c";
const personOf = (user: User) => `${user}-in-accounts`;

/** People with a page, and the handles that they had when it was made. */
async function databaseWith(copies: Partial<Record<User, string>>) {
  const db = openDatabase();
  for (const id of users) {
    await db.insert(schema.users).values({
      id,
      name: id,
      email: `${id}@example.com`,
      emailVerified: true,
      ...dates,
    });
    if (id !== Unlinked) {
      await db.insert(schema.accounts).values({
        id: `link-${id}`,
        accountId: personOf(id),
        providerId: "accounts",
        userId: id,
        ...dates,
      });
    }
    await db
      .insert(schema.photographerProfiles)
      .values({ userId: id, handle: copies[id] ?? null });
  }
  return db;
}

/** Accounts, as a map from a handle to a person. */
function accountsWith(
  held: ReadonlyMap<string, string>,
  isAway: () => boolean,
) {
  const answer = (value: string | undefined) =>
    Effect.suspend(() =>
      isAway()
        ? Effect.fail(new AppAway({ cause: "away" }))
        : Effect.succeed(Option.fromUndefinedOr(value)),
    );
  return Layer.succeed(Handles, {
    holderOf: (handle) => Effect.suspend(() => answer(held.get(handle))),
    handleOf: (person) =>
      Effect.suspend(() =>
        answer([...held].find(([, holder]) => holder === person)?.[0]),
      ),
  });
}

const handle = fc.constantFrom(...handles);
const copies: fc.Arbitrary<Partial<Record<User, string>>> = fc
  .shuffledSubarray([...handles], { minLength: 0 })
  .map((some) =>
    Object.fromEntries(some.map((handle, at) => [users[at], handle])),
  );
/** Someone chooses a handle, a page is opened, or one's own is. */
const step = fc.oneof(
  fc.record({
    _tag: fc.constant("choose" as const),
    user: fc.constantFrom("a" as const, "b" as const),
    handle,
  }),
  fc.record({
    _tag: fc.constant("open" as const),
    handle,
    isAway: fc.boolean(),
  }),
  fc.record({
    _tag: fc.constant("own" as const),
    user: fc.constantFrom(...users),
    isAway: fc.boolean(),
  }),
);

describe("the page at a handle", () => {
  it("is of who has it in Accounts, else of who had it here", async () => {
    await fc.assert(
      fc.asyncProperty(
        copies,
        fc.array(step, { maxLength: 12 }),
        async (copies, steps) => {
          const db = await databaseWith(copies);
          const held = new Map<string, string>();
          let isAway = false;
          const layer = Layer.merge(
            accountsWith(held, () => isAway),
            Layer.succeed(Database, db),
          );
          const chosen = (user: User) =>
            [...held].find(([, person]) => person === personOf(user))?.[0];

          for (const step of steps) {
            if (step._tag === "choose") {
              // Accounts gives each to one person, who has one.
              if (held.has(step.handle)) continue;
              const before = chosen(step.user);
              if (before) held.delete(before);
              held.set(step.handle, personOf(step.user));
              continue;
            }
            isAway = step.isAway;
            const kept = new Map(
              (await db.select().from(schema.photographerProfiles)).map(
                (row) => [row.userId, row.handle],
              ),
            );
            if (step._tag === "open") {
              const owner = await Effect.runPromise(
                Effect.provide(pageOwner(step.handle), layer),
              );
              const copyOf = users.find(
                (user) => kept.get(user) === step.handle,
              );
              const holder = users.find((user) => chosen(user) === step.handle);
              // A copy is of no use once its owner chose another one.
              const isStale =
                copyOf !== undefined && chosen(copyOf) !== undefined;
              expect(owner).toBe(
                isAway
                  ? (copyOf ?? null)
                  : (holder ?? (isStale ? null : (copyOf ?? null))),
              );
              continue;
            }
            const own = await Effect.runPromise(
              Effect.provide(handleOfUser(step.user), layer),
            );
            const copy = kept.get(step.user) ?? null;
            expect(own).toBe(isAway ? copy : (chosen(step.user) ?? copy));
          }
        },
      ),
      { numRuns: 50 },
    );
  });
});

describe("the pages of Sorties", () => {
  it("are not hidden by a handle", () => {
    const names = readdirSync("src/routes")
      .map((name) => name.replace(/\.tsx?$/, ""))
      // A handle has two letters at least, and those that begin so are no page.
      .filter((name) => /^[a-z0-9-]{2,}$/.test(name) && name !== "index");
    expect(names).not.toEqual([]);
    expect(names.filter((name) => !reservedHandles.has(name))).toEqual([]);
  });
});
