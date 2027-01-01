import { d, PhotoEffect, Slider, std } from "fade";

/** Pixels on each side: twice the largest radius. */
const Reach = 5;
/** What the sliders come to at their most. */
const Strongest = 2;
const WidestMask = 0.1;

/** How much a pixel this far away counts, within a radius. */
const weightAt = (away: number, radius: number): number => {
  "use gpu";
  const wide = std.max(0.1, radius);
  return std.exp(-(away * away) / (2 * wide * wide));
};

/**
 * An unsharp mask on brightness, so that it adds no color to edges. It blurs to
 * the sides, and then up and down: both at once take as many more reads as it
 * looks far.
 */
export default PhotoEffect.make({
  id: "sharpen",
  label: "Sharpening",
  icon: "triangle",
  stage: "detail",
  hint: "Judge this at 100%. A photo that is scaled down hides fine detail.",
  sliders: {
    amount: Slider.make({
      label: "Sharpening",
      default: 0,
      min: 0,
      max: 1,
      step: 0.01,
    }),
    radius: Slider.make({
      label: "Radius",
      default: 1,
      min: 0.5,
      max: 2.5,
      step: 0.1,
    }),
    masking: Slider.make({
      label: "Edges only",
      default: 0,
      min: 0,
      max: 1,
      step: 0.01,
    }),
  },
  reach: { pixels: Reach },
  passes: {
    blurred: {
      reach: { pixels: Reach },
      pixel:
        ({ sliders, drawing, read, brightness }) =>
        (at) => {
          "use gpu";
          const radius = sliders.radius * drawing.scale;
          let sum = d.f32(0);
          let weights = d.f32(0);
          for (let away = -Reach; away <= Reach; away++) {
            const weight = weightAt(d.f32(away), radius);
            const there = at.add(d.vec2f(d.f32(away), 0));
            sum += brightness(read(there)) * weight;
            weights += weight;
          }
          return d.vec4f(sum / weights, 0, 0, 1);
        },
    },
  },
  pixel:
    ({ sliders, drawing, read, passes, brightness }) =>
    (at) => {
      "use gpu";
      const radius = sliders.radius * drawing.scale;
      let sum = d.f32(0);
      let weights = d.f32(0);
      for (let away = -Reach; away <= Reach; away++) {
        const weight = weightAt(d.f32(away), radius);
        const there = at.add(d.vec2f(0, d.f32(away)));
        sum += passes.blurred(there).x * weight;
        weights += weight;
      }
      const color = read(at);
      const detail = brightness(color) - sum / weights;
      // Noise in a smooth sky differs little, an edge a lot.
      const counts = std.smoothstep(
        0,
        std.max(sliders.masking * WidestMask, 0.00001),
        std.abs(detail),
      );
      return color.add(detail * sliders.amount * Strongest * counts);
    },
});
