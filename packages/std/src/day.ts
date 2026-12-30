import { Option, Schema } from "effect";

type Digits<Two extends string = `${number}${number}`> = Two;

/** A day of the calendar, `2027-07-08`, with no time and no place. */
export type Day = `${Digits}${Digits}-${Digits}-${Digits}`;

const written = /^\d{4}-\d{2}-\d{2}$/;

/** The day that a written moment is on, in UTC, when it says one. */
export function ofMoment(text: string): Option.Option<Day> {
  const moment = new Date(text);
  if (Number.isNaN(moment.getTime())) return Option.none();
  // Beyond the year 9999 there are more digits, and a sign.
  return Option.liftPredicate(moment.toISOString().slice(0, 10), isWritten);
}

function isWritten(text: string): text is Day {
  return written.test(text);
}

/** Whether a text is a day that is on the calendar. */
export const isDay = (text: string): text is Day =>
  isWritten(text) && Option.contains(ofMoment(text), text);

/** A day as it is sent and kept. */
export const Text = Schema.String.check(
  Schema.makeFilter((text) => isDay(text) || "Expected a day"),
);
