import type { d } from "typegpu";
import { std } from "typegpu";
import { defineColorPlugin } from "../plugin";
import { toneTrack } from "../tracks";

/** How far a place in the frame is from its middle: 1 in the corners. */
const awayFromMiddle = (inFrame: d.v2f): number => {
  "use gpu";
  return std.length(inFrame.sub(0.5)) * Math.SQRT2;
};

/** Darker or lighter towards the corners of the frame, wherever it is cropped. */
export const vignette = defineColorPlugin({
  id: "vignette",
  label: "Vignette",
  icon: "focus",
  params: {
    amount: {
      ...{ label: "Vignette", default: 0, min: -1, max: 1, step: 0.01 },
      track: () => toneTrack(0, 1),
    },
    size: { label: "Vignette size", default: 0.7, min: 0, max: 1, step: 0.01 },
    softness: {
      label: "Vignette softness",
      ...{ default: 0.5, min: 0, max: 1, step: 0.01 },
    },
  },
  apply: (color, params, at) => {
    "use gpu";
    const half = std.max(params.softness, 0.01) / 2;
    const covered = std.smoothstep(
      params.size - half,
      params.size + half,
      awayFromMiddle(at.inFrame),
    );
    const amount = params.amount * covered;
    // Down to black on one side, and as far towards white on the other.
    const darker = color.mul(1 + std.min(amount, 0));
    return darker
      .add(std.max(amount, 0) * 0.8)
      .sub(darker.mul(std.max(amount, 0) * 0.8));
  },
});
