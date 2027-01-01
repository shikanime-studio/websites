import { d, PhotoEffect, Slider, std } from "fade";

/** Dots of ink on paper: the darker the photo, the larger the dot. */
export default PhotoEffect.make({
  id: "halftone",
  label: "Halftone",
  icon: "grip",
  guide: "Raise Strength to see the dots. Dot size says how large they are.",
  sliders: {
    strength: Slider.make({
      label: "Strength",
      default: 0,
      min: 0,
      max: 1,
      step: 0.01,
    }),
    size: Slider.make({
      label: "Dot size",
      default: 8,
      min: 3,
      max: 40,
      step: 1,
    }),
  },
  // A pixel reads the middle of its dot, which is never further than this.
  reach: "size",
  pixel:
    ({ sliders, drawing, read, brightness }) =>
    (at) => {
      "use gpu";
      const size = sliders.size * drawing.unit;
      const middle = std.floor(at.div(size)).add(0.5).mul(size);
      const dark = 1 - std.saturate(brightness(read(middle)));
      const radius = size * 0.71 * std.sqrt(dark);
      const paper = std.smoothstep(
        radius - 0.7,
        radius + 0.7,
        std.distance(at, middle),
      );
      return std.mix(read(at), d.vec3f(paper), sliders.strength);
    },
});
