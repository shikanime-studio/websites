import type { TgpuRoot } from "typegpu";
import type { Area } from "../part";
import type { WorkingTexture } from "../plugin";
import type { Size } from "./framing";
import tgpu, { d, std } from "typegpu";
import { WorkingFormat } from "../plugin";

/** Scaling a drawing to the size that it is shown in, some of it at a time. */

const Reduced = d.struct({
  /** Where in what is shown the first pixel goes, and how many there are. */
  start: d.vec2u,
  size: d.vec2u,
  /** The place of the corner of what is shown, in the drawing. */
  corner: d.vec2f,
  /** Pixels of the drawing for each that is shown. */
  ratio: d.vec2f,
  drawn: d.vec2u,
});

const layout = tgpu.bindGroupLayout({
  reduced: { uniform: Reduced },
  source: { texture: d.texture2d(d.f32) },
  target: { storageTexture: d.textureStorage2d(WorkingFormat, "write-only") },
});

/** How much of the pixel at a place is between two others, from 0 to 1. */
export const shareOf = (pixel: number, from: number, to: number): number => {
  "use gpu";
  return std.max(0, std.min(pixel + 1, to) - std.max(pixel, from));
};

/** From where to where a shown pixel takes its color. Never less than one. */
export const spanOf = (middle: number, ratio: number): d.v2f => {
  "use gpu";
  const half = std.max(ratio, 1) / 2;
  return d.vec2f(middle - half, middle + half);
};

const Tile = 8;

/** The average of all that is under a pixel, as an eye sees it from afar. */
export const reduce = tgpu.computeFn({
  workgroupSize: [Tile, Tile],
  in: { id: d.builtin.globalInvocationId },
})(({ id }) => {
  "use gpu";
  const reduced = layout.$.reduced;
  if (id.x >= reduced.size.x || id.y >= reduced.size.y) {
    return;
  }
  const shown = reduced.start.add(id.xy);
  const middle = d.vec2f(shown).add(0.5).mul(reduced.ratio).add(reduced.corner);
  const across = spanOf(middle.x, reduced.ratio.x);
  const down = spanOf(middle.y, reduced.ratio.y);
  const last = d.vec2i(reduced.drawn).sub(1);
  let sum = d.vec4f(0);
  let weights = d.f32(0);
  for (let y = d.i32(std.floor(down.x)); d.f32(y) < down.y; y++) {
    const high = shareOf(d.f32(y), down.x, down.y);
    for (let x = d.i32(std.floor(across.x)); d.f32(x) < across.y; x++) {
      const weight = high * shareOf(d.f32(x), across.x, across.y);
      const at = std.clamp(d.vec2i(x, y), d.vec2i(0), last);
      // As in a file, which has nothing brighter than white.
      const color = std.saturate(std.textureLoad(layout.$.source, at, 0));
      sum = sum.add(color.mul(weight));
      weights += weight;
    }
  }
  std.textureStore(layout.$.target, shown, sum.div(weights));
});

/** What of a drawing to scale, and where to put it. */
export interface Reduction {
  /** Where the drawing is in the whole, in its own pixels. */
  readonly drawn: Area;
  /** All that is shown, and the part of that to fill now. */
  readonly area: Area;
  readonly shown: Area;
  readonly ratio: Size;
}

export function createReduceStage(root: TgpuRoot) {
  const pipeline = root.createComputePipeline({ compute: reduce });
  const reduced = root.createBuffer(Reduced).$usage("uniform");
  return (
    source: WorkingTexture,
    target: WorkingTexture,
    { drawn, area, shown, ratio }: Reduction,
  ) => {
    reduced.write({
      start: d.vec2u(shown.left, shown.top),
      size: d.vec2u(shown.width, shown.height),
      corner: d.vec2f(
        area.left * ratio.width - drawn.left,
        area.top * ratio.height - drawn.top,
      ),
      ratio: d.vec2f(ratio.width, ratio.height),
      drawn: d.vec2u(drawn.width, drawn.height),
    });
    const group = root.createBindGroup(layout, {
      reduced,
      source: source.createView(d.texture2d(d.f32)),
      target: target.createView(
        d.textureStorage2d(WorkingFormat, "write-only"),
      ),
    });
    pipeline
      .with(group)
      .dispatchWorkgroups(
        Math.ceil(shown.width / Tile),
        Math.ceil(shown.height / Tile),
      );
  };
}
