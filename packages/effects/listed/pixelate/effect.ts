import { PhotoEffect, Slider, std } from "fade";

/** Large square pixels, as on an old screen. */
export default PhotoEffect.make({
  id: "pixelate",
  label: "Pixelate",
  icon: "grid-2x2",
  sliders: {
    size: Slider.make({
      label: "Pixel size",
      default: 0,
      min: 0,
      max: 80,
      step: 1,
    }),
  },
  reach: "size",
  pixel:
    ({ sliders, drawing, read }) =>
    (at) => {
      "use gpu";
      if (sliders.size <= 0) {
        return read(at);
      }
      const size = std.max(sliders.size * drawing.unit, 1);
      return read(std.floor(at.div(size)).add(0.5).mul(size));
    },
});
