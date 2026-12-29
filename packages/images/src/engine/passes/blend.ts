import type { TgpuRoot } from "typegpu";
import type { BlendMode } from "../graph/graph";
import type { WorkingTexture } from "../plugin";
import tgpu, { common, d, std } from "typegpu";
import { WorkingFormat } from "../plugin";

/** Making one picture of the branches of a split, a branch at a time. */

const Mode = {
  add: 0,
  mix: 1,
  lighten: 2,
  darken: 3,
} as const satisfies Record<BlendMode, number>;

export const BlendSchema = d.struct({
  mode: d.u32,
  /** One for each branch, over all of them. */
  share: d.f32,
  isFirst: d.u32,
  isLast: d.u32,
  opacity: d.f32,
});
export type Blend = d.Infer<typeof BlendSchema>;

/** What the blend of `count` branches needs to know at one of them. */
export const blendAt = (
  mode: BlendMode,
  opacity: number,
  index: number,
  count: number,
): Blend => ({
  mode: Mode[mode],
  share: 1 / count,
  isFirst: Number(index === 0),
  isLast: Number(index === count - 1),
  opacity,
});

/**
 * One more branch. `source` is the picture before the split, and `blended` what
 * the branches before this one made, which the first does not look at.
 */
export const blendIn = (
  blend: Blend,
  source: d.v3f,
  blended: d.v3f,
  branch: d.v3f,
): d.v3f => {
  "use gpu";
  let color = d.vec3f(branch);
  if (blend.mode === Mode.add) {
    if (blend.isFirst === 0) {
      color = blended.add(branch.sub(source));
    }
  } else if (blend.mode === Mode.mix) {
    color = branch.mul(blend.share);
    if (blend.isFirst === 0) {
      color = color.add(blended);
    }
  } else if (blend.isFirst === 0) {
    if (blend.mode === Mode.lighten) {
      color = std.max(blended, branch);
    } else {
      color = std.min(blended, branch);
    }
  }
  if (blend.isLast === 1) {
    color = std.mix(source, color, blend.opacity);
  }
  return color;
};

const layout = tgpu.bindGroupLayout({
  blend: { uniform: BlendSchema },
  source: { texture: d.texture2d(d.f32) },
  blended: { texture: d.texture2d(d.f32) },
  branch: { texture: d.texture2d(d.f32) },
});

export const blendFragment = tgpu.fragmentFn({
  in: { position: d.builtin.position },
  out: d.vec4f,
})(({ position }) => {
  "use gpu";
  const pixel = d.vec2u(position.xy);
  const source = std.textureLoad(layout.$.source, pixel, 0);
  const blended = std.textureLoad(layout.$.blended, pixel, 0);
  const branch = std.textureLoad(layout.$.branch, pixel, 0);
  const color = blendIn(layout.$.blend, source.xyz, blended.xyz, branch.xyz);
  return d.vec4f(color, source.w);
});

export function createBlendStage(root: TgpuRoot) {
  const pipeline = root.createRenderPipeline({
    vertex: common.fullScreenTriangle,
    fragment: blendFragment,
    targets: { format: WorkingFormat },
  });
  const uniform = root.createBuffer(BlendSchema).$usage("uniform");
  const viewOf = (texture: WorkingTexture) =>
    texture.createView(d.texture2d(d.f32));

  return (
    blend: Blend,
    {
      source,
      blended,
      branch,
    }: Record<"source" | "blended" | "branch", WorkingTexture>,
    output: WorkingTexture,
  ) => {
    uniform.write(blend);
    pipeline
      .with(
        root.createBindGroup(layout, {
          blend: uniform,
          source: viewOf(source),
          blended: viewOf(blended),
          branch: viewOf(branch),
        }),
      )
      .withColorAttachment({ view: output })
      .draw(3);
  };
}
