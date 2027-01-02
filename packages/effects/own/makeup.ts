import { Color, d, PhotoEffect, Slider, std } from "fade";

const unit = { min: 0, max: 1, step: 0.01 } as const;

/** How much darker the darkest color is than what is under it. */
const Darkest = 0.65;

/**
 * Lays a color over skin or lips, as lipstick, blush and eye shadow do. What is
 * under it keeps its light and shade, so it looks painted on and not filled in.
 */
export default PhotoEffect.makeColor({
  id: "makeup",
  label: "Makeup",
  icon: "paintbrush-vertical",
  workspace: "effects",
  hint: "Meant for a mask of people, with lips, cheeks, eyelids or eyebrows.",
  controls: [
    { kind: "wheel", label: "Makeup color", hue: "hue", amount: "richness" },
  ],
  sliders: {
    amount: Slider.make({ label: "Makeup", default: 0, ...unit }),
    hue: Slider.make({
      label: "Makeup hue",
      default: 0.97,
      ...unit,
      track: Slider.hues(0, 1),
    }),
    richness: Slider.make({
      label: "Richness",
      default: 0.6,
      ...unit,
      track: { hueOf: "hue" },
    }),
    depth: Slider.make({
      label: "Depth",
      default: 0.3,
      ...unit,
      // The more of it, the darker.
      track: { darkerOf: "hue" },
    }),
  },
  color:
    ({ sliders, brightness }) =>
    (color) => {
      "use gpu";
      const under = std.max(color, d.vec3f(0));
      const hue = Color.ofHue(sliders.hue);
      const pigment = std.mix(d.vec3f(1), hue, sliders.richness);
      const bright = brightness(under) * (1 - sliders.depth * Darkest);
      const over = Color.withBrightness(pigment, bright);
      return std.mix(color, over, sliders.amount);
    },
});
