import { d, defineEffect, std } from "fade";

/** Few flat colors instead of many, as on a screen print. */
export default defineEffect({
  id: "posterize",
  label: "Posterize",
  icon: "layers",
  params: {
    strength: { label: "Strength", default: 0, min: 0, max: 1, step: 0.01 },
    steps: { label: "Steps", default: 4, min: 2, max: 16, step: 1 },
  },
  reach: 0,
  pixel:
    ({ params, read }) =>
    (at) => {
      "use gpu";
      const color = read(at);
      const last = params.steps - 1;
      const flat = std.floor(std.saturate(color).mul(last).add(0.5)).div(last);
      return std.mix(color, d.vec3f(flat), params.strength);
    },
});
