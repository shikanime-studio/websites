import type { d } from "typegpu";
import { std } from "typegpu";
import { luma, tintOf } from "../color-math";
import { defineColorPlugin } from "../plugin";
import { hueTrack, purityTrack } from "../tracks";

const hue = {
  ...{ default: 0, min: 0, max: 1, step: 0.01 },
  track: () => hueTrack(0, 1),
} as const;
const amount = { default: 0, min: 0, max: 1, step: 0.01 } as const;

/** A hue pushed into a range, without changing how bright it is. */
const cast = (turns: number, strength: number): d.v3f => {
  "use gpu";
  return tintOf(turns).mul(strength * 0.3);
};

/** Color grading by range, like the wheels of a video grading tool. */
export const colorTone = defineColorPlugin({
  id: "colorTone",
  label: "Color tone",
  icon: "eclipse",
  apart: true,
  workspace: "color",
  controls: [
    {
      ...{ kind: "wheel", label: "Shadows" },
      ...{ hue: "shadowsHue", amount: "shadowsAmount" },
    },
    {
      ...{ kind: "wheel", label: "Midtones" },
      ...{ hue: "midtonesHue", amount: "midtonesAmount" },
    },
    {
      ...{ kind: "wheel", label: "Highlights" },
      ...{ hue: "highlightsHue", amount: "highlightsAmount" },
    },
  ],
  params: {
    shadowsHue: { label: "Shadows hue", ...hue },
    shadowsAmount: {
      ...{ label: "Shadows amount", ...amount },
      track: ({ shadowsHue = 0 }) => purityTrack(shadowsHue),
    },
    midtonesHue: { label: "Midtones hue", ...hue },
    midtonesAmount: {
      ...{ label: "Midtones amount", ...amount },
      track: ({ midtonesHue = 0 }) => purityTrack(midtonesHue),
    },
    highlightsHue: { label: "Highlights hue", ...hue },
    highlightsAmount: {
      ...{ label: "Highlights amount", ...amount },
      track: ({ highlightsHue = 0 }) => purityTrack(highlightsHue),
    },
  },
  apply: (color, params) => {
    "use gpu";
    const tone = std.saturate(luma(color));
    const shadows = (1 - tone) * (1 - tone);
    const highlights = tone * tone;
    const midtones = 1 - shadows - highlights;
    return color
      .add(cast(params.shadowsHue, params.shadowsAmount * shadows))
      .add(cast(params.midtonesHue, params.midtonesAmount * midtones))
      .add(cast(params.highlightsHue, params.highlightsAmount * highlights));
  },
});
