import type { Language } from "@shikanime-studio/design/i18n/languages";
import { formattingTag } from "@shikanime-studio/design/i18n/languages";
import { Array, Struct } from "effect";

/** The page of every app that says what changed in it. */
export const WhatsNewAddress = "/whats-new";

/** What it is called among the pages of the guide, which it is the last of. */
export const WhatsNewPath = "whats-new";

/** A day as `YYYY-MM-DD`. */
export type Day = `${number}-${string}-${string}`;

/** Something people notice in an app: what it is, then what it gives them. */
export interface Change {
  /** The day that it was finished. */
  readonly doneOn: Day;
  /** In every language, or the compiler refuses it. */
  readonly words: Readonly<
    Record<Language, { readonly title: string; readonly text: string }>
  >;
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
