/**
 * The planning model: a sortie is a place, a window of days, and a set of
 * people whose calendars we intersect.
 *
 * Everything below is pure. No fetch, no D1, no clock reads except where a
 * caller passes `now` — which is what makes the whole thing testable by a
 * plain `tsx` run instead of a browser.
 */

/** Grid resolution. 30 minutes is the shortest outing worth naming. */
export const SLOT_MINUTES = 30;
export const SLOT_MS = SLOT_MINUTES * 60 * 1000;

/** A day in the grid starts and ends at these local hours. */
export const DAY_START_HOUR = 8;
export const DAY_END_HOUR = 23;

/** A window must be at least this long to be offered. */
export const MIN_WINDOW_SLOTS = 4;

export interface BusyInterval {
  startsAt: number;
  endsAt: number;
}

export interface PersonBusy {
  participantId: number;
  name: string;
  intervals: BusyInterval[];
}

export interface Slot {
  /** Epoch ms of the slot start. */
  start: number;
  /** How many participants are free for this whole slot. */
  free: number;
  /** Participants who are free for this whole slot. */
  freeIds: number[];
  /** Participants blocked in this slot. */
  busyIds: number[];
}

export interface GridDay {
  /** "YYYY-MM-DD" in the sortie timezone. */
  date: string;
  /** Weekday index, 0 = Sunday. */
  weekday: number;
  slots: Slot[];
  /**
   * How many hours of the usual day are missing from the front. Today arrives
   * with its morning already spent, so its first slot is not 08:00 — the grid
   * still has to line up with its neighbours, and this is the offset that lets
   * it.
   */
  trimmedHours: number;
}

export interface Window {
  /** Where the outing would begin. */
  start: number;
  /** Start plus the requested outing length. */
  end: number;
  /** Number of contiguous free slots from `start` — may exceed what is needed. */
  slots: number;
  /** True when the run is exactly the requested length, false when it is looser. */
  isExact: boolean;
}

/* ---------------------------------------------------------------------------
 * Timezone arithmetic
 *
 * A day is not always 24 hours, and a slot boundary is a wall-clock idea, so
 * every conversion goes through Intl rather than adding milliseconds.
 * ------------------------------------------------------------------------- */

/** Offset of `timeZone` at the instant `date`, in milliseconds. */
export function timeZoneOffset(date: Date, timeZone: string): number {
  const formatter = new Intl.DateTimeFormat("en-US", {
    timeZone,
    hour12: false,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
  });
  const parts = formatter.formatToParts(date);
  const read = (type: Intl.DateTimeFormatPartTypes): number =>
    Number(parts.find((part) => part.type === type)?.value ?? "0");
  const asUtc = Date.UTC(
    read("year"),
    read("month") - 1,
    read("day"),
    read("hour") % 24,
    read("minute"),
    read("second"),
  );
  return asUtc - date.getTime();
}

/** The instant that reads `HH:00` on `date` in `timeZone`. */
export function zonedHour(
  date: string,
  hour: number,
  timeZone: string,
): number {
  const [year, month, day] = date.split("-").map(Number) as [
    number,
    number,
    number,
  ];
  const guess = Date.UTC(year, month - 1, day, hour, 0, 0, 0);
  // Two passes so a DST edge inside the day still lands on the right hour.
  const firstOffset = timeZoneOffset(new Date(guess), timeZone);
  const secondOffset = timeZoneOffset(new Date(guess - firstOffset), timeZone);
  return guess - secondOffset;
}

/** "YYYY-MM-DD" of an instant, in `timeZone`. */
const ISO_DAY = /^\d{4}-\d{2}-\d{2}$/;
const SHARE_TOKEN = /^[0-9a-f]{32}$/;
const EMAIL = /^[^@\s]+@[^@\s.]+(?:\.[^@\s.]+)+$/;
const INVITE_SPLIT = /[\n,;]+/;
const ISO_STAMP_DASHES = /[-:]/g;
const ISO_STAMP_MILLIS = /\.\d{3}Z$/;
const WHITESPACE = /\s+/;

export function zonedDate(instant: number, timeZone: string): string {
  const formatter = new Intl.DateTimeFormat("en-CA", {
    timeZone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  });
  return formatter.format(new Date(instant));
}

/** Weekday index (0 = Sunday) for a "YYYY-MM-DD" date string. */
export function weekdayOf(date: string): number {
  const [year, month, day] = date.split("-").map(Number) as [
    number,
    number,
    number,
  ];
  return new Date(Date.UTC(year, month - 1, day)).getUTCDay();
}

/** The next `count` dates starting at `start`, as "YYYY-MM-DD". */
export function dateRange(start: string, count: number): string[] {
  const [year, month, day] = start.split("-").map(Number) as [
    number,
    number,
    number,
  ];
  const out: string[] = [];
  for (let index = 0; index < count; index += 1) {
    const cursor = new Date(Date.UTC(year, month - 1, day + index));
    out.push(cursor.toISOString().slice(0, 10));
  }
  return out;
}

