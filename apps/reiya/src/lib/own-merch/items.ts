import type {
  KeptPictureType,
  OwnItemType,
  WrittenItemType,
} from "@shikanime-studio/reiya-sdk/own-merch";
import type { MerchPolicy } from "../policy";
import { Database } from "@shikanime-studio/platform";
import {
  NoArtist,
  NoItem,
  TooManyItems,
} from "@shikanime-studio/reiya-sdk/own-merch";
import { and, count, desc, eq, inArray, notInArray } from "drizzle-orm";
import { Effect } from "effect";
import { categories, itemPictures, items } from "../../schema";
import { readWebsite } from "../conventions";
import { normalizeImages } from "../merch";
import { readPrice, writePrice } from "../price";
import { artistOf } from "./artist";
import { ownPictures, pictureAddress } from "./pictures";

/** What artists do with their own pieces. */

const isOwn = (makerId: string, id: string) =>
  and(eq(items.id, id), eq(items.makerId, makerId));

const ownItem = (row: typeof items.$inferSelect): OwnItemType => ({
  ...{ id: row.id, name: row.name, about: row.description ?? "" },
  category: row.categoryId,
  price: readPrice(row.price),
  shopUrl: readWebsite(row.shopUrl),
  availability: row.availability,
  pictures: normalizeImages(row.images).map((image) => ({
    ...image,
    id: image.src.slice(pictureAddress("").length),
  })),
  state: row.hiddenSince === null ? "shown" : "takenDown",
});

/** All that they make, the newest first. */
export const listOwnItems = Effect.fn("listOwnItems")(function* (
  makerId: string,
) {
  const rows = yield* Database.query((db) =>
    db
      .select()
      .from(items)
      .where(eq(items.makerId, makerId))
      .orderBy(desc(items.createdAt), items.id),
  );
  return rows.map(ownItem);
});

/** The id of their piece, or of a new one when there is room for it. */
const placeFor = Effect.fnUntraced(function* (
  makerId: string,
  id: string | null,
  { mostItems }: Pick<MerchPolicy, "mostItems">,
) {
  const [found] = yield* Database.query((db) =>
    db
      .select({ count: count() })
      .from(items)
      .where(id === null ? eq(items.makerId, makerId) : isOwn(makerId, id)),
  );
  const there = found?.count ?? 0;
  if (id === null)
    return there < mostItems
      ? crypto.randomUUID()
      : yield* new TooManyItems({ most: mostItems });
  return there > 0 ? id : yield* new NoItem();
});

/** One that is gone by now is none. */
const knownCategory = (id: string | null) =>
  id === null
    ? Effect.succeed(null)
    : Database.query((db) =>
        db
          .select({ id: categories.id })
          .from(categories)
          .where(eq(categories.id, id))
          .get(),
      ).pipe(Effect.map((found) => found?.id ?? null));

const rowOf = (
  written: WrittenItemType,
  pictures: readonly KeptPictureType[],
  now: Date,
) => ({
  name: written.name,
  description: written.about || null,
  price: written.price && writePrice(written.price),
  shopUrl: written.shopUrl,
  availability: written.availability,
  images: pictures.map(({ src, width, height }) => ({ src, width, height })),
  updatedAt: now,
});

/** Adds a piece, or writes one anew. One that was taken down stays so. */
export const saveItem = Effect.fn("saveItem")(function* (
  userId: string,
  { id, ...written }: WrittenItemType & { readonly id: string | null },
  { now, ...room }: Pick<MerchPolicy, "mostItems"> & { readonly now: Date },
) {
  const artist = yield* artistOf(userId);
  if (!artist) return yield* new NoArtist();
  const place = yield* placeFor(artist.id, id, room);
  const pictures = yield* ownPictures(userId, written.pictures, place);
  const categoryId = yield* knownCategory(written.category);
  const row = { ...rowOf(written, pictures, now), categoryId };
  const taken = pictures.map((picture) => picture.id);
  yield* Database.query((db) =>
    db.batch([
      db
        .insert(items)
        .values({ ...row, id: place, makerId: artist.id, createdAt: now })
        .onConflictDoUpdate({ target: items.id, set: row }),
      db
        .delete(itemPictures)
        .where(
          and(
            eq(itemPictures.itemId, place),
            notInArray(itemPictures.id, taken),
          ),
        ),
      db
        .update(itemPictures)
        .set({ itemId: place })
        .where(inArray(itemPictures.id, taken)),
    ]),
  );
});

/** Erases a piece and its pictures. */
export const removeItem = Effect.fn("removeItem")(function* (
  userId: string,
  id: string,
) {
  const artist = yield* artistOf(userId);
  if (!artist) return yield* new NoItem();
  const gone = yield* Database.query((db) =>
    db.delete(items).where(isOwn(artist.id, id)).returning({ id: items.id }),
  );
  if (gone.length === 0) return yield* new NoItem();
});
