/** Leafing through the agenda, a week at a time. No clock is read here. */
import type { Interval, PersonBusy, Slot } from "./planner";
import { buildDays, overlaps, SLOT_MINUTES } from "./planner";
import { dateRange } from "./zone";

export const WEEK = 7;
const WEEK_MS = WEEK * 24 * 60 * 60_000;

/** As far as a date can be set, less a week. */
const FARTHEST_WEEK = 103;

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
  canChoose: boolean,
): Weeks {
  const thisWeek = weekOf(today, start);
  return canChoose
    ? { first: thisWeek, last: thisWeek + FARTHEST_WEEK }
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

const PER_HOUR = 60 / SLOT_MINUTES;

/** Whole hours: someone who is busy for a part of one is busy. */
const toHours = (slots: readonly Slot[]): Slot[] =>
  slots.flatMap((first, index) => {
    if (index % PER_HOUR !== 0) return [];
    const parts = slots.slice(index, index + PER_HOUR);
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
): AgendaDay[] {
  const read = new Set(people.length > 0 ? dateRange(start, days) : []);
  const from = firstDayOf(week, start);
  return buildDays({ start: from, days: WEEK, timeZone, people }).map(
    ({ date, slots }) => ({
      date,
      isRead: read.has(date),
      hours: toHours(slots),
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
