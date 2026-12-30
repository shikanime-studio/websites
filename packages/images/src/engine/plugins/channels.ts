import type { Rgb } from "../color-math";
import type { Track } from "../tracks";
import { String } from "effect";
import { d, std } from "typegpu";
import { defineColorPlugin, paramTable } from "../plugin";

const Channels = ["red", "green", "blue"] as const;

/** From gray without a channel to gray with all of it. */
const trackOf = (channel: number): Track =>
  [0, 0.5, 1].map((value): Rgb => {
    const of = (i: number) => (i === channel ? value : 0.5);
    return [of(0), of(1), of(2)];
  });

const params = paramTable(
  Channels.flatMap((to, i) =>
    Channels.map((from) => {
      const group = String.capitalize(to);
      return [
        `${to}From${String.capitalize(from)}`,
        {
          ...{ label: `${group} from ${from}`, group },
          ...{ default: Number(from === to), min: -2, max: 2, step: 0.01 },
          track: () => trackOf(i),
        },
      ] as const;
    }),
  ),
);

/** Makes each channel of a mix of all three, also to swap them. */
export const channels = defineColorPlugin({
  id: "channels",
  label: "RGB mixer",
  icon: "shuffle",
  apart: true,
  stage: "tone",
  hint: "How much of each channel goes into red, green and blue. Shares that add up to 1 keep grays gray.",
  workspace: "color",
  params,
  apply: (color, p) => {
    "use gpu";
    return d.vec3f(
      std.dot(color, d.vec3f(p.redFromRed, p.redFromGreen, p.redFromBlue)),
      std.dot(
        color,
        d.vec3f(p.greenFromRed, p.greenFromGreen, p.greenFromBlue),
      ),
      std.dot(color, d.vec3f(p.blueFromRed, p.blueFromGreen, p.blueFromBlue)),
    );
  },
});
