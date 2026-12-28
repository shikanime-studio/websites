import type { FindError } from "../errors";
import type { Model } from "./models";
import { Effect, Layer, Semaphore } from "effect";
import { failedWith } from "../errors";
import { FaceSide, toFaceInput, toFacePoints } from "./face-points";
import { withFixedShapes } from "./fixed-shapes";
import {
  getGlobalLiteRtPromise,
  loadAndCompile,
  loadLiteRt,
  ModuleFactory,
  Tensor,
  wasmUrl,
} from "./litert.js";
import { browserCache, loadModel } from "./model-store";
import { PartsModel, PointsModel } from "./models";
import { PartsReader } from "./parts-reader";
import { LookSide, toInput, toShares } from "./shares";

type Run = (input: Float32Array) => Promise<ReadonlyArray<Float32Array>>;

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

/** Starts a model that is given a square picture. */
const startModel = Effect.fnUntraced(function* (
  { model: from, side }: { readonly model: Model; readonly side: number },
  url: string,
): Effect.fn.Return<Run, FindError> {
  const file = yield* loadModel(from, url, yield* browserCache);
  const { start, length } = from.within ?? { start: 0, length: file.length };
  return yield* Effect.tryPromise({
    try: async (): Promise<Run> => {
      await startRuntime();
      const bytes = withFixedShapes(file.subarray(start, start + length));
      const model = await loadAndCompile(bytes, { accelerator: "wasm" });
      return async (input) => {
        const tensor = new Tensor(input, [1, side, side, 3]);
        const outputs = await model.run(tensor);
        tensor.delete();
        const answers: Float32Array[] = [];
        for (const output of outputs) {
          answers.push(Float32Array.from(await output.data(), Number));
          output.delete();
        }
        return answers;
      };
    },
    catch: failedWith,
  });
});

/** The answer at an index, which a model that is whole always has. */
function answerOf(answers: readonly Float32Array[], index: number) {
  const answer = answers[index];
  if (!answer) throw new Error("The model has no answer");
  return answer;
}

/** Tells the parts of a photo with models that run in this worker. */
export const litertReaderLayer = (modelUrl: (id: string) => string) =>
  Layer.sync(PartsReader, () => {
    const starting = Semaphore.makeUnsafe(1);
    /** A model and what it looks at. Both are made for the first picture. */
    const viewerOf = (model: Model, side: number) => {
      const canvas = new OffscreenCanvas(side, side);
      const context = canvas.getContext("2d", { willReadFrequently: true });
      let started: Run | undefined;
      // Once, and again the next time if it could not.
      const start = Effect.suspend(() =>
        started
          ? Effect.succeed(started)
          : Effect.tap(startModel({ model, side }, modelUrl(model.id)), (run) =>
              Effect.sync(() => {
                started = run;
              }),
            ),
      ).pipe(starting.withPermits(1));
      return Effect.fnUntraced(function* <A>(
        draw: (context: OffscreenCanvasRenderingContext2D) => void,
        toInput: (pixels: Uint8ClampedArray) => Float32Array,
        toAnswer: (answers: readonly Float32Array[]) => A,
      ): Effect.fn.Return<A, FindError> {
        const run = yield* start;
        return yield* Effect.tryPromise({
          try: () => {
            if (!context) throw new Error("There is no canvas here");
            context.reset();
            context.imageSmoothingQuality = "high";
            draw(context);
            const { data } = context.getImageData(0, 0, side, side);
            return run(toInput(data)).then(toAnswer);
          },
          catch: failedWith,
        });
      });
    };
    const viewParts = viewerOf(PartsModel, LookSide);
    const viewFace = viewerOf(PointsModel, FaceSide);
    return PartsReader.of({
      look:
        (photo) =>
        ({ left, top, width, height }) =>
          viewParts(
            (context) =>
              context.drawImage(
                photo,
                ...([left * photo.width, top * photo.height] as const),
                ...([width * photo.width, height * photo.height] as const),
                ...([0, 0, LookSide, LookSide] as const),
              ),
            toInput,
            (answers) => toShares(answerOf(answers, 0)),
          ),
      lookAtFace:
        (photo) =>
        ({ x, y, side, turn }) =>
          viewFace(
            (context) => {
              const scale = FaceSide / side / photo.height;
              context.translate(FaceSide / 2, FaceSide / 2);
              context.rotate(-turn);
              context.scale(scale, scale);
              context.drawImage(photo, -x * photo.height, -y * photo.height);
            },
            toFaceInput,
            (answers) =>
              toFacePoints(answerOf(answers, 0), answerOf(answers, 1)),
          ),
    });
  });
