import type { Change, Said } from "./change";
import type { Plan } from "./plan";
import { catalogFaults } from "@shikanime-studio/design/i18n/faults";

/** A calendar takes the 30th of February for a day of March. */
const isOnCalendar = (day: string) => {
  const date = new Date(`${day}T00:00:00Z`);
  return !Number.isNaN(date.getTime()) && date.toISOString().startsWith(day);
};

const wordFaults = ({ en, fr, ja }: Said) =>
  catalogFaults({ en: { ...en }, fr: { ...fr }, ja: { ...ja } }).map(
    (fault) => `${en.title}: ${fault}`,
  );

/**
 * What is wrong with the changes that an app tells of: a day that there is not,
 * or words that a language misses. Every app tests that there is nothing.
 */
export const changeFaults = (changes: readonly Change[]): string[] =>
  changes.flatMap(({ doneOn, words, picture }) => [
    ...(isOnCalendar(doneOn) ? [] : [`${doneOn}: not a day`]),
    ...wordFaults(words),
    ...(picture
      ? catalogFaults({
          en: { alt: picture.alt.en },
          fr: { alt: picture.alt.fr },
          ja: { alt: picture.alt.ja },
        }).map((fault) => `${words.en.title}, its picture: ${fault}`)
      : []),
  ]);

/** What is wrong with the plans that an app tells of. */
export const planFaults = (plans: readonly Plan[]): string[] =>
  plans.flatMap(({ words }) => wordFaults(words));
