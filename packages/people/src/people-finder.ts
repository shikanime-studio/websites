import type {
  Body,
  FoundPeople,
  Outline,
} from "@shikanime-studio/images/people";
import type { PeopleError } from "./people-error";
import * as WorkerService from "@shikanime-studio/std/worker-service";
import { Context, Effect, Layer } from "effect";
import { PeopleRpcs } from "./internal/worker/people-rpcs";
import { fromUnknown } from "./people-error";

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
    /** Their hands and nails, which also takes one more. It is moved as well. */
    readonly findHands: (
      photo: ImageBitmap,
      people: FoundPeople,
    ) => Effect.Effect<readonly Outline[], PeopleError>;
  }
>()("@shikanime-studio/people/PeopleFinder") {}

/**
 * `spawn` starts a worker that runs `PeopleWorker.layer`. It goes after nobody
 * asked it anything for as long as `rest`.
 */
export const make = Effect.fnUntraced(function* (
  spawn: () => Worker | MessagePort,
  options: Pick<WorkerService.Options, "rest"> = {},
) {
  // With the model in it, the worker takes much memory: it goes when idle.
  const ask = yield* WorkerService.connect(PeopleRpcs, {
    ...options,
    spawn,
  });
  const orFailed = ({ message }: Error) => Effect.fail(fromUnknown(message));
  return PeopleFinder.of({
    find: Effect.fn("PeopleFinder.find")((photo) =>
      ask((worker) => worker.find({ photo })).pipe(
        Effect.catchTag("ServiceLost", orFailed),
      ),
    ),
    findBodies: Effect.fn("PeopleFinder.findBodies")((photo, people) =>
      ask((worker) => worker.findBodies({ photo, people })).pipe(
        Effect.catchTag("ServiceLost", orFailed),
      ),
    ),
    findHands: Effect.fn("PeopleFinder.findHands")((photo, people) =>
      ask((worker) => worker.findHands({ photo, people })).pipe(
        Effect.catchTag("ServiceLost", orFailed),
      ),
    ),
  });
});

export const layer = (
  spawn: () => Worker | MessagePort,
): Layer.Layer<PeopleFinder> => Layer.effect(PeopleFinder, make(spawn));
