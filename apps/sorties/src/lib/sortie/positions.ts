import type { Db } from "../../rpc/database";
import { and, eq, gt, lte } from "drizzle-orm";
import * as schema from "../../schema";
import { liveSince } from "./live";

/**
 * Where people are now. Positions that nobody sends any more are deleted, on
 * every sortie: their owners may have closed the page without stopping.
 */
export async function positionsOf(db: Db, sortieId: number, now: Date) {
  const since = liveSince(now);
  await db
    .delete(schema.sortieLocations)
    .where(lte(schema.sortieLocations.createdAt, since));
  return db
    .select({
      name: schema.users.name,
      lat: schema.sortieLocations.lat,
      lng: schema.sortieLocations.lng,
      accuracy: schema.sortieLocations.accuracy,
      updatedAt: schema.sortieLocations.createdAt,
    })
    .from(schema.sortieLocations)
    .innerJoin(
      schema.users,
      eq(schema.users.id, schema.sortieLocations.userId),
    )
    .where(
      and(
        eq(schema.sortieLocations.sortieId, sortieId),
        gt(schema.sortieLocations.createdAt, since),
      ),
    );
}

/** Takes someone's position away. */
export async function removePosition(db: Db, sortieId: number, userId: string) {
  await db
    .delete(schema.sortieLocations)
    .where(
      and(
        eq(schema.sortieLocations.sortieId, sortieId),
        eq(schema.sortieLocations.userId, userId),
      ),
    );
}
