import type { Rgb } from "./color-math";
import { hueRgb } from "./color-math";

/**
 * The colors along the track of a slider: what it leads to at each end, and in
 * between. They are evenly spaced.
 */
export type Track = readonly Rgb[];

/**
 * The color behind each place of a plot, across and up from 0 to 1: what a
 * curve that goes through there makes of what is at that place across.
 */
export type Ground = (x: number, y: number) => Rgb;

export const White: Rgb = [1, 1, 1];
export const Black: Rgb = [0, 0, 0];
export const Gray: Rgb = [0.5, 0.5, 0.5];

/** From one color to another, by how far. */
export const mixRgb = (from: Rgb, to: Rgb, share: number): Rgb => [
  from[0] + (to[0] - from[0]) * share,
  from[1] + (to[1] - from[1]) * share,
  from[2] + (to[2] - from[2]) * share,
];

const along = <A>(count: number, at: (share: number) => A): A[] =>
  Array.from({ length: count }, (_, i) => at(i / (count - 1)));

/** The hues from one turn of the wheel to another, a sixth or less apart. */
export const hueTrack = (from: number, to: number): Track =>
  along(13, (share) => hueRgb(from + (to - from) * share));

/** From gray to every hue there is, for a slider that is about all of them. */
export const vividTrack = (most = 1): Track =>
  along(13, (share) => mixRgb(Gray, hueRgb(share), share * most));

/** From gray to a hue. */
export const purityTrack = (hue: number): Track => [Gray, hueRgb(hue)];

/** From a dark shade of a color to a light one. */
export const shadeTrack = (color: Rgb): Track => [
  mixRgb(color, Black, 0.75),
  color,
  mixRgb(color, White, 0.75),
];

/** Grays from one brightness to another. */
export const toneTrack = (from: number, to: number): Track => [
  [from, from, from],
  [to, to, to],
];

/** A color at a brightness: black at 0, itself in the middle, white at 1. */
export const shadeRgb = (color: Rgb, light: number): Rgb =>
  light < 0.5
    ? mixRgb(Black, color, light * 2)
    : mixRgb(color, White, light * 2 - 1);
