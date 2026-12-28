import { String } from "effect";
import { d, std } from "typegpu";
import { defineColorPlugin, paramTable } from "../plugin";

const Channels = ["red", "green", "blue"] as const;

const params = paramTable(
  Channels.flatMap((to) =>
    Channels.map((from) => {
      const group = String.capitalize(to);
      return [
        `${to}From${String.capitalize(from)}`,
        {
          ...{ label: `${group} from ${from}`, group },
          ...{ default: Number(from === to), min: -2, max: 2, step: 0.01 },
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
