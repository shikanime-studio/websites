import type { WorkerRunner } from "effect/workers";
import type { FillPicture } from "../engine/fill/find-fill";
import { BrowserWorkerRunner } from "@effect/platform-browser";
import { Effect, Layer } from "effect";
import { RpcServer } from "effect/rpc";
import { findFill } from "../engine/fill/find-fill";
import { FillerRpcs, FillFailed, NothingAround } from "./contract";

/** The colors of a bitmap. */
function pictureOf(bitmap: ImageBitmap): FillPicture {
  const { width, height } = bitmap;
  const context = new OffscreenCanvas(width, height).getContext("2d")!;
  context.drawImage(bitmap, 0, 0);
  return context.getImageData(0, 0, width, height);
}

/** Answers requests, with something that reads the colors of a bitmap. */
export const fillerLayer = (
  runner: Layer.Layer<WorkerRunner.WorkerRunnerPlatform>,
  read: (bitmap: ImageBitmap) => FillPicture = pictureOf,
) =>
  RpcServer.layer(FillerRpcs).pipe(
    Layer.provide(
      FillerRpcs.toLayer({
        fill: ({ bitmap, marks }) =>
          Effect.try({
            try: () => findFill(read(bitmap), marks),
            catch: (cause) => new FillFailed({ message: String(cause) }),
          }).pipe(
            Effect.flatMap((cells) =>
              cells.length > 0 ? Effect.succeed(cells) : new NothingAround(),
            ),
            Effect.ensuring(Effect.sync(() => bitmap.close())),
          ),
      }),
    ),
    Layer.provide(RpcServer.layerProtocolWorkerRunner),
    Layer.provide(runner),
  );

/** Turn this worker into one that covers removed objects. */
export function serveFillerWorker(): void {
  Effect.runFork(Layer.launch(fillerLayer(BrowserWorkerRunner.layer)));
}
