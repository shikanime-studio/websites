import type { OpenList } from "@shikanime-studio/plugins";
import type { Layer } from "effect";
import type { WorkerError } from "effect/workers/WorkerError";
import { PhotoEngine } from "@shikanime-studio/images/worker";
import { Plugin } from "@shikanime-studio/plugins";
import { Context, Effect } from "effect";
import { make } from "effect/reactivity/Atom";

/**
 * Something that draws and edits photos. Fade only knows the contract of
 * `PhotoEngine`, so another can take its place. It reads every photo, so only
 * Fade's own are ever in the list.
 */
export interface Engine {
  readonly id: string;
  /** The one with the lowest draws. */
  readonly order: number;
  /** Nothing of it starts before the first photo. */
  readonly layer: Layer.Layer<PhotoEngine, WorkerError>;
}

/** What plugins add to, to draw the photos of Fade. */
export class EngineList extends Context.Service<
  EngineList,
  OpenList.OpenList<Engine>
>()("fade/EngineList") {}

export const enginePlugin = (engine: Engine): Plugin.Plugin =>
  Plugin.make({
    id: `fade.engine.${engine.id}`,
    needs: [EngineList],
    start: Effect.gen(function* () {
      const engines = yield* EngineList;
      yield* engines.add(engine);
    }),
  });

export const compareEngines = (a: Engine, b: Engine): number =>
  a.order - b.order;

/** In the one worker that draws and edits photos. Browser only. */
export const workerEngine: Engine = {
  ...{ id: "worker", order: 10 },
  layer: PhotoEngine.layer(
    () =>
      new Worker(new URL("../../workers/images.worker.ts", import.meta.url), {
        type: "module",
      }),
  ),
};

/** Never empty: Fade is of no use without one, so none can be switched off. */
export type Engines = readonly [Engine, ...(readonly Engine[])];

/** Those that Fade comes with. */
export const ownEnginesAtom = make<Engines>([workerEngine]);
