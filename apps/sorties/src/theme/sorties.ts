import { defineTheme } from "@astryxdesign/core/theme";
import { neutralTheme } from "@astryxdesign/theme-neutral/built";

/**
 * Sorties' theme.
 *
 * The studio ships one accent and one warm-paper ground for every product;
 * sorties keeps the ground and narrows the palette to a single ink accent —
 * a deep green-black that reads as "calendar", not as "brand". The one loud
 * colour is reserved for the chosen slot: nothing else on the page is allowed
 * to compete with the answer.
 *
 * Values are [light, dark] tuples: defineTheme turns them into light-dark().
 */
export const sortiesTheme = defineTheme({
  name: "sorties",
  extends: neutralTheme,
  tokens: {
    /* Surfaces: paper, not chrome. */
    "--color-background-body": ["#f7f6f3", "#131413"],
    "--color-background-surface": ["#ffffff", "#1b1c1b"],
    "--color-background-card": ["#ffffff", "#1b1c1b"],
    "--color-background-popover": ["#ffffff", "#212322"],
    "--color-background-muted": ["#f0efea", "#242625"],
    "--color-background-inverted": ["#14170f", "#f4f3ee"],

    /* Ink: a green-black, like fountain pen on cream stock. */
    "--color-text-primary": ["#14170f", "#f4f3ee"],
    "--color-text-secondary": ["#5c6058", "#b9bdb2"],
    "--color-text-disabled": ["#8b8f86", "#767a72"],
    "--color-text-accent": ["#2f4a1f", "#c8dcab"],
    "--color-icon-primary": ["#14170f", "#f4f3ee"],
    "--color-icon-secondary": ["#5c6058", "#b9bdb2"],

    /* Action: the same green-black. A sortie is a decision, not a sale. */
    "--color-accent": ["#2f4a1f", "#c8dcab"],
    "--color-accent-muted": ["#eef1e6", "#242b1e"],
    "--color-on-accent": ["#f7f6f3", "#14170f"],
    "--color-neutral": ["#14170f0d", "#ffffff14"],
    "--color-tint-hover": ["#14170f", "#f4f3ee"],

    /* Rules: hairline, barely there. */
    "--color-border": ["#e6e4dc", "#2f3230"],
    "--color-border-emphasized": ["#d2cfc3", "#41453f"],

    /* Status */
    "--color-success": ["#2f6b3a", "#9ed7a4"],
    "--color-success-muted": ["#eaf4ea", "#1a2a1d"],
    "--color-on-success": ["#ffffff", "#0c180e"],
    "--color-warning": ["#8a5a05", "#e8c07a"],
    "--color-warning-muted": ["#faf1de", "#2b2113"],
    "--color-on-warning": ["#14170f", "#14170f"],
    "--color-error": ["#9b3324", "#f0a495"],
    "--color-error-muted": ["#fbeae6", "#2c1915"],
    "--color-on-error": ["#ffffff", "#2a0d08"],

    /* One supporting tint for the picked slot; everything else is grey. */
    "--color-background-green": ["#dfe8d2", "#2a3520"],
    "--color-border-green": ["#c3d3ae", "#4a5c38"],
    "--color-text-green": ["#1e2a14", "#dbe7c9"],

    /* Radii: square-ish. A calendar is a grid. */
    "--radius-inner": "4px",
    "--radius-element": "6px",
    "--radius-container": "10px",

    /* Type: the display face carries the whole voice. */
    "--font-family-heading": [
      "Bricolage Grotesque Variable",
      "Bricolage Grotesque Variable",
    ],
  },
});
