import type { SortieKind, SortieStatus } from "../../schema";
import { readEach } from "@shikanime-studio/app/read-each";
import { Effect, Schema } from "effect";
import { dateRange, instantAt, isDate } from "../planner/zone";

/** A person invited to a shoot. The email is the identity; the name is paint. */
export interface Invitee {
  name: string;
  email: string;
}

/** None of the signs that part an address from the next, or from a name. */
const EMAIL_PATTERN = /^[^@\s,;<>]+@[^@\s.,;<>]+(?:\.[^@\s.,;<>]+)+$/;
const INVITE_SPLIT_PATTERN = /[\n,;]+/;
const SHOOTING_PATTERN = /^(\d{4}-\d{2}-\d{2})(?:T(\d{2}:\d{2}))?$/;
const DASH_COLON = /[-:]/g;
const MILLIS = /\.\d{3}Z$/;
const DASHES = /-/g;
const ICS_BACKSLASH = /\\/g;
const NEWLINE = /\r\n?|\n/g;
/** A calendar file can't hold these. New lines are written another way. */
const CONTROL = /(?!\t)\p{Cc}/gu;
const CARET = /\^/g;
const QUOTE = /"/g;
const ICS_COMMA = /,/g;
const ICS_SEMICOLON = /;/g;

export function createShareToken(): string {
  const bytes = crypto.getRandomValues(new Uint8Array(12));
  return Array.from(bytes, (byte) => byte.toString(16).padStart(2, "0")).join(
    "",
  );
}

/**
 * Accepts "Name <email>", a bare email, and comma or newline separated lists.
 * Returns the valid invitees plus the entries a person still has to fix.
 */
export function parseInviteeInput(raw: string): {
  invitees: Invitee[];
  invalid: string[];
} {
  const parts = raw
    .split(INVITE_SPLIT_PATTERN)
    .map((part) => part.trim())
    .filter((part) => part.length > 0);
  const invitees: Invitee[] = [];
  const invalid: string[] = [];
  const seen = new Set<string>();
  for (const part of parts) {
    const open = part.lastIndexOf("<");
    const named = open >= 0 && part.endsWith(">");
    const name = named ? part.slice(0, open).trim() : "";
    const email = (named ? part.slice(open + 1, -1) : part)
      .trim()
      .toLowerCase();
    if (!EMAIL_PATTERN.test(email)) {
      invalid.push(part);
      continue;
    }
    if (seen.has(email)) {
      continue;
    }
    seen.add(email);
    invitees.push({ name, email });
  }
  return { invitees, invalid };
}

/** The guests kept with a sortie. One without an address is left out. */
export const parseInvitees: (json: string) => Invitee[] = readEach(
  Schema.Struct({
    name: Schema.String.pipe(
      Schema.catchDecoding(() => Effect.succeedSome("")),
      Schema.withDecodingDefaultTypeKey(Effect.succeed("")),
    ),
    email: Schema.String.check(Schema.isPattern(EMAIL_PATTERN)),
  }),
);

export function serializeInvitees(invitees: readonly Invitee[]): string {
  return JSON.stringify(invitees);
}

/**
 * Interprets "YYYY-MM-DD" or "YYYY-MM-DDTHH:mm" as wall time in `timeZone`
 * and returns the matching instant. A date without a time means 09:00 there,
 * which is early enough to be a placeholder and late enough not to be midnight.
 */
export function shootingInstant(
  shootingDate: string,
  timeZone: string,
): Date | null {
  const match = SHOOTING_PATTERN.exec(shootingDate);
  if (!match) {
    return null;
  }
  const [, date = "", time = "09:00"] = match;
  if (!isDate(date)) {
    return null;
  }
  const instant = instantAt(`${date}T${time}`, timeZone);
  return Number.isNaN(instant) ? null : new Date(instant);
}

function utcStamp(date: Date): string {
  return date.toISOString().replace(DASH_COLON, "").replace(MILLIS, "Z");
}

const dateStamp = (date: string): string => date.replace(DASHES, "");

export interface CalendarInput {
  title: string;
  details: string;
  location: string;
  shootingDate: string;
  timeZone: string;
  durationMinutes: number;
  invitees: readonly Invitee[];
  url: string;
}

function calendarRange(input: CalendarInput): {
  start: string;
  end: string;
  allDay: boolean;
} {
  const instant = shootingInstant(input.shootingDate, input.timeZone);
  if (!instant) {
    return { start: "", end: "", allDay: false };
  }
  if (!input.shootingDate.includes("T")) {
    // The day on the clocks there, which is not that of the instant in UTC.
    const [day = "", next = ""] = dateRange(input.shootingDate, 2);
    return { start: dateStamp(day), end: dateStamp(next), allDay: true };
  }
  const end = new Date(instant.getTime() + input.durationMinutes * 60_000);
  return { start: utcStamp(instant), end: utcStamp(end), allDay: false };
}

const notesWithLink = ({ details, url }: CalendarInput): string =>
  [details, `Recap: ${url}`].filter(Boolean).join("\n\n");

/**
 * Google Calendar template link. Guests ride on the undocumented-but-stable
 * `add` parameter; Google sends the invitations when the photographer saves.
 */