/** Today in the sortie timezone, as "YYYY-MM-DD". */
export function todayIn(timeZone: string, now = Date.now()): string {
  return zonedDate(now, timeZone);
}

/* ---------------------------------------------------------------------------
 * The grid
 * ------------------------------------------------------------------------- */

function overlaps(
  interval: BusyInterval,
  start: number,
  end: number,
): boolean {
  return interval.startsAt < end && interval.endsAt > start;
}

/**
 * Builds the availability grid. A slot is free for a person when no busy
 * interval overlaps it at all — a meeting that ends at 10:00 frees the 10:00
 * slot, one that ends at 10:01 does not.
 */
export function buildGrid(input: {
  days: string[];
  timeZone: string;
  people: PersonBusy[];
  /** Slots that start before this instant are in the past: never offered. */
  notBefore?: number;
}): GridDay[] {
  const { days, timeZone, people, notBefore = 0 } = input;
  return days.map((date) => {
    const dayStart = zonedHour(date, DAY_START_HOUR, timeZone);
    const dayEnd = zonedHour(date, DAY_END_HOUR, timeZone);
    const slotCount = Math.max(
      0,
      Math.round((dayEnd - dayStart) / SLOT_MS),
    );
    const slots: Slot[] = [];
    for (let index = 0; index < slotCount; index += 1) {
      const start = dayStart + index * SLOT_MS;
      const end = start + SLOT_MS;
      if (start < notBefore) {
        continue;
      }
      const freeIds: number[] = [];
      const busyIds: number[] = [];
      for (const person of people) {
        const blocked = person.intervals.some((interval) =>
          overlaps(interval, start, end),
        );
        if (blocked) {
          busyIds.push(person.participantId);
        } else {
          freeIds.push(person.participantId);
        }
      }
      slots.push({ start, free: freeIds.length, freeIds, busyIds });
    }
    const firstSlot = slots[0];
    const trimmedHours = firstSlot
      ? zonedHourOf(firstSlot.start, timeZone) - DAY_START_HOUR
      : 0;
    return { date, weekday: weekdayOf(date), slots, trimmedHours };
  });
}

/** The hour of the day (0–23) an instant falls on, in `timeZone`. */
export function zonedHourOf(instant: number, timeZone: string): number {
  return Number(
    new Intl.DateTimeFormat("en-GB", {
      timeZone,
      hour: "2-digit",
      hour12: false,
    }).format(new Date(instant)),
  ) % 24;
}

/** Count of participants who are free in every slot of `[start, end)`. */
export function freeThroughout(
  day: GridDay,
  start: number,
  slots: number,
): number[] {
  let intersection: Set<number> | null = null;
  const first = day.slots.find((slot) => slot.start === start);
  if (!first) {
    return [];
  }
  const from = day.slots.indexOf(first);
  for (let index = from; index < from + slots; index += 1) {
    const slot = day.slots[index];
    if (!slot) {
      return [];
    }
    const ids = new Set<number>(slot.freeIds);
    if (intersection === null) {
      intersection = ids;
    } else {
      const kept: number[] = [];
      for (const id of intersection) {
        if (ids.has(id)) {
          kept.push(id);
        }
      }
      intersection = new Set<number>(kept);
    }
  }
  return intersection ? [...intersection].sort((a, b) => a - b) : [];
}

/**
 * Contiguous runs where everybody in `requiredIds` is free, at least
 * `minSlots` long, ranked earliest first then longest first.
 *
 * Each run becomes **one** candidate that starts when the run starts and lasts
 * what the outing lasts. A run of thirteen free hours is not thirteen hours of
 * outing; offering "10:00–23:00" as a card for a two-hour dinner would be a
 * true number that answers the wrong question. `slots` keeps the run length so
 * the card can still say "clear until 23:00" honestly.
 */
export function findWindows(input: {
  grid: GridDay[];
  requiredIds: number[];
  minSlots?: number;
  maxWindows?: number;
}): Window[] {
  const {
    grid,
    requiredIds,
    minSlots = MIN_WINDOW_SLOTS,
    maxWindows = 6,
  } = input;
  const windows: Window[] = [];
  for (const day of grid) {
    let runStart: number | null = null;
    let runSlots = 0;
    const flush = (): void => {
      if (runStart !== null && runSlots >= minSlots) {
        windows.push({
          start: runStart,
          end: runStart + minSlots * SLOT_MS,
          slots: runSlots,
          isExact: runSlots === minSlots,
        });
      }
      runStart = null;
      runSlots = 0;
    };
    for (const slot of day.slots) {
      const allFree = requiredIds.every((id) => slot.freeIds.includes(id));
      if (allFree) {
        runStart ??= slot.start;
        runSlots += 1;
      } else {
        flush();
      }
    }
    flush();
  }
  return windows
    .sort((a, b) => a.start - b.start || b.slots - a.slots)
    .slice(0, maxWindows);
}

/* ---------------------------------------------------------------------------
 * Presentation
 * ------------------------------------------------------------------------- */

