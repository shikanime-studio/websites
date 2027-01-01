import type { Layer as Layers } from "effect";
import type { WorkerRunner } from "effect/workers";
import * as WorkerService from "@shikanime-studio/std/worker-service";
import { Effect, Layer } from "effect";
import { readDetails } from "../codec/details/read-details";
import { readExif } from "../codec/exif/exif-read";
import { checkRaw } from "../codec/raw-check";
import { shortfallOf } from "../engine/photo-source";
import { createThumbnail } from "../engine/thumbnail";
import { ReaderRpcs } from "./contract";

/** Answers requests, with something that makes the thumbnails. */
export const readerLayer = (
  runner?: Layers.Layer<WorkerRunner.WorkerRunnerPlatform>,
  thumbnail: typeof createThumbnail = createThumbnail,
) =>
  WorkerService.layer(ReaderRpcs, runner).pipe(
    Layer.provide(
      ReaderRpcs.toLayer({
        exif: ({ file, mimeType }) => readExif({ file, mimeType }),
        details: ({ file, mimeType }) => readDetails({ file, mimeType }),
        thumbnail: ({ file, mimeType, longEdge }) =>
          thumbnail({ file, mimeType }, longEdge),
        shortfall: ({ file, mimeType }) =>
          Effect.map(
            checkRaw({ file, mimeType }),
            (problem) => problem && shortfallOf[problem],
          ),
      }),
    ),
  );

/** Turn this worker into one that reads photos. */
export function serveReaderWorker(): void {
  Effect.runFork(Layer.launch(readerLayer()));
}
