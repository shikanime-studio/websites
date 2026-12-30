import * as Conventions from "@shikanime-studio/reiya-sdk/conventions";
import { Day } from "@shikanime-studio/std";
import { Option } from "effect";

export const readSlug = (text: string): string | null =>
  Option.getOrNull(Conventions.readSlug(text));

const PAGES = "/events/";

/** Where the page of a convention is. */
export const conventionAddress = (slug: string): string => `${PAGES}${slug}`;

export const isConventionAddress = (address: string): boolean =>
  address.startsWith(PAGES) && readSlug(address.slice(PAGES.length)) !== null;

export interface Days {
  readonly from: string;
  readonly to: string;
}

/** The days a convention is open. One that ends before it starts lasts a day. */
export function readDays(startsOn: string, endsOn: string): Days | null {
  return Option.getOrNull(
    Option.map(Day.ofMoment(startsOn), (from) => ({
      from,
      to: Day.ofMoment(endsOn).pipe(
        Option.filter((to) => to >= from),
        Option.getOrElse(() => from),
      ),
    })),
  );
}

export function daysText(days: Days, language: string): string {
  return new Intl.DateTimeFormat(language, {
    dateStyle: "long",
    timeZone: "UTC",
  }).formatRange(new Date(days.from), new Date(days.to));
}

/** "8 Jul 2027, 10:30", on the clocks of the place. */
export function startText(startsLocal: string, language: string): string {
  const hasTime = startsLocal.includes("T");
  const date = new Date(hasTime ? `${startsLocal}Z` : startsLocal);
  // It came from another app, and a day can be written that is in no month.
  if (Number.isNaN(date.getTime())) return startsLocal;
  return new Intl.DateTimeFormat(language, {
    dateStyle: "medium",
    ...(hasTime && { timeStyle: "short" }),
    timeZone: "UTC",
  }).format(date);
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
