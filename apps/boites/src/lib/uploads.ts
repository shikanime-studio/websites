import type { Begun } from "@shikanime-studio/vfs/boites";
import type { Upload } from "@shikanime-studio/vfs/drive";
import type { OpenBox, Store } from "./store";
import {
  Changed,
  Full,
  NameTaken,
  NotFound,
  Unavailable,
  WrongSize,
} from "@shikanime-studio/vfs";
import { partCount, partLength } from "@shikanime-studio/vfs/drive";
import { and, asc, eq, isNotNull, isNull, sql } from "drizzle-orm";
import { Effect } from "effect";
import { contents, entries, uploadParts, uploads, users } from "../schema";
import { attempt, attemptOnce } from "./attempt";
import { quotaFor, usedBy, usedByAll } from "./boxes";
import { eraseDropped } from "./contents";
import {
  checkFree,
  findAny,
  findFile,
  inBox,
  isFile,
  isFolderOf,
  toFile,
} from "./entries";
import { asKept, countChange, thisChange } from "./store";

/**
 * Files on their way. An upload is begun, filled part by part, and then takes
 * its place in one step. The device chose its id, so each of these can be asked
 * again when no answer came.
 */

type UploadRow = typeof uploads.$inferSelect;

/** What is known of an upload, whoever began it. */
const lookUp = ({ db }: Store, id: string) =>
  attempt(async () => {
    const [row] = await db
      .select()
      .from(uploads)
      .where(eq(uploads.id, id))
      .limit(1);
    return row;
  });

const findUpload = Effect.fnUntraced(function* (
  store: Store,
  box: OpenBox,
  id: string,
) {
  const row = yield* lookUp(store, id);
  return row?.boxId === box.id && row.cancelledAt === null
    ? row
    : yield* new NotFound({ id });
});

/** In a statement: nothing gave it up, and it did not arrive yet. */
const isOpen = (id: string) => sql`exists (
  select 1 from upload where id = ${id}
  and finished_at is null and cancelled_at is null)`;

/** In a statement: a file has it as its content. */
const isPlaced = (id: string) =>
  sql`exists (select 1 from entry where content_id = ${id})`;

const isSame = (row: UploadRow, what: Upload): boolean => {
  if (row.kind !== what.kind || row.sizeBytes !== what.size) return false;
  return what.kind === "create"
    ? row.folderId === what.folder && row.name === what.name
    : row.entryId === what.id && row.replacedContentId === (what.over ?? null);
};

/** The file that an upload became, as it is now. */
const arrived = (store: Store, box: OpenBox, { id, entryId }: UploadRow) =>
  Effect.map(findFile(store, box, entryId ?? id), toFile);

/** What the storage has to know of it. */
const incoming = ({
  id,
  sizeBytes: size,
  multipartId: session,
}: UploadRow) => ({
  id,
  size,
  session,
});

/** Gets the storage ready for it, once. */
const openAtStorage = Effect.fnUntraced(function* (
  { db, storage }: Store,
  row: UploadRow,
) {
  if (row.multipartId !== null) return;
  const { id, size } = incoming(row);
  const session = yield* storage.open({ id, size });
  if (session === null) return;
  const { meta } = yield* attempt(() =>
    db
      .update(uploads)
      .set({ multipartId: session })
      .where(
        and(
          eq(uploads.id, id),
          isNull(uploads.multipartId),
          isNull(uploads.cancelledAt),
        ),
      ),
  );
  // Asked twice at once and the other was first, or it was given up.
  if (meta.changes === 0) yield* storage.giveUp({ id, size, session });
});

const goOn = Effect.fnUntraced(function* (
  store: Store,
  box: OpenBox,
  row: UploadRow,
  what: Upload,
): Effect.fn.Return<Begun, Changed | NotFound | Unavailable> {
  const { id } = row;
  if (row.boxId !== box.id || !isSame(row, what)) {
    return yield* new Changed({ id });
  }
  if (row.cancelledAt !== null) {
    return yield* new Unavailable({ message: "It was given up just now." });
  }
  if (row.finishedAt !== null) {
    return { kind: "done", file: yield* arrived(store, box, row) };
  }
  yield* openAtStorage(store, row);
  const parts = yield* attempt(() =>
    store.db
      .select({ part: uploadParts.partNumber })
      .from(uploadParts)
      .where(eq(uploadParts.uploadId, id))
      .orderBy(asc(uploadParts.partNumber)),
  );
  return { kind: "open", arrived: parts.map(({ part }) => part) };
});

/** Better now than after the whole upload. */
const check = Effect.fnUntraced(function* (
  store: Store,
  box: OpenBox,
  what: Upload,
) {
  if (what.size > store.storage.largest) return yield* new Full();
  if (what.kind === "create") return yield* checkFree(store, box, what);
  const { contentId: revision } = yield* findFile(store, box, what.id);
  if (what.over !== undefined && what.over !== revision) {
    return yield* new Changed({ id: what.id });
  }
});

