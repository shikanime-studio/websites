import { studioCookie, valueInCookie } from "../cookie";

/** The themes someone can choose, in the order the settings list them. */
export const studioThemes = ["system", "light", "dark"] as const;

/** `system` is the same as the device. */
export type StudioThemeChoice = (typeof studioThemes)[number];

/** Every app of the studio reads the choice of a theme from here. */
export const themeCookieName = "studio-theme";

/** The theme that a text names, if it names one. */
export function themeOf(text: string): StudioThemeChoice | undefined {
  return studioThemes.find((theme) => theme === text);
}

/** The theme chosen in any of the apps, from a `Cookie` header. */
export function themeInCookie(header: string): StudioThemeChoice | undefined {
  return themeOf(valueInCookie(themeCookieName, header) ?? "");
}

/** The cookie that keeps the choice of a theme. */
export function themeCookie(
  theme: StudioThemeChoice,
  place: { hostname: string; protocol: string },
): string {
  return studioCookie(themeCookieName, theme, place);
}

/** What `<html data-theme>` says: nothing, where the device decides. */
export function themeAttribute(
  theme: StudioThemeChoice,
): "light" | "dark" | undefined {
  return theme === "system" ? undefined : theme;
}

/** Puts a theme on the page that is open. */
export function showTheme(theme: StudioThemeChoice): void {
  const attribute = themeAttribute(theme);
  const root = document.documentElement;
  if (attribute === undefined) root.removeAttribute("data-theme");
  else root.setAttribute("data-theme", attribute);
}
