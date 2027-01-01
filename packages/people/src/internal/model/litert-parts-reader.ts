import type { Model } from "../../model";
import type { PeopleError } from "../../people-error";
import type { FaceArea } from "../find/faces";
import type { Area } from "../find/part-map";
import { Effect, Layer, Semaphore } from "effect";
import * as Models from "../../model";
import { FindFailed, fromUnknown } from "../../people-error";
import { BodySide, toBodyPoints } from "./body-points";
import { FaceSide, toFaceInput, toFacePoints } from "./face-points";
import { withFixedShapes } from "./fixed-shapes";
import { HandSide, PalmSide, toHandPoints, toPalms } from "./hand-points";
import {
  getGlobalLiteRtPromise,
  loadAndCompile,
  loadLiteRt,
  ModuleFactory,
  Tensor,
  wasmUrl,
} from "./litert.js";
import { ModelStore } from "./model-store";
import { PartsReader } from "./parts-reader";
import { LookSide, toInput, toShares } from "./shares";

type Answers = readonly Float32Array[];
type Run = (input: Float32Array) => Effect.Effect<Answers, FindFailed>;

const attempt = <A>(promise: () => Promise<A>) =>
  Effect.tryPromise({ try: promise, catch: fromUnknown });

/**
 * The runtime is made for pages and classic workers: it loads a script by its
 * address, which a worker of modules cannot. So it is given what that script
 * would leave behind. The variant is the one that every browser can run, which
 * makes a mask the same on every device.
 */
const startRuntime = attempt(() => {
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
});

/** A tensor has memory of its own, which nobody else gives back. */
const freed = (tensor: Tensor) => Effect.sync(() => tensor.delete());

const numbersOf = (tensor: Tensor) =>
  Effect.map(
    attempt(() => tensor.data()),
    (numbers) => Float32Array.from(numbers, Number),
  );

/** Makes a model ready, which is given a square picture. */
const startModel = Effect.fnUntraced(function* (
  file: Uint8Array,
  { within = { start: 0, length: file.length } }: Model,
  side: number,
): Effect.fn.Return<Run, FindFailed> {
  yield* startRuntime;
  const { start, length } = within;
  const model = yield* attempt(() =>
    loadAndCompile(withFixedShapes(file.subarray(start, start + length)), {
      accelerator: "wasm",
    }),
  );
  return (input) =>
    Effect.acquireUseRelease(
      Effect.try({
        try: () => new Tensor(input, [1, side, side, 3]),
        catch: fromUnknown,
      }),
      (tensor) => attempt(() => model.run(tensor)),
      freed,
    ).pipe(
      Effect.flatMap((outputs) =>
        Effect.forEach(outputs, numbersOf).pipe(
          Effect.ensuring(Effect.forEach(outputs, freed)),
        ),
      ),
      // It goes on by itself, and must not lose its memory halfway.
      Effect.uninterruptible,
    );
});

/** The answer at an index, which a model that is whole always has. */
const answerOf = (answers: Answers, index: number) =>
  Effect.mapError(
    Effect.fromNullishOr(answers[index]),
    () => new FindFailed({ message: "The model has no answer" }),
  );

/** The points that a model tells, and how sure it is of them. */
const bothOf = (answers: Answers) =>
  Effect.all([answerOf(answers, 0), answerOf(answers, 1)]);

/** Draws an area, turned upright, as a square of so many pixels a side. */
const drawArea =
  (photo: ImageBitmap, { x, y, side, turn }: FaceArea, pixels: number) =>
  (context: OffscreenCanvasRenderingContext2D) => {
    const scale = pixels / side / photo.height;
    context.translate(pixels / 2, pixels / 2);
    context.rotate(-turn);
    context.scale(scale, scale);
    context.drawImage(photo, -x * photo.height, -y * photo.height);
  };

