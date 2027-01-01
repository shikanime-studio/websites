import { Color, d, PhotoEffect, Slider, std } from "fade";

const unit = { default: 0, min: -1, max: 1, step: 0.01 } as const;

const Gray = [0.5, 0.5, 0.5] as const;
/** Daylight at its bluest and at its most golden, and what tint is between. */
const Cold = [0.16, 0.42, 0.9] as const;
const Warm = [1, 0.72, 0.1] as const;
const Green = [0.2, 0.7, 0.25] as const;
const Magenta = [0.85, 0.25, 0.75] as const;

/** White balance and how strong colors are. */
export default PhotoEffect.makeColor({
  id: "color",
  label: "Color",
  icon: "droplet",
  apart: true,
  workspace: "color",
  sliders: {
    temperature: Slider.make({
      label: "Temperature",
      ...unit,
      track: [Cold, Gray, Warm],
    }),
    tint: Slider.make({
      label: "Tint",
      ...unit,
      track: [Green, Gray, Magenta],
    }),
    vibrance: Slider.make({
      label: "Vibrance",
      ...unit,
      track: Slider.vivid(0.6),
    }),
    saturation: Slider.make({
      label: "Saturation",
      ...unit,
      track: Slider.vivid(),
    }),
    hue: Slider.make({
      label: "Hue",
      default: 0,
      min: -0.5,
      max: 0.5,
      step: 0.01,
      // Where it takes a red.
      track: Slider.hues(-0.5, 0.5),
    }),
  },
  color:
    ({ sliders, brightness }) =>
    (before) => {
      "use gpu";
      // Temperature trades blue for red, tint trades green for magenta.
      const warmth = sliders.temperature * 0.2;
      const magenta = sliders.tint * 0.2;
      const balanced = before.mul(d.vec3f(1 + warmth, 1 - magenta, 1 - warmth));

      const turned = Color.turn(balanced, sliders.hue);

      // Vibrance acts most on the least saturated colors.
      const top = std.max(turned.x, turned.y, turned.z);
      const bottom = std.min(turned.x, turned.y, turned.z);
      const muted = 1 - std.saturate(top - bottom);
      const strength =
        (1 + sliders.saturation) * (1 + sliders.vibrance * muted);
      return std.mix(d.vec3f(brightness(turned)), turned, strength);
    },
});
