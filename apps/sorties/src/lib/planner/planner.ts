/**
 * Finding a time everyone has free: a window of days, an outing of some
 * length, and the busy times of the people whose calendar was read.
 *
 * Nothing here reads a clock or a calendar. Someone whose calendar was not
 * read must not be passed in: not knowing is not the same as being free.
 */
import type { Plan } from "../types";
import { dateRange, instantAt, wallTime } from "./zone";

export const SLOT_MINUTES = 30;
const SLOT_MS = SLOT_MINUTES * 60_000;

/** Nobody is asked out before or after these hours. */
export const FIRST_HOUR = 8;
export const LAST_HOUR = 23;

export const MAX_WINDOW_DAYS = 28;
export const DURATIONS = [60, 120, 180, 240, 360, 480] as const;

export interface Interval {
  readonly startsAt: number;
  readonly endsAt: number;
}

export interface PersonBusy {
  readonly id: string;
  readonly busy: readonly Interval[];
}

export interface Slot extends Interval {
  /** Who has something else at that time. */
  readonly busyIds: readonly string[];
}

export interface Day {
  /** "YYYY-MM-DD", where the sortie takes place. */
  readonly date: string;
  /** One per half hour, from FIRST_HOUR to LAST_HOUR. */
  readonly slots: readonly Slot[];
}

export interface Opening extends Interval {
  /** Until when everyone stays free, which can be after the sortie ends. */
  readonly freeUntil: number;
}

export function overlaps(a: Interval, b: Interval): boolean {
  return a.startsAt < b.endsAt && b.startsAt < a.endsAt;
}

/** The time the calendars have to be read for. */
export function windowSpan(
  start: string,
  days: number,
  timeZone: string,
): Interval {
  const last = dateRange(start, days).at(-1) ?? start;
  return {
    startsAt: instantAt(`${start}T00:00`, timeZone),
    endsAt: instantAt(`${last}T23:59`, timeZone) + 60_000,
  };
}

export function buildDays(input: {
  start: string;
  days: number;
  timeZone: string;
  people: readonly PersonBusy[];
}): Day[] {
  const perDay = ((LAST_HOUR - FIRST_HOUR) * 60) / SLOT_MINUTES;
  return dateRange(input.start, input.days).map((date) => {
    const from = instantAt(
      `${date}T${String(FIRST_HOUR).padStart(2, "0")}:00`,
      input.timeZone,
    );
    return {
      date,
      slots: Array.from({ length: perDay }, (_, index) => {
        const slot = {
          startsAt: from + index * SLOT_MS,
          endsAt: from + (index + 1) * SLOT_MS,
        };
        return {
          ...slot,
          busyIds: input.people
            .filter((person) =>
              person.busy.some((interval) => overlaps(interval, slot)),
            )
            .map((person) => person.id),
        };
      }),
    };
  });
}

/**
 * The first moments from which everyone stays free long enough, one for each
 * stretch of free time, in order. None when nobody's calendar was read.
 */
export function findOpenings(input: {
  days: readonly Day[];
  people: readonly PersonBusy[];
  durationMinutes: number;
  /** Nothing is offered that starts before this. */
  notBefore: number;
}): Opening[] {
  if (input.people.length === 0) return [];
  const length = input.durationMinutes * 60_000;
  return input.days.flatMap((day) => {
    const openings: Opening[] = [];
    // Where the time that is free now began, and how far it goes.
    let from: number | null = null;
    let until = 0;
    const close = (start: number | null) => {
      if (start !== null && until - start >= length) {
        openings.push({
          startsAt: start,
          endsAt: start + length,
          freeUntil: until,
        });
      }
    };
    for (const slot of day.slots) {
      if (slot.busyIds.length > 0 || slot.startsAt < input.notBefore) {
        close(from);
        from = null;
      } else {
        from ??= slot.startsAt;
        until = slot.endsAt;
      }
    }
    close(from);
    return openings;
  });
}

export interface SeenInterval extends Interval {
  /** When this busy time first showed in the calendar. */
  readonly firstSeenAt: number;
}

/**
 * The busy times that turned up after the date was chosen, and get in its way.
 * The sortie's own event also shows as busy, and free/busy has no titles to
 * tell it by: once there is an event, what covers the whole sortie is taken
 * for it.
 */
export function clashes<T extends SeenInterval>(input: {
  sortie: Interval;
  chosenAt: number;
  hasEvent: boolean;
  busy: readonly T[];
}): T[] {
  const { sortie } = input;
  return input.busy.filter(
    (interval) =>
      interval.firstSeenAt > input.chosenAt &&
      overlaps(interval, sortie) &&
      !(
        input.hasEvent &&
        interval.startsAt <= sortie.startsAt &&
        interval.endsAt >= sortie.endsAt
      ),
  );
}

/** Whether a sortie may be put at `startsAt`, in the days that were asked for. */
export function isInWindow(
  startsAt: number,
  start: string,
  days: number,
  timeZone: string,
): boolean {
  return dateRange(start, days).includes(
    wallTime(startsAt, timeZone).slice(0, 10),
  );
}

/** The days to look for a date in, and how long it takes. */
export interface WindowValue {
  readonly windowStartsOn: string;
  readonly windowDays: number;
  readonly durationMinutes: number;
}

/** Two weeks from tomorrow on: a start that suits most sorties. */
export function firstWindow(timeZone: string, now: number): WindowValue {
  const today = wallTime(now, timeZone).slice(0, 10);
  return {
    windowStartsOn: dateRange(today, 2)[1] ?? today,
    windowDays: 14,
    durationMinutes: 120,
  };
}

/** Whether there is a date to find for them. Only who runs it can begin. */
export const canPlan = ({
  viewer,
  windowStartsOn,
}: Pick<Plan, "viewer" | "windowStartsOn">): boolean =>
  viewer === "owner" || (viewer === "member" && windowStartsOn !== null);

/** When the sortie is, once its date has a time too. */
export function chosenInterval({
  startsLocal,
  timezone,
  durationMinutes,
}: Pick<
  Plan,
  "startsLocal" | "timezone" | "durationMinutes"
>): Interval | null {
  if (!startsLocal?.includes("T")) return null;
  const startsAt = instantAt(startsLocal, timezone);
  return { startsAt, endsAt: startsAt + durationMinutes * 60_000 };
}
