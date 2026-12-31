import type { Size, Spot } from "@shikanime-studio/images";
import type { FoundPeople } from "@shikanime-studio/images/people";
import type { ServiceLost } from "@shikanime-studio/std/worker-service";
import type { Bystander } from "./bystanders";
import type { Search, SearchFailed } from "./spot-finder-rpcs";
import * as WorkerService from "@shikanime-studio/std/worker-service";
import { Context, Effect, Layer } from "effect";
import { SpotFinderRpcs } from "./spot-finder-rpcs";

type NotFound = SearchFailed | ServiceLost;

/** Finds what there is to cover, in a worker that is there when it is needed. */
export class SpotFinder extends Context.Service<
  SpotFinder,
  {
    /** The bitmap is moved to the worker, and cannot be used afterwards. */
    readonly blemishes: (
      bitmap: ImageBitmap,
      search: Search,
    ) => Effect.Effect<readonly Spot[], NotFound>;
    readonly bystanders: (
      people: FoundPeople,
      photo: Size,
    ) => Effect.Effect<readonly Bystander[], NotFound>;
  }
>()("fade/SpotFinder") {}

const make = (spawn: WorkerService.Options["spawn"]) =>
  Effect.map(WorkerService.connect(SpotFinderRpcs, { spawn }), (ask) =>
    SpotFinder.of({
      blemishes: (bitmap, search) =>
        ask((finder) => finder.blemishes({ bitmap, ...search })),
      bystanders: (people, { width, height }) =>
        ask((finder) =>
          finder.bystanders({ people, photo: { width, height } }),
        ),
    }),
  );

export const layer = (spawn: WorkerService.Options["spawn"]) =>
  Layer.effect(SpotFinder, make(spawn));
