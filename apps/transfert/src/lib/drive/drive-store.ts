import type {
  Entry,
  FileEntry,
  FolderEntry,
  WriteError,
} from "@shikanime-studio/vfs";
import type { GoogleContents } from "@shikanime-studio/vfs/google";
import type { Upload } from "@shikanime-studio/vfs/server";
import type { SQL } from "drizzle-orm";
import type { DrizzleD1Database } from "drizzle-orm/d1";
import type { Schema } from "../../schema";
import {
  BadName,
  Changed,
  Denied,
  Full,
  isName,
  NameTaken,
  NotFound,
  StudioFull,
  Unavailable,
  WrongSize,
} from "@shikanime-studio/vfs";
import {
  partCount,
  partLength,
  PartSize,
  Root,
} from "@shikanime-studio/vfs/server";
import { and, asc, eq, inArray, isNull, lt, sql } from "drizzle-orm";
import { Effect, Stream } from "effect";
import { driveEntries, driveParts, driveUploads } from "../../schema";
import { studioHasRoom } from "../studio-room";
import { attempt } from "./attempt";
import { googleFolders } from "./google-folders";

/**
 * The files of the studio's drive: names in D1, contents in R2.
 *
 * Each contents has a name of its own in R2 and is never written again. A file
 * points at one, and a write makes it point at another, in a single statement.
 * Every statement names the owner, so that no id reaches someone else's file.
 *
 * The folder of a project is a drive too. Its files are the owner's, whose room
 * they take, and every statement names the project as well: neither the drive of
 * its owner nor another project can be reached from it.
 *
 * Who connected a Google Drive has the contents there instead. What is new goes
 * through R2, where its parts are put together, and leaves it once Google has
 * it all. The names and the rules stay here, for the people of a project too:
 * nobody but this server ever asks Google. Each file says where its contents
 * are, so those from before stay where they were.
 */

/** How long a deleted file can still be had back. */
export const TRASH_DAYS = 30;
/** After this an upload was given up. */
const UPLOAD_DAYS = 2;
/** What can be on its way to someone's Google Drive at once. */
const StagingBytes = 10 * 1024 ** 3;
/** What the people of a project hear at most of the room in a Google Drive. */
const MostTold = 100 * 1024 ** 3;
const Day = 24 * 60 * 60 * 1000;
/** R2 deletes at most 1000 at once. */
const PurgeLimit = 500;
/** Google deletes each by itself, while someone waits. */
const DiscardLimit = 30;

export interface DriveFiles {
  readonly db: DrizzleD1Database<Schema>;
  readonly bucket: R2Bucket;
}

/** Someone in a project, and what they may do with its files. */
export interface ProjectGuest {
  /** The project. */
  readonly id: string;
  readonly name: string;
  /** Who asks, as this app knows them. */
  readonly by: string;
  readonly mayAdd: boolean;
  /** To change and remove what others added. */
  readonly mayChange: boolean;
}

export interface DriveSpace {
  /** Whose files they are. */
  readonly id: string;
  /** What they can keep in R2, asked only when it matters. */
  readonly quota: Effect.Effect<number, Unavailable>;
  /** What everyone can keep there together, links included. */
  readonly mostOfAll: Effect.Effect<number>;
  /** Their Google Drive, where new files go for who connected one. */
  readonly google?: GoogleContents;
  /** Without it, this is about the owner's own drive. */
  readonly project?: ProjectGuest;
}

/** Which bytes of a file, as a request says it. */
interface Asked {
  readonly offset?: number | undefined;
  readonly length?: number | undefined;
}

type Row = typeof driveEntries.$inferSelect;
/** A file has contents, and a folder has none. */
type FileRow = Row & { readonly revision: string };
type UploadRow = typeof driveUploads.$inferSelect;

const objectKey = (revision: string): string => `drive/${revision}`;

const isFile = (row: Row): row is FileRow =>
  row.kind === "file" && row.revision !== null;

const toFile = ({
  id,
  name,
  size,
  modifiedAt,
  revision,
}: FileRow): FileEntry => ({
  kind: "file",
  id,
  name,
  size,
  modifiedAt: modifiedAt.getTime(),
  revision,
});

