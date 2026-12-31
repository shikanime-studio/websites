import type { Place } from "@shikanime-studio/sorties-sdk/contract";
import type { Member, SortieRow } from "../database";
import type { CalendarPolicy, PagePolicy } from "../policy";
import type { CalendarEvent, LinkedAccount } from "./calendar";
import type { Interval, SeenInterval } from "./planner";
import { Database } from "@shikanime-studio/platform";
import { NotAllowed, NotOffered } from "@shikanime-studio/sorties-sdk/contract";
import { and, asc, eq, inArray } from "drizzle-orm";
import { Clock, Duration, Effect } from "effect";
import * as schema from "../../schema";
import { SITE } from "../config";
import { membersOf } from "../database";
import { sortieNews, Teller } from "../news/news";
import { EVENTS_SCOPE, FREE_BUSY_SCOPE } from "../scopes";
import { sortieBy } from "../sortie/find";
import { parseGuests } from "../sortie/sharing";
import { Calendar } from "./calendar";
import {
  markFailed,
  readBusyTimes,
  readCalendars,
  saveBusy,
  toInterval,
} from "./kept-calendars";
import { clashes, isInWindow, windowSpan } from "./planner";
import { instantAt, wallTime } from "./zone";

/** The sortie and its members, for one of them. */
const asMember = Effect.fnUntraced(function* (token: string, userId: string) {
  const db = yield* Database.Database;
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
  const linkedOf = (some: readonly string[]) =>
    Database.query((db) =>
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
            inArray(schema.accounts.userId, [...some]),
          ),
        )
        // Of several, the one connected last is kept: the others may be old.
        .orderBy(asc(schema.accounts.updatedAt)),
    );
  const rows = yield* Effect.forEach(Database.partsOf(userIds), linkedOf);
  return new Map(
    rows
      .flat()
      .filter((row) => row.scope?.includes(scope))
      .map(({ id, userId }) => [userId, { id, userId }]),
  );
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

/** What of the sortie anyone with the link sees of its date. */
const datesOf = (sortie: SortieRow) => ({
  windowStartsOn: sortie.windowStartsOn,
  windowDays: sortie.windowDays,
  durationMinutes: sortie.durationMinutes,
  timezone: sortie.timezone,
  startsLocal: sortie.startsLocal,
});

type KeptCalendar = Effect.Success<ReturnType<typeof readCalendars>>[number];

const stateOf = (isLinked: boolean, calendar: KeptCalendar | undefined) => {
  if (!isLinked) return "unshared";
  if (calendar?.failedAt) return "failed";
  return calendar?.readAt ? "read" : "waiting";
};

const bare = ({ startsAt, endsAt }: Interval): Interval => ({
  startsAt,
  endsAt,
});

/** What came into someone's calendar after the date was chosen. */
const clashesWith = (sortie: SortieRow, busy: readonly SeenInterval[]) => {
  const time = timeOf(sortie);
  return time && sortie.dateChosenAt
    ? clashes({
        sortie: time,
        chosenAt: sortie.dateChosenAt.getTime(),
        hasEvent: sortie.googleEventId !== null,
        busy,
      }).map(bare)
    : [];
};

/** Everyone who takes part, with what their calendar says. */
const peopleOf = Effect.fnUntraced(function* (
  sortie: SortieRow,
  members: readonly Member[],
  me: Member,
) {
  const ids = members.map(({ id }) => id);
  const linked = yield* accountsWith(FREE_BUSY_SCOPE, ids);
  const [calendars, busyTimes] = yield* Effect.all(
    [readCalendars(sortie.id), readBusyTimes(sortie.id)],
    { concurrency: "unbounded" },
  );
  return members.map(({ id, name }) => {
    const isLinked = linked.has(id);
    const calendar = calendars.find(({ userId }) => userId === id);
    const busy =
      isLinked && calendar?.readAt
        ? busyTimes
            .filter(({ calendarId }) => calendarId === calendar.id)
            .map((each) => ({
              ...toInterval(each),
              firstSeenAt: each.firstSeenAt.getTime(),
            }))
        : [];
    return {
      id,
      name,
      isMe: id === me.id,
      calendar: stateOf(isLinked, calendar),
      busy: busy.map(bare),
      clashes: clashesWith(sortie, busy),
    } as const;
  });
});

