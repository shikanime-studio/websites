import type { WorkerRunner } from "effect/workers";
import { Effect, Layer } from "effect";
import { RpcServer } from "effect/rpc";
import { findPeople } from "../find/find-people";
import { PartsReader } from "../model/parts-reader";
import { PeopleRpcs } from "./contract";

const handlersLayer = PeopleRpcs.toLayer(
  Effect.gen(function* () {
    const reader = yield* PartsReader;
    return PeopleRpcs.of({
      find: ({ photo }) =>
        findPeople(photo, reader.look(photo), reader.lookAtFace(photo)).pipe(
          Effect.ensuring(Effect.sync(() => photo.close())),
        ),
    });
  }),
);

/** Answers requests, with something that tells the parts of a photo. */
export const serverLayer = (
  reader: Layer.Layer<PartsReader>,
  runner: Layer.Layer<WorkerRunner.WorkerRunnerPlatform>,
) =>
  RpcServer.layer(PeopleRpcs).pipe(
    Layer.provide(handlersLayer),
    Layer.provide(reader),
    Layer.provide(RpcServer.layerProtocolWorkerRunner),
    Layer.provide(runner),
  );
