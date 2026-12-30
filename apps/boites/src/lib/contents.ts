import type { Asked } from "./entries";
import type { OpenBox, Store } from "./store";
import { NotFound } from "@shikanime-studio/vfs";
import { and, eq, isNotNull, isNull, sql } from "drizzle-orm";
import { Effect, Stream } from "effect";
import { contents, users } from "../schema";
import { attempt } from "./attempt";

/**
 * Bytes in the storage, each under an id of its own, written once.
 *
 * What nothing needs any more is erased in three steps: it is marked, then its
 * bytes go, and then the mark. So whatever breaks in between, the next clean-up
 * goes on from there, and no bytes stay that nobody knows of.
 */

/** What a storage erases at once. */
const Together = 1000;

/** No file points at it, not even a deleted one, and nobody keeps it. */
const isUnneeded = sql`not exists (
    select 1 from entry where entry.content_id = content.id)
  and not exists (
    select 1 from retention_content where retention_content.content_id = content.id)`;

/** Marks what nothing needs, in all boxes or in one. */
export const dropUnneeded = ({ db }: Store, box?: string) =>
  db
    .update(contents)
    .set({ unusedSince: new Date() })
    .where(
      and(
        isNull(contents.unusedSince),
        box === undefined ? undefined : eq(contents.boxId, box),
        isUnneeded,
      ),
    );

/** Erases what is marked, and answers how many that were. */
export const eraseDropped = Effect.fnUntraced(function* (
  { db, storage }: Store,
  box?: string,
) {
  const dropped = yield* attempt(() =>
    db
      .select({ id: contents.id })
      .from(contents)
      .where(
        and(
          isNotNull(contents.unusedSince),
          box === undefined ? undefined : eq(contents.boxId, box),
        ),
      )
      .limit(Together),
  );
  if (dropped.length === 0) return 0;
  const ids = dropped.map(({ id }) => id);
  yield* storage.erase(ids);
  const all = sql`(select value from json_each(${JSON.stringify(ids)}))`;
  yield* attempt(() =>
    db.batch([
      // Before they go, and only for those that nobody else erased just now.
      db
        .update(users)
        .set({
          usedBytes: sql`used_bytes - (
            select coalesce(sum(content.size_bytes), 0) from content
            join box on box.id = content.box_id
            where box.user_id = user.id and content.id in ${all})`,
        })
        .where(
          sql`id in (select box.user_id from content
            join box on box.id = content.box_id where content.id in ${all})`,
        ),
      db.delete(contents).where(sql`${contents.id} in ${all}`),
    ]),
  );
  return dropped.length;
});

/** Some of the bytes of a content that is `size` long. `id` is for who asks. */
export const readContent = (
  { storage }: Store,
  { id, revision, size }: { id: string; revision: string; size: number },
  { offset = 0, length = size }: Asked,
) =>
  Effect.gen(function* () {
    const some = Math.min(length, size - offset);
    if (some <= 0) return Stream.empty;
    const bytes = yield* storage.read(revision, { offset, length: some });
    return bytes ?? (yield* new NotFound({ id }));
  });

/** The bytes of a revision, whether a file still has it or not. */
export const readRevision = Effect.fnUntraced(function* (
  store: Store,
  box: OpenBox,
  id: string,
  part: Asked,
) {
  const [content] = yield* attempt(() =>
    store.db
      .select()
      .from(contents)
      .where(
        and(
          eq(contents.id, id),
          eq(contents.boxId, box.id),
          isNull(contents.unusedSince),
        ),
      )
      .limit(1),
  );
  if (!content) return yield* new NotFound({ id });
  return yield* readContent(
    store,
    { id, revision: id, size: content.sizeBytes },
    part,
  );
});
