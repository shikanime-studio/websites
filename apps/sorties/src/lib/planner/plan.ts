import type { Place } from "../../rpc/contract";
import type { SortieRow } from "../database";
import type { Interval } from "./planner";
import { and, asc, eq, inArray } from "drizzle-orm";
import { Clock, Effect } from "effect";
import { NotAllowed, NotOffered, SortieNotFound } from "../../rpc/contract";
import * as schema from "../../schema";
import { SITE } from "../config";
import { Database, membersOf, statusOnceDated } from "../database";
import { sortieNews, Teller } from "../news/news";
import { EVENTS_SCOPE, FREE_BUSY_SCOPE } from "../scopes";
import { parseGuests } from "../sortie/sharing";
import { Calendar } from "./calendar";
import { clashes, isInWindow, windowSpan } from "./planner";
import { instantAt, wallTime } from "./zone";

/** How long a calendar is taken to be as it was last read. */
export const FRESH_MS = 10 * 60_000;

const sortieBy = Effect.fnUntraced(function* (token: string) {
  const db = yield* Database;
  const [sortie] = yield* Effect.promise(() =>
    db
      .select()
      .from(schema.sorties)
      .where(eq(schema.sorties.shareToken, token))
      .limit(1),
  );
  return sortie ?? (yield* new SortieNotFound());
});

/** The sortie and its members, for one of them. */
const asMember = Effect.fnUntraced(function* (token: string, userId: string) {
  const db = yield* Database;
  const sortie = yield* sortieBy(token);
  const members = yield* Effect.promise(() => membersOf(db, sortie));
  const me = members.find((member) => member.id === userId);
  if (!me) return yield* new NotAllowed();
  return { sortie, members, me };
});

export const asOwner = Effect.fnUntraced(function* (
  token: string,
  userId: string,
) {
  const found = yield* asMember(token, userId);
  return found.me.standing === "owner" ? found : yield* new NotAllowed();
});

/** The linked Google accounts that allow what `scope` stands for, by person. */
const accountsWith = Effect.fnUntraced(function* (
  scope: string,
  userIds: readonly string[],
) {
  const db = yield* Database;
  const rows = yield* Effect.promise(() =>
    db
      .select({
        id: schema.accounts.id,
        userId: schema.accounts.userId,
        scope: schema.accounts.scope,
      })
      .from(schema.accounts)
      .where(
        and(
          eq(schema.accounts.providerId, "google"),
          inArray(schema.accounts.userId, [...userIds]),
        ),
      )
      // Of several, the one connected last is kept: the others may be old.
      .orderBy(asc(schema.accounts.updatedAt)),
  );
  return new Map(
    rows
      .filter((row) => row.scope?.includes(scope))
      .map(({ id, userId }) => [userId, { id, userId }]),
  );
});

type Busy = Pick<
  typeof schema.sortieBusyTimes.$inferSelect,
  "startsAt" | "endsAt"
>;

const toInterval = ({ startsAt, endsAt }: Busy): Interval => ({
  startsAt: startsAt.getTime(),
  endsAt: endsAt.getTime(),
});

const spanOf = (sortie: SortieRow): Interval | null =>
  sortie.windowStartsOn
    ? windowSpan(sortie.windowStartsOn, sortie.windowDays, sortie.timezone)
    : null;

/** When the sortie takes place, once a time was set for it. */
const timeOf = (sortie: SortieRow): Interval | null => {
  if (!sortie.startsLocal?.includes("T")) return null;
  const startsAt = instantAt(sortie.startsLocal, sortie.timezone);
  return { startsAt, endsAt: startsAt + sortie.durationMinutes * 60_000 };
};

const visitorPlan = {
  viewer: "visitor" as const,
  canWriteEvent: false,
  people: [],
  guests: [],
};

/**
 * Where finding a date stands. Someone who only has the link sees that a date
 * is being looked for; whose calendar says what is for those who take part.
 */
