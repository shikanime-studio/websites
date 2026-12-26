/** A colour in light and in dark mode. */
export type Pair = readonly [light: string, dark: string];

/**
 * The studio's colours: warm matte greys that carry the frame, and one signal
 * orange for state, focus and the main action.
 *
 * `studio.ts` gives them to Astryx, and `tokens.css` to the sites that have no
 * Astryx. A test keeps the two the same.
 */
export const palette = {
  /** The ground of a page. */
  canvas: ["#f2f1ec", "#141413"],
  /** A raised or pointed-at part of the ground. */
  surface: ["#eae8e1", "#1d1d1b"],
  /** Text, and the outline of what is pointed at. */
  ink: ["#1a1a1a", "#f2f1ec"],
  /** Second-rank text and labels. */
  muted: ["#666560", "#8e8d86"],
  /** The 1px lines of the frame. */
  hairline: ["#d1cfc7", "#2e2e2b"],
  /** The outline of a field, which has to be found without its text. */
  outline: ["#85837b", "#6f6e68"],
  /** The orange to fill with. */
  signal: ["#ff4d00", "#ff4d00"],
  /** What is written on the orange. */
  "on-signal": ["#1a1a1a", "#1a1a1a"],
  /** The orange to write with: on the light ground it has to be darker. */
  "signal-ink": ["#b83700", "#ff4d00"],
} as const satisfies Record<string, Pair>;