export function shareCalendarUrl(input: CalendarInput): string {
  const range = calendarRange(input);
  const params = new URLSearchParams({
    action: "TEMPLATE",
    text: input.title,
    dates: `${range.start}/${range.end}`,
    details: notesWithLink(input),
    location: input.location,
  });
  if (input.invitees.length > 0) {
    params.set("add", input.invitees.map((invitee) => invitee.email).join(","));
  }
  return `https://calendar.google.com/calendar/render?${params.toString()}`;
}

function escapeIcs(value: string): string {
  return value
    .replace(ICS_BACKSLASH, "\\\\")
    .replace(NEWLINE, "\\n")
    .replace(ICS_COMMA, "\\,")
    .replace(ICS_SEMICOLON, "\\;");
}

/** A parameter can't escape a quote, so RFC 6868 gives it another spelling. */
function quoteIcs(value: string): string {
  const spelled = value
    .replace(CARET, "^^")
    .replace(NEWLINE, "^n")
    .replace(QUOTE, "^'");
  return `"${spelled}"`;
}

const LINE_BYTES = 75;
const encoder = new TextEncoder();

/** No line is longer than 75 bytes: the rest goes on after a space. */
function foldIcs(line: string): string {
  let folded = "";
  let bytes = 0;
  for (const character of line.replace(CONTROL, "")) {
    const size = encoder.encode(character).length;
    if (bytes + size > LINE_BYTES) {
      folded += "\r\n ";
      bytes = 1;
    }
    folded += character;
    bytes += size;
  }
  return folded;
}

/** RFC 5545 calendar for clients that do not want to open Google. */
export function buildIcs(input: CalendarInput, uid: string): string {
  const range = calendarRange(input);
  const lines = [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//Shikanime Studio//Sorties//EN",
    "CALSCALE:GREGORIAN",
    "METHOD:REQUEST",
    "BEGIN:VEVENT",
    `UID:${uid}`,
    `DTSTAMP:${utcStamp(new Date())}`,
    range.allDay
      ? `DTSTART;VALUE=DATE:${range.start}`
      : `DTSTART:${range.start}`,
    range.allDay ? `DTEND;VALUE=DATE:${range.end}` : `DTEND:${range.end}`,
    `SUMMARY:${escapeIcs(input.title)}`,
    `LOCATION:${escapeIcs(input.location)}`,
    `DESCRIPTION:${escapeIcs(notesWithLink(input))}`,
    ...input.invitees.map(
      (invitee) =>
        `ATTENDEE;CN=${quoteIcs(invitee.name || invitee.email)};RSVP=TRUE:mailto:${invitee.email}`,
    ),
    "END:VEVENT",
    "END:VCALENDAR",
  ];
  return `${lines.map(foldIcs).join("\r\n")}\r\n`;
}

/** Where who leaves a sortie from what it keeps aside comes back to. */
export const MORE_HASH = "#more";

/**
 * Whether it is the day of a sortie, or past it, on the clocks there. Photos,
 * files and where everyone is are for then, and not for who still plans it.
 */
export function hasItsDayCome(
  {
    status,
    shootingDate,
    timezone,
  }: { status: SortieStatus; shootingDate: string | null; timezone: string },
  now: number,
): boolean {
  if (status === "completed" || status === "delivered") return true;
  const day = shootingDate?.slice(0, 10) ?? "";
  return isDate(day) && instantAt(`${day}T00:00`, timezone) <= now;
}

/** The words for who a sortie is from, and the names in them. */
export function authorsOf({
  kind,
  photographerName,
  clientName,
}: {
  kind: SortieKind;
  photographerName: string;
  clientName: string;
}) {
  if (kind === "outing") {
    return {
      key: "sortie.byOuting",
      names: { name: photographerName },
    } as const;
  }
  return photographerName === clientName
    ? ({
        key: "sortie.bySelf",
        names: { photographer: photographerName },
      } as const)
    : ({
        key: "sortie.byShoot",
        names: { photographer: photographerName, client: clientName },
      } as const);
}

export type StageState = "done" | "current" | "upcoming";

export type StageKey =
  | "booked"
  | "scheduled"
  | "shoot"
  | "processing"
  | "preview"
  | "delivered";

export interface ProgressStage {
  key: StageKey;
  state: StageState;
}

/**
 * The public recap tells the truth with the data at hand: no timer ticks a
 * stage forward on its own beyond the shoot date and the photos that exist.
 */
export function progressStages(input: {
  status: SortieStatus;
  shootingDate: string | null;
  shootingInstant: Date | null;
  photoCount: number;
  now?: Date;
}): ProgressStage[] {
  const now = input.now ?? new Date();
  const shootHappened = Boolean(
    input.shootingInstant && input.shootingInstant.getTime() < now.getTime(),
  );
  const completed =
    input.status === "completed" || input.status === "delivered";
  const delivered = input.status === "delivered";
  const steps: Array<Omit<ProgressStage, "state"> & { done: boolean }> = [
    {
      key: "booked",
      done: true,
    },
    {
      key: "scheduled",
      done: Boolean(input.shootingDate),
    },
    {
      key: "shoot",
      done: completed || shootHappened,
    },
    {
      key: "processing",
      done: completed,
    },
    {
      key: "preview",
      done: input.photoCount > 0 || delivered,
    },
    {
      key: "delivered",
      done: delivered,
    },
  ];
  const currentIndex = steps.findIndex((step) => !step.done);
  return steps.map(({ done, ...stage }, index) => ({
    ...stage,
    state: done
      ? "done"
      : index === (currentIndex === -1 ? steps.length : currentIndex)
        ? "current"
        : "upcoming",
  }));
}
