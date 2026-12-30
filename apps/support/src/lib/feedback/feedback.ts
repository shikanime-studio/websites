import type { SiteName } from "@shikanime-studio/sdk/site";
import type {
  FeedbackItemType,
  FeedbackStateType,
} from "@shikanime-studio/support-sdk/contract";
import type { BaseSQLiteDatabase } from "drizzle-orm/sqlite-core";
import type { Schema } from "../../schema";
import { FeedbackFull } from "@shikanime-studio/support-sdk/feedback";
import { count, desc, eq, gt, isNotNull, isNull, lt, sql } from "drizzle-orm";
import { Effect } from "effect";
import { feedbacks } from "../../schema";

/** D1, or the database of the tests. */
export type Db = BaseSQLiteDatabase<"async", unknown, Schema>;

const day = 24 * 60 * 60 * 1000;

/** It is dropped after a year, read or not. */
export const keptFor = 365 * day;

/** How much is taken in 24 hours, from everyone together. */
export const mostInADay = 100;

/** What a page shows. What is done makes room for the rest. */
export const mostShown = 100;

export interface Written {
  readonly app: SiteName;
  readonly message: string;
  /** Null when they want no answer. */
  readonly replyEmail: string | null;
}

/** Keeps what someone wrote, unless there was too much of it today. */
export const keepFeedback = Effect.fn("keepFeedback")(function* (
  db: Db,
  { app, message, replyEmail }: Written,
  now: Date,
) {
  const [today] = yield* Effect.promise(() =>
    db
      .select({ count: count() })
      .from(feedbacks)
      .where(gt(feedbacks.sentAt, new Date(now.getTime() - day))),
  );
  if ((today?.count ?? 0) >= mostInADay) return yield* new FeedbackFull();
  yield* Effect.promise(async () => {
    await db
      .delete(feedbacks)
      .where(lt(feedbacks.sentAt, new Date(now.getTime() - keptFor)));
    await db.insert(feedbacks).values({
      id: crypto.randomUUID(),
      sentFrom: app,
      message,
      replyEmail,
      sentAt: now,
    });
  });
});

/** What people wrote, the newest first. */
export const listFeedback = async (
  db: Db,
  state: FeedbackStateType,
): Promise<FeedbackItemType[]> => {
  const rows = await db
    .select({
      id: feedbacks.id,
      app: feedbacks.sentFrom,
      message: feedbacks.message,
      replyEmail: feedbacks.replyEmail,
      sentAt: feedbacks.sentAt,
    })
    .from(feedbacks)
    .where(
      state === "done" ? isNotNull(feedbacks.doneAt) : isNull(feedbacks.doneAt),
    )
    // Within a second, the one that came last.
    .orderBy(desc(feedbacks.sentAt), sql`${feedbacks}.rowid desc`)
    .limit(mostShown);
  return rows.map(({ sentAt, ...item }) => ({
    ...item,
    sentAt: sentAt.getTime(),
    state,
  }));
};

/** Someone is through with it, or not any more. */
export const markFeedback = async (
  db: Db,
  id: string,
  state: FeedbackStateType,
  now: Date,
): Promise<void> => {
  await db
    .update(feedbacks)
    .set({ doneAt: state === "done" ? now : null })
    .where(eq(feedbacks.id, id));
};