/** A time in a statement, as the columns keep it. */
const asKept = (at: number) => sql.param(new Date(at), driveEntries.modifiedAt);

const isLockedFor = (
  { addedBy }: Pick<Row, "addedBy">,
  project: ProjectGuest | undefined,
): boolean =>
  project !== undefined &&
  !(project.mayChange || (project.mayAdd && project.by === addedBy));

const toEntryFor =
  (project: ProjectGuest | undefined) =>
  (row: Row): Entry => {
    const lock = isLockedFor(row, project) ? { isLocked: true } : {};
    return isFile(row)
      ? { ...toFile(row), ...lock }
      : { kind: "folder", id: row.id, name: row.name, ...lock };
  };

const rootEntry: FolderEntry = { kind: "folder", id: Root, name: "" };

/** Whether D1 refused a second entry of the same name in a folder. */
function isTaken(cause: unknown): boolean {
  for (let error = cause; error instanceof Error; error = error.cause) {
    if (error.message.includes("UNIQUE constraint failed")) return true;
  }
  return false;
}

/** A statement that puts a name in a folder, which may have it already. */
const attemptNamed = <A>(name: string, run: () => Promise<A>) =>
  Effect.suspend(() => {
    let taken = false;
    return attempt(() =>
      run().catch((cause: unknown) => {
        taken = isTaken(cause);
        if (taken) return null;
        throw cause;
      }),
    ).pipe(
      Effect.flatMap((done) =>
        done === null
          ? Effect.fail(new NameTaken({ name }))
          : Effect.succeed(done),
      ),
    );
  });

