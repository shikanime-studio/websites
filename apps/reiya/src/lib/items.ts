import type { Database } from "@shikanime-studio/platform";
import type { ShownPolicy } from "./policy";
import { readEach } from "@shikanime-studio/foundation/read-each";
import { desc, eq, isNull, sql } from "drizzle-orm";
import { Schema } from "effect";
import {
  characters,
  characterSeries,
  eventMakers,
  events,
  items,
  makers,
  series,
  sourceEntries,
  sources,
} from "../schema";

export function getAllMakers(db: Database.Db) {
  return db.select().from(makers).orderBy(makers.name);
}

export const getMaker = (db: Database.Db, id: string) =>
  db.select().from(makers).where(eq(makers.id, id)).get();

/** The addresses in a list that raw SQL may have written as text. */
export const readLinks = readEach(Schema.String);

export const getAllItemIds = (db: Database.Db) =>
  db
    .select({ id: items.id, updatedAt: items.updatedAt })
    .from(items)
    .where(isNull(items.hiddenSince));

export function getAllEvents(db: Database.Db) {
  return db.select().from(events).orderBy(desc(events.startsOn));
}

type Shown = Pick<ShownPolicy, "mostCharacters">;

/** The best known series that a character is in. */
const seriesName = sql<string | null>`(
  SELECT ${series.name} FROM ${characterSeries}
  INNER JOIN ${series} ON ${series.id} = ${characterSeries.seriesId}
  WHERE ${characterSeries.characterId} = ${characters.id}
  ORDER BY ${series.articleCount} DESC, ${series.name} LIMIT 1
)`;

/** Only what is shown is joined to the rest: there are thousands of others. */
const charactersWhere = (
  db: Database.Db,
  { mostCharacters }: Shown,
  condition: ReturnType<typeof sql> = sql`true`,
) =>
  db
    .select({
      id: characters.id,
      name: characters.name,
      description: characters.description,
      imageUrl: characters.imageUrl,
      imageWidth: characters.imageWidth,
      imageHeight: characters.imageHeight,
      seriesName,
      source: {
        name: sources.name,
        url: sourceEntries.sourceUrl,
        licenseName: sources.licenseName,
        licenseUrl: sources.licenseUrl,
      },
    })
    .from(characters)
    .leftJoin(sourceEntries, eq(sourceEntries.characterId, characters.id))
    .leftJoin(sources, eq(sources.id, sourceEntries.sourceId))
    .where(
      sql`${characters.id} IN (
        SELECT ${characters.id} FROM ${characters} WHERE ${condition}
        ORDER BY ${characters.articleCount} DESC, ${characters.id} DESC
        LIMIT ${mostCharacters}
      )`,
    )
    // Two sources may know the same one.
    .groupBy(characters.id)
    .orderBy(desc(characters.articleCount), desc(characters.id));

/** The best known characters. */
export const getBestKnownCharacters = (db: Database.Db, shown: Shown) =>
  charactersWhere(db, shown);

/** What the database leaves out of its list of words, too. */
const BETWEEN_WORDS = /[^\p{L}\p{N}\p{M}]+/u;

/** Every word is one that a name has, or the start of it. */
const startsOfWords = (words: string) =>
  words
    .split(BETWEEN_WORDS)
    .filter((word) => word !== "")
    .map((word) => `"${word}"*`)
    .join(" ");

/**
 * The characters with these words in their name, in Japanese too, or in that of
 * a series they are in. `character_name` and `series_name` are lists of words
 * that the database keeps up to date itself, so that a search reads what it
 * finds, and not every name there is.
 */
export function findCharacters(
  db: Database.Db,
  { words, ...shown }: { words: string } & Shown,
) {
  const match = startsOfWords(words);
  return charactersWhere(
    db,
    shown,
    match === ""
      ? sql`false`
      : sql`${characters.id} IN (
          SELECT character_id FROM character_name
          WHERE character_name MATCH ${match}
          UNION
          SELECT ${characterSeries.characterId} FROM ${characterSeries}
          WHERE ${characterSeries.seriesId} IN (
            SELECT series_id FROM series_name WHERE series_name MATCH ${match}
          )
        )`,
  );
}

export function getEvent(db: Database.Db, slug: string) {
  return db.select().from(events).where(eq(events.slug, slug)).get();
}

/** Who has a booth at an event. */
export function getEventMakers(db: Database.Db, id: string) {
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
