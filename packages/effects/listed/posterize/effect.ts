import { d, PhotoEffect, Slider, std } from "fade";

/** Few flat colors instead of many, as on a screen print. */
export default PhotoEffect.make({
  id: "posterize",
  label: "Posterize",
  icon: "layers",
  sliders: {
    strength: Slider.make({
      label: "Strength",
      default: 0,
      min: 0,
      max: 1,
      step: 0.01,
    }),
    steps: Slider.make({
      label: "Steps",
      default: 4,
      min: 2,
      max: 16,
      step: 1,
    }),
  },
  reach: 0,
  pixel:
    ({ sliders, read }) =>
    (at) => {
      "use gpu";
      const color = read(at);
      const last = sliders.steps - 1;
      const flat = std.floor(std.saturate(color).mul(last).add(0.5)).div(last);
      return std.mix(color, d.vec3f(flat), sliders.strength);
    },
});