export function makeDriveStore({ db, bucket }: DriveFiles, owner: DriveSpace) {
  const { project, google } = owner;
  const projectId = project?.id ?? null;
  const by = project?.by ?? null;
  const toEntry = toEntryFor(project);
  /** Every file of this drive, or of this project, and no others. */
  const here = and(
    eq(driveEntries.userId, owner.id),
    sql`${driveEntries.project} is ${projectId}`,
  )!;
  const mine = (id: string): SQL =>
    and(here, eq(driveEntries.id, id), isNull(driveEntries.deletedAt))!;
  /** Inside a statement, so that the folder can't go in the meantime. */
  const isFolder = (id: string | SQL): SQL =>
    sql`(${id} = ${Root} or exists (
      select 1 from ${driveEntries} as parent where parent.id = ${id}
      and parent.user_id = ${owner.id} and parent.project is ${projectId}
      and parent.kind = 'folder'
      and parent.deleted_at is null))`;

  /** Someone who can only look changes nothing, whatever they ask. */
  const checkAdding = Effect.suspend(() =>
    project && !project.mayAdd ? Effect.fail(new Denied()) : Effect.void,
  );
  const checkUnlocked = (row: Row) =>
    isLockedFor(row, project) ? Effect.fail(new Denied()) : Effect.void;
  /** Inside a statement, like `isLockedFor`. */
  const unlocked =
    project === undefined || project.mayChange
      ? undefined
      : project.mayAdd
        ? sql`${driveEntries.addedBy} is ${by}`
        : sql`false`;

  const find = Effect.fnUntraced(function* (id: string) {
    const [row] = yield* attempt(() =>
      db.select().from(driveEntries).where(mine(id)).limit(1),
    );
    return row ?? (yield* new NotFound({ id }));
  });
  const findFile = Effect.fnUntraced(function* (id: string) {
    const row = yield* find(id);
    return isFile(row) ? row : yield* new NotFound({ id });
  });
  const checkFolder = Effect.fnUntraced(function* (id: string) {
    if (id === Root) return;
    const { kind } = yield* find(id);
    if (kind !== "folder") return yield* new NotFound({ id });
  });
  const checkFree = Effect.fnUntraced(function* (folder: string, name: string) {
    if (!isName(name)) return yield* new BadName({ name });
    yield* checkFolder(folder);
    const [taken] = yield* attempt(() =>
      db
        .select({ id: driveEntries.id })
        .from(driveEntries)
        .where(
          and(
            here,
            eq(driveEntries.folder, folder),
            eq(driveEntries.name, name),
            isNull(driveEntries.deletedAt),
          ),
        )
        .limit(1),
    );
    if (taken) return yield* new NameTaken({ name });
  });

  const stagedSql = sql<number>`(select coalesce(sum(size), 0)
    from ${driveUploads} where user_id = ${owner.id})`;
  /** What is deleted counts until it is gone, and so does what is coming. */
  const usedSql = sql<number>`(
    (select coalesce(sum(size), 0) from ${driveEntries}
      where user_id = ${owner.id} and google_id is null) + ${stagedSql})`;

  /** An upload is for who began it alone, in a project too. */
  const myUploads = and(
    eq(driveUploads.userId, owner.id),
    sql`${driveUploads.project} is ${projectId}`,
    sql`${driveUploads.addedBy} is ${by}`,
  )!;

  const findUpload = Effect.fnUntraced(function* (id: string) {
    const [row] = yield* attempt(() =>
      db
        .select()
        .from(driveUploads)
        .where(and(eq(driveUploads.id, id), myUploads))
        .limit(1),
    );
    return row ?? (yield* new NotFound({ id }));
  });

  const noGoogle = new Unavailable({
    message: "The Google Drive of its owner is not connected.",
  });
  /**
   * Contents that no file points at any more. In someone's Google Drive they go
   * to the bin, unless it is no longer connected: then they are theirs to keep.
   */
  const discard = (key: string, googleId: string | null) =>
    googleId === null
      ? attempt(() => bucket.delete(key))
      : (google?.discard(googleId) ?? Effect.void);

  /** Forget uploads that did not become a file, and then their contents. */
  const abandon = Effect.fnUntraced(function* (which: SQL) {
    const gone = yield* attempt(() =>
      db
        .delete(driveUploads)
        .where(and(eq(driveUploads.userId, owner.id), which))
        .returning(),
    );
    yield* Effect.forEach(gone, ({ id, multipart, googleId }) =>
      attempt(async () => {
        const key = objectKey(id);
        if (multipart) {
          await bucket
            .resumeMultipartUpload(key, multipart)
            .abort()
            // It was finished, or R2 forgot it.
            .catch((cause: unknown) => {
              console.warn("An upload could not be given up", cause);
            });
        }
        await bucket.delete(key);
      }).pipe(
        Effect.andThen(
          googleId === null
            ? Effect.void
            : Effect.ignore(discard(objectKey(id), googleId), { log: true }),
        ),
      ),
    );
  });

  /**
   * Contents that arrived after their upload was given up. Without the upload
   * no file can come to point at them any more.
   */
  const forget = (id: string, googleId: string | null = null) =>
    Effect.gen(function* () {
      const { needed } = yield* attempt(() =>
        db.get<{ needed: number }>(sql`select
          exists (select 1 from ${driveUploads} where id = ${id})
          or exists (select 1 from ${driveEntries} where revision = ${id})
          as needed`),
      );
      if (needed) return;
      yield* attempt(() => bucket.delete(objectKey(id)));
      if (googleId !== null) yield* discard(objectKey(id), googleId);
    }).pipe(Effect.ignore({ log: true }));

  /** What was deleted long ago, and uploads that were given up. */
  const purge = Effect.gen(function* () {
    const daysAgo = (days: number) => new Date(Date.now() - days * Day);
    yield* abandon(lt(driveUploads.createdAt, daysAgo(UPLOAD_DAYS)));
    const old = yield* attempt(() =>
      db
        .select({
          id: driveEntries.id,
          kind: driveEntries.kind,
          revision: driveEntries.revision,
          googleId: driveEntries.googleId,
        })
        .from(driveEntries)
        .where(
          and(
            eq(driveEntries.userId, owner.id),
            lt(driveEntries.deletedAt, daysAgo(TRASH_DAYS)),
          ),
        )
        .limit(google ? DiscardLimit : PurgeLimit),
    );
    if (old.length === 0) return;
    // Contents first: a row that stays behind is found again the next time.
    const keys = old.flatMap(({ revision, googleId }) =>
      revision && googleId === null ? [objectKey(revision)] : [],
    );
    yield* attempt(() => bucket.delete(keys));
    // Most are in the bin since they were deleted, but Google may not have
    // answered then. A folder is left alone, as its owner may use it.
    yield* Effect.forEach(
      old,
      ({ kind, googleId }) =>
        kind === "file" && googleId !== null
          ? Effect.ignore(discard("", googleId), { log: true })
          : Effect.void,
      { concurrency: 4 },
    );
    // D1 takes 100 values in a statement.
    for (let at = 0; at < old.length; at += 90) {
      const ids = old.slice(at, at + 90).map(({ id }) => id);
      yield* attempt(() =>
        db
          .delete(driveEntries)
          .where(
            and(
              eq(driveEntries.userId, owner.id),
              inArray(driveEntries.id, ids),
            ),
          ),
      );
    }
  });

  /** Put the contents together, once every part is there. */
  const assemble = Effect.fnUntraced(function* (upload: UploadRow) {
    const { id, size, multipart } = upload;
    const key = objectKey(id);
    const parts = yield* attempt(() =>
      db
        .select()
        .from(driveParts)
        .where(eq(driveParts.upload, id))
        .orderBy(asc(driveParts.part)),
    );
    if (parts.length !== partCount(size)) {
      const actual = parts.reduce(
        (sum, { part }) => sum + partLength(size, part),
        0,
      );
      return yield* new WrongSize({ expected: size, actual });
    }
    if (size === 0) {
      yield* attempt(() => bucket.put(key, new Uint8Array()));
    } else if (multipart) {
      const all = parts.map(({ part, etag }) => ({
        partNumber: part + 1,
        etag,
      }));
      yield* attempt(async () => {
        const upload = bucket.resumeMultipartUpload(key, multipart);
        await upload.complete(all).catch(async (cause: unknown) => {
          // An earlier try may have got this far.
          if ((await bucket.head(key))?.size !== size) throw cause;
        });
      });
    }
  });

  /**
   * Takes what was put together to the owner's Google Drive. The id is kept
   * before anything is sent, so that a second try makes no second file.
   */
  const settle = Effect.fnUntraced(function* (upload: UploadRow) {
    if (!google) return { ...upload, googleId: null };
    const { id, folder, name, size } = upload;
    let { googleId } = upload;
    if (googleId === null) {
      const fresh = yield* google.newId;
      yield* attempt(() =>
        db
          .update(driveUploads)
          .set({ googleId: fresh })
          .where(and(eq(driveUploads.id, id), isNull(driveUploads.googleId))),
      );
      googleId = (yield* findUpload(id)).googleId ?? fresh;
    }
    const object = yield* attempt(() => bucket.get(objectKey(id)));
    if (!object) return yield* new NotFound({ id });
    const there = yield* googleFolders({ db }, owner, google).folderOf(folder);
    yield* google.put({
      id: googleId,
      folder: there,
      name,
      size,
      body: object.body,
    });
    return { ...upload, googleId };
  });

  /** Once the file points at the upload, there is nothing left to forget. */
  const settled = (id: string) =>
    db.delete(driveUploads).where(
      and(
        eq(driveUploads.id, id),
        sql`exists (select 1 from ${driveEntries}
          where ${driveEntries.revision} = ${id})`,
      ),
    );

  const asNew = Effect.fnUntraced(function* (upload: UploadRow) {
    const { id, folder, name, size, googleId } = upload;
    const [made] = yield* attemptNamed(name, () =>
      db.batch([
        // Every column, in the order of the schema.
        db.insert(driveEntries).select(sql`select
            ${id}, ${owner.id}, ${folder}, ${name}, 'file', ${size},
            ${id}, ${asKept(Date.now())}, null, ${projectId}, ${by},
            ${googleId}
          where ${isFolder(folder)} and exists (
            select 1 from ${driveUploads} where ${driveUploads.id} = ${id})`),
        settled(id),
      ]),
    );
    if (made.meta.changes === 0) {
      return yield* new NotFound({ id: folder });
    }
    return yield* findFile(id);
  });

  const asReplacement = Effect.fnUntraced(function* (
    upload: UploadRow,
    entry: string,
  ) {
    const { id, over, size, googleId } = upload;
    for (;;) {
      const old = yield* findFile(entry);
      yield* checkUnlocked(old);
      if (over !== null && over !== old.revision) {
        return yield* new Changed({ id: entry });
      }
      const [changed] = yield* attempt(() =>
        db.batch([
          db
            .update(driveEntries)
            .set({ revision: id, size, modifiedAt: new Date(), googleId })
            .where(
              and(
                mine(entry),
                unlocked,
                eq(driveEntries.revision, old.revision),
                sql`exists (select 1 from ${driveUploads}
                  where ${driveUploads.id} = ${id})`,
              ),
            ),
          settled(id),
        ]),
      );
      if (changed.meta.changes > 0) {
        // The file is already written, so this may fail.
        yield* Effect.ignore(discard(objectKey(old.revision), old.googleId), {
          log: true,
        });
        return yield* findFile(entry);
      }
      // Someone else was faster, or the upload is gone.
      yield* findUpload(id);
    }
  });

  /** Some of the bytes of a file, from where they are. */
  const bytesOf = Effect.fnUntraced(function* (
    { id, googleId, revision }: FileRow,
    range: { readonly offset: number; readonly length: number },
  ) {
    if (googleId !== null) {
      return yield* google
        ? google.read(googleId, range).pipe(
            // The id of Google is not for whoever asks.
            Effect.catchTag("NotFound", () => new NotFound({ id })),
          )
        : noGoogle;
    }
    const object = yield* attempt(() =>
      bucket.get(objectKey(revision), { range }),
    );
    return object?.body ?? (yield* new NotFound({ id }));
  });

  /** All of a Google Drive, or for a project what is in it and what is left. */
  const googleUsage = Effect.fnUntraced(function* (
    { room }: GoogleContents,
    inside: number,
  ) {
    const { used, limit } = yield* room;
    if (!project) return { used, quota: limit };
    const left = limit === null ? MostTold : Math.max(0, limit - used);
    return { used: inside, quota: inside + Math.min(left, MostTold) };
  });

  return {
    /** In a project, its own files and the room that its owner has left. */
    usage: Effect.flatMap(
      attempt(() =>
        db.get<{ used: number; inside: number }>(sql`select ${usedSql} as used,
          (select coalesce(sum(size), 0) from ${driveEntries}
            where ${here} and ${isNull(driveEntries.deletedAt)}) as inside`),
      ),
      ({ used, inside }) =>
        google
          ? googleUsage(google, inside)
          : Effect.map(owner.quota, (quota) =>
              project
                ? { used: inside, quota: inside + Math.max(0, quota - used) }
                : { used, quota },
            ),
    ),

    list: Effect.fnUntraced(function* (id: string) {
      yield* checkFolder(id);
      const rows = yield* attempt(() =>
        db
          .select()
          .from(driveEntries)
          .where(
            and(
              here,
              eq(driveEntries.folder, id),
              isNull(driveEntries.deletedAt),
            ),
          )
          .orderBy(asc(driveEntries.name)),
      );
      return rows.map(toEntry);
    }),

    stat: (id: string): Effect.Effect<Entry, NotFound | Unavailable> =>
      id === Root ? Effect.succeed(rootEntry) : Effect.map(find(id), toEntry),

    makeFolder: Effect.fnUntraced(function* (folder: string, name: string) {
      yield* checkAdding;
      yield* checkFree(folder, name);
      const id = crypto.randomUUID();
      const made = yield* attemptNamed(name, () =>
        db.run(sql`insert into ${driveEntries}
          (id, user_id, folder, name, kind, modified_at, project, added_by)
          select ${id}, ${owner.id}, ${folder}, ${name}, 'folder',
            ${asKept(Date.now())}, ${projectId}, ${by}
          where ${isFolder(folder)}`),
      );
      if (made.meta.changes === 0) return yield* new NotFound({ id: folder });
      const entry: FolderEntry = { kind: "folder", id, name };
      return entry;
    }),

    /**
     * Deleted for whoever looks, and kept for a while. A folder goes with all
     * it holds, so not when some of that is locked.
     */
    remove: Effect.fnUntraced(function* (id: string) {
      const gone = yield* attempt(() =>
        db.all<
          Pick<Row, "id" | "kind"> & { google_id: string | null }
        >(sql`with recursive gone(id) as (
            select id from ${driveEntries} where ${mine(id)}
            union
            select child.id from ${driveEntries} as child
              join gone on child.folder = gone.id
              where child.user_id = ${owner.id}
                and child.project is ${projectId}
                and child.deleted_at is null)
          update ${driveEntries} set deleted_at = ${asKept(Date.now())}
          where id in (select id from gone)
          ${
            unlocked &&
            sql`and not exists (select 1 from ${driveEntries}
              where id in (select id from gone) and not (${unlocked}))`
          }
          returning id, kind, google_id`),
      );
      if (gone.length === 0) {
        yield* find(id);
        return yield* new Denied();
      }
      // A folder of Google may hold what its owner put there, which nobody sees
      // here. So it only goes at once for them, and else file by file.
      const isOwners = project === undefined || project.mayChange;
      const there = gone.filter((one) =>
        isOwners ? one.id === id : one.kind === "file",
      );
      // What is left, or was not answered, goes when this is no longer kept.
      yield* Effect.forEach(
        there.slice(0, DiscardLimit),
        ({ google_id }) =>
          google_id === null
            ? Effect.void
            : Effect.ignore(discard("", google_id), { log: true }),
        { concurrency: 4 },
      );
    }),

    read: Effect.fnUntraced(function* (id: string, part: Asked) {
      const open = Effect.gen(function* () {
        const row = yield* findFile(id);
        const { size } = row;
        const { offset = 0 } = part;
        const length = Math.min(part.length ?? size, size - offset);
        if (length <= 0) return Stream.empty;
        const body = yield* bytesOf(row, { offset, length });
        return Stream.fromReadableStream({
          evaluate: () => body,
          onError: (cause) =>
            new Unavailable({
              message: `The file was cut off: ${String(cause)}`,
            }),
        });
      });
      // It may have been replaced between the two questions.
      return yield* Effect.retry(open, {
        times: 1,
        while: ({ _tag }) => _tag === "NotFound",
      });
    }),

    /** All of these contents, or nothing if the file has others by now. */
    open: Effect.fnUntraced(function* ({ id, revision, size }: FileEntry) {
      const row = yield* findFile(id);
      if (row.revision !== revision) return yield* new NotFound({ id });
      if (size === 0) return new Blob([]).stream();
      return yield* bytesOf(row, { offset: 0, length: size });
    }),

    begin: Effect.fnUntraced(function* (what: Upload) {
      yield* checkAdding;
      // It is tried again with the next upload.
      yield* Effect.ignore(purge, { log: true });
      const target =
        what.kind === "create"
          ? { entry: null, over: null, folder: what.folder, name: what.name }
          : yield* Effect.map(
              Effect.tap(findFile(what.id), checkUnlocked),
              ({ id, folder, name, revision }) => ({
                entry: id,
                folder,
                name,
                revision,
                over: what.over ?? null,
              }),
            );
      // Better now than after the whole upload.
      if (target.entry === null) yield* checkFree(target.folder, target.name);
      else if (target.over !== null && target.over !== target.revision) {
        return yield* new Changed({ id: target.entry });
      }

      const id = crypto.randomUUID();
      const { size } = what;
      if (google) {
        const { used, limit } = yield* google.room;
        if (limit !== null && used + size > limit) return yield* new Full();
      } else {
        const most = yield* owner.mostOfAll;
        const files = { db, bucket };
        if (!(yield* attempt(() => studioHasRoom(files, size, most)))) {
          return yield* new StudioFull();
        }
      }
      const fits = google
        ? sql`${stagedSql} + ${size} <= ${StagingBytes}`
        : sql`${usedSql} + ${size} <= ${yield* owner.quota}`;
      const { meta } = yield* attempt(() =>
        db.run(sql`insert into ${driveUploads}
          (id, user_id, entry, over, folder, name, size, created_at,
            project, added_by)
          select ${id}, ${owner.id}, ${target.entry}, ${target.over},
            ${target.folder}, ${target.name}, ${size}, ${asKept(Date.now())},
            ${projectId}, ${by}
          where ${fits}`),
      );
      if (meta.changes === 0) return yield* new Full();
      if (size > PartSize) {
        yield* attempt(async () => {
          const { uploadId } = await bucket.createMultipartUpload(
            objectKey(id),
          );
          await db
            .update(driveUploads)
            .set({ multipart: uploadId })
            .where(eq(driveUploads.id, id));
        });
      }
      return { upload: id };
    }),

    fill: Effect.fnUntraced(function* (
      id: string,
      part: number,
      bytes: Uint8Array,
    ) {
      yield* checkAdding;
      const { size, multipart } = yield* findUpload(id);
      const expected = partLength(size, part);
      if (expected === 0 || bytes.length !== expected) {
        return yield* new WrongSize({ expected, actual: bytes.length });
      }
      const key = objectKey(id);
      yield* attempt(async () => {
        let etag = "";
        if (multipart) {
          const upload = bucket.resumeMultipartUpload(key, multipart);
          ({ etag } = await upload.uploadPart(part + 1, bytes));
        } else {
          await bucket.put(key, bytes);
        }
        await db
          .insert(driveParts)
          .values({ upload: id, part, etag })
          .onConflictDoUpdate({
            target: [driveParts.upload, driveParts.part],
            set: { etag },
          });
      }).pipe(Effect.tapError(() => forget(id)));
    }),

    finish: (id: string) =>
      Effect.gen(function* () {
        yield* checkAdding;
        const upload = yield* findUpload(id);
        yield* assemble(upload);
        const there = yield* settle(upload).pipe(
          Effect.tapError((error) =>
            Effect.logError("Google Drive did not take a file:", error),
          ),
        );
        const put: Effect.Effect<FileRow, WriteError> =
          there.entry === null
            ? asNew(there)
            : asReplacement(there, there.entry);
        const row = yield* Effect.tapError(put, () =>
          forget(id, there.googleId),
        );
        // Google has it now.
        if (there.googleId !== null) {
          yield* Effect.ignore(
            attempt(() => bucket.delete(objectKey(id))),
            { log: true },
          );
        }
        return row;
      }).pipe(
        // It was finished before, and the answer did not arrive.
        Effect.catchTag("NotFound", (error) =>
          Effect.gen(function* () {
            const [row] = yield* attempt(() =>
              db
                .select()
                .from(driveEntries)
                .where(
                  and(
                    here,
                    eq(driveEntries.revision, id),
                    isNull(driveEntries.deletedAt),
                  ),
                )
                .limit(1),
            );
            return row && isFile(row) ? row : yield* error;
          }),
        ),
        Effect.tapError(() => forget(id)),
        Effect.map(toFile),
      ),

    cancel: (id: string) => abandon(and(eq(driveUploads.id, id), myUploads)!),
  };
}

export type DriveStore = ReturnType<typeof makeDriveStore>;

/** For what was added while the list of projects was on its way. */
const RetireAfter = 60 * 1000;

/**
 * Deletes the files of projects that are no more, as if someone had: they are
 * kept for a while, and then make room. `projects` are all that the owner has,
 * as Accounts said since `askedAt`.
 */
export const retireProjects = (
  { db }: Pick<DriveFiles, "db">,
  owner: string,
  projects: readonly string[],
  askedAt: number,
) =>
  Effect.asVoid(
    attempt(() =>
      db.run(sql`update ${driveEntries} set deleted_at = ${asKept(askedAt)}
        where user_id = ${owner} and project is not null
        and deleted_at is null
        and modified_at < ${asKept(askedAt - RetireAfter)}
        and project not in (
          select value from json_each(${JSON.stringify(projects)}))`),
    ),
  );
