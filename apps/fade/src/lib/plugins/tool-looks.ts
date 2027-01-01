import type { LookTag } from "@shikanime-studio/effects/tags";
import type { Values } from "./tried";

/** What Fade says about the rendering modules that it comes with. */

interface ToolLook {
  readonly tags: readonly LookTag[];
  /**
   * Where the sliders are that show best what it does. Those that need someone
   * in the photo, or that cut it, have no picture of before and after.
   */
  readonly shown?: Values;
}

/** By their ids. A test makes sure that none is missing. */
export const toolLooks: Readonly<Record<string, ToolLook>> = {
  crop: { tags: ["frame"] },
  lens: { tags: ["frame", "shape"], shown: { distortion: 0.8, shade: -0.6 } },
  face: { tags: ["people", "shape"] },
  body: { tags: ["people", "shape"] },
  aifill: { tags: ["cosplay", "detail"] },
  light: {
    tags: ["light"],
    shown: { exposure: 0.5, contrast: 0.35, highlights: -0.4, shadows: 0.3 },
  },
  wheels: {
    tags: ["light", "color"],
    shown: { liftHue: 0.55, liftAmount: 0.25, gainHue: 0.1, gainAmount: 0.25 },
  },
  channels: {
    tags: ["color"],
    shown: { redFromRed: 0.4, redFromGreen: 0.6, blueFromBlue: 0.7 },
  },
  curve: {
    tags: ["light", "color"],
    shown: { allShadows: -0.12, allMidtones: 0.04, allHighlights: 0.12 },
  },
  color: {
    tags: ["color"],
    shown: { temperature: 0.4, vibrance: 0.6, saturation: 0.1 },
  },
  mixer: {
    tags: ["color"],
    shown: { blueHue: -0.7, blueSaturation: 0.5, orangeSaturation: -0.7 },
  },
  saturation: {
    tags: ["color"],
    shown: { byLightShadows: -0.9, byLightMidtones: 0.6 },
  },
  colorTone: {
    tags: ["color", "film"],
    shown: {
      ...{ shadowsHue: 0.55, shadowsAmount: 0.6 },
      ...{ highlightsHue: 0.09, highlightsAmount: 0.5 },
    },
  },
  vignette: { tags: ["light", "film"], shown: { amount: -0.7 } },
  whiten: { tags: ["people", "light"] },
  recolor: { tags: ["cosplay", "people", "color"] },
  makeup: { tags: ["cosplay", "people", "color"] },
  skin: { tags: ["people", "detail"] },
  fabric: { tags: ["cosplay", "people", "detail"] },
  wig: { tags: ["cosplay", "people", "detail"] },
  noise: { tags: ["detail"], shown: { brightness: 0.6, color: 0.6 } },
  presence: {
    tags: ["detail", "light"],
    shown: { clarity: 0.8, dehaze: 0.3 },
  },
  sharpen: { tags: ["detail"], shown: { amount: 1, radius: 2 } },
  pixelSort: { tags: ["glitch"], shown: { length: 0.4, low: 0.2, high: 0.9 } },
  backdrop: { tags: ["people"] },
  relight: {
    tags: ["cosplay", "light"],
    shown: { strength: 0.8, darken: 0.5, richness: 0.6 },
  },
  grain: { tags: ["film", "detail"], shown: { amount: 0.8, size: 0.5 } },
};
