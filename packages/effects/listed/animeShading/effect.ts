import { d, PhotoEffect, Slider, std } from "fade";

/** Places looked at along each side of a corner. */
const Side = 5;

/**
 * The photo as a drawing of an anime: flat colors, few shades, dark lines. Each
 * pixel first takes the average of the corners around it, above all of those where
 * little changes. That wipes away what is fine, and keeps edges.
 */
export default PhotoEffect.make({
  id: "animeShading",
  label: "Anime shading",
  icon: "pencil-line",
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
      label: "Flatness",
      default: 3,
      min: 1,
      max: 12,
      step: 0.5,
    }),
    shades: Slider.make({
      label: "Shades",
      default: 6,
      min: 2,
      max: 12,
      step: 1,
    }),
    lines: Slider.make({
      label: "Lines",
      default: 0.5,
      min: 0,
      max: 1,
      step: 0.01,
    }),
    color: Slider.make({
      label: "Color",
      default: 0.2,
      min: 0,
      max: 1,
      step: 0.01,
    }),
  },
  reach: 2,
  passes: {
    flat: {
      reach: "size",
      pixel:
        ({ sliders, drawing, read, brightness }) =>
        (at) => {
          "use gpu";
          const step = (sliders.size * drawing.unit) / (Side - 1);
          let all = d.vec3f(0);
          let weights = d.f32(0);
          for (let corner = 0; corner < 4; corner++) {
            const way = d.vec2f(
              d.f32(corner % 2) * 2 - 1,
              std.floor(d.f32(corner) / 2) * 2 - 1,
            );
            let sum = d.vec3f(0);
            let squares = d.f32(0);
            for (let y = 0; y < Side; y++) {
              for (let x = 0; x < Side; x++) {
                const away = d.vec2f(d.f32(x), d.f32(y)).mul(way).mul(step);
                const color = read(at.add(away));
                const light = brightness(color);
                sum = sum.add(color);
                squares += light * light;
              }
            }
            const mean = sum.div(Side * Side);
            const light = brightness(mean);
            const varies = squares / (Side * Side) - light * light;
            const calm = 0.001 / (std.max(varies, 0) + 0.0002);
            const weight = calm * calm * calm;
            all = all.add(mean.mul(weight));
            weights += weight;
          }
          const flat = all.div(weights);
          return d.vec4f(flat, brightness(flat));
        },
    },
  },
  pixel:
    ({ sliders, drawing, read, passes }) =>
    (at) => {
      "use gpu";
      const flat = passes.flat(at);
      const light = std.max(flat.w, 0.001);
      // From one shade to the next in a short slope, which leaves no jags.
      const level = std.saturate(light) * sliders.shades;
      const part = std.smoothstep(0.35, 0.65, std.fract(level));
      const shade = (std.floor(level) + part) / sliders.shades;
      const lit = flat.xyz.mul(std.mix(1, shade / light, 0.75));
      const gray = d.vec3f(shade);
      const vivid = std.max(std.mix(gray, lit, 1 + sliders.color), d.vec3f(0));

      const thin = std.max(1.2 * drawing.unit, 1);
      const right = passes.flat(at.add(d.vec2f(thin, 0))).xyz;
      const left = passes.flat(at.sub(d.vec2f(thin, 0))).xyz;
      const under = passes.flat(at.add(d.vec2f(0, thin))).xyz;
      const over = passes.flat(at.sub(d.vec2f(0, thin))).xyz;
      const change = std.length(right.sub(left)) + std.length(under.sub(over));
      const line = std.smoothstep(0.25, 0.9, change) * sliders.lines;
      const drawn = vivid.mul(1 - 0.8 * line);
      return std.mix(read(at), drawn, sliders.strength);
    },
});
