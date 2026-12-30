import type { Asked } from "./entries";
import type { OpenBox, Store } from "./store";
import { NotFound, Unavailable } from "@shikanime-studio/vfs";
import { and, eq, isNotNull, isNull, sql } from "drizzle-orm";
import { Effect, Stream } from "effect";
import { contents } from "../schema";
import { attempt } from "./attempt";

/**
 * Bytes in R2, each under a name of its own, written once.
 *
 * What nothing needs any more is erased in three steps: it is marked, then its
 * bytes go, and then the mark. So whatever breaks in between, the next clean-up
 * goes on from there, and no bytes stay that nobody knows of.
 */

export const objectKey = (id: string): string => `contents/${id}`;

/** R2 deletes at most 1000 at once. */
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
export const eraseDropped = ({ db, bucket }: Store, box?: string) =>
  attempt(async () => {
    const dropped = await db
      .select({ id: contents.id })
      .from(contents)
      .where(
        and(
          isNotNull(contents.unusedSince),
          box === undefined ? undefined : eq(contents.boxId, box),
        ),
      )
      .limit(Together);
    if (dropped.length === 0) return 0;
    await bucket.delete(dropped.map(({ id }) => objectKey(id)));
    const ids = JSON.stringify(dropped.map(({ id }) => id));
    await db
      .delete(contents)
      .where(sql`${contents.id} in (select value from json_each(${ids}))`);
    return dropped.length;
  });

/** Some of the bytes of a content that is `size` long. `id` is for who asks. */
export const readContent = (
  { bucket }: Store,
  { id, revision, size }: { id: string; revision: string; size: number },
  { offset = 0, length = size }: Asked,
) =>
  Effect.gen(function* () {
    const some = Math.min(length, size - offset);
    if (some <= 0) return Stream.empty;
    const object = yield* attempt(() =>
      bucket.get(objectKey(revision), { range: { offset, length: some } }),
    );
    if (!object) return yield* new NotFound({ id });
    return Stream.fromReadableStream({
      evaluate: () => object.body,
      onError: () => new Unavailable({ message: "The file was cut off." }),
    });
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
