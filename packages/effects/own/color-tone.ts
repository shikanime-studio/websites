import type { d } from "fade";
import { Color, PhotoEffect, Slider, std } from "fade";

const share = { default: 0, min: 0, max: 1, step: 0.01 } as const;
const hue = { ...share, track: Slider.hues(0, 1) };

/** A hue pushed into a range, without changing how bright it is. */
const cast = (turns: number, strength: number): d.v3f => {
  "use gpu";
  return Color.tint(turns).mul(strength * 0.3);
};

/** Color grading by range, like the wheels of a video grading tool. */
export default PhotoEffect.makeColor({
  id: "colorTone",
  label: "Color tone",
  icon: "eclipse",
  apart: true,
  workspace: "color",
  controls: [
    {
      kind: "wheel",
      label: "Shadows",
      hue: "shadowsHue",
      amount: "shadowsAmount",
    },
    {
      kind: "wheel",
      label: "Midtones",
      hue: "midtonesHue",
      amount: "midtonesAmount",
    },
    {
      kind: "wheel",
      label: "Highlights",
      hue: "highlightsHue",
      amount: "highlightsAmount",
    },
  ],
  sliders: {
    shadowsHue: Slider.make({ label: "Shadows hue", ...hue }),
    shadowsAmount: Slider.make({
      label: "Shadows amount",
      ...share,
      track: { hueOf: "shadowsHue" },
    }),
    midtonesHue: Slider.make({ label: "Midtones hue", ...hue }),
    midtonesAmount: Slider.make({
      label: "Midtones amount",
      ...share,
      track: { hueOf: "midtonesHue" },
    }),
    highlightsHue: Slider.make({ label: "Highlights hue", ...hue }),
    highlightsAmount: Slider.make({
      label: "Highlights amount",
      ...share,
      track: { hueOf: "highlightsHue" },
    }),
  },
  color:
    ({ sliders, brightness }) =>
    (color) => {
      "use gpu";
      const tone = std.saturate(brightness(color));
      const shadows = (1 - tone) * (1 - tone);
      const highlights = tone * tone;
      const midtones = 1 - shadows - highlights;
      return color
        .add(cast(sliders.shadowsHue, sliders.shadowsAmount * shadows))
        .add(cast(sliders.midtonesHue, sliders.midtonesAmount * midtones))
        .add(
          cast(sliders.highlightsHue, sliders.highlightsAmount * highlights),
        );
    },
});
