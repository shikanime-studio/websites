import { PhotoEffect, Slider, std } from "fade";

/** The dark lines between the rows of a tube television. */
export default PhotoEffect.make({
  id: "scanlines",
  label: "Scan lines",
  icon: "rows-3",
  sliders: {
    strength: Slider.make({
      label: "Strength",
      default: 0,
      min: 0,
      max: 1,
      step: 0.01,
    }),
    distance: Slider.make({
      label: "Distance",
      default: 6,
      min: 2,
      max: 40,
      step: 1,
    }),
  },
  reach: 0,
  pixel:
    ({ sliders, drawing, read }) =>
    (at) => {
      "use gpu";
      const row = at.y / (sliders.distance * drawing.unit);
      const dark = 0.5 - 0.5 * std.cos(row * 2 * Math.PI);
      return read(at).mul(1 - sliders.strength * dark);
    },
});
