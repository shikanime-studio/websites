import { d, PhotoEffect, Slider, std } from "fade";

/** Places looked at on each side for the light around a place. */
const Taps = 20;
/** How far that light is taken from. */
const Around = 90;

/** A number from 0 to 1 that looks like chance, the same for one corner. */
const chance = (corner: d.v2f): number => {
  "use gpu";
  const mixed = std.fract(d.vec3f(corner.x, corner.y, corner.x).mul(0.1031));
  const turned = mixed.add(std.dot(mixed, mixed.yzx.add(33.33)));
  return std.fract((turned.x + turned.y) * turned.z);
};

/** What goes softly from corner to corner. */
const softChance = (place: d.v2f): number => {
  "use gpu";
  const corner = std.floor(place);
  const part = std.fract(place);
  const ease = part.mul(part).mul(d.vec2f(3).sub(part.mul(2)));
  const top = std.mix(
    chance(corner),
    chance(corner.add(d.vec2f(1, 0))),
    ease.x,
  );
  const bottom = std.mix(
    chance(corner.add(d.vec2f(0, 1))),
    chance(corner.add(1)),
    ease.x,
  );
  return std.mix(top, bottom, ease.y);
};

/** Large clouds with smaller ones in them. */
const clouds = (from: d.v2f): number => {
  "use gpu";
  let place = d.vec2f(from);
  let sum = d.f32(0);
  let share = d.f32(0.5);
  for (let i = 0; i < 5; i++) {
    sum += softChance(place) * share;
    // Turned each time, so that no lines show.
    place = d.vec2f(
      place.x * 1.6 + place.y * 1.2 + 17.3,
      place.y * 1.6 - place.x * 1.2 + 9.1,
    );
    share *= 0.5;
  }
  return sum / 0.97;
};

/**
 * Fog that lies on the ground, as of a smoke machine. It takes on the light that
 * is around it, which is the photo, spread to the sides and then up and down.
 */
export default PhotoEffect.make({
  id: "mist",
  label: "Mist",
  icon: "cloud-fog",
  stage: "effect",
  sliders: {
    strength: Slider.make({
      label: "Strength",
      default: 0,
      min: 0,
      max: 1,
      step: 0.01,
    }),
    height: Slider.make({
      label: "Height",
      default: 0.5,
      min: 0.05,
      max: 1.5,
      step: 0.01,
    }),
    clouds: Slider.make({
      label: "Clouds",
      default: 0.7,
      min: 0,
      max: 1,
      step: 0.01,
    }),
    size: Slider.make({
      label: "Cloud size",
      default: 200,
      min: 60,
      max: 800,
      step: 10,
    }),
    brightness: Slider.make({
      label: "Brightness",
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
  passes: {
    across: {
      reach: Around,
      pixel:
        ({ drawing, read }) =>
        (at) => {
          "use gpu";
          const step = (Around * drawing.unit) / Taps;
          let sum = d.vec3f(0);
          for (let i = -Taps; i <= Taps; i++) {
            sum = sum.add(read(at.add(d.vec2f(d.f32(i) * step, 0))));
          }
          return d.vec4f(sum.div(2 * Taps + 1), 1);
        },
    },
    around: {
      reach: Around,
      pixel:
        ({ drawing, passes }) =>
        (at) => {
          "use gpu";
          const step = (Around * drawing.unit) / Taps;
          let sum = d.vec4f(0);
          for (let i = -Taps; i <= Taps; i++) {
            sum = sum.add(passes.across(at.add(d.vec2f(0, d.f32(i) * step))));
          }
          return sum.div(2 * Taps + 1);
        },
    },
  },
  pixel:
    ({ sliders, drawing, read, passes, brightness }) =>
    (at) => {
      "use gpu";
      const place = at
        .div(drawing.unit * sliders.size)
        .mul(d.vec2f(1, 1.8))
        .add(sliders.seed * 13.7 + 40);
      // Pushed about by clouds of its own, it curls.
      const push = d.vec2f(clouds(place), clouds(place.add(d.vec2f(5.2, 1.3))));
      const cloud = clouds(place.add(push.mul(1.4)));
      const up = 1 - at.y / drawing.size.y;
      const low = 1 - std.smoothstep(0, 1, up / sliders.height);
      const body = std.smoothstep(0.32, 0.68, cloud);
      const density = low * std.mix(1, body * 1.3, sliders.clouds);
      const color = read(at);
      const light = std.saturate(passes.around(at).xyz);
      // Never darker than what is around it.
      const lit = std.max(
        0.25 + 0.7 * sliders.brightness,
        std.min(brightness(light) * 1.15, 1),
      );
      const fog = std.mix(light, d.vec3f(lit), 0.6);
      return std.mix(color, fog, std.saturate(density) * sliders.strength);
    },
});
