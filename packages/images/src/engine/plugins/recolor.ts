import { d, std } from "typegpu";
import { luma, withLuma } from "../color-math";
import { defineColorPlugin } from "../plugin";
import { hueTrack, purityTrack, toneTrack } from "../tracks";
import { painted } from "./makeup";

/**
 * Gives hair, clothes or eyes another color. It can be much lighter or darker
 * than the old one, as makeup can't: black hair has to be bleached before blue
 * shows on it. Folds and strands stay, as what was lighter stays lighter.
 */

/** How many times brighter what is almost black gets, at most. */
const Bleach = 12;
/** How much darker anything gets, at most. */
const Darkest = 0.85;

/** How bright a place is afterwards. White stays white when it gets lighter. */
export const bleached = (bright: number, lightness: number): number => {
  "use gpu";
  const lift = std.max(lightness, 0);
  const more = Bleach * lift * lift;
  const lighter = (bright * (1 + more)) / (1 + more * bright);
  return lighter * (1 - Darkest * std.max(-lightness, 0));
};

export const recolor = defineColorPlugin({
  id: "recolor",
  label: "Recolor",
  icon: "paint-bucket",
  workspace: "effects",
  hint: "Meant for a mask of people, with hair, clothes or irises.",
  controls: [
    { kind: "wheel", label: "New color", hue: "hue", amount: "richness" },
  ],
  params: {
    amount: { label: "Recolor", default: 0, min: 0, max: 1, step: 0.01 },
    hue: {
      ...{ label: "New hue", default: 0.6, min: 0, max: 1, step: 0.01 },
      track: () => hueTrack(0, 1),
    },
    richness: {
      ...{ label: "New richness", default: 0.6, min: 0, max: 1, step: 0.01 },
      track: ({ hue = 0 }) => purityTrack(hue),
    },
    lightness: {
      ...{ label: "Bleach or darken", default: 0, min: -1, max: 1, step: 0.01 },
      track: () => toneTrack(0, 1),
    },
  },
  apply: (color, params) => {
    "use gpu";
    const under = std.max(color, d.vec3f(0));
    const lit = withLuma(under, bleached(luma(under), params.lightness));
    const old = std.select(lit, color, params.lightness === 0);
    return std.mix(
      old,
      painted(lit, params.hue, params.richness, 0),
      params.amount,
    );
  },
});