export const begin = Effect.fnUntraced(function* (
  store: Store,
  box: OpenBox,
  id: string,
  what: Upload,
) {
  const before = yield* lookUp(store, id);
  if (before) return yield* goOn(store, box, before, what);
  if (what.kind === "create") {
    // It arrived so long ago that only the file is left of it.
    const file = yield* findAny(store, box, id);
    if (file) {
      if (file.deletedAt !== null) return yield* new NotFound({ id });
      if (!isFile(file)) return yield* new Changed({ id });
      const done: Begun = { kind: "done", file: toFile(file) };
      return done;
    }
  }
  yield* check(store, box, what);

  const { db } = store;
  // Its bytes would be taken for those that are there under this id.
  const [content] = yield* attempt(() =>
    db
      .select({ id: contents.id })
      .from(contents)
      .where(eq(contents.id, id))
      .limit(1),
  );
  if (content) return yield* new Changed({ id });
  const { kind, size } = what;
  const [entry, over, folder, name] =
    what.kind === "create"
      ? [null, null, what.folder, what.name]
      : [what.id, what.over ?? null, null, null];
  const quota = yield* quotaFor(store, box);
  const known = sql`exists (select 1 from upload where id = ${id})`;
  const result = yield* attemptOnce(() =>
    db.batch([
      // One that is there already fails here, so that it is not counted twice.
      // Every column, in the order of the schema.
      db.insert(uploads).select(sql`select
          ${id}, ${box.id}, ${entry}, ${over}, ${kind}, ${folder}, ${name},
          ${size}, null, ${asKept(Date.now())}, null, null
        where ${known} or (
          ${usedBy(box.owner)} + ${size} <= ${quota}
          and ${usedByAll} + ${size} <= ${store.mostOfAll}
          and not exists (select 1 from content where id = ${id}))`),
      db
        .update(users)
        .set({ usedBytes: sql`used_bytes + ${size}` })
        .where(and(eq(users.id, box.owner), known)),
    ]),
  );
  const row = yield* lookUp(store, id);
  if (row) return yield* goOn(store, box, row, what);
  if (result === "taken") {
    return yield* new Unavailable({ message: "It was given up just now." });
  }
  const { used } = yield* attempt(() =>
    db.get<{ used: number }>(sql`select ${usedBy(box.owner)} as used`),
  );
  return yield* new Full({ room: used + size > quota ? "person" : "everyone" });
});

/**
 * Erases bytes that arrived after their upload was given up. No file can come
 * to point at them any more.
 */
const forgetStray = ({ db, storage }: Store, id: string) =>
  attempt(() =>
    db.get<{ needed: number }>(sql`select
      exists (
        select 1 from upload where id = ${id} and cancelled_at is null)
      or exists (select 1 from content where id = ${id}) as needed`),
  ).pipe(
    Effect.flatMap(({ needed }) =>
      needed ? Effect.void : storage.erase([id]),
    ),
    Effect.ignore,
  );

export const fill = Effect.fnUntraced(function* (
  store: Store,
  box: OpenBox,
  { id, part }: { readonly id: string; readonly part: number },
  bytes: Uint8Array,
) {
  const row = yield* findUpload(store, box, id);
  const expected = partLength(row.sizeBytes, part);
  if (expected === 0 || bytes.length !== expected) {
    return yield* new WrongSize({ expected, actual: bytes.length });
  }
  if (row.finishedAt !== null) return;
  const { db, storage } = store;
  yield* storage.fill(incoming(row), part, bytes).pipe(
    Effect.flatMap((etag) =>
      attempt(() =>
        // Every column, in the order of the schema.
        db
          .insert(uploadParts)
          .select(sql`select ${id}, ${part}, ${etag} where ${isOpen(id)}`)
          .onConflictDoUpdate({
            target: [uploadParts.uploadId, uploadParts.partNumber],
            set: { etag },
          }),
      ),
    ),
    // Given up in the meantime, or finished by the same request asked twice.
    Effect.flatMap(({ meta }) =>
      meta.changes > 0 ? Effect.void : findUpload(store, box, id),
    ),
    Effect.tapError(() => forgetStray(store, id)),
  );
});

/** Puts the content together, once every part is there. */
const assemble = Effect.fnUntraced(function* (
  { db, storage }: Store,
  row: UploadRow,
) {
  const { id, sizeBytes: size } = row;
  const parts = yield* attempt(() =>
    db
      .select()
      .from(uploadParts)
      .where(eq(uploadParts.uploadId, id))
      .orderBy(asc(uploadParts.partNumber)),
  );
  if (parts.length !== partCount(size)) {
    const actual = parts.reduce(
      (sum, { partNumber }) => sum + partLength(size, partNumber),
      0,
    );
    return yield* new WrongSize({ expected: size, actual });
  }
  yield* storage.finish(
    incoming(row),
    parts.map(({ etag }) => etag),
  );
});

/** What follows once a file has the content, in the same batch as that. */
const settle = ({ db }: Store, box: OpenBox, row: UploadRow, entry: string) =>
  [
    // Every column, in the order of the schema.
    db.insert(contents).select(sql`select
        ${row.id}, ${box.id}, ${row.sizeBytes}, ${asKept(Date.now())}, null
      where ${isPlaced(row.id)} and ${isOpen(row.id)}`),
    db
      .update(uploads)
      .set({ finishedAt: new Date(), entryId: entry })
      .where(and(eq(uploads.id, row.id), isPlaced(row.id))),
  ] as const;

