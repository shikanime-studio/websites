import { d, std } from "typegpu";
import { shareOf, spanOf } from "./reduce";

/** Reading a photo that is drawn smaller than it is. */

/** The layout of a shader that has a photo, with the smaller copies of it. */
interface WithPhoto {
  readonly $: {
    readonly photo: d.texture2d<d.F32>;
    readonly linear: d.sampler;
  };
}

/** How many pixels across are averaged at least, unless the photo has fewer. */
const LeastAcross = 4;

/** The smallest copy that is still fine enough to average. Each halves one. */
export const copyFor = (across: number): number => {
  "use gpu";
  return std.max(0, std.floor(std.log2(across / LeastAcross)));
};

/**
 * Reads a photo as `reduce` does a drawing: the average of all that a drawn
 * pixel covers. So the photo is the same whether it is made smaller before its
 * effects or after them.
 */
export const createShrunkReader =
  (layout: WithPhoto) =>
  (uv: d.v2f): d.v4f => {
    "use gpu";
    const size = d.vec2f(std.textureDimensions(layout.$.photo, 0));
    const right = std.dpdx(uv);
    const below = std.dpdy(uv);
    const covered = d
      .vec2f(
        std.length(d.vec2f(right.x, below.x)),
        std.length(d.vec2f(right.y, below.y)),
      )
      .mul(size);
    const widest = std.max(covered.x, covered.y);
    // One that is enlarged goes smoothly from pixel to pixel.
    if (widest <= 1) {
      return std.textureSampleLevel(layout.$.photo, layout.$.linear, uv, 0);
    }
    const smallest = d.f32(std.textureNumLevels(layout.$.photo)) - 1;
    const copy = d.i32(std.min(copyFor(widest), smallest));
    const copied = d.vec2f(std.textureDimensions(layout.$.photo, copy));
    const ratio = covered.mul(copied).div(size);
    const middle = uv.mul(copied);
    const across = spanOf(middle.x, ratio.x);
    const down = spanOf(middle.y, ratio.y);
    const last = d.vec2i(copied).sub(1);
    let sum = d.vec4f(0);
    let weights = d.f32(0);
    for (let y = d.i32(std.floor(down.x)); d.f32(y) < down.y; y++) {
      const high = shareOf(d.f32(y), down.x, down.y);
      for (let x = d.i32(std.floor(across.x)); d.f32(x) < across.y; x++) {
        const weight = high * shareOf(d.f32(x), across.x, across.y);
        const at = std.clamp(d.vec2i(x, y), d.vec2i(0), last);
        const color = std.textureLoad(layout.$.photo, at, copy);
        sum = sum.add(color.mul(weight));
        weights += weight;
      }
    }
    return sum.div(weights);
  };
