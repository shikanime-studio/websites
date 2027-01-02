import type { ParamSpec } from "../plugin";
import type { Track } from "../tracks";
import { Schema } from "effect";
import { hueRgb } from "../color-math";
import { purityTrack, shadeTrack } from "../tracks";

/** What an effect says of how its sliders look, as data. */

const Share = Schema.Finite.check(Schema.isBetween({ minimum: 0, maximum: 1 }));
const MostColors = 24;

/** Colors that are evenly spaced. */
export const ColorsSchema = Schema.Array(
  Schema.Tuple([Share, Share, Share]),
).check(Schema.isBetweenLength(2, MostColors));

/**
 * The colors that a slider leads to, or the slider whose hue this one has more
 * and more of, or a darker and darker shade of.
 */
export const trackSchema = <Name extends Schema.Top>(name: Name) =>
  Schema.Union([
    ColorsSchema,
    Schema.Struct({ hueOf: name }),
    Schema.Struct({ darkerOf: name }),
  ]);

/** The slider whose hue a track goes by. */
type OfHue = { readonly hueOf: string } | { readonly darkerOf: string };
type TrackData = Track | OfHue;

const isColors = (track: TrackData): track is Track => Array.isArray(track);

/** The slider that a track names, if it does. */
export function sliderOf(track: TrackData | undefined): string | undefined {
  if (track === undefined || isColors(track)) return undefined;
  return "hueOf" in track ? track.hueOf : track.darkerOf;
}

/** From a light shade of a hue to a dark one. */
const darkerTrack = (hue: number): Track =>
  [...shadeTrack(hueRgb(hue))].reverse();

/** As the engine knows the track of a parameter. */
export function trackFrom(track: TrackData): NonNullable<ParamSpec["track"]> {
  if (isColors(track)) return () => track;
  return "hueOf" in track
    ? (values) => purityTrack(values[track.hueOf] ?? 0)
    : (values) => darkerTrack(values[track.darkerOf] ?? 0);
}
