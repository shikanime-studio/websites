import {
  formattingTag,
  languageOf,
} from "@shikanime-studio/design/i18n/languages";
import { Duration } from "effect";

const intlLocale = (locale: string): string => {
  const language = languageOf(locale);
  return language === undefined ? locale : formattingTag[language];
};

/** "Wed 3 Jun, 14:30–16:30", at the place of the sortie. */
export function formatInterval(
  interval: { startsAt: number; endsAt: number },
  timeZone: string,
  locale: string,
): string {
  return new Intl.DateTimeFormat(intlLocale(locale), {
    timeZone,
    weekday: "short",
    day: "numeric",
    month: "short",
    hour: "2-digit",
    minute: "2-digit",
  }).formatRange(interval.startsAt, interval.endsAt);
}

export function formatTime(
  instant: number,
  timeZone: string,
  locale: string,
): string {
  return new Intl.DateTimeFormat(intlLocale(locale), {
    timeZone,
    hour: "2-digit",
    minute: "2-digit",
  }).format(instant);
}

/** A day on the calendar, "YYYY-MM-DD", wherever the reader is. */
export function formatDay(
  date: string,
  locale: string,
  options: Intl.DateTimeFormatOptions = { day: "numeric", month: "short" },
): string {
  return new Intl.DateTimeFormat(intlLocale(locale), {
    ...options,
    timeZone: "UTC",
  }).format(new Date(`${date}T00:00:00Z`));
}

/** "8 – 11 July 2027", wherever the reader is. */
export function formatDays(
  { from, to }: { from: string; to: string },
  locale: string,
  dateStyle: "long" | "medium" = "long",
): string {
  return new Intl.DateTimeFormat(intlLocale(locale), {
    dateStyle,
    timeZone: "UTC",
  }).formatRange(new Date(`${from}T00:00:00Z`), new Date(`${to}T00:00:00Z`));
}

/** "2 hr 30 min", as the language of the reader puts it. */
export function formatDuration(minutes: number, locale: string): string {
  const part = (value: number, unit: "hour" | "minute") =>
    value === 0
      ? []
      : new Intl.NumberFormat(intlLocale(locale), {
          style: "unit",
          unit,
          unitDisplay: "short",
        }).format(value);
  return [part(Math.floor(minutes / 60), "hour"), part(minutes % 60, "minute")]
    .flat()
    .join(" ");
}

/** "350 m", or "1.2 km" when it is far, as the language of the reader puts it. */
export function formatDistance(meters: number, locale: string): string {
  const [value, unit] =
    meters < 1000
      ? [Math.round(meters / 10) * 10, "meter"]
      : [meters / 1000, "kilometer"];
  return new Intl.NumberFormat(intlLocale(locale), {
    style: "unit",
    unit,
    unitDisplay: "short",
    maximumSignificantDigits: value < 100 ? 2 : 3,
  }).format(value);
}

/**
 * Dates are stored either as `YYYY-MM-DD` (all-day) or as
 * `YYYY-MM-DDTHH:mm` (local time). Date-only values are formatted
 * without a time so the UI never invents a 00:00 start.
 */
export function formatSortieDate(
  value: string,
  locale: string,
  style: "short" | "long" = "short",
): string {
  const hasTime = value.includes("T");
  // The time on the clocks there. Those of the reader may skip it in spring.
  const date = new Date(hasTime ? `${value}Z` : `${value}T00:00Z`);
  if (Number.isNaN(date.getTime())) {
    return value;
  }
  return new Intl.DateTimeFormat(intlLocale(locale), {
    timeZone: "UTC",
    weekday: style === "long" ? "long" : "short",
    day: "numeric",
    month: style === "long" ? "long" : "short",
    ...(style === "long" ? { year: "numeric" } : {}),
    ...(hasTime ? { hour: "2-digit", minute: "2-digit" } : {}),
  }).format(date);
}

export function formatTimestamp(value: Date | number, locale: string): string {
  return new Intl.DateTimeFormat(locale, {
    day: "numeric",
    month: "short",
    hour: "2-digit",
    minute: "2-digit",
  }).format(new Date(value));
}

const RELATIVE_STEPS: ReadonlyArray<[Intl.RelativeTimeFormatUnit, number]> = [
  ["year", Duration.toMillis(Duration.days(365))],
  ["month", Duration.toMillis(Duration.days(30))],
  ["week", Duration.toMillis(Duration.weeks(1))],
  ["day", Duration.toMillis(Duration.days(1))],
  ["hour", Duration.toMillis(Duration.hours(1))],
  ["minute", Duration.toMillis(Duration.minutes(1))],
];

export function formatRelative(
  timestamp: Date | number,
  locale: string,
  now: number = Date.now(),
): string {
  const timestampMs =
    timestamp instanceof Date ? timestamp.getTime() : timestamp;
  const formatter = new Intl.RelativeTimeFormat(locale, {
    numeric: "auto",
  });
  const delta = timestampMs - now;
  for (const [unit, ms] of RELATIVE_STEPS) {
    if (Math.abs(delta) >= ms) {
      return formatter.format(Math.round(delta / ms), unit);
    }
  }
  return formatter.format(0, "minute");
}
