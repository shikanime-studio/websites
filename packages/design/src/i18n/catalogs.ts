import type { Language } from "./languages";
import { useTranslator } from "@astryxdesign/core/i18n";
import astryxFrench from "@astryxdesign/core/locales/fr-FR.json";
import astryxJapanese from "@astryxdesign/core/locales/ja-JP.json";

type Words<Key extends string> = Readonly<Record<Key, string>>;

export type Catalogs<Key extends string = string> = Readonly<
  Record<Language, Words<Key>>
>;

/** What goes in the blanks of a message, such as `{name}`. */
export type Blanks = Record<string, unknown>;

/**
 * An app's words in every language. The English ones say which there are, and
 * the compiler refuses another language that misses one or has one too many.
 */
export function defineCatalogs<const En extends Record<string, string>>(
  words: { en: En } & Record<
    Exclude<Language, "en">,
    Words<Extract<keyof En, string>>
  >,
) {
  type Key = Extract<keyof En, string>;
  const catalogs: Catalogs<Key> = words;
  return {
    catalogs,
    /** The words in the reader's language, inside `StudioI18n`. */
    useWords: (): ((key: Key, blanks?: Blanks) => string) => useTranslator(),
    /** One message without blanks, where there is no component. */
    wordIn: (language: Language, key: Key): string => catalogs[language][key],
  };
}

/** The keys of an app's words, from its `useWords`. */
export type WordKey<Use extends () => (key: never) => string> = Parameters<
  ReturnType<Use>
>[0];

const entries = (words: Words<string>) =>
  Object.fromEntries(
    Object.entries(words).map(([key, defaultMessage]) => [
      key,
      { defaultMessage },
    ]),
  );

/** An app's words as Astryx takes them, along with those of its own parts. */
export const messagesOf = (catalogs: Catalogs) => ({
  en: entries(catalogs.en),
  fr: { ...astryxFrench, ...entries(catalogs.fr) },
  ja: { ...astryxJapanese, ...entries(catalogs.ja) },
});
