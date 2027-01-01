import { Schema } from "effect";
import { AddedEffectSchema, toRenderPlugin } from "../added/added-effect";
import grainMade from "../made/grain.json" with { type: "json" };
import noiseMade from "../made/noise.json" with { type: "json" };
import sharpenMade from "../made/sharpen.json" with { type: "json" };

/**
 * The effects of Fade that are written as anyone would write one, and drawn in
 * the same way. Their code is in `packages/effects/own`. What came of it is in
 * `made`, which a test there keeps up to date.
 */

const madeFrom = Schema.decodeUnknownSync(AddedEffectSchema);

/** An unsharp mask on brightness, so that it adds no color to edges. */
export const sharpen = toRenderPlugin(madeFrom(sharpenMade));

/** The grain of film. It lies on the frame, and is as large at any zoom. */
export const grain = toRenderPlugin(madeFrom(grainMade));

/** Averages a pixel with those around it that look like it, so edges stay. */
export const noise = toRenderPlugin(madeFrom(noiseMade));
