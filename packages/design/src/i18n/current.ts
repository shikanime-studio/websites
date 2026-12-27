import type { Language } from "./languages";
import { createIsomorphicFn } from "@tanstack/react-start";
import { getRequestHeader } from "@tanstack/react-start/server";
import { useSyncExternalStore } from "react";
import { followChoice } from "../choice";
import { languageCookie, languageInCookie } from "./cookie";
import {
  acceptedTags,
  defaultLanguage,
  firstLanguage,
  languageOf,
} from "./languages";

/**
 * The language of the page: the one chosen in any app, else the first one the
 * browser asks for that the studio speaks. The server decides and writes it on
 * `<html lang>`, where the browser reads it, so both always make the same page.
 */
const pageLanguage = createIsomorphicFn()
  .server((): Language | undefined => {
    const cookie = getRequestHeader("cookie") ?? "";
    const accepted = getRequestHeader("accept-language") ?? "";
    return languageInCookie(cookie) ?? firstLanguage(acceptedTags(accepted));
  })
  .client((): Language | undefined =>
    languageOf(document.documentElement.lang),
  );

export function currentLanguage(): Language {
  return pageLanguage() ?? defaultLanguage;
}

const choice = followChoice<Language>({
  current: currentLanguage,
  show: (language) => {
    document.documentElement.lang = language;
  },
  chosen: () => languageInCookie(document.cookie),
});

/** Chooses the language, here and in every other app of the studio. */
export function chooseLanguage(language: Language): void {
  document.cookie = languageCookie(language, window.location);
  choice.set(language);
}

export function useLanguage(): Language {
  return useSyncExternalStore(
    choice.subscribe,
    currentLanguage,
    choice.written,
  );
}
