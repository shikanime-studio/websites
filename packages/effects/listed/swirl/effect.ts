import { d, defineEffect, std } from "fade";

/** Turns the photo around its middle, less and less towards the edges. */
export default defineEffect({
  id: "swirl",
  label: "Swirl",
  icon: "tornado",
  params: {
    turn: { label: "Turn", default: 0, min: -360, max: 360, step: 1 },
    size: { label: "Swirl size", default: 400, min: 50, max: 1000, step: 10 },
  },
  pixel:
    ({ params, drawing, read }) =>
    (at) => {
      "use gpu";
      const middle = drawing.size.mul(0.5);
      const away = at.sub(middle);
      const far = std.length(away) / (params.size * drawing.unit);
      const left = std.saturate(1 - far);
      const angle = std.radians(params.turn) * left * left;
      const c = std.cos(angle);
      const s = std.sin(angle);
      const from = d.vec2f(away.x * c - away.y * s, away.x * s + away.y * c);
      return read(middle.add(from));
    },
});
