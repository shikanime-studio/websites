import type { Spot } from "@shikanime-studio/images";
import type { Layer as Layers } from "effect";
import type { WorkerRunner } from "effect/workers";
import type { Search } from "./spot-finder-rpcs";
import { Blemish } from "@shikanime-studio/people";
import * as WorkerService from "@shikanime-studio/std/worker-service";
import { Effect, Layer } from "effect";
import { bystandersIn } from "./bystanders";
import { pictureOf } from "./picture";
import { colorsOf, spotsFor } from "./retouch";
import { SearchFailed, SpotFinderRpcs } from "./spot-finder-rpcs";

/** Spots over what is found in a picture, but for what is covered already. */
export const spotsIn = (
  picture: Blemish.Picture,
  { people, photo, sensitivity, on, spots }: Search,
): Spot[] =>
  spotsFor(
    Blemish.find(picture, { people, sensitivity, on }),
    ...([spots, photo, colorsOf(picture)] as const),
  );

const searching = <A>(search: () => A) =>
  Effect.try({
    try: search,
    catch: (cause) => new SearchFailed({ message: String(cause) }),
  });

/** Answers requests, with something that reads the colors of a bitmap. */
export const spotFinderLayer = (
  runner?: Layers.Layer<WorkerRunner.WorkerRunnerPlatform>,
  read: typeof pictureOf = pictureOf,
) =>
  WorkerService.layer(SpotFinderRpcs, runner).pipe(
    Layer.provide(
      SpotFinderRpcs.toLayer({
        blemishes: ({ bitmap, ...search }) =>
          searching(() => spotsIn(read(bitmap), search)).pipe(
            Effect.ensuring(Effect.sync(() => bitmap.close())),
          ),
        bystanders: ({ people, photo }) =>
          searching(() => bystandersIn(people, photo)),
      }),
    ),
  );
