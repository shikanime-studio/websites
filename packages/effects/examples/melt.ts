import { d, PhotoEffect, Slider, std } from "fade";

/**
 * Colors that ran down the photo, the bright ones below. Each time, a pixel is
 * compared with the one above or below it, and the two change places if the
 * brighter one is above. After 48 times, they are in order along 48 pixels.
 */
export default PhotoEffect.make({
  id: "melt",
  label: "Melt",
  icon: "droplets",
  sliders: {
    strength: Slider.make({
      label: "Strength",
      default: 0,
      min: 0,
      max: 1,
      step: 0.01,
    }),
    from: Slider.make({
      label: "From brightness",
      default: 0.3,
      min: 0,
      max: 1,
      step: 0.01,
    }),
    step: Slider.make({
      label: "Coarseness",
      default: 2,
      min: 1,
      max: 10,
      step: 0.5,
    }),
  },
  reach: 0,
  passes: {
    sorted: {
      reach: "step",
      times: 48,
      pixel:
        ({ sliders, drawing, passes, brightness }) =>
        (at) => {
          "use gpu";
          const size = std.max(1, std.round(sliders.step * drawing.unit));
          const row = std.floor(at.y / size);
          // Rows are in pairs, and in other pairs every second time.
          const isUpper = (row + drawing.round) % 2 === 0;
          const own = passes.sorted(at);
          let way = d.f32(-1);
          if (isUpper) {
            way = 1;
          }
          const place = at.y + way * size;
          if (place < 0 || place >= drawing.size.y) {
            return own;
          }
          const other = passes.sorted(d.vec2f(at.x, place));
          const light = brightness(own.xyz);
          const otherLight = brightness(other.xyz);
          if (std.min(light, otherLight) < sliders.from) {
            return own;
          }
          if ((otherLight - light) * way < 0) {
            return other;
          }
          return own;
        },
    },
  },
  pixel:
    ({ sliders, read, passes }) =>
    (at) => {
      "use gpu";
      return std.mix(read(at), passes.sorted(at).xyz, sliders.strength);
    },
});
