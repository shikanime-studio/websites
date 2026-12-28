import type { StudioThemeChoice } from "../../settings/theme";
import { StudioThemeColor } from "./StudioThemeColor";

/**
 * What the head of an app needs so that a phone treats it as one: it fills the
 * screen, also around the notch, and opens from the home screen without the
 * browser's bars. The app brings `public/site.webmanifest` and its icons.
 */
export function StudioHead({
  name,
  theme,
}: {
  name: string;
  theme?: StudioThemeChoice;
}) {
  return (
    <>
      <meta
        content="width=device-width, initial-scale=1, viewport-fit=cover"
        name="viewport"
      />
      <StudioThemeColor {...(theme ? { theme } : {})} />
      <meta content="yes" name="mobile-web-app-capable" />
      <meta content="yes" name="apple-mobile-web-app-capable" />
      <meta content={name} name="apple-mobile-web-app-title" />
      <link href="/icon.svg" rel="icon" type="image/svg+xml" />
      <link href="/site.webmanifest" rel="manifest" />
      <link
        href="/apple-touch-icon.png"
        rel="apple-touch-icon"
        sizes="180x180"
      />
    </>
  );
}
