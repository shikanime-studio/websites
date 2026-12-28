import { d, defineEffect, std } from "fade";

/** Red and blue pulled apart, as on a badly printed poster. */
export default defineEffect({
  id: "colorSplit",
  label: "Color split",
  icon: "shuffle",
  params: {
    distance: { label: "Distance", default: 0, min: 0, max: 30, step: 0.5 },
    angle: { label: "Angle", default: 0, min: 0, max: 360, step: 1 },
  },
  reach: "distance",
  pixel:
    ({ params, drawing, read }) =>
    (at) => {
      "use gpu";
      const turn = std.radians(params.angle);
      const way = d.vec2f(std.cos(turn), std.sin(turn));
      const away = way.mul(params.distance * drawing.unit);
      return d.vec3f(read(at.add(away)).x, read(at).y, read(at.sub(away)).z);
    },
});
