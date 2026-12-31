import type { Entry, FileEntry, FolderEntry } from "@shikanime-studio/vfs";
import type { SQL } from "drizzle-orm";
import type { OpenBox, Store } from "./store";
import { isEnough } from "@shikanime-studio/boites-sdk/people";
import {
  BadName,
  Denied,
  InsideItself,
  isName,
  NameTaken,
  NotFound,
} from "@shikanime-studio/vfs";
import { Root } from "@shikanime-studio/vfs/server";
import { and, asc, eq, isNull, sql } from "drizzle-orm";
import { Effect } from "effect";
import { entries } from "../schema";
import { attempt, attemptOnce } from "./attempt";
import { readContent } from "./contents";
import { asKept, countChange, thisChange } from "./store";

/**
 * The files and folders of a box. Every statement names the box, so that no id
 * reaches a file of another one.
 */

/** Which bytes of a file, as a request says it. */
export interface Asked {
  readonly offset?: number | undefined;
  readonly length?: number | undefined;
}

export type Row = typeof entries.$inferSelect;
/** A file has contents, and a folder has none. */
export type FileRow = Row & { readonly contentId: string };

export const isFile = (row: Row): row is FileRow =>
  row.kind === "file" && row.contentId !== null;

/** Whether whoever opened the box may change what this person added. */
export const mayChange = (
  { asker, may }: OpenBox,
  { addedById }: Pick<Row, "addedById">,
): boolean =>
  isEnough(may, "change") ||
  (isEnough(may, "add") && asker !== null && addedById === asker);

/** The same in a statement, of an entry under any name. */
const isTheirs = ({ asker, may }: OpenBox, addedById: SQL): SQL =>
  isEnough(may, "change")
    ? sql`true`
    : sql`${addedById} is ${isEnough(may, "add") ? asker : ""}`;

const lockOf = (box: OpenBox, row: Row) =>
  mayChange(box, row) ? {} : { isLocked: true };

export const toFile = (box: OpenBox, row: FileRow): FileEntry => {
  const { id, name, sizeBytes, modifiedAt, contentId } = row;
  return {
    ...lockOf(box, row),
    kind: "file",
    id,
    name,
    size: sizeBytes,
    modifiedAt: modifiedAt.getTime(),
    revision: contentId,
  };
};

export const toEntry = (box: OpenBox, row: Row): Entry =>
  isFile(row)
    ? toFile(box, row)
    : { ...lockOf(box, row), kind: "folder", id: row.id, name: row.name };

const rootEntry: FolderEntry = { kind: "folder", id: Root, name: "" };

export const inBox = (box: OpenBox, id: string): SQL =>
  sql`${entries.id} = ${id} and ${entries.boxId} = ${box.id}
    and ${entries.deletedAt} is null`;

/** Inside a statement, so that the folder can't go in the meantime. */
export const isFolderOf = (box: OpenBox, id: string): SQL =>
  sql`(${id} = ${Root} or exists (
    select 1 from entry as parent where parent.id = ${id}
    and parent.box_id = ${box.id} and parent.kind = 'folder'
    and parent.deleted_at is null))`;

/** An entry of the box, whether it was deleted or not. */
export const findAny = ({ db }: Store, box: OpenBox, id: string) =>
  attempt(async () => {
    const [row] = await db
      .select()
      .from(entries)
      .where(and(eq(entries.id, id), eq(entries.boxId, box.id)))
      .limit(1);
    return row;
  });

const find = Effect.fnUntraced(function* (
  store: Store,
  box: OpenBox,
  id: string,
) {
  const row = yield* findAny(store, box, id);
  return row && row.deletedAt === null ? row : yield* new NotFound({ id });
});

export const findFile = Effect.fnUntraced(function* (
  store: Store,
  box: OpenBox,
  id: string,
) {
  const row = yield* find(store, box, id);
  return isFile(row) ? row : yield* new NotFound({ id });
});

const checkFolder = Effect.fnUntraced(function* (
  store: Store,
  box: OpenBox,
  id: string,
) {
  if (id === Root) return;
  const { kind } = yield* find(store, box, id);
  if (kind !== "folder") return yield* new NotFound({ id });
});

/** Whether something can go there under this name. */
export const checkFree = Effect.fnUntraced(function* (
  store: Store,
  box: OpenBox,
  { folder, name }: { readonly folder: string; readonly name: string },
) {
  if (!isName(name)) return yield* new BadName({ name });
  yield* checkFolder(store, box, folder);
  const [taken] = yield* attempt(() =>
    store.db
      .select({ id: entries.id })
      .from(entries)
      .where(
        and(
          eq(entries.boxId, box.id),
          eq(entries.folderId, folder),
          eq(entries.name, name),
          isNull(entries.deletedAt),
        ),
      )
      .limit(1),
  );
  if (taken) return yield* new NameTaken({ name });
});

