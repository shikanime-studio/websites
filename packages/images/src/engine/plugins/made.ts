import { Schema } from "effect";
import { AddedEffectSchema, toRenderPlugin } from "../added/added-effect";
import { toColorPlugin } from "../added/effect-colors";
import channelsMade from "../made/channels.json";
import colorToneMade from "../made/color-tone.json";
import colorMade from "../made/color.json";
import grainMade from "../made/grain.json";
import lightMade from "../made/light.json";
import noiseMade from "../made/noise.json";
import sharpenMade from "../made/sharpen.json";
import vignetteMade from "../made/vignette.json";
import wheelsMade from "../made/wheels.json";
import whitenMade from "../made/whiten.json";

/**
 * The effects of Fade that are written as anyone would write one. Their code is
 * in `packages/effects/own`, and says what each does. What came of it is in
 * `made`, which a test there keeps up to date.
 */

const madeFrom = Schema.decodeUnknownSync(AddedEffectSchema);

// Drawn together, in one go.
export const light = toColorPlugin(madeFrom(lightMade));
export const wheels = toColorPlugin(madeFrom(wheelsMade));
export const channels = toColorPlugin(madeFrom(channelsMade));
export const color = toColorPlugin(madeFrom(colorMade));
export const colorTone = toColorPlugin(madeFrom(colorToneMade));
export const vignette = toColorPlugin(madeFrom(vignetteMade));
export const whiten = toColorPlugin(madeFrom(whitenMade));

// Each drawn by itself, as they look at what is around a pixel.
export const noise = toRenderPlugin(madeFrom(noiseMade));
export const sharpen = toRenderPlugin(madeFrom(sharpenMade));
export const grain = toRenderPlugin(madeFrom(grainMade));
