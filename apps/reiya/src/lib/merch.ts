import type { Database } from "@shikanime-studio/platform";
import type {
  Card,
  ConventionOutlineType,
} from "@shikanime-studio/reiya-sdk/contract";
import type { SQL } from "drizzle-orm";
import { readEach } from "@shikanime-studio/foundation/read-each";
import { and, desc, eq, inArray, isNull } from "drizzle-orm";
import { Array as Arr, Effect, Schema } from "effect";
import {
  categories,
  eventMakers,
  events,
  items,
  itemSeries,
  makers,
  series,
} from "../schema";
import { faceOf, named } from "./card";
import {
  dayAt,
  isOver,
  readDays,
  readWebsite,
  soonestFirst,
} from "./conventions";
import { readPrice } from "./price";

/** Zero when it is not known. */
const Length = Schema.Finite.pipe(
  Schema.catchDecoding(() => Effect.succeedSome(0)),
  Schema.withDecodingDefaultTypeKey(Effect.succeed(0)),
);

/** D1 returns `images` as text when the row came from a raw SQL seed; rows
 *  written through drizzle come back parsed. Accept both, never trust either. */
export const normalizeImages = readEach(
  Schema.Struct({ src: Schema.String, width: Length, height: Length }),
);

/** Which pieces to read. */
export const allMerch = undefined;
export const itemOf = (id: string) => eq(items.id, id);
export const madeBy = (makerId: string) => eq(items.makerId, makerId);

/** What those who have a booth at a convention make. */
export const soldAt = (db: Database.Db, eventId: string) =>
  inArray(
    items.makerId,
    db
      .select({ id: eventMakers.makerId })
      .from(eventMakers)
      .where(eq(eventMakers.eventId, eventId)),
  );

const readItems = (db: Database.Db, which: SQL | undefined) =>
  db
    .select({
      id: items.id,
      name: items.name,
      description: items.description,
      price: items.price,
      images: items.images,
      shopUrl: items.shopUrl,
      availability: items.availability,
      makerId: items.makerId,
      maker: {
        name: makers.name,
        avatarImageUrl: makers.avatarImageUrl,
        avatarImageWidth: makers.avatarImageWidth,
        avatarImageHeight: makers.avatarImageHeight,
      },
      category: { id: categories.id, name: categories.name },
    })
    .from(items)
    .leftJoin(makers, eq(items.makerId, makers.id))
    .leftJoin(categories, eq(items.categoryId, categories.id))
    .where(which)
    .orderBy(desc(items.createdAt), items.id);

const readSeries = (db: Database.Db, which: SQL | undefined) =>
  db
    .select({ itemId: itemSeries.itemId, id: series.id, name: series.name })
    .from(itemSeries)
    .innerJoin(series, eq(series.id, itemSeries.seriesId))
    .innerJoin(items, eq(items.id, itemSeries.itemId))
    .where(which)
    .orderBy(series.name);

const boothColumns = {
  makerId: eventMakers.makerId,
  slug: events.slug,
  name: events.name,
  startsOn: events.startsOn,
  endsOn: events.endsOn,
  timezone: events.timezone,
  locationName: events.locationName,
};

const readBooths = (db: Database.Db, where: SQL | undefined) =>
  db
    .select(boothColumns)
    .from(eventMakers)
    .innerJoin(events, eq(events.id, eventMakers.eventId))
    .where(where);

type Booth = Awaited<ReturnType<typeof readBooths>>[number];

/** The conventions of these booths that are not over, soonest first. */
function toCome(booths: readonly Booth[], now: Date): ConventionOutlineType[] {
  const coming = booths.filter(
    ({ startsOn, endsOn, timezone }) =>
      !isOver(readDays(startsOn, endsOn), dayAt(now, timezone)),
  );
  return soonestFirst(coming, "").map(
    ({ slug, name, startsOn, endsOn, locationName }) => ({
      ...{ slug, name, days: readDays(startsOn, endsOn) },
      place: locationName || null,
    }),
  );
}

/** Where an artist sells next. */
export const conventionsOf = async (
  db: Database.Db,
  makerId: string,
  now: Date,
) => toCome(await readBooths(db, eq(eventMakers.makerId, makerId)), now);

type Row = Awaited<ReturnType<typeof readItems>>[number];

const cardOf = (
  item: Row,
  ties: Pick<Required<Card>, "conventions" | "series">,
): Card => ({
  id: item.id,
  title: item.name,
  images: normalizeImages(item.images),
  artist: {
    ...named(item.maker?.name, "unknown"),
    avatar: faceOf(item.maker),
    ...(item.makerId !== null && { href: `/artists/${item.makerId}` }),
  },
  status: item.availability === "available" ? "OPEN" : "CLOSED",
  price: readPrice(item.price) ?? undefined,
  href: `/items/${item.id}`,
  ...(item.category && { category: item.category }),
  ...ties,
});

/** A piece as its maker described it, and its card. */
export interface Piece {
  readonly card: Card;
  readonly description: string | null;
  readonly shopUrl: string | null;
  readonly makerId: string | null;
}

/** What everybody sees: nothing that the studio took down. */
export const isShown = isNull(items.hiddenSince);

/** The pieces asked for, the newest first, each with all that is tied to it. */
export async function getMerch(
  db: Database.Db,
  asked: SQL | undefined,
  now: Date,
): Promise<Piece[]> {
  const which = and(asked, isShown);
  const theirs = db.select({ id: items.makerId }).from(items).where(which);
  const [rows, works, booths] = await Promise.all([
    readItems(db, which),
    readSeries(db, which),
    readBooths(db, inArray(eventMakers.makerId, theirs)),
  ]);
  const worksOf = Arr.groupBy(works, ({ itemId }) => itemId);
  const boothsOf = Arr.groupBy(booths, ({ makerId }) => makerId);
  return rows.map((item) => ({
    card: cardOf(item, {
      series: (worksOf[item.id] ?? []).map(({ id, name }) => ({
        id,
        name,
      })),
      conventions: toCome(boothsOf[item.makerId ?? ""] ?? [], now),
    }),
    description: item.description,
    shopUrl: readWebsite(item.shopUrl),
    makerId: item.makerId,
  }));
}