const placeNew = Effect.fnUntraced(function* (
  store: Store,
  box: OpenBox,
  row: UploadRow,
) {
  const { db } = store;
  const { id, sizeBytes: size } = row;
  const folder = row.folderId ?? "";
  const name = row.name ?? "";
  const result = yield* attemptOnce(() =>
    db.batch([
      countChange(store, box),
      // Every column, in the order of the schema.
      db.insert(entries).select(sql`select
          ${id}, ${box.id}, ${folder}, ${name}, 'file', ${size}, ${id},
          ${asKept(Date.now())}, null, ${thisChange(box)}
        where ${isFolderOf(box, folder)} and ${isOpen(id)}`),
      ...settle(store, box, row, id),
    ]),
  );
  const now = yield* findUpload(store, box, id);
  if (now.finishedAt !== null) return yield* arrived(store, box, now);
  return yield* result === "taken"
    ? new NameTaken({ name })
    : new NotFound({ id: folder });
});

const placeOver = Effect.fnUntraced(function* (
  store: Store,
  box: OpenBox,
  row: UploadRow,
  entry: string,
) {
  const { db } = store;
  const { id, replacedContentId: over, sizeBytes: size } = row;
  for (;;) {
    const { contentId: revision } = yield* findFile(store, box, entry);
    if (over !== null && over !== revision && revision !== id) {
      return yield* new Changed({ id: entry });
    }
    yield* attempt(() =>
      db.batch([
        countChange(store, box),
        db
          .update(entries)
          .set({
            contentId: id,
            sizeBytes: size,
            modifiedAt: new Date(),
            lastChange: thisChange(box),
          })
          .where(
            and(inBox(box, entry), eq(entries.contentId, revision), isOpen(id)),
          ),
        ...settle(store, box, row, entry),
        // The old one, unless somebody keeps it.
        db
          .update(contents)
          .set({ unusedSince: new Date() })
          .where(
            and(
              eq(contents.id, revision),
              isNull(contents.unusedSince),
              sql`not exists (select 1 from entry where content_id = ${revision})
                and not exists (select 1 from retention_content
                  where content_id = ${revision})`,
            ),
          ),
      ]),
    );
    const now = yield* findUpload(store, box, id);
    if (now.finishedAt !== null) {
      // The file is already written, so this may fail.
      yield* Effect.ignore(eraseDropped(store, box.id));
      return yield* arrived(store, box, now);
    }
    // Someone else was faster.
  }
});

export const finish = Effect.fnUntraced(
  function* (store: Store, box: OpenBox, id: string) {
    const row = yield* findUpload(store, box, id);
    if (row.finishedAt !== null) return yield* arrived(store, box, row);
    yield* assemble(store, row).pipe(
      // Asked twice at once, and the other one was first.
      Effect.catchTag("WrongSize", (error) =>
        Effect.flatMap(findUpload(store, box, id), ({ finishedAt }) =>
          finishedAt === null ? Effect.fail(error) : Effect.void,
        ),
      ),
    );
    return yield* row.entryId === null
      ? placeNew(store, box, row)
      : placeOver(store, box, row, row.entryId);
  },
  (answer, store, _box, id) =>
    Effect.tapError(answer, () => forgetStray(store, id)),
);

/** How many are given up in one go. Each is asked of the storage by itself. */
const Together = 50;

/** Erases what was given up, and answers how many that were. */
export const eraseGivenUp = Effect.fnUntraced(function* (
  { db, storage }: Store,
  box?: string,
) {
  const gone = yield* attempt(() =>
    db
      .select()
      .from(uploads)
      .where(
        and(
          isNotNull(uploads.cancelledAt),
          box === undefined ? undefined : eq(uploads.boxId, box),
        ),
      )
      .limit(Together),
  );
  for (const row of gone) {
    yield* storage.giveUp(incoming(row));
    yield* storage.erase([row.id]);
    yield* attempt(() =>
      db.batch([
        // Before it goes, and only when nobody else erased it just now.
        db
          .update(users)
          .set({ usedBytes: sql`used_bytes - ${row.sizeBytes}` })
          .where(
            sql`id = (select box.user_id from upload
              join box on box.id = upload.box_id where upload.id = ${row.id})`,
          ),
        db.delete(uploads).where(eq(uploads.id, row.id)),
      ]),
    );
  }
  return gone.length;
});

export const cancel = Effect.fnUntraced(function* (
  store: Store,
  box: OpenBox,
  id: string,
) {
  yield* attempt(() =>
    store.db
      .update(uploads)
      .set({ cancelledAt: new Date() })
      .where(
        and(
          eq(uploads.id, id),
          eq(uploads.boxId, box.id),
          isNull(uploads.finishedAt),
        ),
      ),
  );
  yield* eraseGivenUp(store, box.id);
});
