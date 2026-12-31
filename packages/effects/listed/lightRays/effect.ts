import { d, PhotoEffect, Slider, std } from "fade";

/** Places looked at on the way to the light, each time. */
const Taps = 8;

/**
 * Rays from a light, broken by who stands in them. What is bright is drawn out
 * away from the light three times, each time between the places of the last, so
 * that 24 looks do the work of 512.
 */
export default PhotoEffect.make({
  id: "lightRays",
  label: "Light rays",
  icon: "sun",
  stage: "effect",
  sliders: {
    strength: Slider.make({
      label: "Strength",
      default: 0,
      min: 0,
      max: 1,
      step: 0.01,
    }),
    across: Slider.make({
      label: "Light across",
      default: 0.5,
      min: -0.5,
      max: 1.5,
      step: 0.01,
    }),
    down: Slider.make({
      label: "Light down",
      default: 0.1,
      min: -0.5,
      max: 1.5,
      step: 0.01,
    }),
    length: Slider.make({
      label: "Length",
      default: 0.6,
      min: 0.1,
      max: 0.95,
      step: 0.01,
    }),
    from: Slider.make({
      label: "From brightness",
      default: 0.7,
      min: 0.2,
      max: 1,
      step: 0.01,
    }),
    warmth: Slider.make({
      label: "Warmth",
      default: 0.3,
      min: -1,
      max: 1,
      step: 0.01,
    }),
  },
  passes: {
    lights: {
      reach: 0,
      pixel:
        ({ sliders, read, brightness }) =>
        (at) => {
          "use gpu";
          const color = std.saturate(read(at));
          const light = std.smoothstep(
            sliders.from - 0.12,
            sliders.from + 0.12,
            brightness(color),
          );
          return d.vec4f(color.mul(light), light);
        },
    },
    wide: {
      pixel:
        ({ sliders, drawing, passes }) =>
        (at) => {
          "use gpu";
          const light = drawing.size.mul(d.vec2f(sliders.across, sliders.down));
          const step = light.sub(at).mul(sliders.length / Taps);
          let sum = d.vec4f(0);
          for (let i = 0; i < Taps; i++) {
            const fade = 1 - d.f32(i) / Taps;
            sum = sum.add(passes.lights(at.add(step.mul(d.f32(i)))).mul(fade));
          }
          return sum.div(Taps * 0.5);
        },
    },
    finer: {
      pixel:
        ({ sliders, drawing, passes }) =>
        (at) => {
          "use gpu";
          const light = drawing.size.mul(d.vec2f(sliders.across, sliders.down));
          const step = light.sub(at).mul(sliders.length / (Taps * Taps));
          let sum = d.vec4f(0);
          for (let i = 0; i < Taps; i++) {
            sum = sum.add(passes.wide(at.add(step.mul(d.f32(i)))));
          }
          return sum.div(Taps);
        },
    },
    rays: {
      pixel:
        ({ sliders, drawing, passes }) =>
        (at) => {
          "use gpu";
          const light = drawing.size.mul(d.vec2f(sliders.across, sliders.down));
          const step = light.sub(at).mul(sliders.length / (Taps * Taps * Taps));
          let sum = d.vec4f(0);
          for (let i = 0; i < Taps; i++) {
            sum = sum.add(passes.finer(at.add(step.mul(d.f32(i)))));
          }
          return sum.div(Taps);
        },
    },
  },
  pixel:
    ({ sliders, read, passes }) =>
    (at) => {
      "use gpu";
      const color = read(at);
      const tint = d.vec3f(
        1 + 0.25 * sliders.warmth,
        1,
        1 - 0.45 * sliders.warmth,
      );
      const rays = passes
        .rays(at)
        .xyz.mul(tint)
        .mul(sliders.strength * 1.3);
      return color.add(rays.mul(std.saturate(d.vec3f(1).sub(color))));
    },
});