/** Those who were invited and did not join yet. */
const awaited = (sortie: SortieRow, members: readonly Member[]) => {
  const joined = new Set(members.map(({ email }) => email.toLowerCase()));
  return parseGuests(sortie.guests).filter(
    ({ email }) => !joined.has(email.toLowerCase()),
  );
};

/**
 * Where finding a date stands. Someone who only has the link sees that a date
 * is being looked for; whose calendar says what is for those who take part.
 */
export const getPlan = Effect.fnUntraced(function* (
  token: string,
  viewerId: string | null,
) {
  const db = yield* Database.Database;
  const sortie = yield* sortieBy(token);
  const members = yield* Effect.promise(() => membersOf(db, sortie));
  const me = members.find((member) => member.id === viewerId);
  if (!me) return { ...datesOf(sortie), ...visitorPlan, googleEventUrl: null };
  const writers = yield* accountsWith(EVENTS_SCOPE, [me.id]);
  return {
    ...datesOf(sortie),
    viewer: me.standing,
    canWriteEvent: writers.has(me.id),
    googleEventUrl: sortie.googleEventUrl,
    people: yield* peopleOf(sortie, members, me),
    guests: awaited(sortie, members),
  };
});

/** Reads one calendar and keeps it. Answers what is wrong with it, if any. */
const readOne = Effect.fnUntraced(
  function* (
    sortieId: string,
    account: LinkedAccount,
    span: Interval,
    now: Date,
  ) {
    const calendar = yield* Calendar;
    const busy = yield* calendar.busy(account, span);
    yield* saveBusy(sortieId, account.userId, busy, now);
    return null;
  },
  (reading, sortieId, { userId }, _span, now) =>
    Effect.catchTag(reading, "CalendarUnavailable", ({ trouble, cause }) =>
      Effect.logWarning("A calendar could not be read", trouble, cause).pipe(
        Effect.andThen(markFailed(sortieId, userId, now)),
        Effect.as(trouble),
      ),
    ),
);

const isFresh = (
  { failedAt, readAt }: KeptCalendar,
  { now, freshFor }: { now: number } & Pick<CalendarPolicy, "freshFor">,
) =>
  failedAt === null &&
  readAt !== null &&
  now - readAt.getTime() < Duration.toMillis(freshFor);

interface Refreshing extends Omit<CalendarPolicy, "patience"> {
  readonly token: string;
  /** Also those that were just read. */
  readonly force: boolean;
}

/**
 * Reads the calendars that were linked, unless they were just read. One that
 * cannot be read is marked, and does not keep the others from being read. The
 * answer says what is wrong with the calendar of who asks, if anything is.
 */