export const getPlan = Effect.fnUntraced(function* (
  token: string,
  viewerId: string | null,
) {
  const db = yield* Database;
  const sortie = yield* sortieBy(token);
  const common = {
    windowStartsOn: sortie.windowStartsOn,
    windowDays: sortie.windowDays,
    durationMinutes: sortie.durationMinutes,
    timezone: sortie.timezone,
    startsLocal: sortie.startsLocal,
  };
  const members = yield* Effect.promise(() => membersOf(db, sortie));
  const me = members.find((member) => member.id === viewerId);
  if (!me) return { ...common, ...visitorPlan, googleEventUrl: null };

  const ids = members.map((member) => member.id);
  const linked = yield* accountsWith(FREE_BUSY_SCOPE, ids);
  const writers = yield* accountsWith(EVENTS_SCOPE, [me.id]);
  const [calendars, busy] = yield* Effect.promise(() =>
    Promise.all([
      db
        .select()
        .from(schema.sortieCalendars)
        .where(eq(schema.sortieCalendars.sortieId, sortie.id)),
      db
        .select({
          calendarId: schema.sortieBusyTimes.calendarId,
          startsAt: schema.sortieBusyTimes.startsAt,
          endsAt: schema.sortieBusyTimes.endsAt,
          firstSeenAt: schema.sortieBusyTimes.firstSeenAt,
        })
        .from(schema.sortieBusyTimes)
        .innerJoin(
          schema.sortieCalendars,
          eq(schema.sortieCalendars.id, schema.sortieBusyTimes.calendarId),
        )
        .where(eq(schema.sortieCalendars.sortieId, sortie.id)),
    ]),
  );

  const time = timeOf(sortie);
  const people = members.map((member) => {
    const calendar = calendars.find((each) => each.userId === member.id);
    const isRead = linked.has(member.id) && calendar?.readAt;
    const intervals = isRead
      ? busy
          .filter((each) => each.calendarId === calendar.id)
          .map(({ firstSeenAt, ...each }) => ({
            ...toInterval(each),
            firstSeenAt: firstSeenAt.getTime(),
          }))
      : [];
    return {
      id: member.id,
      name: member.name,
      isMe: member.id === me.id,
      calendar: !linked.has(member.id)
        ? ("unshared" as const)
        : calendar?.failedAt
          ? ("failed" as const)
          : isRead
            ? ("read" as const)
            : ("waiting" as const),
      busy: intervals.map(({ startsAt, endsAt }) => ({ startsAt, endsAt })),
      clashes:
        time && sortie.dateChosenAt
          ? clashes({
              sortie: time,
              chosenAt: sortie.dateChosenAt.getTime(),
              hasEvent: sortie.googleEventId !== null,
              busy: intervals,
            }).map(({ startsAt, endsAt }) => ({ startsAt, endsAt }))
          : [],
    };
  });
  const joined = new Set(members.map((member) => member.email.toLowerCase()));
  return {
    ...common,
    viewer: me.standing,
    canWriteEvent: writers.has(me.id),
    googleEventUrl: sortie.googleEventUrl,
    people,
    guests: parseGuests(sortie.guests).filter(
      (guest) => !joined.has(guest.email.toLowerCase()),
    ),
  };
});

/** On whole seconds, as it is kept, and never shorter than it was. */
const toBusy = ({ startsAt, endsAt }: Interval): Busy => ({
  startsAt: new Date(Math.floor(startsAt / 1000) * 1000),
  endsAt: new Date(Math.ceil(endsAt / 1000) * 1000),
});

/** Keeps what was already known, so that a busy time is new only once. */
const saveBusy = Effect.fnUntraced(function* (
  sortieId: string,
  userId: string,
  busy: readonly Interval[],
  now: Date,
) {
  const db = yield* Database;
  yield* Effect.promise(async () => {
    const [calendar] = await db
      .insert(schema.sortieCalendars)
      .values({ sortieId, userId, readAt: now, failedAt: null })
      .onConflictDoUpdate({
        target: [
          schema.sortieCalendars.sortieId,
          schema.sortieCalendars.userId,
        ],
        set: { readAt: now, failedAt: null },
      })
      .returning({ id: schema.sortieCalendars.id });
    if (!calendar) return;
    const known = await db
      .select()
      .from(schema.sortieBusyTimes)
      .where(eq(schema.sortieBusyTimes.calendarId, calendar.id));
    const keyOf = ({ startsAt, endsAt }: Busy) =>
      `${String(startsAt.getTime())}-${String(endsAt.getTime())}`;
    const current = new Map(
      busy.map(toBusy).map((each) => [keyOf(each), each]),
    );
    const gone = known.filter((each) => !current.has(keyOf(each)));
    for (const each of known) current.delete(keyOf(each));
    // D1 takes 100 values at most in one statement.
    for (const some of chunks(gone, 90)) {
      await db.delete(schema.sortieBusyTimes).where(
        inArray(
          schema.sortieBusyTimes.id,
          some.map((each) => each.id),
        ),
      );
    }
    for (const some of chunks([...current.values()], 20)) {
      await db.insert(schema.sortieBusyTimes).values(
        some.map(({ startsAt, endsAt }) => ({
          calendarId: calendar.id,
          startsAt,
          endsAt,
          firstSeenAt: now,
        })),
      );
    }
  });
});

