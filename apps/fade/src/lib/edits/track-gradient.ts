import type { Track } from "@shikanime-studio/images";

/**
 * The colors along a slider, for the page. The first and the last are where the
 * middle of its thumb gets to, which is 20 pixels wide. It is a text, so that it
 * is the same as before while the colors are.
 */
export function trackGradient(track: Track): string {
  const stops = track.map((color, i) => {
    const rgb = color.map((value) => Math.round(value * 255)).join(" ");
    const share = i / (track.length - 1);
    return `rgb(${rgb}) calc(10px + (100% - 20px) * ${share.toFixed(4)})`;
  });
  return `linear-gradient(to right, ${stops.join(", ")})`;
}
