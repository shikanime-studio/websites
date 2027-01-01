import type { Details, SaidDetails } from "@shikanime-studio/images";

/**
 * What someone did to the details of the photo on screen, for all photos that
 * are chosen. Each of those may say something else already.
 */

/** What to change, by what a photo says now. */
export type ChangeDetails = (now: Details) => SaidDetails;

/** Between keywords, on every keyboard. */
const Comma = /[,，、;\n]/;

export const keywordsIn = (text: string): readonly string[] => [
  ...new Set(
    text
      .split(Comma)
      .map((word) => word.trim())
      .filter(Boolean),
  ),
];

export const textOfKeywords = (keywords: readonly string[]): string =>
  keywords.join(", ");

/** Adds and takes out only what someone did: others keep those of their own. */
export const changeKeywords = (
  before: readonly string[],
  typed: string,
): ChangeDetails => {
  // As it was in the field, where one with a comma looks like two.
  const shown = new Set(keywordsIn(textOfKeywords(before)));
  const wanted = keywordsIn(typed);
  const left = new Set(wanted);
  return ({ keywords }) => ({
    keywords: [
      ...new Set([
        ...keywords.filter((word) => left.has(word) || !shown.has(word)),
        ...wanted.filter((word) => !shown.has(word)),
      ]),
    ],
  });
};

/** Of a time without a zone, so that no summer time comes in between. */
const millisOf = (moment: string): number => Date.parse(`${moment}Z`);

/** With seconds, which a field leaves out when there are none. */
const Typed = /^\d{4}-\d\d-\d\dT\d\d:\d\d(?::\d\d)?/;
const momentAt = (millis: number): string =>
  new Date(millis).toISOString().slice(0, "yyyy-mm-ddThh:mm:ss".length);

/**
 * Moves the time of each photo by as much as that of the one on screen: most
 * often the clock of the camera was wrong, and not for one photo only. Nothing
 * for what is no time, such as half of one.
 */
export function changeTakenAt(
  before: string,
  typed: string,
): ChangeDetails | null {
  if (!Typed.test(typed)) return null;
  const wanted = millisOf(typed);
  const later = before === "" ? null : wanted - millisOf(before);
  return ({ takenAt }) => ({
    takenAt: momentAt(
      takenAt === "" || later === null ? wanted : millisOf(takenAt) + later,
    ),
  });
}
