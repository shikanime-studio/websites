import type { Language } from "@shikanime-studio/design/i18n/languages";
import type { Change, Said } from "./change";
import type { Plan } from "./plan";
import { catalogFaults } from "@shikanime-studio/design/i18n/faults";
import { isOfAssistant } from "@shikanime-studio/design/i18n/reserved-words";

/** A calendar takes the 30th of February for a day of March. */
const isOnCalendar = (day: string) => {
  const date = new Date(`${day}T00:00:00Z`);
  return !Number.isNaN(date.getTime()) && date.toISOString().startsWith(day);
};

/** The keys of a note. One that names the assistant is about it as a whole. */
const keysOf = ({ en }: Said) => {
  const text = `${en.title} ${en.text}`;
  const about = isOfAssistant({ key: "", text }) ? "assistant." : "";
  return { title: `${about}title`, text: `${about}text`, alt: `${about}alt` };
};

const wordFaults = (words: Said) => {
  const keys = keysOf(words);
  const keyed = ({ title, text }: Said[Language]) => ({
    [keys.title]: title,
    [keys.text]: text,
  });
  return catalogFaults({
    en: keyed(words.en),
    fr: keyed(words.fr),
    ja: keyed(words.ja),
  }).map((fault) => `${words.en.title}: ${fault}`);
};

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
          en: { [keysOf(words).alt]: picture.alt.en },
          fr: { [keysOf(words).alt]: picture.alt.fr },
          ja: { [keysOf(words).alt]: picture.alt.ja },
        }).map((fault) => `${words.en.title}, its picture: ${fault}`)
      : []),
  ]);

/** What is wrong with the plans that an app tells of. */
export const planFaults = (plans: readonly Plan[]): string[] =>
  plans.flatMap(({ words }) => wordFaults(words));
