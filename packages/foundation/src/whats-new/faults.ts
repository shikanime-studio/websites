import type { Change } from "./change";
import { catalogFaults } from "@shikanime-studio/design/i18n/faults";

/** A calendar takes the 30th of February for a day of March. */
const isOnCalendar = (day: string) => {
  const date = new Date(`${day}T00:00:00Z`);
  return !Number.isNaN(date.getTime()) && date.toISOString().startsWith(day);
};

/**
 * What is wrong with the changes that an app tells of: a day that there is not,
 * or words that a language misses. Every app tests that there is nothing.
 */
export const changeFaults = (changes: readonly Change[]): string[] =>
  changes.flatMap(({ doneOn, words }) => [
    ...(isOnCalendar(doneOn) ? [] : [`${doneOn}: not a day`]),
    ...catalogFaults({
      en: { ...words.en },
      fr: { ...words.fr },
      ja: { ...words.ja },
    }).map((fault) => `${words.en.title}: ${fault}`),
  ]);
