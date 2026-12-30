import { d, PhotoEffect, Slider, std } from "fade";

/** Warm light that got into the camera from one side. */
export default PhotoEffect.make({
  id: "lightLeak",
  label: "Light leak",
  icon: "sunset",
  stage: "finish",
  sliders: {
    strength: Slider.make({
      label: "Strength",
      default: 0,
      min: 0,
      max: 1,
      step: 0.01,
    }),
    side: Slider.make({ label: "Side", default: 0, min: 0, max: 360, step: 1 }),
    width: Slider.make({
      label: "Width",
      default: 0.4,
      min: 0.05,
      max: 1,
      step: 0.01,
    }),
  },
  reach: 0,
  pixel:
    ({ sliders, drawing, read }) =>
    (at) => {
      "use gpu";
      const angle = std.radians(sliders.side);
      const way = d.vec2f(std.cos(angle), std.sin(angle));
      const place = at.div(drawing.size).sub(0.5);
      const edge = 0.5 * (std.abs(way.x) + std.abs(way.y));
      const near = std.dot(place, way) - edge + sliders.width;
      const light = std.saturate(near / sliders.width) * sliders.strength;
      const glow = d.vec3f(1, 0.35 + 0.4 * light, 0.1).mul(light);
      const color = read(at);
      return color.add(glow.mul(std.saturate(d.vec3f(1).sub(color))));
    },
});
