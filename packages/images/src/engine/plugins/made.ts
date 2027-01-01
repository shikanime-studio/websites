import { Schema } from "effect";
import { AddedEffectSchema, toRenderPlugin } from "../added/added-effect";
import { toColorPlugin } from "../added/effect-colors";
import channelsMade from "../made/channels.json" with { type: "json" };
import colorToneMade from "../made/color-tone.json" with { type: "json" };
import colorMade from "../made/color.json" with { type: "json" };
import grainMade from "../made/grain.json" with { type: "json" };
import lightMade from "../made/light.json" with { type: "json" };
import makeupMade from "../made/makeup.json" with { type: "json" };
import mixerMade from "../made/mixer.json" with { type: "json" };
import noiseMade from "../made/noise.json" with { type: "json" };
import recolorMade from "../made/recolor.json" with { type: "json" };
import saturationMade from "../made/saturation.json" with { type: "json" };
import sharpenMade from "../made/sharpen.json" with { type: "json" };
import vignetteMade from "../made/vignette.json" with { type: "json" };
import wheelsMade from "../made/wheels.json" with { type: "json" };
import whitenMade from "../made/whiten.json" with { type: "json" };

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
export const mixer = toColorPlugin(madeFrom(mixerMade));
export const saturation = toColorPlugin(madeFrom(saturationMade));
export const vignette = toColorPlugin(madeFrom(vignetteMade));
export const whiten = toColorPlugin(madeFrom(whitenMade));
export const recolor = toColorPlugin(madeFrom(recolorMade));
export const makeup = toColorPlugin(madeFrom(makeupMade));

// Each drawn by itself, as they look at what is around a pixel.
export const noise = toRenderPlugin(madeFrom(noiseMade));
export const sharpen = toRenderPlugin(madeFrom(sharpenMade));
export const grain = toRenderPlugin(madeFrom(grainMade));
