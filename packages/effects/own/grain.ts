import { d, PhotoEffect, Slider, std } from "fade";

/** Grains along the longest side of the photo, at the finest and the coarsest. */
const Finest = 2400;
const Coarsest = 300;
/** The most that a grain changes a mid gray. */
const Strongest = 0.4;

/** From 0 to 1, and always the same for a whole place. */
const randomAt = (place: d.v2f): number => {
  "use gpu";
  const mixed = std.fract(place.xyx.mul(0.1031));
  const stirred = mixed.add(std.dot(mixed, mixed.yzx.add(33.33)));
  return std.fract((stirred.x + stirred.y) * stirred.z);
};

/** Goes smoothly between the random values of whole places, from -1 to 1. */
const noiseAt = (at: d.v2f): number => {
  "use gpu";
  const corner = std.floor(at);
  const within = at.sub(corner);
  const near = within.mul(within).mul(d.vec2f(3).sub(within.mul(2)));
  const above = std.mix(
    randomAt(corner),
    randomAt(corner.add(d.vec2f(1, 0))),
    near.x,
  );
  const below = std.mix(
    randomAt(corner.add(d.vec2f(0, 1))),
    randomAt(corner.add(d.vec2f(1, 1))),
    near.x,
  );
  return std.mix(above, below, near.y) * 2 - 1;
};

/** The grain at a place, in grains, from -1 to 1. Rough grain is in clumps. */
export const grainAt = (at: d.v2f, roughness: number): number => {
  "use gpu";
  // The second layer lies askew, so that no rows show.
  const askew = d.vec2f(at.x * 0.8 - at.y * 0.6, at.x * 0.6 + at.y * 0.8);
  const even = (noiseAt(at) + noiseAt(askew.add(71.3))) / 2;
  const clump = noiseAt(askew.mul(0.23).add(19.7)) * 0.5 + 0.5;
  return (even * std.mix(1, clump * 1.5, roughness)) / (1 + roughness * 0.5);
};

/** How wide a grain is, in pixels. `unit` is a thousandth of the photo. */
export const widthOf = (size: number, unit: number): number => {
  "use gpu";
  return (unit * 1000) / (Finest * std.pow(Coarsest / Finest, size));
};

/** How much a grain changes. A pixel with many shows what they are together. */
export const strengthOf = (amount: number, width: number): number => {
  "use gpu";
  return amount * Strongest * std.min(1, width);
};

/** The grain of film. It lies on the frame, and is as large at any zoom. */
export default PhotoEffect.make({
  id: "grain",
  label: "Grain",
  icon: "grip",
  stage: "finish",
  sliders: {
    amount: Slider.make({
      label: "Grain",
      default: 0,
      min: 0,
      max: 1,
      step: 0.01,
    }),
    size: Slider.make({
      label: "Grain size",
      default: 0.25,
      min: 0,
      max: 1,
      step: 0.01,
    }),
    roughness: Slider.make({
      label: "Grain roughness",
      default: 0.5,
      min: 0,
      max: 1,
      step: 0.01,
    }),
  },
  reach: 0,
  pixel:
    ({ sliders, drawing, read, brightness }) =>
    (at) => {
      "use gpu";
      const width = widthOf(sliders.size, drawing.unit);
      const strength = strengthOf(sliders.amount, width);
      const grain = grainAt(at.div(width), sliders.roughness) * strength;
      const color = read(at);
      // Film shows its grain in the midtones, and none in black or white.
      const bright = std.saturate(brightness(color));
      return std.max(color.add(grain * 4 * bright * (1 - bright)), d.vec3f(0));
    },
});
