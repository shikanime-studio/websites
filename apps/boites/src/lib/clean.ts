import type { Unavailable } from "@shikanime-studio/vfs";
import type { Store } from "./store";
import { and, isNotNull, isNull, lt, sql } from "drizzle-orm";
import { Duration, Effect } from "effect";
import { boxes, entries, uploads } from "../schema";
import { attempt } from "./attempt";
import { dropUnneeded, eraseDropped } from "./contents";
import { asKept } from "./store";
import { eraseGivenUp } from "./uploads";

/** Again until nothing is left, or for that many rounds. */
const untilNone = (some: Effect.Effect<number, Unavailable>, rounds: number) =>
  Effect.gen(function* () {
    let total = 0;
    for (let round = 0; round < rounds; round++) {
      const done = yield* some;
      if (done === 0) break;
      total += done;
    }
    return total;
  });

/** Once a day: what was deleted long ago, given up, or is needed no more. */
export const clean = Effect.fnUntraced(function* (store: Store) {
  const { db, policy } = store;
  const now = Date.now();
  const before = (span: Duration.Duration) => now - Duration.toMillis(span);
  const old = sql`deleted_at < ${asKept(before(policy.binKeptFor))}`;
  yield* attempt(() =>
    db.batch([
      db
        .update(uploads)
        .set({ cancelledAt: new Date(now) })
        .where(
          and(
            isNull(uploads.finishedAt),
            isNull(uploads.cancelledAt),
            lt(uploads.createdAt, new Date(before(policy.uploadGivenUpAfter))),
          ),
        ),
      db
        .delete(uploads)
        .where(
          and(
            isNotNull(uploads.finishedAt),
            lt(uploads.finishedAt, new Date(before(policy.uploadKeptFor))),
          ),
        ),
      // Devices that have not heard of these by now have to start again.
      db.update(boxes).set({
        lastForgottenChange: sql`max(last_forgotten_change, coalesce((
            select max(entry.last_change) from entry
            where entry.box_id = box.id and ${old}), 0))`,
      }).where(sql`exists (select 1 from entry
          where entry.box_id = box.id and ${old})`),
      db.delete(entries).where(old),
      dropUnneeded(store),
    ]),
  );
  return {
    uploads: yield* untilNone(eraseGivenUp(store), policy.cleaningRounds),
    contents: yield* untilNone(eraseDropped(store), policy.cleaningRounds),
  };
});
