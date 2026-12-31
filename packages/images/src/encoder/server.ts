import type { Layer as Layers } from "effect";
import type { WorkerRunner } from "effect/workers";
import type { Encoders } from "./picture-encoder";
import * as WorkerService from "@shikanime-studio/std/worker-service";
import { Effect, Layer } from "effect";
import { EncoderRpcs } from "./contract";
import { encodingHere } from "./encoding-here";

/** Answers requests, with what encodes. */
export const encoderLayer = (
  runner?: Layers.Layer<WorkerRunner.WorkerRunnerPlatform>,
  { avif, jxl }: Encoders = encodingHere,
) =>
  WorkerService.layer(EncoderRpcs, runner).pipe(
    Layer.provide(EncoderRpcs.toLayer({ avif, jxl })),
  );

/** Turn this worker into one that writes pictures as files. */
export function serveEncoderWorker(): void {
  Effect.runFork(Layer.launch(encoderLayer()));
}
