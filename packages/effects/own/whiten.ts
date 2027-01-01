import { d, PhotoEffect, Slider, std } from "fade";

/** How strong a color may be, next to its brightest channel, to be a white. */
const Pale = 0.3;
const Colored = 0.6;
/** How bright a place has to be to be all white, and to be none at all. */
const Dark = 0.12;
const Bright = 0.4;

/** How much a color is one that should be white, from 0 to 1. */
export const whiteness = (color: d.v3f): number => {
  "use gpu";
  const top = std.max(color.x, color.y, color.z);
  const bottom = std.min(color.x, color.y, color.z);
  // Teeth are yellow at most. What is as strongly red is a lip or a gum.
  const red = 2 * (color.x - color.y);
  const strength = std.max(top - bottom, red) / std.max(top, 0.001);
  const pale = 1 - std.smoothstep(Pale, Colored, strength);
  return pale * std.smoothstep(Dark, Bright, top);
};

/** How much of a color has to be red alone, for a flash to have made it. */
const SomeRed = 0.4;
const FlashRed = 0.6;

/** How much a color is the red that a flash gives a pupil, from 0 to 1. */
export const redness = (color: d.v3f): number => {
  "use gpu";
  const red = color.x - std.max(color.y, color.z);
  return std.smoothstep(SomeRed, FlashRed, red / std.max(color.x, 0.001));
};

const share = { default: 0, min: 0, max: 1, step: 0.01 } as const;

/**
 * Makes teeth and the whites of eyes whiter. What is strongly colored, such as an
 * iris, lips or gums, is not meant to be white, and neither is what is dark.
 */
export default PhotoEffect.makeColor({
  id: "whiten",
  label: "Whiten",
  icon: "sparkle",
  apart: true,
  workspace: "effects",
  hint: "Meant for a mask of people, with eyes or teeth.",
  sliders: {
    whiten: Slider.make({ label: "Whiten", ...share }),
    brighten: Slider.make({ label: "Brighten", ...share }),
    redEyes: Slider.make({ label: "Less red eyes", ...share }),
  },
  color:
    ({ sliders, brightness }) =>
    (color) => {
      "use gpu";
      // A pupil without its red is as dark as the other colors say.
      const pupil = std.min(color, d.vec3f((color.y + color.z) / 2));
      const plainEye = std.mix(color, pupil, redness(color) * sliders.redEyes);
      const white = whiteness(plainEye);
      const plain = std.mix(
        plainEye,
        d.vec3f(brightness(plainEye)),
        white * sliders.whiten * 0.85,
      );
      // Less, the brighter it is already, so that teeth keep their shape.
      const room = std.saturate(1 - brightness(plain));
      return plain.mul(1 + white * sliders.brighten * room * 0.9);
    },
});
