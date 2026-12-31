import type { Pair } from "./palette";
import { defineTheme } from "@astryxdesign/core/theme";
import { neutralIconRegistry, neutralTheme } from "@astryxdesign/theme-neutral";
import { palette } from "./palette";

/**
 * The studio's Astryx theme: an instrument panel of hairlines, small mono
 * labels and one signal orange.
 *
 * Astryx stays in charge of every component. This file only fills in what
 * `defineTheme` offers, tokens and component styles, so an Astryx upgrade
 * never fights with it. After a change, run `pnpm build:theme`: the apps load
 * the built `studio.css` and `studio.js` beside this file.
 */

const pair = ([light, dark]: Pair): [string, string] => [light, dark];

const canvas = pair(palette.canvas);
const surface = pair(palette.surface);
const ink = pair(palette.ink);
const muted = pair(palette.muted);

/** The engraved labels of the panel: buttons, tabs, badges, table heads. */
const LABEL = {
  fontFamily: "var(--font-family-code)",
  fontWeight: "500",
  letterSpacing: "0.08em",
  textTransform: "uppercase",
};

const HAIRLINE = {
  borderColor: "var(--color-border)",
  borderStyle: "solid",
  borderWidth: "1px",
};

/** A key that goes down a little under the finger. */
const PRESS = { ":active": { transform: "translateY(1px)" } };

/** The line around what the keyboard is on, as `styles.css` draws it. */
const FOCUS = {
  outline: "2px solid var(--focus-outline-color)",
  outlineOffset: "2px",
};

/** Where a switch or a progress bar runs. */
const TRACK = `light-dark(${palette.outline.join(", ")})`;

const SANS =
  'ui-sans-serif, system-ui, sans-serif, "Apple Color Emoji", "Segoe UI Emoji", "Segoe UI Symbol", "Noto Color Emoji"';

export const studioTheme = defineTheme({
  name: "studio",
  extends: neutralTheme,
  // Named again, or the build leaves the inherited icons out.
  icons: neutralIconRegistry,
  typography: {
    scale: { base: 14, ratio: 1.2 },
    body: { family: "Inter Variable", fallbacks: SANS },
    heading: {
      family: "Inter Variable",
      fallbacks: SANS,
      weight: "600",
      weights: { 1: "600", 2: "600", 3: "600", 4: "600", 5: "600", 6: "600" },
    },
    code: {
      family: "JetBrains Mono Variable",
      fallbacks: 'ui-monospace, "SF Mono", Menlo, Consolas, monospace',
    },
  },
  tokens: {
    "--color-background-body": canvas,
    "--color-background-surface": canvas,
    "--color-background-card": canvas,
    "--color-background-popover": canvas,
    "--color-background-muted": surface,

    "--color-text-primary": ink,
    "--color-text-secondary": muted,
    "--color-icon-primary": ink,
    "--color-icon-secondary": muted,

    "--color-accent": pair(palette.signal),
    "--color-on-accent": pair(palette["on-signal"]),
    "--color-accent-muted": ["#f7d9c8", "#3d1c0d"],
    "--color-text-accent": pair(palette["signal-ink"]),
    "--color-icon-accent": pair(palette["signal-ink"]),

    "--color-border": pair(palette.hairline),
    "--color-border-emphasized": pair(palette.outline),
    "--color-skeleton": pair(palette.hairline),

    "--focus-outline-color": "var(--color-text-accent)",

    // Keys and fields are eased by 2px. Panels are cut square.
    "--radius-inner": "2px",
    "--radius-element": "2px",
    "--radius-container": "0px",
    "--radius-page": "0px",
    "--radius-chat": "2px",

    // A panel is told apart by its line, not by a shadow.
    "--shadow-low": "none",
    "--shadow-med": "none",
    "--shadow-high": "0 12px 32px #14141329",
  },
  components: {
    button: {
      base: { ...LABEL, fontSize: "13px", ...PRESS },
      "variant:secondary": {
        ...HAIRLINE,
        // Told apart from a field and from a panel by the line around it.
        borderColor: "var(--color-text-primary)",
        backgroundColor: "var(--color-background-muted)",
        ":hover": { backgroundColor: "var(--color-border)" },
      },
      // Without a line around it, it would read as one more label. An icon has
      // a shape of its own, and its button is named by `aria-label`.
      "variant:ghost": {
        ":not([aria-label])": {
          textDecorationColor: "var(--color-border-emphasized)",
          textDecorationLine: "underline",
          textDecorationThickness: "1px",
          textUnderlineOffset: "0.2em",
        },
        ":hover": { textDecorationColor: "var(--color-text-primary)" },
      },
    },
    "toggle-button": {
      base: { ...LABEL, fontSize: "13px", ...PRESS },
      // The neutral theme greys the text of the one that is on.
      "isPressed:true": { color: "var(--color-text-primary)" },
    },
    // Grey words are too faint on the ground that these two usually have.
    "avatar-fallback": { base: { color: "var(--color-text-primary)" } },
    "segmented-control": {
      base: { backgroundColor: "var(--color-background-muted)" },
    },
    "segmented-control-item": { base: { ...LABEL, fontSize: "13px" } },
    // Greyed, it can still be reached to hear why, and lost its line then.
    selector: { "disabled:disabled": { ":focus-within": FOCUS } },
    tab: { base: { ...LABEL, fontSize: "13px" } },
    badge: {
      base: { ...LABEL, fontSize: "12px", borderRadius: "2px" },
    },
    kbd: { base: HAIRLINE },
    "table-header-cell": {
      base: {
        ...LABEL,
        fontSize: "12px",
        color: "var(--color-text-secondary)",
      },
    },
    card: { base: { borderColor: "var(--color-border)" } },
    "popover-surface": { base: HAIRLINE },
    dialog: { base: HAIRLINE },
    toast: { base: { ...LABEL, fontSize: "13px" } },
    heading: { base: { letterSpacing: "-0.03em" } },
    switch: { base: { "--color-background-gray": TRACK } },
    progressbar: {
      base: { "--color-background-muted": "var(--color-border)" },
      "variant:accent": { "--color-accent": palette.signal[0] },
    },
  },
});
