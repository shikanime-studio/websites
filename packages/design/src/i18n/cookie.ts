import type { Language } from "./languages";
import { studioCookie, valueInCookie } from "../cookie";
import { languageOf } from "./languages";

/** Every app of the studio reads the choice of a language from here. */
export const languageCookieName = "studio-language";

/** The language chosen in any of the apps, from a `Cookie` header. */
export function languageInCookie(header: string): Language | undefined {
  return languageOf(valueInCookie(languageCookieName, header) ?? "");
}

/** The cookie that keeps the choice of a language. */
export function languageCookie(
  language: Language,
  place: { hostname: string; protocol: string },
): string {
  return studioCookie(languageCookieName, language, place);
}
