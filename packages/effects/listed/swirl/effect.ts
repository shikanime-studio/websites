import { d, PhotoEffect, Slider, std } from "fade";

/** Turns the photo around its middle, less and less towards the edges. */
export default PhotoEffect.make({
  id: "swirl",
  label: "Swirl",
  icon: "tornado",
  sliders: {
    turn: Slider.make({
      label: "Turn",
      default: 0,
      min: -360,
      max: 360,
      step: 1,
    }),
    size: Slider.make({
      label: "Swirl size",
      default: 400,
      min: 50,
      max: 1000,
      step: 10,
    }),
  },
  pixel:
    ({ sliders, drawing, read }) =>
    (at) => {
      "use gpu";
      const middle = drawing.size.mul(0.5);
      const away = at.sub(middle);
      const far = std.length(away) / (sliders.size * drawing.unit);
      const left = std.saturate(1 - far);
      const angle = std.radians(sliders.turn) * left * left;
      const c = std.cos(angle);
      const s = std.sin(angle);
      const from = d.vec2f(away.x * c - away.y * s, away.x * s + away.y * c);
      return read(middle.add(from));
    },
});
