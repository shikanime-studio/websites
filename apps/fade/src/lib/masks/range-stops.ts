import type { ColorRange, Rgb } from "@shikanime-studio/images";
import { everyColor, hueRgb, rangeWeight } from "@shikanime-studio/images";

/** A color on a strip. */
export interface Stop {
  readonly color: Rgb;
  /** How much of it the range takes. */
  readonly weight: number;
}

const Places = Array.from({ length: 49 }, (_, i) => i / 48);
const grayOf = (level: number): Rgb => [level, level, level];

/** Only what limits the hue: the strips below show the rest. */
export const hueStops = (range: ColorRange): Stop[] =>
  Places.map((place) => {
    const { hue, hueWidth, softness, inverted } = range;
    const hues = { ...everyColor, hue, hueWidth, softness, inverted };
    const color = hueRgb(place);
    return { color, weight: rangeWeight(hues, color) };
  });

/** From gray to the color that the range is around. */
export const saturationStops = (range: ColorRange): Stop[] => {
  const { saturationLow, saturationHigh, softness, inverted } = range;
  const only = {
    ...everyColor,
    saturationLow,
    saturationHigh,
    softness,
    inverted,
  };
  const pure = hueRgb(range.hue);
  return Places.map((place) => {
    const part = (channel: number) => 0.5 + (channel - 0.5) * place;
    const color: Rgb = [part(pure[0]), part(pure[1]), part(pure[2])];
    return { color, weight: rangeWeight(only, color) };
  });
};

/** From black to white. */
export const brightnessStops = (range: ColorRange): Stop[] => {
  const { brightnessLow, brightnessHigh, softness, inverted } = range;
  const only = {
    ...everyColor,
    brightnessLow,
    brightnessHigh,
    softness,
    inverted,
  };
  return Places.map((place) => {
    const color = grayOf(place);
    return { color, weight: rangeWeight(only, color) };
  });
};

/** A strip of colors for the page, each as opaque as asked. */
export const gradientOf = (
  stops: readonly Stop[],
  alphaOf: (stop: Stop) => number,
) =>
  `linear-gradient(90deg, ${stops
    .map((stop) => {
      const color = stop.color.map((v) => Math.round(v * 255)).join(" ");
      return `rgb(${color} / ${alphaOf(stop).toFixed(3)})`;
    })
    .join(", ")})`;
