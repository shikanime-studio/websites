import { d, PhotoEffect, Slider, std } from "fade";

/** Of the size, how far the bright rim around a light reaches. */
const Rim = 0.2;
/** Places looked at on each side, however large the photo is. */
const Taps = 24;

/** A place that is `i` of `Taps` away, and how much it counts. */
const weightAt = (i: number): number => {
  "use gpu";
  const near = i / (Taps * 0.45);
  return std.exp(-0.5 * near * near);
};

/** The hue of a color in turns, from 0 to 1. */
const hueOf = (color: d.v3f): number => {
  "use gpu";
  const across = color.x - 0.5 * (color.y + color.z);
  const up = 0.866 * (color.y - color.z);
  return std.fract(std.atan2(up, across) / (2 * Math.PI) + 1);
};

/**
 * Lets what has one color shine: a blade, a gem, lenses, lamps in a costume.
 * That is taken out first, then spread twice, a little for the rim and far for
 * the light around it.
 */
export default PhotoEffect.make({
  id: "powerGlow",
  label: "Power glow",
  icon: "zap",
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
      default: 40,
      min: 5,
      max: 120,
      step: 1,
    }),
    hue: Slider.make({
      label: "Hue that glows",
      default: 200,
      min: 0,
      max: 360,
      step: 1,
    }),
    range: Slider.make({
      label: "Hues around it",
      default: 30,
      min: 5,
      max: 180,
      step: 1,
    }),
    from: Slider.make({
      label: "From brightness",
      default: 0.5,
      min: 0,
      max: 1,
      step: 0.01,
    }),
  },
  reach: 0,
  passes: {
    lights: {
      reach: 0,
      pixel:
        ({ sliders, read }) =>
        (at) => {
          "use gpu";
          const color = std.saturate(read(at));
          const top = std.max(color.x, color.y, color.z);
          const low = std.min(color.x, color.y, color.z);
          const purity = (top - low) / std.max(top, 0.001);
          const turn = std.abs(hueOf(color) - sliders.hue / 360);
          const away = std.min(turn, 1 - turn) * 360;
          const alike =
            1 - std.smoothstep(sliders.range * 0.6, sliders.range, away);
          const bright = std.smoothstep(
            sliders.from - 0.1,
            sliders.from + 0.1,
            top,
          );
          const share = alike * bright * std.smoothstep(0.15, 0.4, purity);
          // Light is purer than the lamp that it comes from.
          const pure = color.sub(low * 0.8).mul(share);
          return d.vec4f(pure, share);
        },
    },
    rimAcross: {
      reach: "size",
      pixel:
        ({ sliders, drawing, passes }) =>
        (at) => {
          "use gpu";
          const step = (sliders.size * Rim * drawing.unit) / Taps;
          let sum = d.vec4f(0);
          let weights = d.f32(0);
          for (let i = -Taps; i <= Taps; i++) {
            const weight = weightAt(d.f32(i));
            const place = at.add(d.vec2f(d.f32(i) * step, 0));
            sum = sum.add(passes.lights(place).mul(weight));
            weights += weight;
          }
          return sum.div(weights);
        },
    },
    rim: {
      reach: "size",
      pixel:
        ({ sliders, drawing, passes }) =>
        (at) => {
          "use gpu";
          const step = (sliders.size * Rim * drawing.unit) / Taps;
          let sum = d.vec4f(0);
          let weights = d.f32(0);
          for (let i = -Taps; i <= Taps; i++) {
            const weight = weightAt(d.f32(i));
            const place = at.add(d.vec2f(0, d.f32(i) * step));
            sum = sum.add(passes.rimAcross(place).mul(weight));
            weights += weight;
          }
          return sum.div(weights);
        },
    },
    airAcross: {
      reach: "size",
      pixel:
        ({ sliders, drawing, passes }) =>
        (at) => {
          "use gpu";
          const step = (sliders.size * drawing.unit) / Taps;
          let sum = d.vec4f(0);
          let weights = d.f32(0);
          for (let i = -Taps; i <= Taps; i++) {
            const weight = weightAt(d.f32(i));
            const place = at.add(d.vec2f(d.f32(i) * step, 0));
            sum = sum.add(passes.rim(place).mul(weight));
            weights += weight;
          }
          return sum.div(weights);
        },
    },
    air: {
      reach: "size",
      pixel:
        ({ sliders, drawing, passes }) =>
        (at) => {
          "use gpu";
          const step = (sliders.size * drawing.unit) / Taps;
          let sum = d.vec4f(0);
          let weights = d.f32(0);
          for (let i = -Taps; i <= Taps; i++) {
            const weight = weightAt(d.f32(i));
            const place = at.add(d.vec2f(0, d.f32(i) * step));
            sum = sum.add(passes.airAcross(place).mul(weight));
            weights += weight;
          }
          return sum.div(weights);
        },
    },
  },
  pixel:
    ({ sliders, read, passes }) =>
    (at) => {
      "use gpu";
      const color = read(at);
      const rim = passes.rim(at);
      const air = passes.air(at);
      // A small lamp shines nearly as far as a large one, but weaker.
      const much =
        0.75 * (1 - std.exp(-3 * rim.w)) + 0.7 * (1 - std.exp(-9 * air.w));
      const all = rim.xyz.add(air.xyz.mul(3));
      const top = std.max(all.x, all.y, all.z, 0.00001);
      const lit = all.div(top).mul(much * sliders.strength);
      // The middle of a strong light is nearly white.
      const core = std.smoothstep(0.5, 1, rim.w) * sliders.strength * 0.5;
      const shone = color.add(lit.mul(std.saturate(d.vec3f(1).sub(color))));
      return shone.add(std.saturate(d.vec3f(1).sub(shone)).mul(core));
    },
});
