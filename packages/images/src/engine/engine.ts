import type { Scope } from "effect";
import type { DrawFailed } from "../errors";
import type { PictureLimits } from "../usual";
import type { AddedEffect } from "./added/added-effect";
import type { KeptDrawing } from "./file-drawing";
import type { FinePlan } from "./fine";
import type { Checked } from "./gpu-work";
import type { Graph } from "./graph/graph";
import type { DrawnLayer } from "./graph/layers";
import type { RenderPlugin } from "./plugin";
import type {
  DeliverOptions,
  DrawnWith,
  Frame,
  LoadedPhoto,
  RenderEngine,
  RenderOptions,
} from "./render-engine";
import { Effect } from "effect";
import tgpu from "typegpu";
import { EffectRefused, NoGpu } from "../errors";
import { usualPictures } from "../usual";
import { addedIn } from "./added/added-effect";
import { tryEffect } from "./added/trial";
import { createFileDrawing } from "./file-drawing";
import { finePlanOf } from "./fine";
import {
  createFineDrawing,
  createFrameDrawing,
  createShowing,
} from "./frame-drawing";
import {
  createChecked,
  createHeld,
  drawFailed,
  drawingOf,
  withErrors,
} from "./gpu-work";
import { overlaysOf } from "./graph/graph";
import { layersOf } from "./graph/layers";
import { createStages } from "./painting";
import { framingOf } from "./passes/framing";
import { patchesOf } from "./passes/patch";
import { createChooser, planOf } from "./planner";
import { checkPlugins } from "./plugin";
import { createUpload } from "./upload";

/** Waits for all that was asked of the GPU. An effect can be the end of it. */
function createFinished(device: GPUDevice) {
  let isLost = false;
  void device.lost.then(() => {
    isLost = true;
  });
  return async () => {
    await device.queue.onSubmittedWorkDone();
    // A GPU that is lost has nothing left to do either.
    await new Promise((resolve) => setTimeout(resolve));
    if (isLost) throw new Error("The GPU was lost");
  };
}

/** What draws photos, as one engine keeps it on the GPU. */
function buildEngine(
  device: GPUDevice,
  installed: readonly RenderPlugin[],
  pictures: PictureLimits,
) {
  const root = tgpu.initFromDevice({ device });
  const stages = createStages(root, installed, pictures);
  const showing = createShowing(root);
  const fine = createFineDrawing(root, stages, showing, pictures);
  const { pool, memory } = stages;
  /** Gives back what is only kept to be faster, if there is any. */
  const makeRoom = () => {
    pool.clear();
    fine.clear();
    return memory.forget();
  };
  return {
    ...{ device, makeRoom, fine },
    bandPixels: pictures.bandPixels,
    largestSide: device.limits.maxTextureDimension2D,
    choose: createChooser(installed),
    finished: createFinished(device),
    // With the photo goes all that was drawn of it.
    upload: createUpload(root, memory.forget),
    drawFrame: createFrameDrawing(stages, showing),
    drawForFile: createFileDrawing(root, stages),
    tryEffect: (effect: AddedEffect) => tryEffect(root, effect),
    destroy: () => {
      makeRoom();
      root.destroy();
    },
  };
}

type Engine = ReturnType<typeof buildEngine>;

/** Only once the GPU is done is it known that an effect of others does end. */
const othersDone = async (
  { finished }: Engine,
  graph: Graph,
  { added = [] }: DrawnWith,
) => {
  if (addedIn(graph, added).length > 0) await finished();
};

const closeFrame = ({ bitmap }: Frame) => bitmap.close();

/** In bands, with time for other drawings between them. */
const drawFine = Effect.fnUntraced(function* (
  { fine, finished }: Engine,
  checked: Checked,
  plan: FinePlan,
  options: RenderOptions,
) {
  const held = createHeld(checked);
  const { target } = yield* held(() => fine.begin(plan));
  yield* Effect.addFinalizer(() => Effect.sync(fine.clear));
  for (const band of plan.bands) {
    yield* checked(
      () => fine.drawBand(target, plan, band),
      () => {},
    );
    yield* Effect.tryPromise({ try: finished, catch: drawFailed });
  }
  return yield* checked(() => fine.show(target, plan, options), closeFrame);
}, Effect.scoped);

const render =
  (engine: Engine, checked: Checked): RenderEngine["render"] =>
  (photo, asked, options) =>
    Effect.suspend(() => {
      const { largestSide, bandPixels } = engine;
      const chosen = engine.choose(asked, options);
      const plan = planOf(photo, chosen, options, largestSide);
      const limits = { ...options, largestSide, bandPixels };
      const fine = finePlanOf(photo, chosen, plan, limits);
      const plain = checked(async () => {
        const frame = await engine.drawFrame(plan, options);
        await othersDone(engine, chosen.graph, options);
        return { ...frame, isRough: fine !== null };
      }, closeFrame);
      if (!fine || options.quick) return plain;
      return drawFine(engine, checked, fine, options).pipe(
        Effect.catchTag("OutOfGpuMemory", () => plain),
      );
    });

