import type { Store } from "./store";
import { MostAsked } from "@shikanime-studio/boites-sdk/people";
import { and, eq, sql } from "drizzle-orm";
import { Effect } from "effect";
import { boxes, entries } from "../schema";
import { attempt } from "./attempt";
import { countChange, thisChange } from "./store";

/**
 * Puts the files of boxes that their app has no use for any more in the bin,
 * such as those of a project that was deleted. They go from there like all
 * others. Answers how many boxes that were.
 */
export const retireGone = Effect.fnUntraced(function* (store: Store) {
  const { db, peopleOf } = store;
  let count = 0;
  for (const [app, people] of peopleOf) {
    const used = yield* attempt(() =>
      db
        .select({ id: boxes.id })
        .from(boxes)
        .where(
          and(
            eq(boxes.madeWith, app),
            eq(boxes.kind, "app"),
            sql`exists (select 1 from entry
              where box_id = ${boxes.id} and deleted_at is null)`,
          ),
        )
        // With more than fit in one question, each has its day.
        .orderBy(sql`random()`)
        .limit(MostAsked),
    );
    if (used.length === 0) continue;
    const asked = new Set(used.map(({ id }) => id));
    const gone = yield* people.gone([...asked]);
    for (const id of gone.filter((one) => asked.has(one))) {
      yield* attempt(() =>
        db.batch([
          countChange(store, { id }),
          db
            .update(entries)
            .set({ deletedAt: new Date(), lastChange: thisChange({ id }) })
            .where(
              and(eq(entries.boxId, id), sql`${entries.deletedAt} is null`),
            ),
        ]),
      );
      count++;
    }
  }
  return count;
});
