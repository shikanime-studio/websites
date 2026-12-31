import { runtime } from "effect/reactivity/Atom";
import * as SpotFinder from "./spot-finder";

/** Finds what there is to cover, in a worker of its own. */
export const spotFinderLayer = SpotFinder.layer(
  () =>
    new Worker(
      new URL("../../workers/spot-finder.worker.ts", import.meta.url),
      {
        type: "module",
      },
    ),
);

export const spotFinderRuntime = runtime(spotFinderLayer);
