import type { TgpuRoot } from "typegpu";
import type { Area } from "../part";
import type { WorkingTexture } from "../plugin";
import tgpu, { common, d, std } from "typegpu";

/** The last step of a drawing for the screen. */

export const outputLayout = tgpu.bindGroupLayout({
  /** The first pixel of the image that is shown. */
  start: { uniform: d.vec2u },
  image: { texture: d.texture2d(d.f32) },
});

/** Clamp to what a screen can show. The canvas wants alpha multiplied in. */
export const present = tgpu.fragmentFn({
  in: { position: d.builtin.position },
  out: d.vec4f,
})(({ position }) => {
  "use gpu";
  const pixel = d.vec2u(position.xy).add(outputLayout.$.start);
  const color = std.saturate(std.textureLoad(outputLayout.$.image, pixel, 0));
  return d.vec4f(color.xyz.mul(color.w), color.w);
});

/** What draws on a canvas with the GPU. */
function drawOn(canvas: OffscreenCanvas): GPUCanvasContext {
  const context = canvas.getContext("webgpu");
  if (!context) throw new Error("This browser cannot draw with WebGPU here");
  return context;
}

/** What a drawing shows, as a bitmap of the part that was asked for. */
export function createPresentStage(root: TgpuRoot) {
  const format = navigator.gpu.getPreferredCanvasFormat();
  const pipeline = root.createRenderPipeline({
    vertex: common.fullScreenTriangle,
    fragment: present,
    targets: { format },
  });
  const start = root.createBuffer(d.vec2u).$usage("uniform");
  const canvas = new OffscreenCanvas(1, 1);
  const context = drawOn(canvas);
  return (image: WorkingTexture, drawn: Area, shown: Area): ImageBitmap => {
    start.write(d.vec2u(shown.left - drawn.left, shown.top - drawn.top));
    canvas.width = shown.width;
    canvas.height = shown.height;
    // For every frame: Firefox forgets it once the bitmap is taken out.
    context.configure({
      device: root.device,
      ...{ format, alphaMode: "premultiplied" },
    });
    const view = image.createView(d.texture2d(d.f32));
    pipeline
      .with(root.createBindGroup(outputLayout, { start, image: view }))
      .withColorAttachment({ view: context })
      .draw(3);
    return canvas.transferToImageBitmap();
  };
}
