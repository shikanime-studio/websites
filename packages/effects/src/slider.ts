import { hueRgb } from "@shikanime-studio/images/color-math";
import {
  hueTrack,
  purityTrack,
  shadeTrack,
  toneTrack,
  vividTrack,
} from "@shikanime-studio/images/tracks";

/** A slider of an effect. */
export interface Slider {
  readonly label: string;
  /** Where the effect leaves the photo as it is. */
  readonly default: number;
  readonly min: number;
  readonly max: number;
  readonly step: number;
  /** Sliders of one group are shown together, one group at a time. */
  readonly group?: string;
  /**
   * The colors that it leads to, from its lowest value to its highest, as red,
   * green and blue from 0 to 1. Or the slider whose hue this one is more of,
   * or a darker shade of.
   */
  readonly track?:
    | Track
    | { readonly hueOf: string }
    | { readonly darkerOf: string };
}

type Rgb = readonly [red: number, green: number, blue: number];
/** Colors that are evenly spaced. */
export type Track = readonly Rgb[];

const round = (value: number) => Math.round(value * 1000) / 1000;
const short = (track: Track): Track =>
  track.map(([red, green, blue]) => [round(red), round(green), round(blue)]);

/** Grays from one brightness to another. */
export const tones = (from: number, to: number): Track =>
  short(toneTrack(from, to));

/** The hues from one turn of the wheel to another. */
export const hues = (from: number, to: number): Track =>
  short(hueTrack(from, to));

/** From gray to every hue, for how strong colors are. */
export const vivid = (most = 1): Track => short(vividTrack(most));

/** From gray to one hue. */
export const purity = (hue: number): Track => short(purityTrack(hue));

/** From a dark shade of a hue to a light one. */
export const shades = (hue: number): Track => short(shadeTrack(hueRgb(hue)));

export const make = (slider: Slider): Slider => slider;
