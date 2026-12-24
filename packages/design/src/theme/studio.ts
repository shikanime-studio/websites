import { defineTheme } from "@astryxdesign/core/theme";
import { neutralIconRegistry, neutralTheme } from "@astryxdesign/theme-neutral";

/**
 * The studio's Astryx theme: the look of shikanime.studio.
 *
 * Astryx stays in charge of every component. This file only fills in what
 * `defineTheme` offers, tokens and component styles, so an Astryx upgrade
 * never fights with it. After a change, run `pnpm build:theme`: the apps load
 * the built `studio.css` and `studio.js` beside this file.
 *
 * The site is light only. The dark values keep its rules (square corners, ink
 * outlines, orange with black text) on the grey ladder of the neutral theme.
 */

/** Black on the site, near-white in the dark. */
const INK: [light: string, dark: string] = ["#000000", "#fafafa"];

/** The thick outline that the site puts around what can be pressed. */
const OUTLINE = {
  borderColor: "var(--color-border-emphasized)",
  borderStyle: "solid",
  borderWidth: "3px",
};

/** Where a switch or a progress bar runs. The outline colour is too strong. */
const TRACK = "light-dark(#d4d4d4, #525252)";

const FALLBACKS =
  'ui-sans-serif, system-ui, sans-serif, "Apple Color Emoji", "Segoe UI Emoji", "Segoe UI Symbol", "Noto Color Emoji"';

export const studioTheme = defineTheme({
  name: "studio",
  extends: neutralTheme,
  // Named again, or the build leaves the inherited icons out.
  icons: neutralIconRegistry,
  typography: {
    scale: { base: 14, ratio: 1.2 },
    body: { family: "Inter Variable", fallbacks: FALLBACKS },
    heading: {
      family: "Inter Variable",
      fallbacks: FALLBACKS,
      weight: "800",
      weights: { 1: "800", 2: "800", 3: "800", 4: "700", 5: "700", 6: "700" },
    },
  },
  tokens: {
    "--color-background-body": ["#f5f5f5", "#1b1b1b"],
    "--color-background-muted": ["#ebebeb", "#262626"],

    "--color-text-primary": INK,
    "--color-icon-primary": INK,
    "--color-icon-secondary": ["#525252", "#a3a3a3"],

    "--color-accent": ["#f5712c", "#f5712c"],
    "--color-on-accent": ["#000000", "#000000"],
    "--color-accent-muted": ["#fde3d5", "#4a2412"],
    "--color-icon-accent": ["#b8430a", "#ff9a5c"],
    // The site's orange is too light to read as text on its ground.
    "--color-text-accent": ["#a83c08", "#ff9a5c"],

    "--color-border": ["#d4d4d4", "#404040"],
    "--color-border-emphasized": INK,

    "--focus-outline-color": "var(--color-text-primary)",

    "--radius-inner": "0px",
    "--radius-element": "0px",
    "--radius-container": "0px",
    "--radius-page": "0px",
    "--radius-chat": "0px",
  },
  // On the orange of a front page, the accent turns black.
  onLight: { tokens: { "--color-on-accent": "#ffffff" } },
  components: {
    button: {
      "variant:primary": { ...OUTLINE, fontWeight: "600" },
      "variant:secondary": {
        ...OUTLINE,
        backgroundColor: "transparent",
        fontWeight: "600",
      },
    },
    card: {
      base: { borderColor: "var(--color-border-emphasized)" },
    },
    badge: { base: { borderRadius: "0px" } },
    switch: { base: { "--color-background-gray": TRACK } },
    progressbar: {
      base: { "--color-background-muted": TRACK },
      "variant:accent": { "--color-accent": "#f5712c" },
    },
  },
});
