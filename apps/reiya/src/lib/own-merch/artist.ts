import type { WrittenArtistType } from "@shikanime-studio/reiya-sdk/own-merch";
import { Database } from "@shikanime-studio/platform";
import { and, eq, inArray } from "drizzle-orm";
import { Effect } from "effect";
import { eventMakers, events, makers } from "../../schema";
import { dayAt, isOver, readDays, soonestFirst } from "../conventions";
import { readLinks } from "../items";

/** Who someone is in Reiya as an artist. */

/** The artist that someone wrote, or nothing. */
export const artistOf = (userId: string) =>
  Database.query((db) =>
    db.select().from(makers).where(eq(makers.userId, userId)).get(),
  );

/** The conventions that are not over, soonest first. */
export const conventionsAhead = Effect.fnUntraced(function* (now: Date) {
  const all = yield* Database.query((db) => db.select().from(events));
  const ahead = all.filter(
    ({ startsOn, endsOn, timezone }) =>
      !isOver(readDays(startsOn, endsOn), dayAt(now, timezone)),
  );
  return soonestFirst(ahead, "").map(({ id, slug, name }) => ({
    ...{ id, slug, name },
  }));
});

/** What they wrote of themselves, with their booths ahead. */
export const readArtist = Effect.fn("readArtist")(function* (
  userId: string,
  ahead: readonly { readonly id: string; readonly slug: string }[],
) {
  const artist = yield* artistOf(userId);
  if (!artist) return null;
  const booths = yield* Database.query((db) =>
    db.select().from(eventMakers).where(eq(eventMakers.makerId, artist.id)),
  );
  const theirs = new Set(booths.map(({ eventId }) => eventId));
  return {
    ...{ id: artist.id, name: artist.name, about: artist.description ?? "" },
    links: readLinks(artist.links),
    conventions: ahead.flatMap(({ id, slug }) => (theirs.has(id) ? slug : [])),
  };
});

const rowOf = ({ name, about, links }: WrittenArtistType, now: Date) => ({
  ...{ name, description: about || null, links: [...links], updatedAt: now },
});

/** The booths that they leave, and those they take. One that is over stays. */
const boothsFor = Effect.fnUntraced(function* (
  makerId: string,
  slugs: readonly string[],
  now: Date,
) {
  const ahead = yield* conventionsAhead(now);
  const asked = new Set(slugs);
  const chosen = ahead.filter(({ slug }) => asked.has(slug));
  const left = ahead.filter(({ slug }) => !asked.has(slug));
  const db = yield* Database.Database;
  return [
    ...Database.partsOf(left.map(({ id }) => id)).map((ids) =>
      db
        .delete(eventMakers)
        .where(
          and(
            eq(eventMakers.makerId, makerId),
            inArray(eventMakers.eventId, ids),
          ),
        ),
    ),
    ...Database.rowsFor(
      eventMakers,
      chosen.map(({ id }) => ({ eventId: id, makerId })),
    ).map((rows) => db.insert(eventMakers).values(rows).onConflictDoNothing()),
  ];
});

/** Writes who someone is, the first time too. */
export const saveArtist = Effect.fn("saveArtist")(function* (
  userId: string,
  written: WrittenArtistType,
  { now }: { readonly now: Date },
) {
  const known = yield* artistOf(userId);
  const id = known?.id ?? crypto.randomUUID();
  const row = rowOf(written, now);
  const booths = yield* boothsFor(id, written.conventions, now);
  yield* Database.query((db) =>
    db.batch([
      db
        .insert(makers)
        .values({ ...row, id, userId, createdAt: now })
        .onConflictDoUpdate({ target: makers.id, set: row }),
      ...booths,
    ]),
  );
});
