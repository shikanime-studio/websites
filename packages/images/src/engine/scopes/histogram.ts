import type { TgpuRoot } from "typegpu";
import type { WorkingTexture } from "../plugin";
import tgpu, { d, std } from "typegpu";

/** Levels of a channel. */
export const Bins = 256;
const Group = 16;

const layout = tgpu.bindGroupLayout({
  source: { texture: d.texture2d(d.f32) },
  /** Red, then green, then blue. */
  counts: { storage: d.arrayOf(d.atomic(d.u32), Bins * 3), access: "mutable" },
});

export const countPixels = tgpu.computeFn({
  workgroupSize: [Group, Group],
  in: { id: d.builtin.globalInvocationId },
})(({ id }) => {
  "use gpu";
  const size = std.textureDimensions(layout.$.source);
  if (id.x < size.x && id.y < size.y) {
    const color = std.textureLoad(layout.$.source, id.xy, 0);
    const bins = d.vec3u(std.round(std.saturate(color.xyz).mul(Bins - 1)));
    std.atomicAdd(layout.$.counts[bins.x]!, 1);
    std.atomicAdd(layout.$.counts[Bins + bins.y]!, 1);
    std.atomicAdd(layout.$.counts[Bins * 2 + bins.z]!, 1);
  }
});

/** How often each level occurs, per channel; the most frequent one is 100. */
export interface Histogram {
  readonly r: readonly number[];
  readonly g: readonly number[];
  readonly b: readonly number[];
}

export function scaleHistogram(counts: readonly number[]): Histogram {
  const top = Math.max(1, ...counts);
  const channel = (index: number) =>
    counts
      .slice(index * Bins, (index + 1) * Bins)
      .map((count) => (count / top) * 100);
  return { r: channel(0), g: channel(1), b: channel(2) };
}

export function createHistogramStage(root: TgpuRoot) {
  const pipeline = root.createComputePipeline({ compute: countPixels });

  return async (
    image: WorkingTexture,
    width: number,
    height: number,
  ): Promise<Histogram> => {
    const counts = root
      .createBuffer(d.arrayOf(d.atomic(d.u32), Bins * 3))
      .$usage("storage");
    const group = root.createBindGroup(layout, {
      source: image.createView(d.texture2d(d.f32)),
      counts,
    });
    pipeline
      .with(group)
      .dispatchWorkgroups(Math.ceil(width / Group), Math.ceil(height / Group));
    try {
      return scaleHistogram(await counts.read());
    } finally {
      counts.destroy();
    }
  };
}
