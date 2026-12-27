import type { StudioWord } from "./studio-words";
import { useLocale } from "@astryxdesign/core/i18n";
import { defaultLanguage, languageOf } from "./languages";
import { studioWords } from "./studio-words";

/** The shared words, in English for a site that has no `StudioI18n`. */
export function useStudioWords(): Readonly<Record<StudioWord, string>> {
  return studioWords[languageOf(useLocale()) ?? defaultLanguage];
}
