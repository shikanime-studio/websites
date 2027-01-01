import type { ParamSpec } from "../plugin";
import type { Track } from "../tracks";
import { Schema } from "effect";
import { purityTrack } from "../tracks";

/** What an effect says of how its sliders look, as data. */

const Share = Schema.Finite.check(Schema.isBetween({ minimum: 0, maximum: 1 }));
const MostColors = 24;

/** Colors that are evenly spaced. */
export const ColorsSchema = Schema.Array(
  Schema.Tuple([Share, Share, Share]),
).check(Schema.isBetweenLength(2, MostColors));

/**
 * The colors that a slider leads to, or the slider whose hue this one has more
 * and more of.
 */
export const trackSchema = <Name extends Schema.Top>(name: Name) =>
  Schema.Union([ColorsSchema, Schema.Struct({ hueOf: name })]);

type TrackData = Track | { readonly hueOf: string };

const isColors = (track: TrackData): track is Track => Array.isArray(track);

/** As the engine knows the track of a parameter. */
export const trackFrom = (track: TrackData): NonNullable<ParamSpec["track"]> =>
  isColors(track)
    ? () => track
    : (values) => purityTrack(values[track.hueOf] ?? 0);
