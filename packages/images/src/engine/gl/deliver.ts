import type { TgpuRoot } from "typegpu";
import type { DrawnWatermark } from "../../output/watermark-drawing";
import type { LaidWatermark, Look, Pixels, Reader } from "../passes/deliver";
import type { Size } from "../passes/framing";
import type { WorkingTexture } from "../plugin";
import { common, d } from "typegpu";
import {
  coverFor,
  createTold,
  deliverFraction,
  deliverLayout,
  Linear,
  rowsAtATime,
} from "../passes/deliver";
import { readFloats } from "./reading";

/** The last step of an export, with WebGL. */

/** Bytes of a pixel, with four fractions. */
const PixelBytes = 16;
const MostLevel = 65535;

/** The numbers of a file that holds whole ones. */
export const wholeOf = (fractions: Float32Array): Uint16Array<ArrayBuffer> =>
  Uint16Array.from(fractions, (fraction) => Math.round(fraction * MostLevel));

/** Nothing to see, all over the photo. */
function createEmpty(root: TgpuRoot): LaidWatermark {
  const texture = root
    .createTexture({ size: [1, 1], format: "rgba8unorm" })
    .$usage("sampled");
  texture.write(new Uint8Array(4));
  return {
    view: texture.createView(d.texture2d(d.f32)),
    cover: { start: d.vec2f(0), size: d.vec2f(1) },
    destroy: () => texture.destroy(),
  };
}

/** Puts a watermark on the GPU, until it is destroyed. */
export function uploadGlWatermark(
  root: TgpuRoot,
  { canvas, area }: DrawnWatermark,
  photo: Size,
): LaidWatermark {
  const texture = root
    .createTexture({ size: [area.width, area.height], format: "rgba8unorm" })
    .$usage("sampled", "render");
  texture.write(canvas);
  return {
    view: texture.createView(d.texture2d(d.f32)),
    cover: coverFor(area, photo),
    destroy: () => texture.destroy(),
  };
}

/** What reads a finished drawing from the GPU, a few rows at a time. */
export function createGlDeliverStage(root: TgpuRoot) {
  const pipeline = root.createRenderPipeline({
    vertex: common.fullScreenTriangle,
    fragment: deliverFraction,
    targets: { format: "rgba32float" },
  });
  const linear = root.createSampler(Linear);
  const empty = createEmpty(root);

  return (
    image: WorkingTexture,
    look: Look,
    { width, height }: Size,
    { view, cover }: LaidWatermark = empty,
  ): Reader => {
    const rows = rowsAtATime(width * PixelBytes, height);
    const target = root
      .createTexture({ size: [width, rows], format: "rgba32float" })
      .$usage("render");
    const told = createTold(root, look, cover);
    const drawing = pipeline.with(
      root.createBindGroup(deliverLayout, {
        ...{ ...told, linear, watermark: view },
        image: image.createView(d.texture2d(d.f32)),
      }),
    );
    const size = d.vec2f(width, height);
    let top = 0;
    return {
      async next(): Promise<Pixels | null> {
        if (top >= height) return null;
        const count = Math.min(rows, height - top);
        told.part.write({ size, top, sharpness: look.sharpness });
        drawing.withColorAttachment({ view: target }).draw(3);
        top += count;
        const read = { texture: target, width, height: count };
        const taken = readFloats(root, read);
        return look.encoding === "linear" ? taken : wholeOf(taken);
      },
      destroy: () =>
        [target, told.look, told.cover, told.part].forEach((held) =>
          held.destroy(),
        ),
    };
  };
}