function chunks<T>(items: readonly T[], size: number): T[][] {
  return Array.from({ length: Math.ceil(items.length / size) }, (_, index) =>
    items.slice(index * size, (index + 1) * size),
  );
}

const markFailed = Effect.fnUntraced(function* (
  sortieId: string,
  userId: string,
  now: Date,
) {
  const db = yield* Database;
  yield* Effect.promise(() =>
    db
      .insert(schema.sortieCalendars)
      .values({ sortieId, userId, failedAt: now })
      .onConflictDoUpdate({
        target: [
          schema.sortieCalendars.sortieId,
          schema.sortieCalendars.userId,
        ],
        set: { failedAt: now },
      }),
  );
});

/**
 * Reads the calendars that were linked, unless they were just read. One that
 * cannot be read is marked, and does not keep the others from being read. The
 * answer says what is wrong with the calendar of who asks, if anything is.
 */
export const refreshPlan = Effect.fnUntraced(function* (
  token: string,
  viewerId: string,
  force: boolean,
) {
  const db = yield* Database;
  const calendar = yield* Calendar;
  const { sortie, members } = yield* asMember(token, viewerId);
  const span = spanOf(sortie);
  if (!span) return { trouble: null };
  const now = yield* Clock.currentTimeMillis;
  const linked = yield* accountsWith(
    FREE_BUSY_SCOPE,
    members.map((member) => member.id),
  );
  const read = yield* Effect.promise(() =>
    db
      .select()
      .from(schema.sortieCalendars)
      .where(eq(schema.sortieCalendars.sortieId, sortie.id)),
  );
  const fresh = new Set(
    read
      .filter(
        (each) =>
          each.failedAt === null &&
          each.readAt !== null &&
          now - each.readAt.getTime() < FRESH_MS,
      )
      .map((each) => each.userId),
  );
  const found = yield* Effect.forEach(
    [...linked.values()].filter(
      (account) => force || !fresh.has(account.userId),
    ),
    (account) =>
      calendar.busy(account, span).pipe(
        Effect.flatMap((busy) =>
          saveBusy(sortie.id, account.userId, busy, new Date(now)),
        ),
        Effect.as(null),
        Effect.catchTag("CalendarUnavailable", ({ trouble, cause }) =>
          Effect.logWarning(
            "A calendar could not be read",
            trouble,
            cause,
          ).pipe(
            Effect.andThen(
              markFailed(sortie.id, account.userId, new Date(now)),
            ),
            Effect.as(account.userId === viewerId ? trouble : null),
          ),
        ),
      ),
    { concurrency: 4 },
  );
  return { trouble: found.find((trouble) => trouble !== null) ?? null };
});

/** Starts looking for a date, or looks in other days. */
export const setWindow = Effect.fnUntraced(function* (
  viewerId: string,
  input: {
    token: string;
    windowStartsOn: string;
    windowDays: number;
    durationMinutes: number;
  },
) {
  const db = yield* Database;
  const { sortie } = yield* asOwner(input.token, viewerId);
  const now = yield* Clock.currentTimeMillis;
  yield* Effect.promise(async () => {
    await db
      .update(schema.sorties)
      .set({
        windowStartsOn: input.windowStartsOn,
        windowDays: input.windowDays,
        durationMinutes: input.durationMinutes,
        updatedAt: new Date(now),
      })
      .where(eq(schema.sorties.id, sortie.id));
    // What was read is for other days, so nobody's calendar counts as read.
    await db
      .update(schema.sortieCalendars)
      .set({ readAt: null })
      .where(eq(schema.sortieCalendars.sortieId, sortie.id));
  });
});

/** Puts the sortie somewhere, somewhere else, or nowhere yet. */
export const setPlace = Effect.fnUntraced(function* (
  viewerId: string,
  { token, ...place }: { token: string } & typeof Place.Type,
) {
  const db = yield* Database;
  const { sortie } = yield* asOwner(token, viewerId);
  const now = yield* Clock.currentTimeMillis;
  yield* Effect.promise(async () => {
    await db
      .update(schema.sorties)
      .set({
        locationName: place.locationName || null,
        locationAddress: place.locationAddress || null,
        // One that was left out has to go, not stay from the place before.
        locationLat: place.locationLat ?? null,
        locationLng: place.locationLng ?? null,
        updatedAt: new Date(now),
      })
      .where(eq(schema.sorties.id, sortie.id));
  });
});

