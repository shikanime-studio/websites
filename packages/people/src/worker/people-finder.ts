import type { FoundPeople } from "@shikanime-studio/images/people";
import type { FindError } from "../errors";
import { BrowserWorker } from "@effect/platform-browser";
import { Context, Effect, Layer, RcRef } from "effect";
import { RpcClient } from "effect/rpc";
import { FindFailed } from "../errors";
import { PeopleRpcs } from "./contract";

/** With the model in it, the worker takes much memory: it goes when idle. */
const Rest = "1 minute";

/** Finds the people in a photo, in a worker that is there when it is needed. */
export class PeopleFinder extends Context.Service<
  PeopleFinder,
  {
    /** The bitmap is moved to the worker, and cannot be used afterwards. */
    readonly find: (
      photo: ImageBitmap,
    ) => Effect.Effect<FoundPeople, FindError>;
  }
>()("@shikanime-studio/people/worker/PeopleFinder") {
  static readonly make = (spawn: () => Worker | MessagePort) =>
    Effect.gen(function* () {
      const workers = yield* RcRef.make({
        idleTimeToLive: Rest,
        acquire: Effect.gen(function* () {
          const protocol = yield* Layer.build(
            // One photo at a time is all that a phone has room for.
            RpcClient.layerProtocolWorker({ size: 1, concurrency: 1 }).pipe(
              Layer.provide(BrowserWorker.layer(spawn)),
            ),
          );
          return yield* Effect.provide(RpcClient.make(PeopleRpcs), protocol);
        }),
      });
      /** The worker is gone: the next photo gets another. */
      const isLost = (error: { readonly message: string }) =>
        Effect.andThen(
          RcRef.invalidate(workers),
          Effect.fail(new FindFailed({ message: error.message })),
        );
      return PeopleFinder.of({
        find: (photo) =>
          RcRef.get(workers).pipe(
            Effect.flatMap((worker) => worker.find({ photo })),
            Effect.catchTags({ WorkerError: isLost, RpcClientError: isLost }),
            Effect.scoped,
          ),
      });
    });

  static readonly layer = (spawn: () => Worker | MessagePort) =>
    Layer.effect(PeopleFinder, PeopleFinder.make(spawn));
}
