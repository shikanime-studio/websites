// @vitest-environment node
import { readdirSync, readFileSync } from "node:fs";
import { DatabaseSync } from "node:sqlite";
import { drizzle } from "drizzle-orm/sqlite-proxy";
import * as fc from "fast-check";
import { describe, expect, it } from "vitest";
import * as schema from "../schema";
import { LIVE_MS } from "./live";
import { positionsOf, removePosition } from "./positions";

const NOW = Date.parse("2026-06-01T08:00:00Z");
const PEOPLE = ["aiko", "ren", "mika"] as const;
const migrations = readdirSync("migrations")
  .filter((name) => name.endsWith(".sql"))
  .sort()
  .map((name) => readFileSync(`migrations/${name}`, "utf8"));

/** The database of the app, made by its own migrations, with two shoots. */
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
  const then = { createdAt: new Date(0), updatedAt: new Date(0) };
  await db.insert(schema.users).values(
    PEOPLE.map((id) => ({
      id,
      name: id,
      email: `${id}@example.com`,
      emailVerified: true,
      ...then,
    })),
  );
  await db.insert(schema.commissions).values(
    ["One", "Two"].map((title) => ({
      title,
      photographerId: "aiko",
      clientId: "ren",
      shareToken: title,
      ...then,
    })),
  );
  return db;
}

const positions = fc.uniqueArray(
  fc.record({
    commissionId: fc.constantFrom(1, 2),
    userId: fc.constantFrom(...PEOPLE),
    // Whole seconds, as the database keeps them.
    age: fc.integer({ min: 0, max: (2 * LIVE_MS) / 1000 }),
  }),
  { selector: (each) => `${each.commissionId} ${each.userId}` },
);

describe("positionsOf", () => {
  it("shows only what was sent lately for this link, and keeps nothing older", async () => {
    await fc.assert(
      fc.asyncProperty(positions, async (sent) => {
        const db = await openDatabase();
        for (const { age, ...each } of sent) {
          await db.insert(schema.commissionLocations).values({
            ...each,
            lat: 48.8,
            lng: 2.3,
            createdAt: new Date(NOW - age * 1000),
          });
        }
        const live = sent.filter(({ age }) => age * 1000 < LIVE_MS);

        const shown = await positionsOf(db, 1, new Date(NOW));
        expect(shown.map(({ name }) => name).sort()).toEqual(
          live
            .filter((each) => each.commissionId === 1)
            .map(({ userId }) => userId)
            .sort(),
        );
        const kept = await db.select().from(schema.commissionLocations);
        expect(kept).toHaveLength(live.length);
      }),
      { numRuns: 40 },
    );
  });
});

describe("removePosition", () => {
  it("takes away that person's position, on that link only", async () => {
    await fc.assert(
      fc.asyncProperty(
        positions,
        fc.constantFrom(...PEOPLE),
        async (sent, userId) => {
          const db = await openDatabase();
          for (const { commissionId, userId } of sent) {
            await db.insert(schema.commissionLocations).values({
              commissionId,
              userId,
              lat: 48.8,
              lng: 2.3,
              createdAt: new Date(NOW),
            });
          }
          await removePosition(db, 1, userId);
          const kept = await db.select().from(schema.commissionLocations);
          expect(kept).toHaveLength(
            sent.filter(
              (each) => each.commissionId !== 1 || each.userId !== userId,
            ).length,
          );
        },
      ),
      { numRuns: 40 },
    );
  });
});
