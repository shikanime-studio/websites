import { d, PhotoEffect, Slider, std } from "fade";

/** The photo in two inks, one for the shadows and one for the light. */
export default PhotoEffect.make({
  id: "duotone",
  label: "Duotone",
  icon: "contrast",
  sliders: {
    strength: Slider.make({
      label: "Strength",
      default: 0,
      min: 0,
      max: 1,
      step: 0.01,
    }),
    shadows: Slider.make({
      label: "Shadow hue",
      default: 230,
      min: 0,
      max: 360,
      step: 1,
    }),
    lights: Slider.make({
      label: "Light hue",
      default: 45,
      min: 0,
      max: 360,
      step: 1,
    }),
  },
  reach: 0,
  pixel: ({ sliders, read, brightness }) => {
    /** A color of this hue, in degrees, at its strongest. */
    const inkOf = (hue: number) => {
      "use gpu";
      const turns = d.vec3f(0, 2 / 3, 1 / 3).add(hue / 360);
      const wave = std.abs(std.fract(turns).mul(6).sub(3)).sub(1);
      return std.saturate(wave);
    };
    return (at) => {
      "use gpu";
      const color = read(at);
      const dark = inkOf(sliders.shadows).mul(0.3);
      const light = std.mix(d.vec3f(1), inkOf(sliders.lights), 0.4);
      const inks = std.mix(dark, light, std.saturate(brightness(color)));
      return std.mix(color, inks, sliders.strength);
    };
  },
});
