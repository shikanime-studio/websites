import type { Language } from "@shikanime-studio/design/i18n/languages";
import type { WrittenSite } from "./written-site";
import {
  defaultLanguage,
  languageOf,
} from "@shikanime-studio/design/i18n/languages";
import { requestLanguage } from "@shikanime-studio/design/i18n/paths";
import { useLocation } from "@tanstack/react-router";
import { createIsomorphicFn } from "@tanstack/react-start";
import { getRequestHeaders } from "@tanstack/react-start/server";

/** The server decides and writes it on `<html lang>`, for the browser to read. */
const askedLanguage = createIsomorphicFn()
  .server((): Language => requestLanguage("/", getRequestHeaders()))
  .client(
    (): Language =>
      languageOf(document.documentElement.lang) ?? defaultLanguage,
  );

/** The language of the page that is open, on a site of written pages. */
export function usePageLanguage({ languageAt }: WrittenSite): Language {
  const path = useLocation({ select: ({ pathname }) => pathname });
  return languageAt(path, askedLanguage);
}
