import type { FillCell } from "../engine/fill/cells";
import type { NothingAround } from "./contract";
import * as WorkerService from "@shikanime-studio/std/worker-service";
import { Context, Effect, Layer } from "effect";
import { FillerRpcs, FillFailed } from "./contract";

/** Finds what covers an object, in a worker that is there when it is needed. */
export class ObjectFiller extends Context.Service<
  ObjectFiller,
  {
    /** The bitmap is moved to the worker, and cannot be used afterwards. */
    readonly fill: (
      bitmap: ImageBitmap,
      marks: Uint8Array,
    ) => Effect.Effect<readonly FillCell[], NothingAround | FillFailed>;
  }
>()("@shikanime-studio/images/filler/ObjectFiller") {
  static readonly make = (spawn: () => Worker | MessagePort) =>
    Effect.gen(function* () {
      const ask = yield* WorkerService.connect(FillerRpcs, { spawn });
      return ObjectFiller.of({
        fill: (bitmap, marks) =>
          ask((worker) => worker.fill({ bitmap, marks })).pipe(
            Effect.catchTag("ServiceLost", ({ message }) =>
              Effect.fail(new FillFailed({ message })),
            ),
          ),
      });
    });

  static readonly layer = (spawn: () => Worker | MessagePort) =>
    Layer.effect(ObjectFiller, ObjectFiller.make(spawn));
}
