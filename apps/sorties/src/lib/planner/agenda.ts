/** Leafing through the agenda, a week at a time. No clock is read here. */
import type { PagePolicy } from "../policy";
import type { Hours, Interval, PersonBusy, Slot } from "./planner";
import { Duration } from "effect";
import { buildDays, overlaps } from "./planner";
import { dateRange } from "./zone";

export const WEEK = 7;
const WEEK_MS = Duration.toMillis(Duration.weeks(1));

/** The last week in which any day is near enough to be set. */
const lastWeek = ({ farthestAhead }: Reach): number =>
  Math.floor(Duration.toWeeks(farthestAhead)) - 1;

/** How far ahead a date can be set. */
type Reach = Pick<PagePolicy, "farthestAhead">;

export interface AgendaDay {
  /** "YYYY-MM-DD", where the sortie takes place. */
  readonly date: string;
  /** Whether the calendars were read for it. */
  readonly isRead: boolean;
  /** One for each hour, which is as small as a thumb can hit. */
  readonly hours: readonly Slot[];
}

/** The days the calendars are read for. */
interface Window {
  readonly start: string;
  readonly days: number;
}

/** The week with `date` in it, where the week from `start` on is 0. */
export const weekOf = (date: string, start: string): number =>
  Math.floor(
    (Date.parse(`${date}T00:00:00Z`) - Date.parse(`${start}T00:00:00Z`)) /
      WEEK_MS,
  );

/** The day that a week starts on. */
export const firstDayOf = (week: number, start: string): string =>
  new Date(Date.parse(`${start}T00:00:00Z`) + week * WEEK_MS)
    .toISOString()
    .slice(0, 10);

interface Weeks {
  readonly first: number;
  readonly last: number;
}

/** The nearest week that can be looked at: an address may say any other. */
export const weekWithin = (week: number, { first, last }: Weeks): number =>
  Math.max(first, Math.min(week, last));

/**
 * The weeks that can be looked at. Who sets the date can set it on any day from
 * today on. The others only come to see who is free, in the days that are read.
 */
export function weeksOf(
  { start, days }: Window,
  today: string,
  { canChoose, ...reach }: { canChoose: boolean } & Reach,
): Weeks {
  const thisWeek = weekOf(today, start);
  return canChoose
    ? { first: thisWeek, last: thisWeek + lastWeek(reach) }
    : { first: 0, last: Math.ceil(days / WEEK) - 1 };
}

/** The week to open the agenda on: the date, or the first days to choose from. */
export function openingWeek(
  window: Window,
  today: string,
  chosenOn: string | null,
): number {
  const { start, days } = window;
  if (chosenOn !== null && chosenOn >= today) return weekOf(chosenOn, start);
  const isPast = !dateRange(start, days).some((date) => date >= today);
  return isPast ? weekOf(today, start) : Math.max(0, weekOf(today, start));
}

/** Whole hours: someone who is busy for a part of one is busy. */
const toHours = (slots: readonly Slot[], perHour: number): Slot[] =>
  slots.flatMap((first, index) => {
    if (index % perHour !== 0) return [];
    const parts = slots.slice(index, index + perHour);
    return {
      startsAt: first.startsAt,
      endsAt: parts.at(-1)?.endsAt ?? first.endsAt,
      busyIds: [...new Set(parts.flatMap(({ busyIds }) => busyIds))],
    };
  });

/** Seven days of the agenda, with who is busy when in those that were read. */
export function agendaWeek(
  { start, days }: Window,
  week: number,
  timeZone: string,
  people: readonly PersonBusy[],
  hours: Hours,
): AgendaDay[] {
  const read = new Set(people.length > 0 ? dateRange(start, days) : []);
  const from = firstDayOf(week, start);
  return buildDays({ start: from, days: WEEK, timeZone, people, hours }).map(
    ({ date, slots }) => ({
      date,
      isRead: read.has(date),
      hours: toHours(slots, 60 / hours.slotMinutes),
    }),
  );
}

/** How an hour is drawn: only one of these. "open" is before any calendar is read. */
export type HourLook = "chosen" | "open" | "past" | "read" | "unread";

export function lookOf(
  hour: Interval,
  {
    isRead,
    hasCalendars,
    chosen,
    now,
  }: {
    isRead: boolean;
    hasCalendars: boolean;
    chosen: Interval | null;
    now: number;
  },
): HourLook {
  if (chosen && overlaps(hour, chosen)) return "chosen";
  if (hour.startsAt < now) return "past";
  if (!hasCalendars) return "open";
  return isRead ? "read" : "unread";
}
