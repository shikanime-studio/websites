import type { Language } from "./languages";
import { createIsomorphicFn } from "@tanstack/react-start";
import { getRequestHeader } from "@tanstack/react-start/server";
import { useSyncExternalStore } from "react";
import { languageCookie, languageInCookie } from "./cookie";
import {
  acceptedTags,
  defaultLanguage,
  firstLanguage,
  languageOf,
} from "./languages";

const listeners = new Set<() => void>();

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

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

/** Chooses the language, here and in every other app of the studio. */
export function chooseLanguage(language: Language): void {
   
  document.cookie = languageCookie(language, window.location);
  document.documentElement.lang = language;
  for (const listener of listeners) listener();
}

export function useLanguage(): Language {
  return useSyncExternalStore(subscribe, currentLanguage, currentLanguage);
}
