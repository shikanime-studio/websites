import { d, PhotoEffect, Slider, std } from "fade";

const unit = { default: 0, min: -1, max: 1, step: 0.01 } as const;

/** Tone: how bright each part of the range is. */
export default PhotoEffect.makeColor({
  id: "light",
  label: "Light",
  icon: "sun",
  apart: true,
  stage: "tone",
  workspace: "color",
  sliders: {
    exposure: Slider.make({
      label: "Exposure",
      default: 0,
      min: -5,
      max: 5,
      step: 0.05,
      track: Slider.tones(0, 1),
    }),
    contrast: Slider.make({ label: "Contrast", ...unit }),
    // Each has the grays that it is about.
    highlights: Slider.make({
      label: "Highlights",
      ...unit,
      track: Slider.tones(0.4, 0.9),
    }),
    shadows: Slider.make({
      label: "Shadows",
      ...unit,
      track: Slider.tones(0.1, 0.6),
    }),
    whites: Slider.make({
      label: "Whites",
      ...unit,
      track: Slider.tones(0.5, 1),
    }),
    blacks: Slider.make({
      label: "Blacks",
      ...unit,
      track: Slider.tones(0, 0.5),
    }),
  },
  color:
    ({ sliders, brightness }) =>
    (before) => {
      "use gpu";
      // One stop doubles the light; the encoding raises light to 1 / 2.2.
      let color = before.mul(std.exp2(sliders.exposure / 2.2));

      // Highlights and shadows each move the half of the range they name, and
      // leave black, white and the middle where they are.
      const tone = std.saturate(brightness(color));
      const bright = std.smoothstep(0.5, 0.75, tone) * (1 - tone);
      const dark = (1 - std.smoothstep(0.25, 0.5, tone)) * tone;
      const lift = sliders.highlights * bright + sliders.shadows * dark;
      color = color.mul(1 + lift / std.max(tone, 0.05));

      // Whites and blacks move the ends of the range.
      const room = d.vec3f(1).sub(color);
      color = color
        .mul(1 + sliders.whites * 0.2)
        .add(room.mul(sliders.blacks * 0.1));

      return color
        .sub(0.5)
        .mul(1 + sliders.contrast)
        .add(0.5);
    },
});
