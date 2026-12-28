import type { StudioThemeChoice } from "../../settings/theme";
import { palette } from "../../theme/palette";

/**
 * Gives the browser's own bars the ground of the page, in light and in dark, or
 * in the theme that was chosen over the device's.
 *
 * These are elements and not entries of a route's `head()`, because the router
 * keeps one `theme-color` where there are two.
 */
export function StudioThemeColor({
  theme = "system",
}: {
  theme?: StudioThemeChoice;
}) {
  const [light, dark] = palette.canvas;
  if (theme !== "system") {
    return (
      <meta content={theme === "light" ? light : dark} name="theme-color" />
    );
  }
  return (
    <>
      <meta
        content={light}
        media="(prefers-color-scheme: light)"
        name="theme-color"
      />
      <meta
        content={dark}
        media="(prefers-color-scheme: dark)"
        name="theme-color"
      />
    </>
  );
}
