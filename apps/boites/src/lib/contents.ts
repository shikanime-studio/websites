import type { Asked } from "./entries";
import type { OpenBox, Store } from "./store";
import { NotFound, Unavailable } from "@shikanime-studio/vfs";
import { and, eq, isNotNull, isNull, ne, sql } from "drizzle-orm";
import { Effect, Stream } from "effect";
import { boxes, contents, people } from "../schema";
import { attempt } from "./attempt";
import { findStorage, needStorage } from "./storages";

/**
 * Bytes in the storage, each under an id of its own, written once.
 *
 * What nothing needs any more is erased in three steps: it is marked, then its
 * bytes go, and then the mark. So whatever breaks in between, the next clean-up
 * goes on from there, and no bytes stay that nobody knows of.
 */

/** What our storage erases at once. */
const Together = 1000;
/** The same for those that people brought, which are asked for each. */
const TogetherElsewhere = 20;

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

/** What is marked, of our storage or of those that people brought. */
const findDropped = (
  { db }: Store,
  whose: "studio" | "own",
  box: string | undefined,
) => {
  const isStudio = whose === "studio";
  return attempt(() =>
    db
      .select({
        id: contents.id,
        storage: contents.storage,
        storageName: contents.storageName,
        owner: boxes.personId,
      })
      .from(contents)
      .innerJoin(boxes, eq(boxes.id, contents.boxId))
      .where(
        and(
          isNotNull(contents.unusedSince),
          (isStudio ? eq : ne)(contents.storage, "studio"),
          box === undefined ? undefined : eq(contents.boxId, box),
        ),
      )
      // A storage that is away should not keep the others waiting each time.
      .orderBy(isStudio ? contents.unusedSince : sql`random()`)
      .limit(isStudio ? Together : TogetherElsewhere),
  );
};
type Dropped = Effect.Success<ReturnType<typeof findDropped>>[number];

/** Forgets contents whose bytes are gone. */
const forget = ({ db }: Store, dropped: readonly Dropped[]) => {
  const ids = dropped.map(({ id }) => id);
  const all = sql`(select value from json_each(${JSON.stringify(ids)}))`;
  return attempt(() =>
    db.batch([
      // Before they go, and only for those that nobody else erased just now.
      db
        .update(people)
        .set({
          usedBytes: sql`used_bytes - (
            select coalesce(sum(content.size_bytes), 0) from content
            join box on box.id = content.box_id
            where box.person_id = person.id and content.storage = 'studio'
              and content.id in ${all})`,
        })
        .where(
          sql`id in (select box.person_id from content
            join box on box.id = content.box_id where content.id in ${all})`,
        ),
      db.delete(contents).where(sql`${contents.id} in ${all}`),
    ]),
  );
};

/**
 * Erases what is marked, and answers how many that were. What is in a storage
 * that lets us in no more stays there, as a file of its owner.
 */
export const eraseDropped = Effect.fnUntraced(function* (
  store: Store,
  box?: string,
) {
  let count = 0;
  const studio = yield* findDropped(store, "studio", box);
  if (studio.length > 0) {
    yield* store.storages.studio.erase(studio);
    yield* forget(store, studio);
    count += studio.length;
  }
  const others = yield* findDropped(store, "own", box);
  for (const one of others) {
    const erased = Effect.gen(function* () {
      const storage = yield* findStorage(store, one);
      if (storage) yield* storage.erase([one]);
      yield* forget(store, [one]);
      return 1;
    });
    // One that is away waits for another day, and stops nobody else.
    count += yield* Effect.orElseSucceed(erased, () => 0);
  }
  return count;
});

/**
 * Some of the bytes of a content of this box, or null for none at all. `id` is
 * for who asks.
 */
export const readContent = Effect.fnUntraced(function* (
  store: Store,
  box: Pick<OpenBox, "id" | "owner">,
  { id, revision }: { readonly id: string; readonly revision: string },
  { offset = 0, length }: Asked,
): Effect.fn.Return<ReadableStream<Uint8Array> | null, NotFound | Unavailable> {
  const [content] = yield* attempt(() =>
    store.db
      .select()
      .from(contents)
      .where(
        and(
          eq(contents.id, revision),
          eq(contents.boxId, box.id),
          isNull(contents.unusedSince),
        ),
      )
      .limit(1),
  );
  if (!content) return yield* new NotFound({ id });
  const { sizeBytes: size, storage } = content;
  const some = Math.min(length ?? size, size - offset);
  if (some <= 0) return null;
  const { owner } = box;
  const { read } = yield* needStorage(store, { owner, storage });
  const bytes = yield* read(content, { offset, length: some });
  return bytes ?? (yield* new NotFound({ id }));
});

/** The same bytes, for a call to answer with. */
export const streamOf = (bytes: ReadableStream<Uint8Array> | null) =>
  bytes === null
    ? Stream.empty
    : Stream.fromReadableStream({
        evaluate: () => bytes,
        onError: () => new Unavailable({ message: "The file was cut off." }),
      });

/** The bytes of a revision, whether a file still has it or not. */
export const readRevision = (
  store: Store,
  box: OpenBox,
  id: string,
  part: Asked,
) => Effect.map(readContent(store, box, { id, revision: id }, part), streamOf);