/** Two years, so that a slip of the finger in the year is noticed. */
const FARTHEST_MS = 2 * 366 * 24 * 60 * 60_000;

const isWithinReach = (startsAt: number, now: number): boolean =>
  startsAt >= now && startsAt < now + FARTHEST_MS;

/**
 * Settles the date. The date is kept even when the event cannot be written,
 * and the answer says so.
 */
export const chooseDate = Effect.fnUntraced(function* (
  viewerId: string,
  input: { token: string; startsAt: number; writeEvent: boolean },
) {
  const db = yield* Database;
  const calendar = yield* Calendar;
  const { sortie, members } = yield* asOwner(input.token, viewerId);
  const now = yield* Clock.currentTimeMillis;
  if (!sortie.windowStartsOn || !isWithinReach(input.startsAt, now)) {
    return yield* new NotOffered();
  }
  const startsLocal = wallTime(input.startsAt, sortie.timezone);
  // A date of their own can be on any day: the calendars are read around it.
  if (
    !isInWindow(
      input.startsAt,
      sortie.windowStartsOn,
      sortie.windowDays,
      sortie.timezone,
    )
  ) {
    yield* setWindow(viewerId, {
      token: input.token,
      windowStartsOn: startsLocal.slice(0, 10),
      windowDays: sortie.windowDays,
      durationMinutes: sortie.durationMinutes,
    });
  }
  yield* Effect.promise(async () => {
    await db
      .update(schema.sorties)
      .set({
        startsLocal,
        status: statusOnceDated(sortie.status),
        dateChosenAt: new Date(now),
        googleEventId: null,
        googleEventUrl: null,
        updatedAt: new Date(now),
      })
      .where(eq(schema.sorties.id, sortie.id));
  });
  const tell = yield* Teller;
  yield* tell(
    members.flatMap(({ id }) => (id === viewerId ? [] : [id])),
    sortieNews("sortie_scheduled", { ...sortie, startsLocal }),
  );
  // An event written for an earlier date stays in the calendar.
  const leftEvent = sortie.googleEventId !== null;
  if (!input.writeEvent) return { event: "none" as const, leftEvent };

  const account = (yield* accountsWith(EVENTS_SCOPE, [viewerId])).get(viewerId);
  if (!account) return { event: "failed" as const, leftEvent };
  const emails = [
    ...members
      .filter((member) => member.id !== viewerId)
      .map((member) => member.email),
    ...parseGuests(sortie.guests).map((guest) => guest.email),
  ].map((email) => email.toLowerCase());
  return yield* calendar
    .create(account, {
      title: sortie.title,
      details: [sortie.description, `${SITE}/s/${sortie.shareToken}`]
        .filter(Boolean)
        .join("\n\n"),
      location: sortie.locationName ?? sortie.locationAddress ?? "",
      timeZone: sortie.timezone,
      startsAt: input.startsAt,
      endsAt: input.startsAt + sortie.durationMinutes * 60_000,
      guests: [...new Set(emails)],
    })
    .pipe(
      Effect.flatMap((event) =>
        Effect.promise(() =>
          db
            .update(schema.sorties)
            .set({ googleEventId: event.id, googleEventUrl: event.link })
            .where(eq(schema.sorties.id, sortie.id)),
        ),
      ),
      Effect.as({ event: "written" as const, leftEvent }),
      Effect.catchTag("CalendarUnavailable", () =>
        Effect.succeed({ event: "failed" as const, leftEvent }),
      ),
    );
});

/** Takes someone off a sortie, with everything their calendar told it. */
export const leaveSortie = Effect.fnUntraced(function* (
  viewerId: string,
  token: string,
) {
  const db = yield* Database;
  const sortie = yield* sortieBy(token);
  const members = yield* Effect.promise(() => membersOf(db, sortie));
  // Someone who left already is told the same, in case an answer got lost.
  const me = members.find((member) => member.id === viewerId);
  // It would be left without anyone to run it.
  if (me?.standing === "owner") return yield* new NotAllowed();
  yield* Effect.promise(async () => {
    for (const table of [
      // The busy times read from it go with it.
      schema.sortieCalendars,
      schema.sortieLocations,
      schema.sortieCast,
      schema.sortieAttendees,
    ]) {
      await db
        .delete(table)
        .where(and(eq(table.sortieId, sortie.id), eq(table.userId, viewerId)));
    }
  });
});
