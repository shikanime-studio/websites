import { d, std } from "typegpu";
import { luma } from "../color-math";
import { defineColorPlugin } from "../plugin";
import { toneTrack } from "../tracks";

const unit = { default: 0, min: -1, max: 1, step: 0.01 } as const;

/** Tone: how bright each part of the range is. */
export const light = defineColorPlugin({
  id: "light",
  label: "Light",
  icon: "sun",
  apart: true,
  stage: "tone",
  workspace: "color",
  params: {
    exposure: {
      ...{ label: "Exposure", default: 0, min: -5, max: 5, step: 0.05 },
      track: () => toneTrack(0, 1),
    },
    contrast: { label: "Contrast", ...unit },
    // Each has the grays that it is about.
    highlights: {
      ...{ label: "Highlights", ...unit },
      track: () => toneTrack(0.4, 0.9),
    },
    shadows: {
      ...{ label: "Shadows", ...unit },
      track: () => toneTrack(0.1, 0.6),
    },
    whites: {
      ...{ label: "Whites", ...unit },
      track: () => toneTrack(0.5, 1),
    },
    blacks: {
      ...{ label: "Blacks", ...unit },
      track: () => toneTrack(0, 0.5),
    },
  },
  apply: (source, params) => {
    "use gpu";
    // One stop doubles the light; the encoding raises light to 1 / 2.2.
    let color = source.mul(std.exp2(params.exposure / 2.2));

    // Highlights and shadows each move the half of the range they name, and
    // leave black, white and the middle where they are.
    const tone = std.saturate(luma(color));
    const bright = std.smoothstep(0.5, 0.75, tone) * (1 - tone);
    const dark = (1 - std.smoothstep(0.25, 0.5, tone)) * tone;
    const lift = params.highlights * bright + params.shadows * dark;
    color = color.mul(1 + lift / std.max(tone, 0.05));

    // Whites and blacks move the ends of the range.
    color = color.mul(1 + params.whites * 0.2).add(
      d
        .vec3f(1)
        .sub(color)
        .mul(params.blacks * 0.1),
    );

    return color
      .sub(0.5)
      .mul(1 + params.contrast)
      .add(0.5);
  },
});
