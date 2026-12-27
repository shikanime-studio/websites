import type { ParamSpec } from "../plugin";
import { d, std } from "typegpu";
import { defineColorPlugin } from "../plugin";

const Channels = ["red", "green", "blue"] as const;
type Channel = (typeof Channels)[number];

const titleOf = (name: string) => name[0]!.toUpperCase() + name.slice(1);

const params = Object.fromEntries(
  Channels.flatMap((to) =>
    Channels.map((from) => [
      `${to}From${titleOf(from)}`,
      {
        ...{ label: `${titleOf(to)} from ${from}`, group: titleOf(to) },
        ...{ default: Number(from === to), min: -2, max: 2, step: 0.01 },
      },
    ]),
  ),
) as Record<`${Channel}From${Capitalize<Channel>}`, ParamSpec>;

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
