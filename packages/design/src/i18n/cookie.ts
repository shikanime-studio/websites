import type { Language } from "./languages";
import { studioSite } from "../apps";
import { languageOf } from "./languages";

/** Every app of the studio reads the choice of a language from here. */
export const languageCookieName = "studio-language";
const year = 60 * 60 * 24 * 365;
const studioHost = new URL(studioSite.href).hostname;

/** The language chosen in any of the apps, from a `Cookie` header. */
export function languageInCookie(header: string): Language | undefined {
  for (const pair of header.split(";")) {
    const [key = "", value = ""] = pair.split("=");
    if (key.trim() === languageCookieName) return languageOf(value);
  }
  return undefined;
}

/**
 * The cookie that keeps a choice. On the studio's own addresses all apps read
 * the same one, so a language is chosen once for all of them.
 */
export function languageCookie(
  language: Language,
  { hostname, protocol }: { hostname: string; protocol: string },
): string {
  const isStudio =
    hostname === studioHost || hostname.endsWith(`.${studioHost}`);
  return [
    `${languageCookieName}=${language}`,
    "Path=/",
    `Max-Age=${String(year)}`,
    "SameSite=Lax",
    ...(isStudio ? [`Domain=${studioHost}`] : []),
    ...(protocol === "https:" ? ["Secure"] : []),
  ].join("; ");
}
