import type { BaseSQLiteDatabase } from "drizzle-orm/sqlite-core";
import { and, eq, gt, lte } from "drizzle-orm";
import * as schema from "../schema";
import { liveSince } from "./live";

/** D1 in the Worker, and SQLite in memory in the tests. */
type Db = BaseSQLiteDatabase<"async", unknown, schema.Schema>;

/**
 * Where people are now. Positions that nobody sends any more are deleted, on
 * every shoot: their owners may have closed the page without stopping.
 */
export async function positionsOf(db: Db, commissionId: number, now: Date) {
  const since = liveSince(now);
  await db
    .delete(schema.commissionLocations)
    .where(lte(schema.commissionLocations.createdAt, since));
  return db
    .select({
      name: schema.users.name,
      lat: schema.commissionLocations.lat,
      lng: schema.commissionLocations.lng,
      accuracy: schema.commissionLocations.accuracy,
      updatedAt: schema.commissionLocations.createdAt,
    })
    .from(schema.commissionLocations)
    .innerJoin(
      schema.users,
      eq(schema.users.id, schema.commissionLocations.userId),
    )
    .where(
      and(
        eq(schema.commissionLocations.commissionId, commissionId),
        gt(schema.commissionLocations.createdAt, since),
      ),
    );
}

/** Takes someone's position away. */
export async function removePosition(db: Db, commissionId: number, userId: string) {
  await db
    .delete(schema.commissionLocations)
    .where(
      and(
        eq(schema.commissionLocations.commissionId, commissionId),
        eq(schema.commissionLocations.userId, userId),
      ),
    );
}
