import type { FindError } from "../errors";
import { Effect, Layer, Semaphore } from "effect";
import { failedWith } from "../errors";
import {
  getGlobalLiteRtPromise,
  loadAndCompile,
  loadLiteRt,
  ModuleFactory,
  Tensor,
  wasmUrl,
} from "./litert.js";
import { browserCache, loadModel } from "./model-store";
import { PartsModel } from "./models";
import { PartsReader } from "./parts-reader";
import { LookSide, toInput, toShares } from "./shares";

type Run = (input: Float32Array) => Promise<ArrayLike<number>>;

/**
 * The runtime is made for pages and classic workers: it loads a script by its
 * address, which a worker of modules cannot. So it is given what that script
 * would leave behind. The variant is the one that every browser can run, which
 * makes a mask the same on every device.
 */
function startRuntime(): Promise<unknown> {
  // It would take a GPU for itself, and has no use for one here.
  Object.defineProperty(navigator, "gpu", {
    configurable: true,
    value: undefined,
  });
  Object.assign(globalThis, {
    ModuleFactory,
    Module: {
      locateFile: () => wasmUrl,
      ...{ print: () => {}, printErr: () => {} },
    },
    importScripts: () => {},
  });
  return getGlobalLiteRtPromise() ?? loadLiteRt("runtime.js");
}

const startModel = Effect.fnUntraced(function* (
  url: string,
): Effect.fn.Return<Run, FindError> {
  const bytes = yield* loadModel(PartsModel, url, yield* browserCache);
  return yield* Effect.tryPromise({
    try: async (): Promise<Run> => {
      await startRuntime();
      const model = await loadAndCompile(bytes, { accelerator: "wasm" });
      return async (input) => {
        const tensor = new Tensor(input, [1, LookSide, LookSide, 3]);
        const [output] = await model.run(tensor);
        tensor.delete();
        if (!output) throw new Error("The model has no answer");
        const scores = Float32Array.from(await output.data(), Number);
        output.delete();
        return scores;
      };
    },
    catch: failedWith,
  });
});

/** Tells the parts of a photo with a model that runs in this worker. */
export const litertReaderLayer = (modelUrl: (id: string) => string) =>
  Layer.sync(PartsReader, () => {
    const canvas = new OffscreenCanvas(LookSide, LookSide);
    const context = canvas.getContext("2d", { willReadFrequently: true });
    const starting = Semaphore.makeUnsafe(1);
    let started: Run | undefined;
    // Once, and again the next time if it could not.
    const start = Effect.suspend(() =>
      started
        ? Effect.succeed(started)
        : Effect.tap(startModel(modelUrl(PartsModel.id)), (run) =>
            Effect.sync(() => {
              started = run;
            }),
          ),
    ).pipe(starting.withPermits(1));
    return PartsReader.of({
      look: (photo) =>
        Effect.fnUntraced(function* ({ left, top, width, height }) {
          const run = yield* start;
          return yield* Effect.tryPromise({
            try: () => {
              if (!context) throw new Error("There is no canvas here");
              context.imageSmoothingQuality = "high";
              context.drawImage(
                photo,
                ...[left * photo.width, top * photo.height],
                ...[width * photo.width, height * photo.height],
                ...[0, 0, LookSide, LookSide],
              );
              const { data } = context.getImageData(0, 0, LookSide, LookSide);
              return run(toInput(data)).then(toShares);
            },
            catch: failedWith,
          });
        }),
    });
  });