export function formatTime(instant: number, timeZone: string): string {
  return new Intl.DateTimeFormat("en-GB", {
    timeZone,
    hour: "2-digit",
    minute: "2-digit",
  }).format(new Date(instant));
}

export function formatDay(instant: number, timeZone: string): string {
  return new Intl.DateTimeFormat("en-GB", {
    timeZone,
    weekday: "short",
    day: "numeric",
    month: "short",
  }).format(new Date(instant));
}

export function formatDayLong(instant: number, timeZone: string): string {
  return new Intl.DateTimeFormat("en-GB", {
    timeZone,
    weekday: "long",
    day: "numeric",
    month: "long",
  }).format(new Date(instant));
}

/** "2h", "2h30", "45m" — the way a person says how long something lasts. */
export function formatDuration(minutes: number): string {
  if (minutes < 60) {
    return `${String(minutes)}m`;
  }
  const hours = Math.floor(minutes / 60);
  const rest = minutes % 60;
  return rest === 0 ? `${String(hours)}h` : `${String(hours)}h${String(rest)}`;
}

export function formatSpan(
  start: number,
  end: number,
  timeZone: string,
): string {
  const day = formatDay(start, timeZone);
  return `${day}, ${formatTime(start, timeZone)}–${formatTime(end, timeZone)}`;
}

/** Initials for the dot stack: two letters at most. */
export function initialsOf(name: string): string {
  const words = name.trim().split(WHITESPACE).filter(Boolean);
  if (words.length === 0) {
    return "?";
  }
  if (words.length === 1) {
    return (words[0] ?? "").slice(0, 2).toUpperCase();
  }
  return `${(words[0] ?? "").slice(0, 1)}${(words[1] ?? "").slice(0, 1)}`.toUpperCase();
}

/* ---------------------------------------------------------------------------
 * Invites and tokens
 * ------------------------------------------------------------------------- */

/** An unguessable, URL-safe share token. */
export function createShareToken(): string {
  const bytes = crypto.getRandomValues(new Uint8Array(16));
  return Array.from(bytes, (byte) => byte.toString(16).padStart(2, "0")).join(
    "",
  );
}

/** Only hex tokens of the length we mint are worth a database lookup. */
export function isShareToken(value: string): boolean {
  return SHARE_TOKEN.test(value);
}

export function isDayKey(value: string): boolean {
  return ISO_DAY.test(value);
}

/** Accepts "Name <email>", a bare email, or a comma/newline separated list. */
export function parseInvitees(raw: string): {
  invitees: Array<{ name: string; email: string }>;
  invalid: string[];
} {
  const parts = raw
    .split(INVITE_SPLIT)
    .map((part) => part.trim())
    .filter((part) => part.length > 0);
  const invitees: Array<{ name: string; email: string }> = [];
  const invalid: string[] = [];
  const seen = new Set<string>();
  for (const part of parts) {
    const open = part.lastIndexOf("<");
    const named = open >= 0 && part.endsWith(">");
    const name = named ? part.slice(0, open).trim() : "";
    const email = (named ? part.slice(open + 1, -1) : part).trim().toLowerCase();
    if (!EMAIL.test(email) || seen.has(email)) {
      invalid.push(part);
      continue;
    }
    seen.add(email);
    invitees.push({ name, email });
  }
  return { invitees, invalid };
}

/* ---------------------------------------------------------------------------
 * Calendar handoff
 * ------------------------------------------------------------------------- */

/** A keyless Google Calendar template link: one click, event prefilled. */
export function calendarTemplateUrl(input: {
  title: string;
  startsAt: number;
  endsAt: number;
  timeZone: string;
  location: string;
  details: string;
  guests: string[];
}): string {
  const stamp = (instant: number): string =>
    new Date(instant)
      .toISOString()
      .replace(ISO_STAMP_DASHES, "")
      .replace(ISO_STAMP_MILLIS, "Z");
  const params = new URLSearchParams({
    action: "TEMPLATE",
    text: input.title,
    dates: `${stamp(input.startsAt)}/${stamp(input.endsAt)}`,
    details: input.details,
    location: input.location,
    ctz: input.timeZone,
  });
  if (input.guests.length > 0) {
    params.set("add", input.guests.join(","));
  }
  return `https://calendar.google.com/calendar/render?${params.toString()}`;
}

/** Keyless map embed for the chosen place: no SDK, no key, no billing. */
export function mapEmbedUrl(place: {
  query: string;
  lat: number | null;
  lng: number | null;
}): string {
  const centre =
    place.lat !== null && place.lng !== null
      ? `${String(place.lat)},${String(place.lng)}`
      : place.query;
  return `https://www.google.com/maps?q=${encodeURIComponent(centre)}&z=14&output=embed`;
}

export function mapLinkUrl(place: {
  query: string;
  lat: number | null;
  lng: number | null;
}): string {
  const centre =
    place.lat !== null && place.lng !== null
      ? `${String(place.lat)},${String(place.lng)}`
      : place.query;
  return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(centre)}`;
}