export const list = Effect.fnUntraced(function* (
  store: Store,
  box: OpenBox,
  id: string,
) {
  yield* checkFolder(store, box, id);
  const rows = yield* attempt(() =>
    store.db
      .select()
      .from(entries)
      .where(
        and(
          eq(entries.boxId, box.id),
          eq(entries.folderId, id),
          isNull(entries.deletedAt),
        ),
      )
      .orderBy(asc(entries.name)),
  );
  return rows.map((row) => toEntry(box, row));
});

export const stat = (store: Store, box: OpenBox, id: string) =>
  id === Root
    ? Effect.succeed<Entry>(rootEntry)
    : Effect.map(find(store, box, id), (row) => toEntry(box, row));

export const makeFolder = Effect.fnUntraced(function* (
  store: Store,
  box: OpenBox,
  id: string,
  { folder, name }: { readonly folder: string; readonly name: string },
) {
  const made: FolderEntry = { kind: "folder", id, name };
  /** It was made before, and the answer did not arrive. */
  const before = Effect.gen(function* () {
    const row = yield* findAny(store, box, id);
    if (!row) return null;
    if (row.deletedAt !== null) return yield* new NotFound({ id });
    const isSame =
      row.kind === "folder" && row.folderId === folder && row.name === name;
    return isSame ? made : yield* new NameTaken({ name });
  });

  const known = yield* before;
  if (known) return known;
  yield* checkFree(store, box, { folder, name });
  const { db } = store;
  const result = yield* attemptOnce(() =>
    db.batch([
      countChange(store, box),
      // Every column, in the order of the schema.
      db.insert(entries).select(sql`select
          ${id}, ${box.id}, ${folder}, ${name}, 'folder', 0, null,
          ${asKept(Date.now())}, null, ${thisChange(box)}, ${box.asker}
        where ${isFolderOf(box, folder)}`),
    ]),
  );
  const now = yield* before;
  if (now) return now;
  return yield* result === "taken"
    ? new NameTaken({ name })
    : new NotFound({ id: folder });
});

/** In a statement: `id` is `folder` itself, or something that it holds. */
const isWithin = (box: OpenBox, id: string, folder: string) =>
  sql`${folder} in (
    with recursive above(id) as (
      select ${id}
      union
      select child.folder_id from entry as child
        join above on child.id = above.id
        where child.box_id = ${box.id})
    select id from above)`;

/** Gives it another name, another folder, or both. */
export const move = Effect.fnUntraced(function* (
  store: Store,
  box: OpenBox,
  id: string,
  { folder, name }: { readonly folder: string; readonly name: string },
) {
  const before = yield* find(store, box, id);
  if (!mayChange(box, before)) return yield* new Denied();
  // Also when it is asked again.
  if (before.folderId === folder && before.name === name) {
    return toEntry(box, before);
  }
  if (!isName(name)) return yield* new BadName({ name });
  yield* checkFolder(store, box, folder);
  const { db } = store;
  const result = yield* attemptOnce(() =>
    db.batch([
      countChange(store, box),
      db
        .update(entries)
        .set({ folderId: folder, name, lastChange: thisChange(box) })
        .where(
          and(
            inBox(box, id),
            isFolderOf(box, folder),
            sql`not ${isWithin(box, folder, id)}`,
          ),
        ),
    ]),
  );
  if (result === "taken") return yield* new NameTaken({ name });
  const now = yield* find(store, box, id);
  if (now.folderId === folder && now.name === name) return toEntry(box, now);
  yield* checkFolder(store, box, folder);
  return yield* new InsideItself({ id });
});

/** Deleted for whoever looks, with all it holds, and kept for a while. */
export const remove = Effect.fnUntraced(function* (
  store: Store,
  box: OpenBox,
  id: string,
) {
  const { db } = store;
  const inside = sql`with recursive gone(id) as (
    select id from entry where id = ${id} and box_id = ${box.id}
      and deleted_at is null
    union
    select child.id from entry as child
      join gone on child.folder_id = gone.id
      where child.box_id = ${box.id} and child.deleted_at is null)`;
  const [, gone] = yield* attempt(() =>
    db.batch([
      countChange(store, box),
      db
        .update(entries)
        .set({ deletedAt: new Date(), lastChange: thisChange(box) })
        .where(
          sql`${entries.id} in (${inside} select id from gone)
            and not exists (${inside} select 1 from gone
              join entry as held on held.id = gone.id
              where not (${isTheirs(box, sql`held.added_by_id`)}))`,
        ),
    ]),
  );
  if (gone.meta.changes === 0) {
    yield* find(store, box, id);
    return yield* new Denied();
  }
});

export const read = (store: Store, box: OpenBox, id: string, part: Asked) =>
  findFile(store, box, id).pipe(
    Effect.flatMap((file) =>
      readContent(store, box, { id, revision: file.contentId }, part),
    ),
    // It may have been replaced between the two questions.
    Effect.retry({ times: 1, while: ({ _tag }) => _tag === "NotFound" }),
  );
