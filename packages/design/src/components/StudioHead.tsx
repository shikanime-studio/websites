import { palette } from "../theme/palette";

/**
 * What the head of an app needs so that a phone treats it as one: it fills the
 * screen, also around the notch, and opens from the home screen without the
 * browser's bars. The app brings `public/site.webmanifest` and its icons.
 *
 * These are elements and not entries of a route's `head()`, because the router
 * keeps one `theme-color` where there are two, for light and for dark.
 */
export function StudioHead({ name }: { name: string }) {
  const [light, dark] = palette.canvas;
  return (
    <>
      <meta
        content="width=device-width, initial-scale=1, viewport-fit=cover"
        name="viewport"
      />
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
      <meta content="yes" name="mobile-web-app-capable" />
      <meta content="yes" name="apple-mobile-web-app-capable" />
      <meta content={name} name="apple-mobile-web-app-title" />
      <link href="/site.webmanifest" rel="manifest" />
      <link href="/apple-touch-icon.png" rel="apple-touch-icon" sizes="180x180" />
    </>
  );
}
