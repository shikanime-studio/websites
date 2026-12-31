import type { Interval } from "./planner";
import { eq, inArray } from "drizzle-orm";
import { Effect } from "effect";
import * as schema from "../../schema";
import { Database } from "../database";

/** What was read of the calendars of a sortie, as the database keeps it. */

const { sortieBusyTimes, sortieCalendars } = schema;

type BusyRow = typeof sortieBusyTimes.$inferSelect;
type Busy = Pick<BusyRow, "endsAt" | "startsAt">;

export const toInterval = ({ startsAt, endsAt }: Busy): Interval => ({
  startsAt: startsAt.getTime(),
  endsAt: endsAt.getTime(),
});

/** On whole seconds, as it is kept, and never shorter than it was. */
const toBusy = ({ startsAt, endsAt }: Interval): Busy => ({
  startsAt: new Date(Math.floor(startsAt / 1000) * 1000),
  endsAt: new Date(Math.ceil(endsAt / 1000) * 1000),
});

const calendarsOf = (sortieId: string) =>
  eq(sortieCalendars.sortieId, sortieId);

/** Whose calendar was read or could not be, and when. */
export const readCalendars = Effect.fnUntraced(function* (sortieId: string) {
  const db = yield* Database;
  return yield* Effect.promise(() =>
    db.select().from(sortieCalendars).where(calendarsOf(sortieId)),
  );
});

/** When all of them are busy. */
export const readBusyTimes = Effect.fnUntraced(function* (sortieId: string) {
  const db = yield* Database;
  return yield* Effect.promise(() =>
    db
      .select({
        calendarId: sortieBusyTimes.calendarId,
        startsAt: sortieBusyTimes.startsAt,
        endsAt: sortieBusyTimes.endsAt,
        firstSeenAt: sortieBusyTimes.firstSeenAt,
      })
      .from(sortieBusyTimes)
      .innerJoin(
        sortieCalendars,
        eq(sortieCalendars.id, sortieBusyTimes.calendarId),
      )
      .where(calendarsOf(sortieId)),
  );
});

/** Says that a calendar was read, or that it could not be. Answers its id. */
const mark = Effect.fnUntraced(function* (
  sortieId: string,
  userId: string,
  state:
    | { readonly failedAt: Date }
    | { readonly failedAt: null; readonly readAt: Date },
) {
  const db = yield* Database;
  const [calendar] = yield* Effect.promise(() =>
    db
      .insert(sortieCalendars)
      .values({ sortieId, userId, ...state })
      .onConflictDoUpdate({
        target: [sortieCalendars.sortieId, sortieCalendars.userId],
        set: state,
      })
      .returning({ id: sortieCalendars.id }),
  );
  return calendar?.id;
});

export const markFailed = (sortieId: string, userId: string, now: Date) =>
  mark(sortieId, userId, { failedAt: now });

const keyOf = (busy: Busy) => {
  const { startsAt, endsAt } = toInterval(busy);
  return `${String(startsAt)}-${String(endsAt)}`;
};

/** What is no longer busy, and what is so since now. */
function changesIn(known: readonly BusyRow[], read: readonly Interval[]) {
  const current = new Map(read.map(toBusy).map((each) => [keyOf(each), each]));
  const before = new Set(known.map(keyOf));
  return {
    gone: known.filter((each) => !current.has(keyOf(each))),
    fresh: [...current].flatMap(([key, each]) =>
      before.has(key) ? [] : [each],
    ),
  };
}

function chunks<T>(items: readonly T[], size: number): T[][] {
  return Array.from({ length: Math.ceil(items.length / size) }, (_, index) =>
    items.slice(index * size, (index + 1) * size),
  );
}

/** Keeps what was already known, so that a busy time is new only once. */
export const saveBusy = Effect.fnUntraced(function* (
  sortieId: string,
  userId: string,
  busy: readonly Interval[],
  now: Date,
) {
  const db = yield* Database;
  const calendarId = yield* mark(sortieId, userId, {
    readAt: now,
    failedAt: null,
  });
  if (calendarId === undefined) return;
  yield* Effect.promise(async () => {
    const known = await db
      .select()
      .from(sortieBusyTimes)
      .where(eq(sortieBusyTimes.calendarId, calendarId));
    const { gone, fresh } = changesIn(known, busy);
    // D1 takes 100 values at most in one statement.
    for (const some of chunks(gone, 90)) {
      const ids = some.map(({ id }) => id);
      await db.delete(sortieBusyTimes).where(inArray(sortieBusyTimes.id, ids));
    }
    for (const some of chunks(fresh, 20)) {
      await db
        .insert(sortieBusyTimes)
        .values(
          some.map((each) => ({ calendarId, ...each, firstSeenAt: now })),
        );
    }
  });
});
