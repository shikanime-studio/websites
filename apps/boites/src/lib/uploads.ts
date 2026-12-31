import type { Begun } from "@shikanime-studio/boites-sdk/boxes";
import type { Upload } from "@shikanime-studio/vfs/server";
import type { Held, Storage } from "./storage";
import type { OpenBox, Store } from "./store";
import {
  Changed,
  Denied,
  Full,
  NameTaken,
  NotFound,
  StudioFull,
  Unavailable,
  WrongSize,
} from "@shikanime-studio/vfs";
import { partCount, partLength } from "@shikanime-studio/vfs/server";
import { and, asc, eq, isNotNull, isNull, sql } from "drizzle-orm";
import { Effect } from "effect";
import {
  boxes,
  contents,
  entries,
  people,
  uploadParts,
  uploads,
} from "../schema";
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
  mayChange,
  toFile,
} from "./entries";
import { findStorage, needStorage } from "./storages";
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
  // It is of who began it.
  return row?.boxId === box.id &&
    row.cancelledAt === null &&
    mayChange(box, row)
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
  Effect.map(findFile(store, box, entryId ?? id), (file) => toFile(box, file));

/** What the storage has to know of it. */
const incoming = ({
  id,
  sizeBytes: size,
  name,
  multipartId: session,
}: UploadRow) => ({
  id,
  size,
  name: name ?? id,
  session,
});

/** The storage that it goes to, which its owner may have left since. */
const storageOf = (store: Store, { owner }: OpenBox, { storage }: UploadRow) =>
  needStorage(store, { owner, storage });

/** Gets the storage ready for it, once. */
const openAtStorage = Effect.fnUntraced(function* (
  store: Store,
  box: OpenBox,
  row: UploadRow,
  storage: Storage,
) {
  if (row.multipartId !== null) return;
  const { db } = store;
  const { id } = row;
  // Another content of a file is called what the file is.
  const name =
    row.name ?? (yield* findFile(store, box, row.entryId ?? id)).name;
  const file = { ...incoming(row), name };
  const session = yield* storage.open(file);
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
  if (meta.changes === 0) yield* storage.giveUp({ ...file, session });
});

const goOn = Effect.fnUntraced(function* (
  store: Store,
  box: OpenBox,
  row: UploadRow,
  what: Upload,
): Effect.fn.Return<
  Begun,
  Changed | Full | NotFound | StudioFull | Unavailable
> {
  const { id } = row;
  if (row.boxId !== box.id || !isSame(row, what) || !mayChange(box, row)) {
    return yield* new Changed({ id });
  }
  if (row.cancelledAt !== null) {
    return yield* new Unavailable({ message: "It was given up just now." });
  }
  if (row.finishedAt !== null) {
    return { kind: "done", file: yield* arrived(store, box, row) };
  }
  const storage = yield* storageOf(store, box, row);
  yield* openAtStorage(store, box, row, storage);
  const parts = yield* attempt(() =>
    store.db
      .select({ part: uploadParts.partNumber })
      .from(uploadParts)
      .where(eq(uploadParts.uploadId, id))
      .orderBy(asc(uploadParts.partNumber)),
  );
  const { together } = storage;
  return { kind: "open", together, arrived: parts.map(({ part }) => part) };
});

