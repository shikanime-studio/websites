import { Option, Schema } from "effect";

/** "2027-07-08": a day where the convention is, whatever the reader's zone. */
export const Day = Schema.String.check(
  Schema.makeFilter((text) => readDay(text) === text || "Expected a day"),
);

/** The name of a convention in addresses: "japan-expo-paris-2027". */
export const ConventionSlug = Schema.String.check(
  Schema.isPattern(/^[a-z0-9]+(?:-[a-z0-9]+)*$/),
  Schema.isMaxLength(100),
);

const decodeSlug = Schema.decodeUnknownOption(ConventionSlug);

export const readSlug = (text: string): string | null =>
  Option.getOrNull(decodeSlug(text));

const PAGES = "/events/";

/** Where the page of a convention is. */
export const conventionAddress = (slug: string): string => `${PAGES}${slug}`;

export const isConventionAddress = (address: string): boolean =>
  address.startsWith(PAGES) && readSlug(address.slice(PAGES.length)) !== null;

const FOUR_DIGIT_YEAR = /^\d{4}-/;

/** The day of a stored moment, or null when it holds none. */
export function readDay(text: string): string | null {
  const moment = new Date(text);
  if (Number.isNaN(moment.getTime())) return null;
  const written = moment.toISOString();
  return FOUR_DIGIT_YEAR.test(written) ? written.slice(0, 10) : null;
}

export interface Days {
  readonly from: string;
  readonly to: string;
}

/** The days a convention is open. One that ends before it starts lasts a day. */
export function readDays(startsOn: string, endsOn: string): Days | null {
  const from = readDay(startsOn);
  if (from === null) return null;
  const to = readDay(endsOn);
  return { from, to: to === null || to < from ? from : to };
}

export function daysText(days: Days, language: string): string {
  return new Intl.DateTimeFormat(language, {
    dateStyle: "long",
    timeZone: "UTC",
  }).formatRange(new Date(days.from), new Date(days.to));
}

/** An address that is safe to link to, or null: rows can hold anything. */
export function readWebsite(text: string | null): string | null {
  if (text === null || !URL.canParse(text)) return null;
  const { protocol, href } = new URL(text);
  return protocol === "https:" || protocol === "http:" ? href : null;
}

const understood = Option.liftThrowable(
  (timeZone: string) =>
    new Intl.DateTimeFormat("en", { timeZone }).resolvedOptions().timeZone,
);

/** A time zone that a calendar understands, or null. */
export function readTimeZone(text: string | null): string | null {
  if (!text) return null;
  return Option.getOrNull(understood(text));
}

export interface Point {
  readonly lat: number;
  readonly lng: number;
}

/** Half a point leads nowhere, and neither does one off the globe. */
export function readPoint(
  lat: number | null,
  lng: number | null,
): Point | null {
  if (lat === null || lng === null) return null;
  return Math.abs(lat) <= 90 && Math.abs(lng) <= 180 ? { lat, lng } : null;
}

export const isOver = (days: Days | null, today: string): boolean =>
  days !== null && days.to < today;

/** Those still to come or under way, soonest first, then the latest to end. */
export function soonestFirst<
  T extends { readonly startsOn: string; readonly endsOn: string },
>(events: readonly T[], today: string): T[] {
  const lastDay = (event: T) =>
    readDays(event.startsOn, event.endsOn)?.to ?? "";
  const isOver = (event: T) => lastDay(event) < today;
  return [
    ...events
      .filter((event) => !isOver(event))
      .sort((a, b) => a.startsOn.localeCompare(b.startsOn)),
    ...events
      .filter(isOver)
      .sort((a, b) => lastDay(b).localeCompare(lastDay(a))),
  ];
}
