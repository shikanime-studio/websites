import { Color, d, PhotoEffect, Slider, std } from "fade";

const unit = { min: 0, max: 1, step: 0.01 } as const;

/** How many times brighter what is almost black gets, at most. */
const Bleach = 12;
/** How much darker anything gets, at most. */
const Darkest = 0.85;

/** How bright a place is afterwards. White stays white when it gets lighter. */
const bleached = (bright: number, lightness: number): number => {
  "use gpu";
  const lift = std.max(lightness, 0);
  const more = Bleach * lift * lift;
  const lighter = (bright * (1 + more)) / (1 + more * bright);
  return lighter * (1 - Darkest * std.max(-lightness, 0));
};

/**
 * Gives hair, clothes or eyes another color. It can be much lighter or darker
 * than the old one, as makeup can't: black hair has to be bleached before blue
 * shows on it. Folds and strands stay, as what was lighter stays lighter.
 */
export default PhotoEffect.makeColor({
  id: "recolor",
  label: "Recolor",
  icon: "paint-bucket",
  workspace: "effects",
  hint: "Meant for a mask of people, with hair, clothes or irises.",
  controls: [
    { kind: "wheel", label: "New color", hue: "hue", amount: "richness" },
  ],
  sliders: {
    amount: Slider.make({ label: "Recolor", default: 0, ...unit }),
    hue: Slider.make({
      label: "New hue",
      default: 0.6,
      ...unit,
      track: Slider.hues(0, 1),
    }),
    richness: Slider.make({
      label: "New richness",
      default: 0.6,
      ...unit,
      track: { hueOf: "hue" },
    }),
    lightness: Slider.make({
      label: "Bleach or darken",
      default: 0,
      ...unit,
      min: -1,
      track: Slider.tones(0, 1),
    }),
  },
  color:
    ({ sliders, brightness }) =>
    (color) => {
      "use gpu";
      const under = std.max(color, d.vec3f(0));
      const bright = bleached(brightness(under), sliders.lightness);
      const lit = Color.withBrightness(under, bright);
      const old = std.select(lit, color, sliders.lightness === 0);
      const hue = Color.ofHue(sliders.hue);
      const pigment = std.mix(d.vec3f(1), hue, sliders.richness);
      const painted = Color.withBrightness(pigment, brightness(lit));
      return std.mix(old, painted, sliders.amount);
    },
});