/** Better now than after the whole upload. */
const check = Effect.fnUntraced(function* (
  store: Store,
  box: OpenBox,
  what: Upload,
) {
  const { largest } = yield* needStorage(store, box);
  if (what.size > largest) return yield* new Full();
  if (what.kind === "create") return yield* checkFree(store, box, what);
  const file = yield* findFile(store, box, what.id);
  if (!mayChange(box, file)) return yield* new Denied();
  const { contentId: revision } = file;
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
      const done: Begun = { kind: "done", file: toFile(box, file) };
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
  // Another storage says by itself when it is full.
  const isCounted = box.storage === "studio";
  const quota = isCounted ? yield* quotaFor(store, box) : 0;
  const fits = isCounted
    ? sql`${usedBy(box.owner)} + ${size} <= ${quota}
        and ${usedByAll} + ${size} <= ${store.mostOfAll}`
    : sql`true`;
  const known = sql`exists (select 1 from upload where id = ${id})`;
  const result = yield* attemptOnce(() =>
    db.batch([
      // One that is there already fails here, so that it is not counted twice.
      // Every column, in the order of the schema.
      db.insert(uploads).select(sql`select
          ${id}, ${box.id}, ${entry}, ${over}, ${kind}, ${folder}, ${name},
          ${size}, null, ${asKept(Date.now())}, null, null,
          ${box.storage}, ${box.asker}
        where ${known} or (${fits}
          and not exists (select 1 from content where id = ${id}))`),
      db
        .update(people)
        .set({ usedBytes: sql`used_bytes + ${isCounted ? size : 0}` })
        .where(and(eq(people.id, box.owner), known)),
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
  return yield* used + size > quota ? new Full() : new StudioFull();
});

/** Erases what a storage has of an upload that will not arrive. */
const eraseIncoming = (storage: Storage, row: UploadRow) =>
  Effect.andThen(
    storage.giveUp(incoming(row)),
    storage.erase([{ id: row.id, storageName: null }]),
  );

/**
 * Erases bytes that arrived after their upload was given up. No file can come
 * to point at them any more.
 */
const forgetStray = ({ db }: Store, storage: Storage, row: UploadRow) =>
  attempt(() =>
    db.get<{ needed: number }>(sql`select
      exists (
        select 1 from upload where id = ${row.id} and cancelled_at is null)
      or exists (select 1 from content where id = ${row.id}) as needed`),
  ).pipe(
    Effect.flatMap(({ needed }) =>
      needed ? Effect.void : eraseIncoming(storage, row),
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
  const { db } = store;
  const storage = yield* storageOf(store, box, row);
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
    Effect.tapError(() => forgetStray(store, storage, row)),
  );
});

/** Puts the content together, once every part is there. Answers its name. */
const assemble = Effect.fnUntraced(function* (
  { db }: Store,
  storage: Storage,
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
  return yield* storage.finish(
    incoming(row),
    parts.map(({ etag }) => etag),
  );
});

/** An upload whose bytes are all there, and what they are called there. */
type Arrived = Pick<Held, "storageName"> & UploadRow;

/** What follows once a file has the content, in the same batch as that. */
const settle = ({ db }: Store, box: OpenBox, row: Arrived, entry: string) =>
  [
    // Every column, in the order of the schema.
    db.insert(contents).select(sql`select
        ${row.id}, ${box.id}, ${row.sizeBytes}, ${asKept(Date.now())}, null,
        ${row.storage}, ${row.storageName}
      where ${isPlaced(row.id)} and ${isOpen(row.id)}`),
    db
      .update(uploads)
      .set({ finishedAt: new Date(), entryId: entry })
      .where(and(eq(uploads.id, row.id), isPlaced(row.id))),
  ] as const;

const placeNew = Effect.fnUntraced(function* (
  store: Store,
  box: OpenBox,
  row: Arrived,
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
          ${asKept(Date.now())}, null, ${thisChange(box)}, ${row.addedById}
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
  row: Arrived,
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

export const finish = Effect.fnUntraced(function* (
  store: Store,
  box: OpenBox,
  id: string,
) {
  const row = yield* findUpload(store, box, id);
  if (row.finishedAt !== null) return yield* arrived(store, box, row);
  const storage = yield* storageOf(store, box, row);
  const place = Effect.gen(function* () {
    const storageName = yield* assemble(store, storage, row).pipe(
      // Asked twice at once, and the other one was first.
      Effect.catchTag("WrongSize", (error) =>
        Effect.flatMap(findUpload(store, box, id), ({ finishedAt }) =>
          finishedAt === null ? Effect.fail(error) : Effect.succeed(null),
        ),
      ),
    );
    const all: Arrived = { ...row, storageName };
    return yield* row.entryId === null
      ? placeNew(store, box, all)
      : placeOver(store, box, all, row.entryId);
  });
  return yield* Effect.tapError(place, () => forgetStray(store, storage, row));
});

/** How many are given up in one go. Each is asked of the storage by itself. */
const Together = 50;

/** Erases what was given up, and answers how many that were. */
export const eraseGivenUp = Effect.fnUntraced(function* (
  store: Store,
  box?: string,
) {
  const { db } = store;
  const gone = yield* attempt(() =>
    db
      .select({ row: uploads, owner: boxes.personId })
      .from(uploads)
      .innerJoin(boxes, eq(boxes.id, uploads.boxId))
      .where(
        and(
          isNotNull(uploads.cancelledAt),
          box === undefined ? undefined : eq(uploads.boxId, box),
        ),
      )
      // A storage that is away should not keep the others waiting each time.
      .orderBy(sql`random()`)
      .limit(Together),
  );
  let count = 0;
  for (const { row, owner } of gone) {
    const { storage: kind, sizeBytes } = row;
    const erased = Effect.gen(function* () {
      const storage = yield* findStorage(store, { owner, storage: kind });
      if (storage) yield* eraseIncoming(storage, row);
      return true;
    });
    const isErased = yield* kind === "studio"
      ? erased
      : Effect.orElseSucceed(erased, () => false);
    if (!isErased) continue;
    count++;
    yield* attempt(() =>
      db.batch([
        // Before it goes, and only when nobody else erased it just now.
        db
          .update(people)
          .set({
            usedBytes: sql`used_bytes - ${kind === "studio" ? sizeBytes : 0}`,
          })
          .where(
            sql`id = (select box.person_id from upload
              join box on box.id = upload.box_id where upload.id = ${row.id})`,
          ),
        db.delete(uploads).where(eq(uploads.id, row.id)),
      ]),
    );
  }
  return count;
});

export const cancel = Effect.fnUntraced(function* (
  store: Store,
  box: OpenBox,
  id: string,
) {
  const before = yield* lookUp(store, id);
  if (before && !mayChange(box, before)) yield* new Denied();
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
