import { chromaAt, hueRgb, hueTowards } from "@shikanime-studio/images";

/** Colors around a wheel, each hue where the vectorscope has it. */

export const toHundredth = (value: number) => Math.round(value * 100) / 100;

/** Which way a hue lies: as on the vectorscope, with y going down. */
export function directionOf(hue: number) {
  const { x, y } = chromaAt(hueRgb(hue));
  const length = Math.hypot(x, y);
  return { x: x / length, y: -y / length };
}

/** All hues around the middle, each where the vectorscope has it. */
export const Hues = (() => {
  const stops = Array.from({ length: 49 }, (_, i) => {
    const angle = (i / 48) * 2 * Math.PI;
    // From the top and clockwise, as CSS goes around.
    const color = hueRgb(hueTowards(Math.sin(angle), Math.cos(angle)));
    return `rgb(${color.map((v) => Math.round(v * 255)).join(" ")})`;
  });
  return `conic-gradient(${stops.join(",")})`;
})();

/** From -1 to 1, from the left and the top of what is touched. */
export interface Touch {
  readonly across: number;
  readonly down: number;
}

/** Which hue a touch asks for, and how much of it. The middle has no hue. */
export function pullOf({ across, down }: Touch, hue: number) {
  const amount = toHundredth(Math.min(1, Math.hypot(across, down)));
  return {
    hue: amount > 0 ? toHundredth(hueTowards(across, -down)) : hue,
    amount,
  };
}
