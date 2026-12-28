import type { StudioThemeChoice } from "./theme";
import { createIsomorphicFn } from "@tanstack/react-start";
import { getRequestHeader } from "@tanstack/react-start/server";
import { useSyncExternalStore } from "react";
import { followChoice } from "../choice";
import { showTheme, themeCookie, themeInCookie, themeOf } from "./theme";

/**
 * The theme of the page: the one chosen in any app, else the device's. The
 * server writes it on `<html data-theme>`, where the browser reads it, so the
 * page is right from its first paint.
 */
const pageTheme = createIsomorphicFn()
  .server(() => themeInCookie(getRequestHeader("cookie") ?? ""))
  .client(() =>
    themeOf(document.documentElement.getAttribute("data-theme") ?? ""),
  );

const currentTheme = (): StudioThemeChoice => pageTheme() ?? "system";

const choice = followChoice<StudioThemeChoice>({
  current: currentTheme,
  show: showTheme,
  chosen: () => themeInCookie(document.cookie),
});

/** Chooses the theme, here and in every other app of the studio. */
export function chooseTheme(theme: StudioThemeChoice): void {
  document.cookie = themeCookie(theme, window.location);
  choice.set(theme);
}

export function useStudioTheme(): StudioThemeChoice {
  return useSyncExternalStore(choice.subscribe, currentTheme, choice.written);
}
