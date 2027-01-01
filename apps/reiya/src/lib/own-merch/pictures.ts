import type { MerchPolicy } from "../policy";
import { Database } from "@shikanime-studio/platform";
import { NoPicture, NoRoom } from "@shikanime-studio/reiya-sdk/own-merch";
import { and, eq, inArray, isNull, lt, or, sum } from "drizzle-orm";
import { Duration, Effect } from "effect";
import { itemPictures, items } from "../../schema";

/** The pictures of merch, which Reiya keeps in its own database. */

/** Where a page finds a picture. */
export const pictureAddress = (id: string) => `/pictures/${id}`;

interface Added {
  /** In Base64. */
  readonly jpeg: string;
  readonly width: number;
  readonly height: number;
}

type Room = Pick<MerchPolicy, "mostPictureBytes" | "mostOwnBytes">;

const keptBytes = (userId?: string) =>
  Database.query((db) =>
    db
      .select({ bytes: sum(itemPictures.sizeBytes).mapWith(Number) })
      .from(itemPictures)
      .where(
        userId === undefined ? undefined : eq(itemPictures.userId, userId),
      ),
  ).pipe(Effect.map(([found]) => found?.bytes ?? 0));

const shown = {
  id: itemPictures.id,
  width: itemPictures.width,
  height: itemPictures.height,
};

/** As a page shows it. */
const withAddress = <A extends { readonly id: string }>(picture: A) => ({
  ...picture,
  src: pictureAddress(picture.id),
});

/** Keeps a picture until a piece takes it. */
export const addPicture = Effect.fn("addPicture")(function* (
  userId: string,
  { jpeg, width, height }: Added,
  { mostOwnBytes, mostPictureBytes, now }: Room & { readonly now: Date },
) {
  const sizeBytes = jpeg.length;
  const own = yield* keptBytes(userId);
  const all = yield* keptBytes();
  if (own + sizeBytes > mostOwnBytes || all + sizeBytes > mostPictureBytes)
    return yield* new NoRoom();
  const id = crypto.randomUUID();
  yield* Database.query((db) =>
    db.insert(itemPictures).values({
      ...{ id, userId, width, height, sizeBytes },
      ...{ content: jpeg, createdAt: now },
    }),
  );
  return withAddress({ id, width, height });
});

/** These pictures of theirs in this order, which no other piece has. */
export const ownPictures = Effect.fnUntraced(function* (
  userId: string,
  ids: readonly string[],
  itemId: string,
) {
  const rows = yield* Database.query((db) =>
    db
      .select(shown)
      .from(itemPictures)
      .where(
        and(
          eq(itemPictures.userId, userId),
          inArray(itemPictures.id, [...ids]),
          or(isNull(itemPictures.itemId), eq(itemPictures.itemId, itemId)),
        ),
      ),
  );
  const byId = new Map(rows.map((row) => [row.id, withAddress(row)]));
  return yield* Effect.forEach(ids, (id) => {
    const found = byId.get(id);
    return found ? Effect.succeed(found) : Effect.fail(new NoPicture());
  });
});

/** The file of a picture, unless its piece was taken down. */
export const readPicture = Effect.fn("readPicture")(function* (id: string) {
  const [found] = yield* Database.query((db) =>
    db
      .select({ content: itemPictures.content })
      .from(itemPictures)
      .leftJoin(items, eq(items.id, itemPictures.itemId))
      .where(and(eq(itemPictures.id, id), isNull(items.hiddenSince))),
  );
  return found?.content ?? null;
});

/** Erases the pictures that no piece took. */
export const erasePicturesLeft = Effect.fn("erasePicturesLeft")(
  ({ pictureWaits, now }: Pick<MerchPolicy, "pictureWaits"> & { now: Date }) =>
    Database.query((db) =>
      db
        .delete(itemPictures)
        .where(
          and(
            isNull(itemPictures.itemId),
            lt(
              itemPictures.createdAt,
              new Date(now.getTime() - Duration.toMillis(pictureWaits)),
            ),
          ),
        ),
    ),
);
