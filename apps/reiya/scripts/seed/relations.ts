import type { Tables } from "./database";
import { eq } from "drizzle-orm";
import * as schema from "../../src/schema";

/** Gives each of `all` one of `others`, and nothing where there is none. */
const pairs = <A, B>(all: readonly A[], others: readonly B[]) =>
  all.flatMap((one): Array<readonly [A, B]> => {
    const other = others[Math.floor(Math.random() * others.length)];
    return other === undefined ? [] : [[one, other]];
  });

/** What people follow, and which makers come to which convention. */
async function addFollowed(db: Tables) {
  const users = await db.select().from(schema.users);
  const makers = await db.select().from(schema.makers);
  const events = await db.select().from(schema.events);
  const series = await db.select().from(schema.series);
  const characters = await db.select().from(schema.characters);
  const items = await db.select().from(schema.items);

  for (const [item, one] of pairs(items, series))
    await db
      .insert(schema.itemSeries)
      .values({ itemId: item.id, seriesId: one.id });
  for (const [user, maker] of pairs(users, makers))
    await db
      .insert(schema.userMakers)
      .values({ userId: user.id, makerId: maker.id });
  for (const [event, maker] of pairs(events, makers))
    await db
      .insert(schema.eventMakers)
      .values({ eventId: event.id, makerId: maker.id });
  for (const [user, one] of pairs(users, series))
    await db
      .insert(schema.userSeries)
      .values({ userId: user.id, seriesId: one.id });
  for (const [user, character] of pairs(users, characters))
    await db
      .insert(schema.userCharacters)
      .values({ userId: user.id, characterId: character.id });
}

const sample = {
  id: "sample",
  name: "Sample source",
  websiteUrl: "https://example.com/",
  licenseName: "Sample license",
  licenseUrl: "https://example.com/license",
};

/** As if a character came from the source, which has no pictures. */
async function takeFromSource(
  db: Tables,
  characterId: string,
  seriesId: string,
  index: number,
) {
  const externalId = String(index);
  await db
    .update(schema.characters)
    .set({ japaneseName: `見本${externalId}号`, imageUrl: null })
    .where(eq(schema.characters.id, characterId));
  await db.insert(schema.characterSeries).values({ characterId, seriesId });
  await db.insert(schema.sourceEntries).values({
    ...{ sourceId: sample.id, externalId, characterId },
    sourceUrl: `https://example.com/${externalId}`,
    ...{ content: {}, changedAt: new Date(0) },
  });
}

/** Half of the characters come from a source. */
async function addSourced(db: Tables) {
  const characters = await db.select().from(schema.characters);
  const series = await db.select().from(schema.series);
  await db.insert(schema.sources).values(sample);
  for (const [index, { id }] of characters.entries()) {
    const from = series[index];
    if (index % 2 === 0 && from) await takeFromSource(db, id, from.id, index);
  }
}

/** What belongs together. */
export async function addRelations(db: Tables) {
  await addFollowed(db);
  await addSourced(db);
}
