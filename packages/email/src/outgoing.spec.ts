import type { Once } from "./outgoing";
import { DatabaseSync } from "node:sqlite";
import { faultsOfSchema } from "@shikanime-studio/config/tables";
import { drizzle } from "drizzle-orm/sqlite-proxy";
import { Effect, Fiber } from "effect";
import { TestClock } from "effect/testing";
import * as fc from "fast-check";
import { describe, expect, it } from "vitest";
import { once } from "./outgoing";
import * as schema from "./tables";

function newDatabase() {
  const sqlite = new DatabaseSync(":memory:");
  sqlite.exec(`CREATE TABLE sent_email (
    id text PRIMARY KEY NOT NULL, account_id text NOT NULL,
    sent_at integer NOT NULL)`);
  return drizzle((query, params: string[]) => {
    const statement = sqlite.prepare(query);
    statement.setReturnArrays(true);
    return Promise.resolve({ rows: statement.all(...params) });
  });
}

const Day = 24 * 60 * 60 * 1000;
const start = Date.UTC(2027, 0, 1);

/** Sends at a time, and says how it went. */
const at = (
  db: ReturnType<typeof newDatabase>,
  now: number,
  email: Once,
  send: Effect.Effect<string, { readonly _tag: string }> = Effect.succeed(
    "sent",
  ),
) =>
  Effect.runPromise(
    TestClock.setTime(start + now).pipe(
      Effect.andThen(once(db, email, send)),
      Effect.catch(({ _tag }) => Effect.succeed(_tag)),
      Effect.provide(TestClock.layer()),
    ),
  );

const person = fc.constantFrom("a", "b");
const key = fc.constantFrom("1", "2", "3", "4", "5");
const days = fc.integer({ min: 1, max: 40 });
const most = fc.integer({ min: 0, max: 4 });

describe("what is sent once", () => {
  it("is named and stored as in the other apps", () => {
    expect(faultsOfSchema(schema)).toEqual([]);
  });

  it("goes when it is new, there is room in the day, and only then", async () => {
    await fc.assert(
      fc.asyncProperty(
        fc.array(
          fc.record({ person, key, hours: fc.nat(30), fails: fc.boolean() }),
          { maxLength: 30 },
        ),
        most,
        days,
        async (calls, most, days) => {
          const keptFor = days * Day;
          const db = newDatabase();
          const sent: { person: string; key: string; now: number }[] = [];
          let now = 0;
          for (const { person, key, hours, fails } of calls) {
            now += hours * 60 * 60 * 1000;
            const known = sent.some(
              (one) => one.key === key && one.now >= now - keptFor,
            );
            const lately = sent.filter(
              (one) => one.person === person && one.now >= now - Day,
            ).length;
            const answer = await at(
              db,
              now,
              { person, key, most, keptFor },
              fails ? Effect.fail({ _tag: "Failed" }) : Effect.succeed("sent"),
            );
            if (known) expect(answer).toBe("AlreadySent");
            else if (lately >= most) expect(answer).toBe("TooMany");
            else if (fails) expect(answer).toBe("Failed");
            else {
              expect(answer).toBe("sent");
              sent.push({ person, key, now });
            }
          }
        },
      ),
    );
  });

  it("goes once, and not past the limit, when all ask together", async () => {
    await fc.assert(
      fc.asyncProperty(
        fc.array(key, { maxLength: 12 }),
        most,
        async (keys, most) => {
          const db = newDatabase();
          const answers = await Promise.all(
            keys.map((key) => at(db, 0, { key, person: "a", most })),
          );
          expect(answers.filter((answer) => answer === "sent")).toHaveLength(
            Math.min(new Set(keys).size, most),
          );
        },
      ),
    );
  });

  it("can go again when it was stopped on the way", async () => {
    await fc.assert(
      fc.asyncProperty(key, person, async (key, person) => {
        const db = newDatabase();
        const email = { key, person, most: 1 };
        await Effect.runPromise(
          Effect.gen(function* () {
            const sending = yield* Effect.forkChild(
              once(db, email, Effect.never),
            );
            yield* Effect.sleep("5 millis");
            yield* Fiber.interrupt(sending);
          }),
        );
        expect(await at(db, 0, email)).toBe("sent");
      }),
      { numRuns: 20 },
    );
  });

  it("keeps nothing of the key, nor for longer than it has to", async () => {
    await fc.assert(
      fc.asyncProperty(fc.uuid(), person, days, async (key, person, days) => {
        const keptFor = days * Day;
        const db = newDatabase();
        await at(db, 0, { key, person, most: 1 });
        const [row] = await db.select().from(schema.sentEmails);
        expect(JSON.stringify(row)).not.toContain(key);
        await at(db, keptFor + 1000, {
          key: "other",
          person,
          most: 1,
          keptFor,
        });
        expect(await db.select().from(schema.sentEmails)).toHaveLength(1);
      }),
    );
  });
});
