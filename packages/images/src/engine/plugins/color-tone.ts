import type { d } from "typegpu";
import { std } from "typegpu";
import { hueColor, luma } from "../color-math";
import { defineColorPlugin } from "../plugin";

const hue = { default: 0, min: 0, max: 1, step: 0.01 } as const;
const amount = { default: 0, min: 0, max: 1, step: 0.01 } as const;

/** A hue pushed into a range, without changing how bright it is. */
const cast = (turns: number, strength: number): d.v3f => {
  "use gpu";
  const pure = hueColor(turns);
  return pure.sub(luma(pure)).mul(strength * 0.3);
};

/** Color grading by range, like the wheels of a video grading tool. */
export const colorTone = defineColorPlugin({
  id: "colorTone",
  label: "Color tone",
  icon: "eclipse",
  params: {
    shadowsHue: { label: "Shadows hue", ...hue },
    shadowsAmount: { label: "Shadows amount", ...amount },
    midtonesHue: { label: "Midtones hue", ...hue },
    midtonesAmount: { label: "Midtones amount", ...amount },
    highlightsHue: { label: "Highlights hue", ...hue },
    highlightsAmount: { label: "Highlights amount", ...amount },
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
