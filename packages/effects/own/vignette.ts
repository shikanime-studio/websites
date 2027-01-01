import type { d } from "fade";
import { PhotoEffect, Slider, std } from "fade";

/** How far a place in the crop is from its middle: 1 in the corners. */
const awayFromMiddle = (place: d.v2f): number => {
  "use gpu";
  return std.length(place.sub(0.5)) * Math.SQRT2;
};

/** Darker or lighter towards the corners of the frame, wherever it is cropped. */
export default PhotoEffect.makeColor({
  id: "vignette",
  label: "Vignette",
  icon: "focus",
  sliders: {
    amount: Slider.make({
      label: "Vignette",
      default: 0,
      min: -1,
      max: 1,
      step: 0.01,
      track: Slider.tones(0, 1),
    }),
    size: Slider.make({
      label: "Vignette size",
      default: 0.7,
      min: 0,
      max: 1,
      step: 0.01,
    }),
    softness: Slider.make({
      label: "Vignette softness",
      default: 0.5,
      min: 0,
      max: 1,
      step: 0.01,
    }),
  },
  color:
    ({ sliders }) =>
    (color, place) => {
      "use gpu";
      const half = std.max(sliders.softness, 0.01) / 2;
      const covered = std.smoothstep(
        sliders.size - half,
        sliders.size + half,
        awayFromMiddle(place),
      );
      const amount = sliders.amount * covered;
      // Down to black on one side, and as far towards white on the other.
      const darker = color.mul(1 + std.min(amount, 0));
      const lighter = std.max(amount, 0) * 0.8;
      return darker.add(lighter).sub(darker.mul(lighter));
    },
});
