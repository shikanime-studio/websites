import { defineEffect, std } from "fade";

/** Large square pixels, as on an old screen. */
export default defineEffect({
  id: "pixelate",
  label: "Pixelate",
  icon: "grid-2x2",
  params: {
    size: { label: "Pixel size", default: 0, min: 0, max: 80, step: 1 },
  },
  reach: "size",
  pixel:
    ({ params, drawing, read }) =>
    (at) => {
      "use gpu";
      if (params.size <= 0) {
        return read(at);
      }
      const size = std.max(params.size * drawing.unit, 1);
      return read(std.floor(at.div(size)).add(0.5).mul(size));
    },
});
