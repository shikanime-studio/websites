import { d, PhotoEffect, Slider, std } from "fade";

/** Sheets of sparks, from those far away to those near the camera. */
const Sheets = 4;

/** Two numbers from 0 to 1 that look like chance, the same for one cell. */
const chance = (cell: d.v2f, seed: number): d.v2f => {
  "use gpu";
  const mixed = std.fract(
    d.vec3f(cell.x, cell.y, cell.x + seed).mul(d.vec3f(0.1031, 0.103, 0.0973)),
  );
  const turned = mixed.add(std.dot(mixed, mixed.yzx.add(33.33)));
  return std.fract(
    d.vec2f((turned.x + turned.y) * turned.z, (turned.x + turned.z) * turned.y),
  );
};

/** The color of a hue from 0 to 1. */
const hueColor = (hue: number): d.v3f => {
  "use gpu";
  const place = std.fract(d.vec3f(hue, hue + 2 / 3, hue + 1 / 3)).mul(6);
  return std.saturate(std.abs(place.sub(3)).sub(1));
};

/**
 * Sparks in the air, as of a fire, or dust that glows, as of magic. Each cell
 * of a sheet has one at most, somewhere in it, drawn out along its way.
 */
export default PhotoEffect.make({
  id: "embers",
  label: "Embers",
  icon: "flame",
  stage: "effect",
  sliders: {
    strength: Slider.make({
      label: "Strength",
      default: 0,
      min: 0,
      max: 1,
      step: 0.01,
    }),
    amount: Slider.make({
      label: "How many",
      default: 0.5,
      min: 0.05,
      max: 1,
      step: 0.01,
    }),
    size: Slider.make({
      label: "Size",
      default: 2,
      min: 0.5,
      max: 6,
      step: 0.1,
    }),
    hue: Slider.make({ label: "Hue", default: 22, min: 0, max: 360, step: 1 }),
    trail: Slider.make({
      label: "Trail",
      default: 2,
      min: 1,
      max: 8,
      step: 0.1,
    }),
    way: Slider.make({
      label: "Way they fly",
      default: 70,
      min: 0,
      max: 360,
      step: 1,
    }),
    below: Slider.make({
      label: "More below",
      default: 0.5,
      min: 0,
      max: 1,
      step: 0.01,
    }),
    seed: Slider.make({
      label: "Other places",
      default: 0,
      min: 0,
      max: 50,
      step: 1,
    }),
  },
  reach: 0,
  pixel:
    ({ sliders, drawing, read }) =>
    (at) => {
      "use gpu";
      const angle = std.radians(sliders.way);
      const way = d.vec2f(std.cos(angle), -std.sin(angle));
      const place = at.div(drawing.unit);
      const height = drawing.size.y / drawing.unit;
      let light = d.f32(0);
      let core = d.f32(0);
      for (let sheet = 0; sheet < Sheets; sheet++) {
        const near = d.f32(sheet) / (Sheets - 1);
        const radius = sliders.size * (0.5 + 1.6 * near * near);
        const side = std.max(
          90 * (0.55 + 0.9 * near),
          radius * (sliders.trail + 1) * 3,
        );
        const cell = std.floor(place.div(side));
        for (let y = -1; y <= 1; y++) {
          for (let x = -1; x <= 1; x++) {
            const own = cell.add(d.vec2f(d.f32(x), d.f32(y)));
            const seed = sliders.seed * 7.3 + d.f32(sheet) * 19.7;
            const where = chance(own.add(101), seed);
            const kind = chance(own.add(157), seed + 3.1);
            const middle = own.add(where).mul(side);
            const down = std.saturate(middle.y / height);
            const share =
              sliders.amount * std.mix(1, 1.6 * down * down, sliders.below);
            if (kind.x < share) {
              const grown = radius * (0.5 + kind.y);
              const bend = (where.x - 0.5) * 0.9;
              const c = std.cos(bend);
              const s = std.sin(bend);
              const along = d.vec2f(
                way.x * c - way.y * s,
                way.x * s + way.y * c,
              );
              const from = place.sub(middle);
              const far = d.vec2f(
                std.dot(from, along) / sliders.trail,
                from.x * along.y - from.y * along.x,
              );
              const away = std.length(far) / grown;
              const shine = 0.45 + 0.55 * where.y;
              // Those near the camera are out of focus.
              const edge = std.mix(0.25, 0.7, near);
              const spark = 1 - std.smoothstep(1 - edge, 1, away);
              const sharp = 1 - 0.6 * near;
              core += spark * shine * sharp;
              light += std.exp(-0.35 * away * away) * shine * 0.55 * sharp;
            }
          }
        }
      }
      const color = read(at);
      const tint = hueColor(sliders.hue / 360);
      const hot = std.mix(tint, d.vec3f(1), 0.55);
      const glow = tint
        .mul(std.min(light, 1))
        .add(hot.mul(std.min(core, 1)))
        .mul(sliders.strength);
      return color.add(glow.mul(std.saturate(d.vec3f(1.05).sub(color))));
    },
});
