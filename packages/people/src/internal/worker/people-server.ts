import { Effect, Layer } from "effect";
import { RpcServer } from "effect/rpc";
import { findBodies } from "../find/bodies";
import { findPeople } from "../find/find-people";
import { findHands } from "../find/hands";
import { PartsReader } from "../model/parts-reader";
import { PeopleRpcs } from "./people-rpcs";

const layerHandlers = PeopleRpcs.toLayer(
  Effect.gen(function* () {
    const reader = yield* PartsReader;
    return PeopleRpcs.of({
      find: ({ photo }) =>
        findPeople(photo, reader.look(photo), reader.lookAtFace(photo)).pipe(
          Effect.ensuring(Effect.sync(() => photo.close())),
        ),
      findBodies: ({ photo, people }) =>
        findBodies(people, reader.lookAtBody(photo)).pipe(
          Effect.ensuring(Effect.sync(() => photo.close())),
        ),
      findHands: ({ photo, people }) =>
        findHands(people, {
          forPalms: reader.lookForPalms(photo),
          atHand: reader.lookAtHand(photo),
        }).pipe(Effect.ensuring(Effect.sync(() => photo.close()))),
    });
  }),
);

/** Answers requests, with something that tells the parts of a photo. */
export const layer = RpcServer.layer(PeopleRpcs).pipe(
  Layer.provide(layerHandlers),
  Layer.provide(RpcServer.layerProtocolWorkerRunner),
);
