import type { FillCell } from "../engine/fill/cells";
import type { NothingAround } from "./contract";
import { BrowserWorker } from "@effect/platform-browser";
import { Context, Effect, Layer, RcRef } from "effect";
import { RpcClient } from "effect/rpc";
import { FillerRpcs, FillFailed } from "./contract";

/** For who removes one object after another. */
const Rest = "1 minute";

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
      const workers = yield* RcRef.make({
        idleTimeToLive: Rest,
        acquire: Effect.gen(function* () {
          const protocol = yield* Layer.build(
            RpcClient.layerProtocolWorker({ size: 1, concurrency: 1 }).pipe(
              Layer.provide(BrowserWorker.layer(spawn)),
            ),
          );
          return yield* Effect.provide(RpcClient.make(FillerRpcs), protocol);
        }),
      });
      /** The worker is gone: the next object gets another. */
      const isLost = (error: { readonly message: string }) =>
        Effect.andThen(
          RcRef.invalidate(workers),
          Effect.fail(new FillFailed({ message: error.message })),
        );
      return ObjectFiller.of({
        fill: (bitmap, marks) =>
          RcRef.get(workers).pipe(
            Effect.flatMap((worker) => worker.fill({ bitmap, marks })),
            Effect.catchTags({ WorkerError: isLost, RpcClientError: isLost }),
            Effect.scoped,
          ),
      });
    });

  static readonly layer = (spawn: () => Worker | MessagePort) =>
    Layer.effect(ObjectFiller, ObjectFiller.make(spawn));
}
