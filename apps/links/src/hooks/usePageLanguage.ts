import type { Language } from "@shikanime-studio/design/i18n";
import {
  defaultLanguage,
  languageOf,
} from "@shikanime-studio/design/i18n/languages";
import { requestLanguage } from "@shikanime-studio/design/i18n/paths";
import { useLocation } from "@tanstack/react-router";
import { createIsomorphicFn } from "@tanstack/react-start";
import { getRequestHeaders } from "@tanstack/react-start/server";
import { languageAt } from "../lib/addresses";

/** The server decides and writes it on `<html lang>`, for the browser to read. */
const askedLanguage = createIsomorphicFn()
  .server((): Language => requestLanguage("/", getRequestHeaders()))
  .client(
    (): Language =>
      languageOf(document.documentElement.lang) ?? defaultLanguage,
  );

/** The language of the page that is open. */
export function usePageLanguage(): Language {
  const path = useLocation({ select: ({ pathname }) => pathname });
  return languageAt(path, askedLanguage);
}
