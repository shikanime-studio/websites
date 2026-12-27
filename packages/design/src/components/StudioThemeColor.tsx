import { palette } from "../theme/palette";

/**
 * Gives the browser's own bars the ground of the page, in light and in dark.
 *
 * These are elements and not entries of a route's `head()`, because the router
 * keeps one `theme-color` where there are two.
 */
export function StudioThemeColor() {
  const [light, dark] = palette.canvas;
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
