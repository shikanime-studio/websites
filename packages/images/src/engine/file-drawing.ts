import type { TgpuRoot } from "typegpu";
import type { DrawWatermark } from "../output/watermark-drawing";
import type { DrawnLayer } from "./graph/layers";
import type { Stages, Subject } from "./painting";
import type { LaidWatermark, Look, Reader } from "./passes/deliver";
import type { Size } from "./passes/framing";
import type { WorkingTexture } from "./plugin";
import { createGlDeliverStage, uploadGlWatermark } from "./gl/deliver";
import { glOf } from "./gl/root";
import { lazily } from "./lazily";
import { draw, drawLayer } from "./painting";
import { createDeliverStage, uploadWatermark } from "./passes/deliver";
import { createWorkingTexture } from "./working-textures";

/** Drawing for a file. */

/** Reads a picture on the GPU as it is asked for. */
export type Read = (look: Look, size: Size) => Reader;

/** Pictures that are kept, until they are destroyed. */
export interface KeptDrawing {
  readonly size: Size;
  readonly read: Read;
  readonly readMask: Read | null;
  readonly readWatermark: Read | null;
  readonly destroy: () => void;
}

/** What is asked for: all of a photo with what lies over it, or a layer. */
export interface Kept {
  readonly watermark?: DrawWatermark | undefined;
  readonly layer?: DrawnLayer | undefined;
}

/** A watermark, and one pixel that one sees through to show it by itself. */
function layWatermark(root: TgpuRoot, watermark: DrawWatermark, photo: Size) {
  const drawn = watermark(photo);
  const laid = glOf(root)
    ? uploadGlWatermark(root, drawn, photo)
    : uploadWatermark(root.device, drawn, photo);
  const nothing = createWorkingTexture(root, [1, 1]);
  return {
    ...{ laid, nothing },
    destroy: () => {
      nothing.destroy();
      laid.destroy();
    },
  };
}

/** The picture, or a layer with its mask. No texture is kept for the next. */
function drawOnce(stages: Stages, subject: Subject, layer?: DrawnLayer) {
  const { pool, memory } = stages;
  const { width, height } = subject.placement.whole;
  // A file takes far more memory than the screen.
  memory.forget();
  pool.resize(width, height);
  const drawn = layer
    ? drawLayer(stages, subject, layer)
    : { picture: draw(stages, subject).picture, mask: null };
  // Nothing is drawn at this size again, and it is a large one.
  pool.clear();
  return drawn;
}

export function createFileDrawing(root: TgpuRoot, stages: Stages) {
  const readRows = lazily(() =>
    glOf(root) ? createGlDeliverStage(root) : createDeliverStage(root),
  );
  const readerOf =
    (image: WorkingTexture, over?: LaidWatermark): Read =>
    (look, size) =>
      readRows()(image, look, size, over);
  return (subject: Subject, { watermark, layer }: Kept): KeptDrawing => {
    const { whole } = subject.placement;
    const { picture, mask } = drawOnce(stages, subject, layer);
    const over =
      watermark && !layer ? layWatermark(root, watermark, whole) : null;
    return {
      size: whole,
      read: readerOf(picture, over?.laid),
      readMask: mask && readerOf(mask),
      readWatermark: over && readerOf(over.nothing, over.laid),
      destroy: () => {
        picture.destroy();
        mask?.destroy();
        over?.destroy();
      },
    };
  };
}