export const refreshPlan = Effect.fnUntraced(function* (
  viewerId: string,
  { token, force, freshFor, readTogether }: Refreshing,
) {
  const { sortie, members } = yield* asMember(token, viewerId);
  const span = spanOf(sortie);
  if (!span) return { trouble: null };
  const now = yield* Clock.currentTimeMillis;
  const linked = yield* accountsWith(
    FREE_BUSY_SCOPE,
    members.map((member) => member.id),
  );
  const read = yield* readCalendars(sortie.id);
  const fresh = new Set(
    read
      .filter((each) => isFresh(each, { now, freshFor }))
      .map(({ userId }) => userId),
  );
  const troubles = yield* Effect.forEach(
    [...linked.values()].filter(({ userId }) => force || !fresh.has(userId)),
    (account) =>
      Effect.map(readOne(sortie.id, account, span, new Date(now)), (trouble) =>
        account.userId === viewerId ? trouble : null,
      ),
    { concurrency: readTogether },
  );
  return { trouble: troubles.find((trouble) => trouble !== null) ?? null };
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
  const db = yield* Database.Database;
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
  const db = yield* Database.Database;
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

const isWithinReach = (
  { startsAt, farthestAhead }: Choice,
  now: number,
): boolean =>
  startsAt >= now && startsAt < now + Duration.toMillis(farthestAhead);

interface Choice extends Pick<PagePolicy, "farthestAhead"> {
  readonly token: string;
  readonly startsAt: number;
  readonly writeEvent: boolean;
}

/** Has the calendars read around a date of their own, on any other day. */
const lookAround = (
  viewerId: string,
  { token, startsAt }: Choice,
  sortie: SortieRow,
  windowStartsOn: string,
) => {
  const { windowDays, durationMinutes, timezone } = sortie;
  return isInWindow(startsAt, windowStartsOn, windowDays, timezone)
    ? Effect.void
    : setWindow(viewerId, {
        token,
        windowStartsOn: wallTime(startsAt, timezone).slice(0, 10),
        windowDays,
        durationMinutes,
      });
};

/** Keeps the date, without the event that was written for an earlier one. */
const keepDate = Effect.fnUntraced(function* (
  { id }: SortieRow,
  startsLocal: string,
) {
  const db = yield* Database.Database;
  const now = new Date(yield* Clock.currentTimeMillis);
  yield* Effect.promise(async () => {
    await db
      .update(schema.sorties)
      .set({
        startsLocal,
        dateChosenAt: now,
        googleEventId: null,
        googleEventUrl: null,
        updatedAt: now,
      })
      .where(eq(schema.sorties.id, id));
  });
});

const eventOf = (
  sortie: SortieRow,
  startsAt: number,
  others: readonly Member[],
): CalendarEvent => {
  const invited = [...others, ...parseGuests(sortie.guests)];
  return {
    title: sortie.title,
    details: `${SITE}/s/${sortie.shareToken}`,
    location: sortie.locationName ?? sortie.locationAddress ?? "",
    timeZone: sortie.timezone,
    startsAt,
    endsAt: startsAt + sortie.durationMinutes * 60_000,
    guests: [...new Set(invited.map(({ email }) => email.toLowerCase()))],
  };
};

/** Writes the event in the calendar of `viewerId`, and says whether it is. */
const writeEvent = Effect.fnUntraced(
  function* (viewerId: string, { id }: SortieRow, event: CalendarEvent) {
    const db = yield* Database.Database;
    const calendar = yield* Calendar;
    const accounts = yield* accountsWith(EVENTS_SCOPE, [viewerId]);
    const account = accounts.get(viewerId);
    if (!account) return "failed" as const;
    const written = yield* calendar.create(account, event);
    yield* Effect.promise(() =>
      db
        .update(schema.sorties)
        .set({ googleEventId: written.id, googleEventUrl: written.link })
        .where(eq(schema.sorties.id, id)),
    );
    return "written" as const;
  },
  Effect.catchTag("CalendarUnavailable", ({ trouble, cause }) =>
    Effect.as(
      Effect.logWarning("An event could not be written", trouble, cause),
      "failed" as const,
    ),
  ),
);

/**
 * Settles the date. The date is kept even when the event cannot be written,
 * and the answer says so.
 */
export const chooseDate = Effect.fnUntraced(function* (
  viewerId: string,
  input: Choice,
) {
  const { sortie, members } = yield* asOwner(input.token, viewerId);
  const now = yield* Clock.currentTimeMillis;
  if (!sortie.windowStartsOn || !isWithinReach(input, now)) {
    return yield* new NotOffered();
  }
  yield* lookAround(viewerId, input, sortie, sortie.windowStartsOn);
  const startsLocal = wallTime(input.startsAt, sortie.timezone);
  yield* keepDate(sortie, startsLocal);
  const others = members.filter(({ id }) => id !== viewerId);
  const tell = yield* Teller;
  yield* tell(
    others.map(({ id }) => id),
    sortieNews("sortie_scheduled", { ...sortie, startsLocal }),
  );
  return {
    event: input.writeEvent
      ? yield* writeEvent(
          viewerId,
          sortie,
          eventOf(sortie, input.startsAt, others),
        )
      : ("none" as const),
    // An event written for an earlier date stays in the calendar.
    leftEvent: sortie.googleEventId !== null,
  };
});

/** Takes someone off a sortie, with everything their calendar told it. */
export const leaveSortie = Effect.fnUntraced(function* (
  viewerId: string,
  token: string,
) {
  const db = yield* Database.Database;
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
      schema.sortieCast,
      schema.sortieAttendees,
    ]) {
      await db
        .delete(table)
        .where(and(eq(table.sortieId, sortie.id), eq(table.userId, viewerId)));
    }
  });
});
