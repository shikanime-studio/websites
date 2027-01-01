import { d, PhotoEffect, Slider, std } from "fade";

const unit = { default: 0, min: -1, max: 1, step: 0.01 } as const;

/** The points of a curve over how bright a color is. */
const Tones = ["Blacks", "Shadows", "Midtones", "Highlights", "Whites"];
/** And over how strong it is, from gray to pure. */
const Strengths = ["Grays", "Muted", "Medium", "Strong", "Pure"];

const Gray = [0.5, 0.5, 0.5] as const;
const Black = [0, 0, 0] as const;
const White = [1, 1, 1] as const;
/** One color for all hues, that of the line under these plots. */
const Vivid = [1, 0.3, 0] as const;

/** That color, as strong as this. */
const vividBy = (share: number) => {
  const by = (at: 0 | 1 | 2) =>
    Gray[at] + (Vivid[at] - Gray[at]) * Math.min(1, share);
  return [by(0), by(1), by(2)] as const;
};

interface Line {
  readonly id: string;
  readonly group: string;
  readonly knots: readonly string[];
  readonly changes: "saturation" | "brightness";
}
const byLight: Line = {
  id: "byLight",
  group: "Lum vs Sat",
  knots: Tones,
  changes: "saturation",
};
const byStrength: Line = {
  id: "byStrength",
  group: "Sat vs Sat",
  knots: Strengths,
  changes: "saturation",
};
const light: Line = {
  id: "light",
  group: "Sat vs Lum",
  knots: Strengths,
  changes: "brightness",
};

const slidersOf = ({ id, group, knots, changes }: Line) =>
  Object.fromEntries(
    knots.map((knot) => [
      `${id}${knot}`,
      Slider.make({
        label: `${knot} ${changes}`,
        group,
        ...unit,
        track: changes === "saturation" ? Slider.vivid() : Slider.tones(0, 1),
      }),
    ]),
  );

const curveOf = ({ id, group, knots }: Line) => ({
  label: group,
  group,
  points: knots.map((knot, at) => ({ slider: `${id}${knot}`, at: at / 4 })),
});

/** Curves for how strong colors are, by how bright or how strong they were. */
export default PhotoEffect.makeColor({
  id: "saturation",
  label: "Saturation curves",
  icon: "chart-spline",
  apart: true,
  workspace: "color",
  sliders: {
    ...slidersOf(byLight),
    ...slidersOf(byStrength),
    ...slidersOf(light),
  },
  curves: {
    byLight: {
      ...curveOf(byLight),
      axis: "tone",
      ground: [Slider.tones(0, 1), [Black, Vivid, White]],
    },
    byStrength: {
      ...curveOf(byStrength),
      axis: "saturation",
      // As far as the shader takes it: from none of it to twice as much.
      ground: [0, 1 / 2, 1, 3 / 2, 2].map((most) =>
        [0, 1 / 3, 2 / 3, 1].map((share) => vividBy(share * most)),
      ),
    },
    light: {
      ...curveOf(light),
      axis: "saturation",
      ground: [Slider.tones(0, 0), [Gray, Vivid], Slider.tones(1, 1)],
    },
  },
  color:
    ({ curves, brightness }) =>
    (color) => {
      "use gpu";
      const tone = brightness(color);
      const top = std.max(color.x, color.y, color.z);
      const chroma = top - std.min(color.x, color.y, color.z);
      const strength =
        (1 + curves.byLight(tone)) * (1 + curves.byStrength(chroma));
      return std
        .mix(d.vec3f(tone), color, strength)
        .mul(1 + curves.light(chroma) * 0.5);
    },
});
