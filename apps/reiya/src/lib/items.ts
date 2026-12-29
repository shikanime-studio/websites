import type { DrizzleD1Database } from "drizzle-orm/d1";
import type { Schema as Tables } from "../schema";
import { readEach } from "@shikanime-studio/app/read-each";
import { desc, eq } from "drizzle-orm";
import { Effect, Schema } from "effect";
import { characters, eventMakers, events, items, makers } from "../schema";

/** Zero when it is not known. */
const Length = Schema.Finite.pipe(
  Schema.catchDecoding(() => Effect.succeedSome(0)),
  Schema.withDecodingDefaultTypeKey(Effect.succeed(0)),
);

/** D1 returns `image_urls` as text when the row came from a raw SQL seed; rows
 *  written through drizzle come back parsed. Accept both, never trust either. */
export const normalizeImages = readEach(
  Schema.Struct({ src: Schema.String, width: Length, height: Length }),
);

export function getItemsWithMakers(db: DrizzleD1Database<Tables>) {
  return db
    .select({
      id: items.id,
      name: items.name,
      priceRange: items.priceRange,
      imageUrls: items.imageUrls,
      category: items.category,
      maker: {
        name: makers.name,
        avatarImageUrl: makers.avatarImageUrl,
        avatarImageWidth: makers.avatarImageWidth,
        avatarImageHeight: makers.avatarImageHeight,
      },
    })
    .from(items)
    .leftJoin(makers, eq(items.makerId, makers.id))
    .orderBy(desc(items.createdAt));
}

export function getRecentItems(db: DrizzleD1Database<Tables>, limit = 10) {
  return db
    .select({
      id: items.id,
      name: items.name,
      priceRange: items.priceRange,
      imageUrls: items.imageUrls,
      category: items.category,
      availabilityStatus: items.availabilityStatus,
      maker: {
        name: makers.name,
        avatarImageUrl: makers.avatarImageUrl,
        avatarImageWidth: makers.avatarImageWidth,
        avatarImageHeight: makers.avatarImageHeight,
      },
    })
    .from(items)
    .leftJoin(makers, eq(items.makerId, makers.id))
    .orderBy(desc(items.createdAt))
    .limit(limit);
}

export function getAllMakers(db: DrizzleD1Database<Tables>) {
  return db.select().from(makers).orderBy(makers.name);
}

export function getAllEvents(db: DrizzleD1Database<Tables>) {
  return db.select().from(events).orderBy(desc(events.startsOn));
}

export function getAllCharacters(db: DrizzleD1Database<Tables>) {
  return db.select().from(characters).orderBy(characters.name);
}

export function getEvent(db: DrizzleD1Database<Tables>, slug: string) {
  return db.select().from(events).where(eq(events.slug, slug)).get();
}

/** Who has a booth at an event. */
export function getEventMakers(db: DrizzleD1Database<Tables>, id: string) {
  return db
    .select({
      id: makers.id,
      name: makers.name,
      avatarImageUrl: makers.avatarImageUrl,
      avatarImageWidth: makers.avatarImageWidth,
      avatarImageHeight: makers.avatarImageHeight,
    })
    .from(eventMakers)
    .innerJoin(makers, eq(eventMakers.makerId, makers.id))
    .where(eq(eventMakers.eventId, id))
    .orderBy(makers.name);
}

/** What those who have a booth at an event make. */
export function getEventItems(db: DrizzleD1Database<Tables>, id: string) {
  return db
    .select({
      id: items.id,
      name: items.name,
      priceRange: items.priceRange,
      imageUrls: items.imageUrls,
      category: items.category,
      makerId: makers.id,
      maker: {
        name: makers.name,
        avatarImageUrl: makers.avatarImageUrl,
        avatarImageWidth: makers.avatarImageWidth,
        avatarImageHeight: makers.avatarImageHeight,
      },
    })
    .from(items)
    .innerJoin(makers, eq(items.makerId, makers.id))
    .innerJoin(eventMakers, eq(eventMakers.makerId, makers.id))
    .where(eq(eventMakers.eventId, id))
    .orderBy(desc(items.createdAt));
}
