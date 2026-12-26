import type { BaseSQLiteDatabase } from "drizzle-orm/sqlite-core";
import type { Schema } from "../schema";
import { eq } from "drizzle-orm";
import * as schema from "../schema";

type Database = BaseSQLiteDatabase<"async", unknown, Schema>;

export type ProfileValues = Omit<
  typeof schema.photographerProfiles.$inferInsert,
  "updatedAt" | "userId"
>;

/** Writes the profile of this person, and never that of anyone else. */
export async function saveProfile(
  db: Database,
  userId: string,
  values: ProfileValues,
): Promise<void> {
  const [holder] = await db
    .select({ userId: schema.photographerProfiles.userId })
    .from(schema.photographerProfiles)
    .where(eq(schema.photographerProfiles.slug, values.slug))
    .limit(1);
  if (holder && holder.userId !== userId) {
    throw new Error("This handle is taken");
  }
  const row = { ...values, updatedAt: new Date() };
  // Two people asking for one handle at once: the unique index refuses one.
  await db
    .insert(schema.photographerProfiles)
    .values({ userId, ...row })
    .onConflictDoUpdate({
      target: schema.photographerProfiles.userId,
      set: row,
    });
}
