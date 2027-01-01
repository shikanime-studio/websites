import type { Size, Stroke } from "@shikanime-studio/images";
import type { Region } from "./region";
import { Model, type PictureModel } from "@shikanime-studio/harness";
import { Effect } from "effect";
import { PAGE_POLICY } from "../config";
import { shiftAll, shiftOf } from "./blend";
import { isOtherShape } from "./region";

/** The pictures that a model is sent and gives back, on canvases. */

type Context = OffscreenCanvasRenderingContext2D;

const failed = (reason: Model.ModelFailed["reason"], message: string) =>
  new Model.ModelFailed({ reason, message });

const canvasOf = ({ width, height }: Size) =>
  Effect.gen(function* () {
    const canvas = new OffscreenCanvas(width, height);
    const context = canvas.getContext("2d", { willReadFrequently: true });
    if (context) return { canvas, context };
    return yield* failed("broken", "This browser gives no canvas");
  });

const pixelsOf = (context: Context, { width, height }: Size) =>
  context.getImageData(0, 0, width, height);

const fileOf = Effect.fnUntraced(function* (
  canvas: OffscreenCanvas,
  type: "image/jpeg" | "image/png",
): Effect.fn.Return<PictureModel.Picture, Model.ModelFailed> {
  const { quality } = PAGE_POLICY.fill;
  const bytes = yield* Effect.tryPromise({
    try: async () =>
      (await canvas.convertToBlob({ type, quality })).arrayBuffer(),
    catch: () => failed("broken", "This browser writes no such picture"),
  });
  return { bytes: new Uint8Array(bytes), type };
});

/** The strokes in white on black, wherever something shows of them. */
function drawStrokes(
  context: Context,
  strokes: readonly Stroke[],
  { area, size }: Region,
  aspect: number,
): void {
  context.fillStyle = "black";
  context.fillRect(0, 0, size.width, size.height);
  // From here on in heights of the photo, from its corner.
  const across = size.width / (area.width * aspect);
  const down = size.height / area.height;
  context.setTransform(
    ...[across, 0, 0, down],
    ...([-area.left * aspect * across, -area.top * down] as const),
  );
  context.lineCap = "round";
  context.lineJoin = "round";
  for (const { erase, points, size: radius } of strokes) {
    context.strokeStyle = erase ? "black" : "white";
    context.lineWidth = 2 * radius;
    context.beginPath();
    for (let at = 0; at + 1 < points.length; at += 2) {
      const place = [points[at]! * aspect, points[at + 1]!] as const;
      if (at === 0) context.moveTo(...place);
      // A dot is a line to where it starts.
      context.lineTo(...place);
    }
    context.stroke();
  }
}

export interface Given {
  /** What the photo shows of the region, before all steps. */
  readonly drawn: ImageBitmap;
  readonly region: Region;
  readonly strokes: readonly Stroke[];
  /** The width of the whole photo for each of its height. */
  readonly aspect: number;
}

/** The part of the photo and its mask, as they are sent and to compare with. */
export const picturesFor = Effect.fnUntraced(function* ({
  drawn,
  region,
  strokes,
  aspect,
}: Given) {
  const { size } = region;
  const photo = yield* canvasOf(size);
  photo.context.drawImage(drawn, 0, 0, size.width, size.height);
  const mask = yield* canvasOf(size);
  drawStrokes(mask.context, strokes, region, aspect);
  return {
    // Written anew, so that nothing of the file goes along.
    sent: [
      yield* fileOf(photo.canvas, "image/jpeg"),
      yield* fileOf(mask.canvas, "image/png"),
    ],
    photo: pixelsOf(photo.context, size),
    mask: pixelsOf(mask.context, size),
  };
});

/** What a model made, with the colors that the photo has around it. */
export const fitted = Effect.fnUntraced(function* (
  { bytes, type }: PictureModel.Picture,
  { photo, mask }: { readonly photo: ImageData; readonly mask: ImageData },
) {
  const made = yield* Effect.acquireRelease(
    Effect.tryPromise({
      try: () => createImageBitmap(new Blob([new Uint8Array(bytes)], { type })),
      catch: () => failed("unreadable", "The answer is no picture"),
    }),
    (bitmap) => Effect.sync(() => bitmap.close()),
  );
  if (isOtherShape(photo, made, PAGE_POLICY.fill)) {
    return yield* failed("unreadable", "The answer has another shape");
  }
  const small = yield* canvasOf(photo);
  small.context.drawImage(made, 0, 0, photo.width, photo.height);
  const { data } = pixelsOf(small.context, photo);
  const whole = yield* canvasOf(made);
  whole.context.drawImage(made, 0, 0);
  const pixels = pixelsOf(whole.context, made);
  shiftAll(pixels.data, shiftOf(photo.data, data, mask.data, PAGE_POLICY.fill));
  whole.context.putImageData(pixels, 0, 0);
  const kept = yield* fileOf(whole.canvas, "image/jpeg");
  return new Blob([new Uint8Array(kept.bytes)], { type: kept.type });
}, Effect.scoped);
