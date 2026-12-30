import type { OpenBox, Store } from "./store";
import { Changed, NotFound } from "@shikanime-studio/vfs";
import { and, eq, sql } from "drizzle-orm";
import { Effect } from "effect";
import { retentionContents, retentions } from "../schema";
import { attempt, attemptOnce } from "./attempt";
import { dropUnneeded, eraseDropped } from "./contents";
import { asKept } from "./store";

/**
 * Contents that an app wants kept, such as those of a release. Files can change
 * and go, and what is kept stays until the app lets it go. Nothing is copied.
 */

/** What is kept under this id, or null when there is no such thing. */
const keptUnder = ({ db }: Store, box: OpenBox, id: string) =>
  attempt(async () => {
    const [found, kept] = await db.batch([
      db
        .select({ boxId: retentions.boxId, readWith: retentions.readWith })
        .from(retentions)
        .where(eq(retentions.id, id)),
      db
        .select({ id: retentionContents.contentId })
        .from(retentionContents)
        .where(eq(retentionContents.retentionId, id)),
    ]);
    const [keep] = found;
    if (!keep) return null;
    return {
      reader: keep.readWith,
      revisions: new Set(keep.boxId === box.id ? kept.map(({ id }) => id) : []),
    };
  });

/** Whether anything is kept under this id, in any box. */
export const isKept = ({ db }: Store, id: string) =>
  Effect.map(
    attempt(() =>
      db
        .select({ id: retentions.id })
        .from(retentions)
        .where(eq(retentions.id, id))
        .limit(1),
    ),
    ({ length }) => length > 0,
  );

export const keep = Effect.fnUntraced(function* (
  store: Store,
  box: OpenBox,
  id: string,
  revisions: readonly string[],
  reader: string | null = null,
) {
  const { db } = store;
  const wanted = new Set(revisions);
  const all = JSON.stringify([...wanted]);
  /** Every one of them is there, and not about to be erased. */
  const areThere = sql`${wanted.size} = (
    select count(*) from content where box_id = ${box.id}
    and unused_since is null
    and id in (select value from json_each(${all})))`;
  yield* attemptOnce(() =>
    // An id that is used already stops both, so it retentions what it has.
    db.batch([
      db.insert(retentions).select(sql`select
          ${id}, ${box.id}, ${reader}, ${asKept(Date.now())}
        where ${areThere}`),
      db.insert(retentionContents).select(sql`select ${id}, value
        from json_each(${all})
        where ${areThere}`),
    ]),
  );
  const kept = yield* keptUnder(store, box, id);
  if (!kept) return yield* new NotFound({ id });
  const isSame =
    kept.reader === reader &&
    kept.revisions.size === wanted.size &&
    revisions.every((one) => kept.revisions.has(one));
  if (!isSame) return yield* new Changed({ id });
});

export const letGo = Effect.fnUntraced(function* (
  store: Store,
  box: OpenBox,
  id: string,
) {
  yield* attempt(() =>
    store.db.batch([
      store.db
        .delete(retentions)
        .where(and(eq(retentions.id, id), eq(retentions.boxId, box.id))),
      dropUnneeded(store, box.id),
    ]),
  );
  // What is marked goes with the next clean-up, if not now.
  yield* Effect.ignore(eraseDropped(store, box.id));
});
