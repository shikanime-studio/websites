import { d, defineEffect, std } from "fade";

/** Warm light that got into the camera from one side. */
export default defineEffect({
  id: "lightLeak",
  label: "Light leak",
  icon: "sunset",
  stage: "finish",
  params: {
    strength: { label: "Strength", default: 0, min: 0, max: 1, step: 0.01 },
    side: { label: "Side", default: 0, min: 0, max: 360, step: 1 },
    width: { label: "Width", default: 0.4, min: 0.05, max: 1, step: 0.01 },
  },
  reach: 0,
  pixel:
    ({ params, drawing, read }) =>
    (at) => {
      "use gpu";
      const angle = std.radians(params.side);
      const way = d.vec2f(std.cos(angle), std.sin(angle));
      const place = at.div(drawing.size).sub(0.5);
      const edge = 0.5 * (std.abs(way.x) + std.abs(way.y));
      const near = std.dot(place, way) - edge + params.width;
      const light = std.saturate(near / params.width) * params.strength;
      const glow = d.vec3f(1, 0.35 + 0.4 * light, 0.1).mul(light);
      const color = read(at);
      return color.add(glow.mul(std.saturate(d.vec3f(1).sub(color))));
    },
});
