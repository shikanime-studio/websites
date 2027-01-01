import type { Scope } from "effect";
import type { DrawFailed } from "../errors";
import type { PictureLimits } from "../usual";
import type { AddedEffect } from "./added/added-effect";
import type { KeptDrawing } from "./file-drawing";
import type { Graph } from "./graph/graph";
import type { DrawnLayer } from "./graph/layers";
import type { Graphics } from "./graphics";
import type { RenderPlugin } from "./plugin";
import type {
  DeliverOptions,
  DrawnWith,
  LoadedPhoto,
  RenderEngine,
  RenderOptions,
} from "./render-engine";
import { Effect } from "effect";
import { EffectRefused, NoGpu } from "../errors";
import { usualPictures } from "../usual";
import { addedIn } from "./added/added-effect";
import { tryEffect } from "./added/trial";
import { createFileDrawing } from "./file-drawing";
import { createFrameDrawing } from "./frame-drawing";
import { createChecked, createHeld, drawFailed, drawingOf } from "./gpu-work";
import { overlaysOf } from "./graph/graph";
import { layersOf } from "./graph/layers";
import { canCompute } from "./graphics-kind";
import { createStages } from "./painting";
import { framingOf } from "./passes/framing";
import { patchesOf } from "./passes/patch";
import { createChooser, planOf } from "./planner";
import { checkPlugins } from "./plugin";
import { createUpload } from "./upload";

/** What draws photos, as one engine keeps it on the GPU. */
function buildEngine(
  graphics: Graphics,
  installed: readonly RenderPlugin[],
  pictures: PictureLimits,
) {
  const { root, largestSide, finished } = graphics;
  const stages = createStages(root, installed, pictures);
  const { pool, memory } = stages;
  /** Gives back what is only kept to be faster, if there is any. */
  const makeRoom = () => {
    pool.clear();
    return memory.forget();
  };
  return {
    ...{ graphics, makeRoom, largestSide, finished },
    choose: createChooser(installed, graphics.kind),
    // With the photo goes all that was drawn of it.
    upload: createUpload(graphics, memory.forget),
    drawFrame: createFrameDrawing(root, stages),
    drawForFile: createFileDrawing(root, stages),
    tryEffect: (effect: AddedEffect) => tryEffect(root, effect),
    destroy: makeRoom,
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

const render =
  (engine: Engine) =>
  async (photo: LoadedPhoto, asked: Graph, options: RenderOptions) => {
    const chosen = engine.choose(asked, options);
    const plan = planOf(photo, chosen, options, engine.largestSide);
    const frame = await engine.drawFrame(plan, options);
    await othersDone(engine, chosen.graph, options);
    return frame;
  };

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
  ({ graphics, tryEffect, finished }: Engine): RenderEngine["tryEffect"] =>
  (effect) => {
    if (!canCompute(graphics.kind)) return Effect.fail(new NoGpu());
    return Effect.tryPromise({
      try: async () => {
        const run = () => tryEffect(effect);
        const { error } = await graphics.withErrors("validation", run);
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
  };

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
  graphics: Graphics,
  plugins: readonly RenderPlugin[],
  pictures: PictureLimits = usualPictures,
): Effect.fn.Return<RenderEngine, DrawFailed, Scope.Scope> {
  checkPlugins(plugins);
  const engine = yield* Effect.acquireRelease(
    Effect.try({
      try: () => buildEngine(graphics, plugins, pictures),
      catch: drawFailed,
    }),
    ({ destroy }) => Effect.sync(destroy),
  );
  const checked = createChecked(graphics, engine.makeRoom);
  const held = createHeld(checked);
  const drawFrame = render(engine);
  return {
    graphics: graphics.kind,
    largestSide: engine.largestSide,
    layers: layers(engine),
    load: (source) => held(() => engine.upload(source)),
    ...delivering(engine, held),
    render: (photo, graph, options) =>
      checked(
        () => drawFrame(photo, graph, options),
        ({ bitmap }) => bitmap.close(),
      ),
    tryEffect: trying(engine),
  };
});
