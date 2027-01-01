import { d, PhotoEffect, Slider, std } from "fade";

/** How many pixels away it looks at the most. */
const Reach = 4;
/** What the sliders come to at their most, as a difference between pixels. */
const MostBright = 0.15;
const MostTint = 0.3;
/** How far away pixels count, in a photo that isn't scaled down. */
const Spread = 2;
/** After this many times as far, a pixel counts for next to nothing. */
const Counts = 3;
/** Color never bleeds over an edge in brightness. */
const EdgeWidth = 0.02;
/** With no strength only pixels that are the same count. */
const Least = 0.0000001;

const widthOf = (strength: number): number => {
  "use gpu";
  return 2 * strength * strength + Least;
};

/** Averages a pixel with those around it that look like it, so edges stay. */
export default PhotoEffect.make({
  id: "noise",
  label: "Noise reduction",
  icon: "waves",
  stage: "detail",
  hint: "Judge this at 100%. A photo that is scaled down hides fine detail.",
  sliders: {
    brightness: Slider.make({
      label: "Brightness noise",
      default: 0,
      min: 0,
      max: 1,
      step: 0.01,
    }),
    color: Slider.make({
      label: "Color noise",
      default: 0,
      min: 0,
      max: 1,
      step: 0.01,
    }),
  },
  reach: { pixels: Reach },
  pixel:
    ({ sliders, drawing, read, brightness }) =>
    (at) => {
      "use gpu";
      const color = read(at);
      const bright = brightness(color);
      const tint = color.sub(bright);
      const byBright = widthOf(sliders.brightness * MostBright);
      const byTint = widthOf(sliders.color * MostTint);
      const spread = std.max(0.1, Spread * drawing.scale);
      const byPlace = 2 * spread * spread;
      // A photo that is scaled down needs far fewer reads this way.
      const far = d.i32(std.min(Reach, std.ceil(Counts * spread)));
      let brightSum = d.vec2f(0);
      let tintSum = d.vec4f(0);
      for (let down = -far; down <= far; down++) {
        for (let across = -far; across <= far; across++) {
          const away = d.vec2f(d.f32(across), d.f32(down));
          const near = std.exp(-std.dot(away, away) / byPlace);
          const other = read(at.add(away));
          const otherBright = brightness(other);
          const otherTint = other.sub(otherBright);
          const apart = otherBright - bright;
          const weight = near * std.exp((-apart * apart) / byBright);
          brightSum = brightSum.add(d.vec2f(otherBright * weight, weight));
          const change = otherTint.sub(tint);
          const alike =
            std.exp(-std.dot(change, change) / byTint) *
            std.exp((-apart * apart) / EdgeWidth);
          const tintWeight = near * alike;
          tintSum = tintSum.add(d.vec4f(otherTint.mul(tintWeight), tintWeight));
        }
      }
      return tintSum.xyz.div(tintSum.w).add(brightSum.x / brightSum.y);
    },
});
