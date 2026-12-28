import type { Point } from "../photos/zoom";

/** Places in turns of x and y, as points. */
export const pairsOf = (values: readonly number[]): Point[] =>
  Array.from({ length: Math.floor(values.length / 2) }, (_, i) => ({
    x: values[i * 2]!,
    y: values[i * 2 + 1]!,
  }));

/** A line for an SVG that goes through all of the places. */
export const lineThrough = (places: readonly Point[]) =>
  `M${places.map(({ x, y }) => `${x},${y}`).join("L")}`;

/** How a stroke is drawn, as wide as the brush. */
export const roundLine = {
  fill: "none",
  strokeLinecap: "round",
  strokeLinejoin: "round",
} as const;
