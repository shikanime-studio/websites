import { String } from "effect";
import { d, std } from "typegpu";
import { tintOf } from "../color-math";
import { defineColorPlugin, paramTable } from "../plugin";
import { hueTrack, purityTrack, toneTrack } from "../tracks";

/** What each wheel moves, from what Resolve and film labs call it. */
export const Wheels = ["lift", "gamma", "gain", "offset"] as const;

type Values = Readonly<Record<string, number>>;

const params = paramTable(
  Wheels.flatMap((wheel) => {
    const group = String.capitalize(wheel);
    const share = { group, default: 0, max: 1, step: 0.01 };
    return [
      [
        `${wheel}Hue`,
        {
          ...{ label: `${group} hue`, min: 0, ...share },
          track: () => hueTrack(0, 1),
        },
      ],
      [
        `${wheel}Amount`,
        {
          ...{ label: `${group} amount`, min: 0, ...share },
          track: (values: Values) => purityTrack(values[`${wheel}Hue`] ?? 0),
        },
      ],
      [
        `${wheel}Level`,
        {
          ...{ label: `${group} brightness`, min: -1, ...share },
          track: () => toneTrack(0, 1),
        },
      ],
    ] as const;
  }),
);

/** How far a wheel moves each channel: a hue one way, a level all alike. */
const pull = (hue: number, amount: number, level: number): d.v3f => {
  "use gpu";
  return tintOf(hue)
    .mul(amount * 0.8)
    .add(level);
};

/**
 * Primary correction in overlapping ranges, as colorists do it. Lift moves
 * black and leaves white, gain moves white and leaves black, gamma bends what is
 * between and leaves both, and offset moves everything alike.
 */
export const wheels = defineColorPlugin({
  id: "wheels",
  label: "Color wheels",
  icon: "loader-pinwheel",
  apart: true,
  stage: "tone",
  hint: "Lift moves the blacks, gain the whites, gamma what is between them, and offset everything.",
  workspace: "color",
  controls: Wheels.map((wheel) => ({
    ...{
      kind: "wheel",
      label: String.capitalize(wheel),
      group: String.capitalize(wheel),
    },
    ...{ hue: `${wheel}Hue`, amount: `${wheel}Amount` },
    level: `${wheel}Level`,
  })),
  params,
  apply: (color, p) => {
    "use gpu";
    const offset = pull(p.offsetHue, p.offsetAmount, p.offsetLevel).mul(0.25);
    const lift = pull(p.liftHue, p.liftAmount, p.liftLevel).mul(0.25);
    const gain = std.exp2(pull(p.gainHue, p.gainAmount, p.gainLevel));
    const gamma = std.exp2(
      pull(p.gammaHue, p.gammaAmount, p.gammaLevel).mul(-1),
    );
    const moved = color.add(offset);
    const graded = moved.add(d.vec3f(1).sub(moved).mul(lift)).mul(gain);
    // A power is not exact, so what has none is left as it is.
    const bent = std.sign(graded).mul(std.pow(std.abs(graded), gamma));
    return std.select(bent, graded, std.eq(gamma, d.vec3f(1)));
  },
});
