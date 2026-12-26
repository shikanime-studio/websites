// @vitest-environment node
import { readdirSync, readFileSync } from "node:fs";
import { DatabaseSync } from "node:sqlite";
import { drizzle } from "drizzle-orm/sqlite-proxy";
import * as fc from "fast-check";
import { describe, expect, it } from "vitest";
import * as schema from "../schema";
import { saveProfile } from "./profile";

const PEOPLE = ["aiko", "ren", "mika"] as const;
const migrations = readdirSync("migrations")
  .filter((name) => name.endsWith(".sql"))
  .sort()
  .map((name) => readFileSync(`migrations/${name}`, "utf8"));

/** The database of the app, made by its own migrations. */
async function openDatabase() {
  const sqlite = new DatabaseSync(":memory:");
  for (const migration of migrations) sqlite.exec(migration);
  const db = drizzle<schema.Schema>((sql, params, method) => {
    const statement = sqlite.prepare(sql);
    statement.setReturnArrays(true);
    const rows = statement.all(...(params as string[])) as unknown as unknown[];
    return Promise.resolve({
      rows: (method === "get" ? rows[0] : rows) as unknown[],
    });
  });
  await db.insert(schema.users).values(
    PEOPLE.map((id) => ({
      id,
      name: id,
      email: `${id}@example.com`,
      emailVerified: true,
      createdAt: new Date(0),
      updatedAt: new Date(0),
    })),
  );
  return db;
}

const saves = fc.array(
  fc.record({
    userId: fc.constantFrom(...PEOPLE),
    slug: fc.constantFrom("one", "two", "three"),
    headline: fc.string({ maxLength: 8 }),
  }),
  { maxLength: 12 },
);

describe("saveProfile", () => {
  it("changes one's own profile, and never takes the handle of another", () =>
    fc.assert(
      fc.asyncProperty(saves, async (steps) => {
        const db = await openDatabase();
        const expected = new Map<string, { slug: string; headline: string }>();
        for (const { userId, slug, headline } of steps) {
          const isTaken = [...expected].some(
            ([owner, profile]) => owner !== userId && profile.slug === slug,
          );
          const saved = await saveProfile(db, userId, { slug, headline }).then(
            () => true,
            () => false,
          );
          expect(saved).toBe(!isTaken);
          if (saved) expected.set(userId, { slug, headline });
          const rows = await db.select().from(schema.photographerProfiles);
          expect(
            new Map(
              rows.map((row) => [
                row.userId,
                { slug: row.slug, headline: row.headline },
              ]),
            ),
          ).toEqual(expected);
        }
      }),
      { numRuns: 50 },
    ));
});