const drawKept =
  (engine: Engine) =>
  async (
    photo: LoadedPhoto,
    asked: Graph,
    options: DeliverOptions,
    layer?: DrawnLayer,
  ): Promise<KeptDrawing> => {
    const { longEdge, watermark } = options;
    const chosen = engine.choose(asked, options);
    const extent = { longEdge };
    const { subject } = planOf(photo, chosen, extent, engine.largestSide);
    const drawing = engine.drawForFile(subject, { watermark, layer });
    await othersDone(engine, chosen.graph, options);
    return drawing;
  };

/** Which layers there are, by what each step does to this photo. */
const layers =
  ({ choose }: Engine): RenderEngine["layers"] =>
  (photo, asked, options) => {
    const { graph, plugins } = choose(asked, options);
    return layersOf(
      graph,
      plugins,
      (steps) =>
        (framingOf(steps, plugins, photo).bent?.moves.length ?? 0) +
        patchesOf(overlaysOf(steps), plugins).length,
    );
  };

/** Fails with what the GPU has against an effect. */
const trying =
  ({ device, tryEffect, finished }: Engine): RenderEngine["tryEffect"] =>
  (effect) =>
    Effect.tryPromise({
      try: async () => {
        const run = () => tryEffect(effect);
        const { error } = await withErrors(device, "validation", run);
        if (!error) await finished();
        return error;
      },
      catch: drawFailed,
    }).pipe(
      Effect.flatMap((error) =>
        error
          ? Effect.fail(new EffectRefused({ message: error.message }))
          : Effect.void,
      ),
    );

/** Drawing for files, held on the GPU while it is read. */
function delivering(
  engine: Engine,
  held: ReturnType<typeof createHeld>,
): Pick<RenderEngine, "deliver" | "deliverLayer"> {
  const drawn = drawKept(engine);
  return {
    deliver: (photo, graph, options) =>
      Effect.map(
        held(() => drawn(photo, graph, options)),
        ({ size, read, readWatermark }) => ({
          ...drawingOf(held, size, read),
          watermark: readWatermark && drawingOf(held, size, readWatermark),
        }),
      ),
    deliverLayer: (photo, graph, layer, options) =>
      Effect.map(
        held(() => drawn(photo, graph, options, layer)),
        ({ size, read, readMask }) => ({
          picture: drawingOf(held, size, read),
          mask: readMask && drawingOf(held, size, readMask),
        }),
      ),
  };
}

/** Runs until the scope closes; everything it holds on the GPU goes with it. */
export const makeRenderEngine = Effect.fnUntraced(function* (
  device: GPUDevice,
  plugins: readonly RenderPlugin[],
  pictures: PictureLimits = usualPictures,
): Effect.fn.Return<RenderEngine, DrawFailed, Scope.Scope> {
  checkPlugins(plugins);
  const engine = yield* Effect.acquireRelease(
    Effect.try({
      try: () => buildEngine(device, plugins, pictures),
      catch: drawFailed,
    }),
    ({ destroy }) => Effect.sync(destroy),
  );
  const checked = createChecked(device, engine.makeRoom);
  const held = createHeld(checked);
  return {
    largestSide: engine.largestSide,
    layers: layers(engine),
    load: (source) => held(() => engine.upload(source)),
    ...delivering(engine, held),
    render: render(engine, checked),
    tryEffect: trying(engine),
  };
});

/** The best GPU this browser offers, until the scope closes. */
export const requestRenderDevice: Effect.Effect<GPUDevice, NoGpu, Scope.Scope> =
  Effect.acquireRelease(
    Effect.gen(function* () {
      if (typeof navigator === "undefined" || !navigator.gpu) {
        return yield* new NoGpu();
      }
      const adapter = yield* Effect.tryPromise({
        try: () => navigator.gpu.requestAdapter(),
        catch: () => new NoGpu({ isRefused: true }),
      });
      if (!adapter) return yield* new NoGpu({ isRefused: true });
      // The defaults are lower than what medium format photos need.
      const {
        maxTextureDimension2D,
        maxBufferSize,
        maxStorageBufferBindingSize,
      } = adapter.limits;
      return yield* Effect.tryPromise({
        try: () =>
          adapter.requestDevice({
            requiredLimits: {
              maxTextureDimension2D,
              maxBufferSize,
              maxStorageBufferBindingSize,
            },
          }),
        catch: () => new NoGpu({ isRefused: true }),
      });
    }),
    (device) => Effect.sync(() => device.destroy()),
  );
