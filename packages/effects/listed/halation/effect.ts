import { d, PhotoEffect, Slider, std } from "fade";

/**
 * The red glow around lights on film: light that went through it, and came back
 * from behind. What is bright is taken out first, then spread to the sides, and
 * then up and down.
 */
export default PhotoEffect.make({
  id: "halation",
  label: "Halation",
  icon: "sun-dim",
  stage: "effect",
  sliders: {
    strength: Slider.make({
      label: "Strength",
      default: 0,
      min: 0,
      max: 1,
      step: 0.01,
    }),
    size: Slider.make({
      label: "Size",
      default: 12,
      min: 2,
      max: 30,
      step: 1,
    }),
    from: Slider.make({
      label: "From brightness",
      default: 0.75,
      min: 0.3,
      max: 1,
      step: 0.01,
    }),
  },
  reach: 0,
  passes: {
    lights: {
      reach: 0,
      pixel:
        ({ sliders, read, brightness }) =>
        (at) => {
          "use gpu";
          const color = read(at);
          const light = std.smoothstep(
            sliders.from - 0.15,
            sliders.from + 0.15,
            brightness(color),
          );
          return d.vec4f(color.mul(light), light);
        },
    },
    across: {
      reach: "size",
      pixel:
        ({ sliders, drawing, passes }) =>
        (at) => {
          "use gpu";
          const far = d.i32(std.ceil(sliders.size * drawing.unit));
          let sum = d.vec4f(0);
          let weights = d.f32(0);
          for (let i = -far; i <= far; i++) {
            const near = d.f32(i) / (d.f32(far) * 0.45);
            const weight = std.exp(-0.5 * near * near);
            sum = sum.add(passes.lights(at.add(d.vec2f(i, 0))).mul(weight));
            weights += weight;
          }
          return sum.div(weights);
        },
    },
    glow: {
      reach: "size",
      pixel:
        ({ sliders, drawing, passes }) =>
        (at) => {
          "use gpu";
          const far = d.i32(std.ceil(sliders.size * drawing.unit));
          let sum = d.vec4f(0);
          let weights = d.f32(0);
          for (let i = -far; i <= far; i++) {
            const near = d.f32(i) / (d.f32(far) * 0.45);
            const weight = std.exp(-0.5 * near * near);
            sum = sum.add(passes.across(at.add(d.vec2f(0, i))).mul(weight));
            weights += weight;
          }
          return sum.div(weights);
        },
    },
  },
  pixel:
    ({ sliders, read, passes, brightness }) =>
    (at) => {
      "use gpu";
      const color = read(at);
      const light = brightness(passes.glow(at).xyz) * sliders.strength;
      const red = d.vec3f(1, 0.3, 0.08).mul(light * 1.6);
      return color.add(red.mul(std.saturate(d.vec3f(1).sub(color))));
    },
});
