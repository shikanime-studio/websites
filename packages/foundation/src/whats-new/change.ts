import type { Language } from "@shikanime-studio/design/i18n/languages";
import { formattingTag } from "@shikanime-studio/design/i18n/languages";
import { Array, Struct } from "effect";

/** The page of every app that says what changed in it. */
export const WhatsNewAddress = "/whats-new";

/** A day as `YYYY-MM-DD`. */
export type Day = `${number}-${string}-${string}`;

/** A title and a text in every language, or the compiler refuses them. */
export type Said = Readonly<
  Record<Language, { readonly title: string; readonly text: string }>
>;

/** A picture of the app itself, that shows what is new. */
export interface ChangePicture {
  /** What an import of the file gives. */
  readonly src: string;
  /** What is on it, for who can't see it. */
  readonly alt: Readonly<Record<Language, string>>;
}

/** Something people notice in an app: what it is, then what it gives them. */
export interface Change {
  /** The day that it was finished. */
  readonly doneOn: Day;
  readonly words: Said;
  readonly picture?: ChangePicture;
}

/** The changes under their days, the newest day first. */
export function byDay(changes: readonly Change[]) {
  const days = Array.groupBy(changes, ({ doneOn }) => doneOn);
  return Struct.keys(days)
    .sort((a, b) => b.localeCompare(a, "en"))
    .map((day) => ({ day, changes: days[day] ?? [] }));
}

/** A day in words. It is the same day wherever it is read. */
export const dayIn = (day: Day, language: Language): string =>
  new Intl.DateTimeFormat(formattingTag[language], {
    dateStyle: "long",
    timeZone: "UTC",
  }).format(new Date(`${day}T00:00:00Z`));
