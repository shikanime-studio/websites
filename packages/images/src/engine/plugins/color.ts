import { d, std } from "typegpu";
import { luma, rotateHue } from "../color-math";
import { defineColorPlugin } from "../plugin";
import { Gray, hueTrack, vividTrack } from "../tracks";

/** Daylight at its bluest and at its most golden, and what tint is between. */
const Cold = [0.16, 0.42, 0.9] as const;
const Warm = [1, 0.72, 0.1] as const;
const Green = [0.2, 0.7, 0.25] as const;
const Magenta = [0.85, 0.25, 0.75] as const;

const unit = { default: 0, min: -1, max: 1, step: 0.01 } as const;

/** White balance and how strong colors are. */
export const color = defineColorPlugin({
  id: "color",
  label: "Color",
  icon: "droplet",
  apart: true,
  workspace: "color",
  params: {
    temperature: {
      ...{ label: "Temperature", ...unit },
      track: () => [Cold, Gray, Warm],
    },
    tint: {
      ...{ label: "Tint", ...unit },
      track: () => [Green, Gray, Magenta],
    },
    vibrance: {
      ...{ label: "Vibrance", ...unit },
      track: () => vividTrack(0.6),
    },
    saturation: {
      ...{ label: "Saturation", ...unit },
      track: () => vividTrack(),
    },
    hue: {
      ...{ label: "Hue", default: 0, min: -0.5, max: 0.5, step: 0.01 },
      // Where it takes a red.
      track: () => hueTrack(-0.5, 0.5),
    },
  },
  apply: (source, params) => {
    "use gpu";
    // Temperature trades blue for red, tint trades green for magenta.
    const warmth = params.temperature * 0.2;
    const magenta = params.tint * 0.2;
    const balanced = source.mul(d.vec3f(1 + warmth, 1 - magenta, 1 - warmth));

    const turned = rotateHue(balanced, params.hue);

    // Vibrance acts most on the least saturated colors.
    const top = std.max(turned.x, turned.y, turned.z);
    const bottom = std.min(turned.x, turned.y, turned.z);
    const muted = 1 - std.saturate(top - bottom);
    const strength = (1 + params.saturation) * (1 + params.vibrance * muted);
    return std.mix(d.vec3f(luma(turned)), turned, strength);
  },
});
