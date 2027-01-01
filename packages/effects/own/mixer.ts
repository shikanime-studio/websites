import { Color, d, PhotoEffect, Slider, std } from "fade";

const unit = { default: 0, min: -1, max: 1, step: 0.01 } as const;

/** Each range of colors, and where on the wheel it is. */
const Ranges = [
  { id: "red", name: "Red", at: 0 },
  { id: "orange", name: "Orange", at: 1 / 12 },
  { id: "yellow", name: "Yellow", at: 1 / 6 },
  { id: "green", name: "Green", at: 1 / 3 },
  { id: "aqua", name: "Aqua", at: 1 / 2 },
  { id: "blue", name: "Blue", at: 2 / 3 },
  { id: "purple", name: "Purple", at: 3 / 4 },
  { id: "magenta", name: "Magenta", at: 5 / 6 },
] as const;
type Property = "Hue" | "Saturation" | "Brightness";

/** What the sliders of a range do to its color. */
const trackOf = (property: Property, hue: number) => {
  // As far as the shader turns it.
  if (property === "Hue") return Slider.hues(hue - 1 / 12, hue + 1 / 12);
  return property === "Saturation" ? Slider.purity(hue) : Slider.shades(hue);
};

/** One slider for each range. */
const slidersOf = (property: Property, word: string) =>
  Object.fromEntries(
    Ranges.map(({ id, name, at }) => [
      `${id}${property}`,
      Slider.make({
        label: `${name} ${word}`,
        group: property,
        ...unit,
        track: trackOf(property, at),
      }),
    ]),
  );

/** And one curve through all of them. */
const curveOf = (property: Property) => ({
  label: `Hue vs ${property}`,
  group: property,
  axis: "hue" as const,
  points: Ranges.map(({ id, at }) => ({ slider: `${id}${property}`, at })),
});

const Wheel = Slider.hues(0, 1);

/** Changes colors by their hue. */
export default PhotoEffect.makeColor({
  id: "mixer",
  label: "Color mixer",
  icon: "swatch-book",
  apart: true,
  workspace: "color",
  sliders: {
    ...slidersOf("Hue", "hue"),
    ...slidersOf("Saturation", "saturation"),
    ...slidersOf("Brightness", "brightness"),
  },
  curves: {
    hue: {
      ...curveOf("Hue"),
      ground: [
        Slider.hues(-1 / 12, 11 / 12),
        Wheel,
        Slider.hues(1 / 12, 13 / 12),
      ],
    },
    saturation: {
      ...curveOf("Saturation"),
      ground: [Slider.tones(0.5, 0.5), Wheel],
    },
    brightness: {
      ...curveOf("Brightness"),
      ground: [Slider.tones(0, 0), Wheel, Slider.tones(1, 1)],
    },
  },
  color:
    ({ curves, brightness }) =>
    (color) => {
      "use gpu";
      const hue = Color.hue(color);
      // The hue of something almost gray is mostly noise.
      const top = std.max(color.x, color.y, color.z);
      const chroma = top - std.min(color.x, color.y, color.z);
      const share = std.smoothstep(0, 0.1, chroma);
      const turn = curves.hue(hue) * share;
      const stronger = curves.saturation(hue) * share;
      const lighter = curves.brightness(hue) * share;

      const tone = brightness(color);
      const turned = Color.turn(color, turn / 12);
      const even = turned.add(tone - brightness(turned));
      return std.mix(d.vec3f(tone), even, 1 + stronger).mul(1 + lighter * 0.5);
    },
});
