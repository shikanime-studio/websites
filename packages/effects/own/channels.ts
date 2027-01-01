import { d, PhotoEffect, Slider, std } from "fade";

/** From gray without a channel to gray with all of it. */
const Red = [
  [0, 0.5, 0.5],
  [0.5, 0.5, 0.5],
  [1, 0.5, 0.5],
] as const;
const Green = [
  [0.5, 0, 0.5],
  [0.5, 0.5, 0.5],
  [0.5, 1, 0.5],
] as const;
const Blue = [
  [0.5, 0.5, 0],
  [0.5, 0.5, 0.5],
  [0.5, 0.5, 1],
] as const;

const shareOf = (
  group: string,
  from: string,
  track: Slider.Track,
  initial: number,
) =>
  Slider.make({
    label: `${group} from ${from}`,
    group,
    default: initial,
    min: -2,
    max: 2,
    step: 0.01,
    track,
  });

/** Makes each channel of a mix of all three, also to swap them. */
export default PhotoEffect.makeColor({
  id: "channels",
  label: "RGB mixer",
  icon: "shuffle",
  apart: true,
  stage: "tone",
  hint: "How much of each channel goes into red, green and blue. Shares that add up to 1 keep grays gray.",
  workspace: "color",
  sliders: {
    redFromRed: shareOf("Red", "red", Red, 1),
    redFromGreen: shareOf("Red", "green", Red, 0),
    redFromBlue: shareOf("Red", "blue", Red, 0),
    greenFromRed: shareOf("Green", "red", Green, 0),
    greenFromGreen: shareOf("Green", "green", Green, 1),
    greenFromBlue: shareOf("Green", "blue", Green, 0),
    blueFromRed: shareOf("Blue", "red", Blue, 0),
    blueFromGreen: shareOf("Blue", "green", Blue, 0),
    blueFromBlue: shareOf("Blue", "blue", Blue, 1),
  },
  color:
    ({ sliders }) =>
    (color) => {
      "use gpu";
      return d.vec3f(
        std.dot(
          color,
          d.vec3f(
            sliders.redFromRed,
            sliders.redFromGreen,
            sliders.redFromBlue,
          ),
        ),
        std.dot(
          color,
          d.vec3f(
            sliders.greenFromRed,
            sliders.greenFromGreen,
            sliders.greenFromBlue,
          ),
        ),
        std.dot(
          color,
          d.vec3f(
            sliders.blueFromRed,
            sliders.blueFromGreen,
            sliders.blueFromBlue,
          ),
        ),
      );
    },
});
