import inter from "@fontsource-variable/inter/files/inter-latin-wght-normal.woff2?url";
import mono from "@fontsource-variable/jetbrains-mono/files/jetbrains-mono-latin-wght-normal.woff2?url";

/**
 * Asks for the typefaces along with the page, and not once its styles are read.
 * They are then there for the first drawing, or a page would be drawn twice, with
 * its lines broken elsewhere.
 */
export const preloadFont = (href: string) => ({
  rel: "preload",
  href,
  as: "font" as const,
  type: "font/woff2",
  // Without it a browser takes the font a second time.
  crossOrigin: "anonymous" as const,
});

export const fontLinks = [inter, mono].map(preloadFont);
