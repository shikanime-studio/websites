import { d, defineEffect, std } from "fade";

/** Dots of ink on paper: the darker the photo, the larger the dot. */
export default defineEffect({
  id: "halftone",
  label: "Halftone",
  icon: "grip",
  params: {
    strength: { label: "Strength", default: 0, min: 0, max: 1, step: 0.01 },
    size: { label: "Dot size", default: 8, min: 3, max: 40, step: 1 },
  },
  // A pixel reads the middle of its dot, which is never further than this.
  reach: "size",
  pixel:
    ({ params, drawing, read, brightness }) =>
    (at) => {
      "use gpu";
      const size = params.size * drawing.unit;
      const middle = std.floor(at.div(size)).add(0.5).mul(size);
      const dark = 1 - std.saturate(brightness(read(middle)));
      const radius = size * 0.71 * std.sqrt(dark);
      const paper = std.smoothstep(
        radius - 0.7,
        radius + 0.7,
        std.distance(at, middle),
      );
      return std.mix(read(at), d.vec3f(paper), params.strength);
    },
});
