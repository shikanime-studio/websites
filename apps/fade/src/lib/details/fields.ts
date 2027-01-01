import type { Details, SaidDetails } from "@shikanime-studio/images";
import type { MessageKey } from "../../i18n/messages";
import type { ChangeDetails } from "./changes";
import {
  changeKeywords,
  changeTakenAt,
  keywordsIn,
  textOfKeywords,
} from "./changes";
import { placeOf, textOfPlace } from "./place-text";

/** What someone can type about a photo, in the order that Info has it. */

export interface DetailField {
  readonly key: keyof Details;
  readonly label: MessageKey;
  /** What is in the field as it opens. */
  readonly textOf: (details: Details) => string;
  /** What someone asked for, or why that can't be told from what they typed. */
  readonly changeOf: (
    details: Details,
    typed: string,
  ) => ChangeDetails | MessageKey | null;
  readonly isLong?: true;
}

type TextKey = {
  [Key in keyof Details]: Details[Key] extends string ? Key : never;
}[keyof Details];

/** The same words for every photo that is chosen. */
const textField = (
  key: Exclude<TextKey, "takenAt">,
  label: MessageKey,
): DetailField => ({
  ...{ key, label, textOf: (details) => details[key] },
  changeOf: (_, typed) => () => ({ [key]: typed }) satisfies SaidDetails,
});

const keywords: DetailField = {
  ...{ key: "keywords", label: "details.keywords" },
  textOf: (details) => textOfKeywords(details.keywords),
  changeOf: (details, typed) => changeKeywords(details.keywords, typed),
};

const takenAt: DetailField = {
  ...{ key: "takenAt", label: "details.taken" },
  textOf: (details) => details.takenAt,
  changeOf: (details, typed) => changeTakenAt(details.takenAt, typed),
};

const place: DetailField = {
  ...{ key: "place", label: "details.place" },
  textOf: (details) => (details.place ? textOfPlace(details.place) : ""),
  changeOf: (_, typed) => {
    if (typed.trim() === "") return () => ({ place: null });
    const place = placeOf(typed);
    return place ? () => ({ place }) : "details.noPlace";
  },
};

export const detailFields: readonly DetailField[] = [
  textField("title", "details.photoTitle"),
  { ...textField("description", "details.description"), isLong: true },
  keywords,
  takenAt,
  place,
  textField("city", "details.city"),
  textField("country", "details.country"),
  textField("author", "details.author"),
  textField("copyright", "details.copyright"),
];

const shownMoment = (moment: string, language: string): string =>
  // Where it was taken, whatever the zone of who looks at it.
  new Intl.DateTimeFormat(language, {
    ...{ dateStyle: "medium", timeStyle: "medium", timeZone: "UTC" },
  }).format(new Date(`${moment}Z`));

/** How what was typed reads, before and after it is in the file. */
export function shownText(
  { key }: DetailField,
  text: string,
  language: string,
): string {
  if (text === "") return text;
  if (key === "takenAt") return shownMoment(text, language);
  return key === "keywords" ? textOfKeywords(keywordsIn(text)) : text;
}
