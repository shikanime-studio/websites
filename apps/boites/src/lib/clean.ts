import type { Unavailable } from "@shikanime-studio/vfs";
import type { Store } from "./store";
import { and, isNotNull, isNull, lt, sql } from "drizzle-orm";
import { Effect } from "effect";
import { boxes, entries, uploads } from "../schema";
import { attempt } from "./attempt";
import { dropUnneeded, eraseDropped } from "./contents";
import { asKept, Day } from "./store";
import { eraseGivenUp } from "./uploads";

/** How long a deleted file can still be had back. */
export const TRASH_DAYS = 30;
/** After this an upload was given up. */
export const UPLOAD_DAYS = 2;
/** How long an upload that arrived is remembered, to be asked for again. */
export const ARRIVED_DAYS = 30;

/** A Worker has a time to live. What is left waits for the next day. */
const Rounds = 20;

/** Again until nothing is left. */
const untilNone = (some: Effect.Effect<number, Unavailable>) =>
  Effect.gen(function* () {
    let total = 0;
    for (let round = 0; round < Rounds; round++) {
      const done = yield* some;
      if (done === 0) break;
      total += done;
    }
    return total;
  });

/** Once a day: what was deleted long ago, given up, or is needed no more. */
export const clean = Effect.fnUntraced(function* (store: Store) {
  const { db } = store;
  const now = Date.now();
  const ago = (days: number) => new Date(now - days * Day);
  const old = sql`deleted_at < ${asKept(now - TRASH_DAYS * Day)}`;
  yield* attempt(() =>
    db.batch([
      db
        .update(uploads)
        .set({ cancelledAt: new Date(now) })
        .where(
          and(
            isNull(uploads.finishedAt),
            isNull(uploads.cancelledAt),
            lt(uploads.createdAt, ago(UPLOAD_DAYS)),
          ),
        ),
      db
        .delete(uploads)
        .where(
          and(
            isNotNull(uploads.finishedAt),
            lt(uploads.finishedAt, ago(ARRIVED_DAYS)),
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
    uploads: yield* untilNone(eraseGivenUp(store)),
    contents: yield* untilNone(eraseDropped(store)),
  };
});
