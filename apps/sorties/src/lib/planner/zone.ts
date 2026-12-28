/**
 * Wall time and instants. A sortie keeps the time on the clock where it takes
 * place, "YYYY-MM-DD" or "YYYY-MM-DDTHH:mm", and its timezone.
 */

const formatters = new Map<string, Intl.DateTimeFormat>();

/** Making a formatter is slow, and a grid asks for the same one hundreds of times. */
function clockOf(timeZone: string): Intl.DateTimeFormat {
  const known = formatters.get(timeZone);
  if (known) return known;
  const made = new Intl.DateTimeFormat("en-US", {
    timeZone,
    hourCycle: "h23",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
  });
  formatters.set(timeZone, made);
  return made;
}

/** How far the clocks of `timeZone` are ahead of UTC at `instant`, in ms. */
export function timeZoneOffset(instant: number, timeZone: string): number {
  const parts = clockOf(timeZone).formatToParts(instant);
  const read = (type: Intl.DateTimeFormatPartTypes): number =>
    Number(parts.find((part) => part.type === type)?.value ?? "0");
  const asUtc = Date.UTC(
    read("year"),
    read("month") - 1,
    read("day"),
    read("hour"),
    read("minute"),
    read("second"),
  );
  return asUtc - Math.floor(instant / 1000) * 1000;
}

/** The time on the clocks of `timeZone` at `instant`: "YYYY-MM-DDTHH:mm". */
export function wallTime(instant: number, timeZone: string): string {
  return new Date(instant + timeZoneOffset(instant, timeZone))
    .toISOString()
    .slice(0, 16);
}

/**
 * The instant at which the clocks of `timeZone` show `wall`. A time that the
 * clocks skip in spring becomes one within the hour around it.
 */
export function instantAt(wall: string, timeZone: string): number {
  const asUtc = Date.parse(`${wall}:00Z`);
  // The offset is that of the answer, which is not known yet: near a change of
  // clocks, the first guess can take the offset from the wrong side.
  const guess = asUtc - timeZoneOffset(asUtc, timeZone);
  return asUtc - timeZoneOffset(guess, timeZone);
}

/** The `count` dates from `start` on, as "YYYY-MM-DD". */
export function dateRange(start: string, count: number): string[] {
  const first = Date.parse(`${start}T00:00:00Z`);
  return Array.from({ length: count }, (_, index) =>
    new Date(first + index * 24 * 60 * 60 * 1000).toISOString().slice(0, 10),
  );
}

const DATE = /^\d{4}-\d{2}-\d{2}$/;

type Digits<Two extends string = `${number}${number}`> = Two;
export type Day = `${Digits}${Digits}-${Digits}-${Digits}`;

/** Whether `text` is a day that is on the calendar. */
export function isDate(text: string): text is Day {
  const instant = Date.parse(`${text}T00:00:00Z`);
  return (
    DATE.test(text) &&
    !Number.isNaN(instant) &&
    new Date(instant).toISOString().startsWith(text)
  );
}
