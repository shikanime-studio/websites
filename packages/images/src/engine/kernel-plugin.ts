import type { Params, ParamValues, PassPlugin, Stage } from "./plugin";
import tgpu, { common, d, std } from "typegpu";
import { definePassPlugin, WorkingFormat } from "./plugin";

/** Reads the color of a pixel. Beyond the edges it is that of the edge. */
export type ImageReader = (x: number, y: number) => d.v3f;

const layout = tgpu.bindGroupLayout({
  settings: { uniform: d.vec4f },
  source: { texture: d.texture2d(d.f32) },
});

const sourceAt: ImageReader = (x, y) => {
  "use gpu";
  const last = d.vec2i(std.textureDimensions(layout.$.source)).sub(1);
  const at = std.clamp(d.vec2i(x, y), d.vec2i(0), last);
  return std.textureLoad(layout.$.source, at, 0).xyz;
};

export interface KernelPlugin<P extends Params> {
  readonly id: string;
  readonly label: string;
  readonly icon?: string;
  readonly hint?: string;
  readonly stage?: Stage;
  readonly params: P;
  /**
   * What the kernel needs to know, in pixels of the drawing. `scale` is how
   * many of those a pixel of the photo takes.
   */
  readonly settings: (params: ParamValues<P>, scale: number) => d.v4f;
  /** How many pixels on each side it reads. */
  readonly reach: number;
  /** Makes a pixel out of those around it. */
  readonly createKernel: (
    imageAt: ImageReader,
  ) => (x: number, y: number, settings: d.v4f) => d.v3f;
}

/** The shader of a kernel, to compile without a GPU. */
export function createKernelShader(
  createKernel: KernelPlugin<Params>["createKernel"],
) {
  const kernel = createKernel(sourceAt);
  return tgpu.fragmentFn({
    in: { position: d.builtin.position },
    out: d.vec4f,
  })(({ position }) => {
    "use gpu";
    const at = d.vec2i(position.xy);
    const alpha = std.textureLoad(layout.$.source, at, 0).w;
    return d.vec4f(kernel(at.x, at.y, layout.$.settings), alpha);
  });
}

/** A pass that looks at the few pixels around each. */
export const defineKernelPlugin = <const P extends Params>({
  settings: settingsOf,
  reach,
  createKernel,
  ...plugin
}: KernelPlugin<P>): PassPlugin =>
  definePassPlugin<P>({
    ...plugin,
    reach: () => ({ width: reach, height: reach }),
    create: (root) => {
      const pipeline = root.createRenderPipeline({
        vertex: common.fullScreenTriangle,
        fragment: createKernelShader(createKernel),
        targets: { format: WorkingFormat },
      });
      const settings = root.createBuffer(d.vec4f).$usage("uniform");
      return ({ input, output, scale, params }) => {
        settings.write(settingsOf(params, scale));
        const group = root.createBindGroup(layout, {
          settings,
          source: input.createView(d.texture2d(d.f32)),
        });
        pipeline.with(group).withColorAttachment({ view: output }).draw(3);
      };
    },
  });
