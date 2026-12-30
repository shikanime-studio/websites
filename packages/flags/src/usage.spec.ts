import type { LimitName } from "./plans";
import { DatabaseSync } from "node:sqlite";
import { faultsOfSchema } from "@shikanime-studio/config/tables";
import { drizzle } from "drizzle-orm/sqlite-proxy";
import { Effect, Struct } from "effect";
import { TestClock } from "effect/testing";
import * as fc from "fast-check";
import { describe, expect, it } from "vitest";
import { limits } from "./plans";
import * as schema from "./usage";
import { takeUse, usedToday } from "./usage";

const { usages } = schema;

function newDatabase() {
  const sqlite = new DatabaseSync(":memory:");
  sqlite.exec(`CREATE TABLE usage (
    account_id text NOT NULL, limit_name text NOT NULL,
    used_on text NOT NULL, used integer NOT NULL,
    PRIMARY KEY (account_id, limit_name, used_on))`);
  return drizzle((query, params: string[]) => {
    const statement = sqlite.prepare(query);
    statement.setReturnArrays(true);
    return Promise.resolve({ rows: statement.all(...params) });
  });
}

/** Runs it at a time, and says "UsedUp" when there is nothing left. */
const at = <E extends { readonly _tag: string }>(
  now: number,
  count: Effect.Effect<number, E>,
) =>
  Effect.runPromise(
    TestClock.setTime(now).pipe(
      Effect.andThen(count),
      Effect.catch(({ _tag }) => Effect.succeed(_tag)),
      Effect.provide(TestClock.layer()),
    ),
  );

const limit = fc.constantFrom<LimitName>(...Struct.keys(limits));
const person = fc.constantFrom("a", "b", "c");
/** A few days in a row, each from its first to its last moment. */
const Day = 24 * 60 * 60 * 1000;
const day = fc.nat(3);
const moment = fc.constantFrom(0, 1, Day / 2, Day - 1);
const most = fc.nat(4);

const use = fc.record({ person, limit, moment });

describe("what is used of a limit by day", () => {
  it("is named and stored as in the other apps", () => {
    expect(faultsOfSchema(schema)).toEqual([]);
  });

  it("is counted for each person, limit and day, and never past the limit", async () => {
    await fc.assert(
      fc.asyncProperty(
        fc.array(fc.tuple(day, use), { maxLength: 40 }),
        most,
        async (uses, most) => {
          const db = newDatabase();
          const model = new Map<string, number>();
          // Time only goes on.
          uses.sort(([a], [b]) => a - b);
          for (const [day, { moment, ...who }] of uses) {
            const now = Date.UTC(2027, 1, 27) + day * Day + moment;
            const key = `${who.person} ${who.limit} ${String(day)}`;
            const before = model.get(key) ?? 0;
            expect(await at(now, usedToday(db, who))).toBe(before);
            const taken = await at(now, takeUse(db, { ...who, most }));
            const after = Math.min(before + 1, most);
            expect(taken).toBe(before < most ? after : "UsedUp");
            model.set(key, after);
            expect(await at(now, usedToday(db, who))).toBe(after);
          }
        },
      ),
    );
  });

  it("lets no more through when all ask at once", async () => {
    await fc.assert(
      fc.asyncProperty(
        fc.integer({ min: 0, max: 20 }),
        fc.integer({ min: 0, max: 20 }),
        limit,
        async (asked, most, limit) => {
          const db = newDatabase();
          const answers = await Promise.all(
            Array.from({ length: asked }, (_, moment) =>
              at(moment, takeUse(db, { person: "a", limit, most })),
            ),
          );
          expect(answers.filter((answer) => answer !== "UsedUp")).toHaveLength(
            Math.min(asked, most),
          );
        },
      ),
    );
  });

  it("is forgotten the day after, and only what is that person's", async () => {
    await fc.assert(
      fc.asyncProperty(limit, moment, async (limit, moment) => {
        const db = newDatabase();
        const take = (person: string, now: number) =>
          at(now, takeUse(db, { person, limit, most: 9 }));
        await take("a", 0);
        await take("b", 0);
        await take("a", Day + moment);
        const kept = await db.select().from(usages);
        expect(
          kept.map(({ accountId, usedOn }) => [accountId, usedOn]).sort(),
        ).toEqual([
          ["a", "1970-01-02"],
          ["b", "1970-01-01"],
        ]);
      }),
    );
  });
});
