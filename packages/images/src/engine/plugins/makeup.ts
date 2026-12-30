import { d, std } from "typegpu";
import { hueColor, hueRgb, luma, withLuma } from "../color-math";
import { defineColorPlugin } from "../plugin";
import { hueTrack, purityTrack, shadeTrack } from "../tracks";

/**
 * Lays a color over skin or lips, as lipstick, blush and eye shadow do. What is
 * under it keeps its light and shade, so it looks painted on and not filled in.
 */

/** How much darker the darkest color is than what is under it. */
const Darkest = 0.65;

/** The color of a place that is painted all over. */
export const painted = (
  color: d.v3f,
  hue: number,
  richness: number,
  depth: number,
): d.v3f => {
  "use gpu";
  const pigment = std.mix(d.vec3f(1), hueColor(hue), richness);
  return withLuma(pigment, luma(color) * (1 - depth * Darkest));
};

export const makeup = defineColorPlugin({
  id: "makeup",
  label: "Makeup",
  icon: "paintbrush-vertical",
  workspace: "effects",
  hint: "Meant for a mask of people, with lips, cheeks, eyelids or eyebrows.",
  controls: [
    { kind: "wheel", label: "Makeup color", hue: "hue", amount: "richness" },
  ],
  params: {
    amount: { label: "Makeup", default: 0, min: 0, max: 1, step: 0.01 },
    hue: {
      ...{ label: "Makeup hue", default: 0.97, min: 0, max: 1, step: 0.01 },
      track: () => hueTrack(0, 1),
    },
    richness: {
      ...{ label: "Richness", default: 0.6, min: 0, max: 1, step: 0.01 },
      track: ({ hue = 0 }) => purityTrack(hue),
    },
    depth: {
      ...{ label: "Depth", default: 0.3, min: 0, max: 1, step: 0.01 },
      // The more of it, the darker.
      track: ({ hue = 0 }) => [...shadeTrack(hueRgb(hue))].reverse(),
    },
  },
  apply: (color, params) => {
    "use gpu";
    const under = std.max(color, d.vec3f(0));
    const over = painted(under, params.hue, params.richness, params.depth);
    return std.mix(color, over, params.amount);
  },
});
