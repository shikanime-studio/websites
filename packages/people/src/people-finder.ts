import type { Body, FoundPeople } from "@shikanime-studio/images/people";
import type { PeopleError } from "./people-error";
import { BrowserWorker } from "@effect/platform-browser";
import { Context, Effect, Layer, RcRef } from "effect";
import { RpcClient } from "effect/rpc";
import { PeopleRpcs } from "./internal/worker/people-rpcs";
import { fromUnknown } from "./people-error";

/** With the model in it, the worker takes much memory: it goes when idle. */
const Rest = "1 minute";

/** Finds the people in a photo, in a worker that is there when it is needed. */
export class PeopleFinder extends Context.Service<
  PeopleFinder,
  {
    /** The bitmap is moved to the worker, and cannot be used afterwards. */
    readonly find: (
      photo: ImageBitmap,
    ) => Effect.Effect<FoundPeople, PeopleError>;
    /** Their bodies, which takes one more model. The bitmap is moved as well. */
    readonly findBodies: (
      photo: ImageBitmap,
      people: FoundPeople,
    ) => Effect.Effect<readonly Body[], PeopleError>;
  }
>()("@shikanime-studio/people/PeopleFinder") {}

/** `spawn` starts a worker that runs `PeopleWorker.layer`. */
export const make = Effect.fnUntraced(function* (
  spawn: () => Worker | MessagePort,
) {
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
  const isLost = (error: Error) =>
    Effect.andThen(RcRef.invalidate(workers), Effect.fail(fromUnknown(error)));
  return PeopleFinder.of({
    find: Effect.fn("PeopleFinder.find")(
      function* (photo) {
        const worker = yield* RcRef.get(workers);
        return yield* worker.find({ photo });
      },
      Effect.catchTags({ WorkerError: isLost, RpcClientError: isLost }),
      Effect.scoped,
    ),
    findBodies: Effect.fn("PeopleFinder.findBodies")(
      function* (photo, people) {
        const worker = yield* RcRef.get(workers);
        return yield* worker.findBodies({ photo, people });
      },
      Effect.catchTags({ WorkerError: isLost, RpcClientError: isLost }),
      Effect.scoped,
    ),
  });
});

export const layer = (
  spawn: () => Worker | MessagePort,
): Layer.Layer<PeopleFinder> => Layer.effect(PeopleFinder, make(spawn));
