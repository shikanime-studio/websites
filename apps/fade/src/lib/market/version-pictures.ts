import type {
  NewVersion,
  SentPicture,
} from "@shikanime-studio/fade-sdk/shared-module";
import type { Database } from "@shikanime-studio/platform";
import type { SQLWrapper } from "drizzle-orm";
import type { MarketPolicy } from "../policy";
import {
  SharedModuleNotFound,
  UnfitPictures,
} from "@shikanime-studio/fade-sdk/shared-module";
import { and, eq, exists, isNull, not, sql } from "drizzle-orm";
import { alias } from "drizzle-orm/sqlite-core";
import { Effect } from "effect";
import {
  sharedModulePictures as pictures,
  sharedModules as shared,
  sharedModuleVersions as versions,
} from "../../schema";
import { idOfContents, pictureTypeOf } from "../backdrops/picture-contents";

/** The pictures that shared effects draw with, in Fade's database. */

const naming = alias(versions, "naming");
const kept = alias(pictures, "kept");
const owned = alias(shared, "owned");

/** Whether a version of a module that is kept draws with a picture. */
const isNamed = (
  db: Database.Db,
  module: SQLWrapper | string,
  hash: SQLWrapper | string,
) =>
  exists(
    db
      .select({ one: sql`1` })
      .from(naming)
      .where(
        and(
          eq(naming.moduleId, module),
          sql`instr(${naming.source}, ${hash}) > 0`,
        ),
      ),
  );

/** Nothing of a version that nobody looks at any more is kept. */
export const dropUnnamed = (db: Database.Db, module: string) =>
  db
    .delete(pictures)
    .where(
      and(
        eq(pictures.moduleId, module),
        not(isNamed(db, module, pictures.contentHash)),
      ),
    );

/** What they have to be, whoever sends them. */
const isFit = Effect.fnUntraced(function* (
  { id, contents }: SentPicture,
  source: string,
) {
  return (
    source.includes(id) &&
    pictureTypeOf(contents) !== undefined &&
    (yield* idOfContents(new Uint8Array(contents))) === id
  );
});

/** Refuses what is no picture, and what the effect does not draw with. */
export const checkPictures = Effect.fnUntraced(function* ({
  content,
  pictures: sent = [],
}: NewVersion) {
  const source = content._tag === "effect" ? content.source : "";
  const fit = yield* Effect.forEach(sent, (picture) => isFit(picture, source));
  if (fit.includes(false)) return yield* new UnfitPictures();
});

/** Whether someone has room for these, next to all that they share. */
export const hasRoom = (
  db: Database.Db,
  {
    user,
    pictures: sent = [],
    mostPictureBytes,
  }: Pick<NewVersion, "pictures"> &
    Pick<MarketPolicy, "mostPictureBytes"> & { readonly user: string },
) => {
  const taken = db
    .select({ bytes: sql`coalesce(sum(length(${kept.contents})), 0)` })
    .from(kept)
    .innerJoin(owned, eq(owned.id, kept.moduleId))
    .where(eq(owned.userId, user));
  const more = sent.reduce((bytes, { contents }) => bytes + contents.length, 0);
  return more === 0
    ? sql`true`
    : sql`(${taken}) + ${more} <= ${mostPictureBytes}`;
};

/** Keeps one next to the version that names it, if that was sent. */
export const addPicture = (
  db: Database.Db,
  { module, user, now }: { module: string; user: string; now: number },
  { id, contents }: SentPicture,
) =>
  db
    .insert(pictures)
    .select(
      // The columns come in the order of the table.
      sql`select ${shared.id}, ${id}, ${contents}, ${now} from ${shared}
        where ${eq(shared.id, module)} and ${eq(shared.userId, user)}
          and ${isNamed(db, module, id)}`,
    )
    .onConflictDoNothing();

/** A picture of any effect that is not stopped, for who knows its hash. */
export const openPicture = Effect.fnUntraced(function* (
  db: Database.Db,
  picture: string,
) {
  const [found] = yield* Effect.promise(() =>
    db
      .select({ contents: pictures.contents })
      .from(pictures)
      .innerJoin(shared, eq(shared.id, pictures.moduleId))
      .where(and(eq(pictures.contentHash, picture), isNull(shared.stoppedAt)))
      .limit(1),
  );
  if (!found) return yield* new SharedModuleNotFound();
  return { contents: new Uint8Array(found.contents) };
});
