import type { Bin, Placed } from "@shikanime-studio/boites-sdk/boxes";
import type { SQL } from "drizzle-orm";
import type { OpenBox, Store } from "./store";
import { freeName, NotFound, Unavailable } from "@shikanime-studio/vfs";
import { Root } from "@shikanime-studio/vfs/server";
import { and, desc, eq, isNotNull, isNull, lt, sql } from "drizzle-orm";
import { Effect } from "effect";
import { boxes, entries } from "../schema";
import { attempt, attemptOnce } from "./attempt";
import { dropUnneeded, eraseDropped } from "./contents";
import { findAny, isFolderOf, toEntry } from "./entries";
import { countChange, thisChange } from "./store";

/**
 * What was deleted and can be had back. All that was deleted at once has the
 * number of the same change, and nothing gives it another one while it is here.
 * So a folder and what it held then belong together, and what was deleted from
 * it before does not.
 */

type EntryRow = typeof entries.$inferSelect;

/** Deletions in one answer. */
export const BinLength = 200;

export const listBin = Effect.fnUntraced(function* (
  { db }: Store,
  box: OpenBox,
  before: number | undefined,
  length = BinLength,
): Effect.fn.Return<Bin, Unavailable> {
  const rows = yield* attempt(() =>
    db
      .select()
      .from(entries)
      .where(
        and(
          eq(entries.boxId, box.id),
          isNotNull(entries.deletedAt),
          before === undefined ? undefined : lt(entries.lastChange, before),
          sql`not exists (
            select 1 from entry as parent where parent.id = ${entries.folderId}
            and parent.box_id = ${box.id} and parent.deleted_at is not null
            and parent.last_change = ${entries.lastChange})`,
        ),
      )
      // Each deletion has one entry that holds the others.
      .orderBy(desc(entries.lastChange))
      .limit(length + 1),
  );
  const page = rows.slice(0, length);
  return {
    items: page.map((row) => ({
      folder: row.folderId,
      entry: toEntry(row),
      deletedAt: row.deletedAt?.getTime() ?? 0,
    })),
    next: rows.length > length ? (page.at(-1)?.lastChange ?? null) : null,
  };
});

/** In a statement: this entry, and all that was deleted with it. */
const deletedWith = (box: OpenBox, id: string): SQL => sql`(
  with recursive gone(id, change) as (
    select id, last_change from entry where id = ${id}
      and box_id = ${box.id} and deleted_at is not null
    union
    select child.id, child.last_change from entry as child
      join gone on child.folder_id = gone.id
      where child.box_id = ${box.id} and child.deleted_at is not null
        and child.last_change = gone.change)
  select id from gone)`;

/** Where it goes: the folder that it was in, or the top if that is gone. */
const folderFor = ({ db }: Store, box: OpenBox, { folderId }: EntryRow) =>
  Effect.map(
    attempt(() =>
      db.get<{ isThere: number }>(
        sql`select ${isFolderOf(box, folderId)} as isThere`,
      ),
    ),
    ({ isThere }) => (isThere ? folderId : Root),
  );

/** Its own name, or one after it that nothing in the folder has. */
const nameIn = ({ db }: Store, box: OpenBox, folder: string, name: string) =>
  Effect.map(
    attempt(() =>
      db
        .select({ name: entries.name })
        .from(entries)
        .where(
          and(
            eq(entries.boxId, box.id),
            eq(entries.folderId, folder),
            isNull(entries.deletedAt),
          ),
        ),
    ),
    (others) => freeName(name, new Set(others.map((other) => other.name))),
  );

/** Puts it there with all that was deleted with it, if that is still free. */
const placeAgain = (
  store: Store,
  box: OpenBox,
  id: string,
  { folder, name }: { readonly folder: string; readonly name: string },
) => {
  const isIt = sql`${entries.id} = ${id}`;
  return attemptOnce(() =>
    store.db.batch([
      countChange(store, box),
      store.db
        .update(entries)
        .set({
          folderId: sql`iif(${isIt}, ${folder}, folder_id)`,
          name: sql`iif(${isIt}, ${name}, name)`,
          deletedAt: null,
          lastChange: thisChange(box),
        })
        .where(
          and(
            isFolderOf(box, folder),
            sql`${entries.id} in ${deletedWith(box, id)}`,
          ),
        ),
    ]),
  );
};

/** Someone may take the name or the folder in between, but not forever. */
const Tries = 10;

/** Out of the bin again, under a name that is free. */
export const putBack = Effect.fnUntraced(function* (
  store: Store,
  box: OpenBox,
  id: string,
): Effect.fn.Return<Placed, NotFound | Unavailable> {
  for (let count = 0; count < Tries; count++) {
    const row = yield* findAny(store, box, id);
    if (!row) return yield* new NotFound({ id });
    // Also when it is asked again.
    if (row.deletedAt === null) {
      return { folder: row.folderId, entry: toEntry(row) };
    }
    const folder = yield* folderFor(store, box, row);
    const name = yield* nameIn(store, box, folder, row.name);
    yield* placeAgain(store, box, id, { folder, name });
  }
  return yield* new Unavailable({ message: "Its folder keeps changing." });
});

/**
 * Forgets what is in the bin, before its days are over. Devices that did not
 * hear yet that it was deleted have to start again.
 */
export const erase = Effect.fnUntraced(function* (
  store: Store,
  box: OpenBox,
  id: string | undefined,
) {
  const { db } = store;
  const gone = and(
    eq(entries.boxId, box.id),
    isNotNull(entries.deletedAt),
    id === undefined
      ? undefined
      : sql`${entries.id} in ${deletedWith(box, id)}`,
  );
  yield* attempt(() =>
    db.batch([
      db
        .update(boxes)
        .set({
          lastForgottenChange: sql`max(last_forgotten_change, coalesce((
            ${db
              .select({ last: sql`max(${entries.lastChange})` })
              .from(entries)
              .where(gone)}), 0))`,
        })
        .where(eq(boxes.id, box.id)),
      db.delete(entries).where(gone),
      dropUnneeded(store, box.id),
    ]),
  );
  // What is marked goes with the next clean-up, if not now.
  yield* Effect.ignore(eraseDropped(store, box.id));
});