/** Draws an area as it is, stretched to the square that a look is at. */
const drawPart =
  (photo: ImageBitmap, { left, top, width, height }: Area) =>
  (context: OffscreenCanvasRenderingContext2D) =>
    context.drawImage(
      photo,
      ...([left * photo.width, top * photo.height] as const),
      ...([width * photo.width, height * photo.height] as const),
      ...([0, 0, LookSide, LookSide] as const),
    );

type Draw = (context: OffscreenCanvasRenderingContext2D) => void;
type ToInput = (pixels: Uint8ClampedArray) => Float32Array;

/** A canvas of so many pixels a side, which gives what is drawn on it. */
const pixelsOn = (side: number) => {
  const canvas = new OffscreenCanvas(side, side);
  const context = canvas.getContext("2d", { willReadFrequently: true });
  return (draw: Draw, toInput: ToInput) =>
    context
      ? Effect.try({
          try: () => {
            context.reset();
            context.imageSmoothingQuality = "high";
            draw(context);
            return toInput(context.getImageData(0, 0, side, side).data);
          },
          catch: fromUnknown,
        })
      : Effect.fail(new FindFailed({ message: "There is no canvas here" }));
};

/** What opens a model on what it looks at. They start one after the other. */
const makeViewers = Effect.gen(function* () {
  const store = yield* ModelStore;
  const starting = yield* Semaphore.make(1);

  /** A model and what it looks at. Both are made for the first picture. */
  return (model: Model, side: number) => {
    const inputOf = pixelsOn(side);
    let started: Run | undefined;
    // Once, and again the next time if it could not.
    const start = Effect.gen(function* () {
      started ??= yield* startModel(yield* store.load(model), model, side);
      return started;
    }).pipe(starting.withPermits(1));

    return Effect.fnUntraced(function* (
      draw: Draw,
      toInput: ToInput,
    ): Effect.fn.Return<Answers, PeopleError> {
      const run = yield* start;
      return yield* run(yield* inputOf(draw, toInput));
    });
  };
});

const make = Effect.gen(function* () {
  const viewerOf = yield* makeViewers;
  const viewParts = viewerOf(Models.parts, LookSide);
  const viewFace = viewerOf(Models.facePoints, FaceSide);
  const viewBody = viewerOf(Models.bodyPoints, BodySide);
  const viewPalms = viewerOf(Models.palms, PalmSide);
  const viewHand = viewerOf(Models.handPoints, HandSide);
  return PartsReader.of({
    look: (photo) => (area) =>
      viewParts(drawPart(photo, area), toInput).pipe(
        Effect.flatMap((answers) => answerOf(answers, 0)),
        Effect.map(toShares),
      ),
    lookAtFace: (photo) => (area) =>
      viewFace(drawArea(photo, area, FaceSide), toFaceInput).pipe(
        Effect.flatMap(bothOf),
        Effect.map(([points, sure]) => toFacePoints(points, sure)),
      ),
    lookAtBody: (photo) => (area) =>
      viewBody(drawArea(photo, area, BodySide), toFaceInput).pipe(
        Effect.flatMap(bothOf),
        Effect.map(([points, sure]) => toBodyPoints(points, sure)),
      ),
    lookForPalms: (photo) => (area) =>
      viewPalms(drawArea(photo, area, PalmSide), toFaceInput).pipe(
        Effect.flatMap(bothOf),
        Effect.map(([boxes, sure]) => toPalms(boxes, sure)),
      ),
    lookAtHand: (photo) => (area) =>
      viewHand(drawArea(photo, area, HandSide), toFaceInput).pipe(
        Effect.flatMap((answers) =>
          Effect.all([bothOf(answers), answerOf(answers, 2)]),
        ),
        Effect.map(([[points, sure], right]) =>
          toHandPoints(points, sure, right),
        ),
      ),
  });
});

/** Tells the parts of a photo with models that run in this worker. */
export const layer: Layer.Layer<PartsReader, never, ModelStore> = Layer.effect(
  PartsReader,
  make,
);
