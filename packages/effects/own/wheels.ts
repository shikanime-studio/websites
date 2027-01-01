import { Color, d, PhotoEffect, Slider, std } from "fade";

const share = { default: 0, max: 1, step: 0.01 } as const;

const hueOf = (group: string) =>
  Slider.make({
    label: `${group} hue`,
    group,
    min: 0,
    ...share,
    track: Slider.hues(0, 1),
  });
const amountOf = (group: string, hue: string) =>
  Slider.make({
    label: `${group} amount`,
    group,
    min: 0,
    ...share,
    track: { hueOf: hue },
  });
const levelOf = (group: string) =>
  Slider.make({
    label: `${group} brightness`,
    group,
    min: -1,
    ...share,
    track: Slider.tones(0, 1),
  });

/** How far a wheel moves each channel: a hue one way, a level all alike. */
const pull = (hue: number, amount: number, level: number): d.v3f => {
  "use gpu";
  return Color.tint(hue)
    .mul(amount * 0.8)
    .add(level);
};

/**
 * Primary correction in overlapping ranges, as colorists do it, with the names
 * of Resolve and film labs. Lift moves black and leaves white, gain moves white
 * and leaves black, gamma bends what is between and leaves both, and offset moves
 * everything alike.
 */
export default PhotoEffect.makeColor({
  id: "wheels",
  label: "Color wheels",
  icon: "loader-pinwheel",
  apart: true,
  stage: "tone",
  hint: "Lift moves the blacks, gain the whites, gamma what is between them, and offset everything.",
  workspace: "color",
  controls: [
    {
      kind: "wheel",
      label: "Lift",
      group: "Lift",
      hue: "liftHue",
      amount: "liftAmount",
      level: "liftLevel",
    },
    {
      kind: "wheel",
      label: "Gamma",
      group: "Gamma",
      hue: "gammaHue",
      amount: "gammaAmount",
      level: "gammaLevel",
    },
    {
      kind: "wheel",
      label: "Gain",
      group: "Gain",
      hue: "gainHue",
      amount: "gainAmount",
      level: "gainLevel",
    },
    {
      kind: "wheel",
      label: "Offset",
      group: "Offset",
      hue: "offsetHue",
      amount: "offsetAmount",
      level: "offsetLevel",
    },
  ],
  sliders: {
    liftHue: hueOf("Lift"),
    liftAmount: amountOf("Lift", "liftHue"),
    liftLevel: levelOf("Lift"),
    gammaHue: hueOf("Gamma"),
    gammaAmount: amountOf("Gamma", "gammaHue"),
    gammaLevel: levelOf("Gamma"),
    gainHue: hueOf("Gain"),
    gainAmount: amountOf("Gain", "gainHue"),
    gainLevel: levelOf("Gain"),
    offsetHue: hueOf("Offset"),
    offsetAmount: amountOf("Offset", "offsetHue"),
    offsetLevel: levelOf("Offset"),
  },
  color:
    ({ sliders: by }) =>
    (color) => {
      "use gpu";
      const offset = pull(by.offsetHue, by.offsetAmount, by.offsetLevel);
      const lift = pull(by.liftHue, by.liftAmount, by.liftLevel).mul(0.25);
      const gain = std.exp2(pull(by.gainHue, by.gainAmount, by.gainLevel));
      const gamma = std.exp2(
        pull(by.gammaHue, by.gammaAmount, by.gammaLevel).mul(-1),
      );
      const moved = color.add(offset.mul(0.25));
      const graded = moved.add(d.vec3f(1).sub(moved).mul(lift)).mul(gain);
      // A power is not exact, so what has none is left as it is.
      const bent = std.sign(graded).mul(std.pow(std.abs(graded), gamma));
      return std.select(bent, graded, std.eq(gamma, d.vec3f(1)));
    },
});
