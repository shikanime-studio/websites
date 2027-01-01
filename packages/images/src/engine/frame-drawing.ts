import type { TgpuRoot } from "typegpu";
import type { PictureLimits } from "../usual";
import type { Band, FinePlan } from "./fine";
import type { Stages, Subject } from "./painting";
import type { Plan } from "./planner";
import type { WorkingTexture } from "./plugin";
import type { Frame, RenderOptions } from "./render-engine";
import { inputOf, overlaysOf } from "./graph/graph";
import { lazily } from "./lazily";
import { draw } from "./painting";
import { createPresentStage } from "./passes/present";
import { createReduceStage } from "./passes/reduce";
import { createHistogramStage } from "./scopes/histogram";
import { createScopesStage } from "./scopes/scopes";
import { createTexturePool, createWorkingTexture } from "./working-textures";

/** Drawing for the screen. */

type Seen = Pick<Frame, "histogram" | "scopes">;

/** Counts what is asked of a picture. The answers come after the drawing. */
function createCounting(root: TgpuRoot) {
  const countHistogram = createHistogramStage(root);
  const countScopes = lazily(() => createScopesStage(root));
  return (
    image: WorkingTexture,
    { width, height }: Subject["placement"]["area"],
    { histogram, scopes = [] }: RenderOptions,
  ): Promise<Seen> => {
    const counted = histogram ? countHistogram(image, width, height) : null;
    const seen =
      scopes.length > 0 ? countScopes()(image, width, height, scopes) : null;
    return Promise.all([counted, seen]).then(([histogram, scopes]) => ({
      ...{ histogram, scopes },
    }));
  };
}

/**
 * What shows what an overlay covers, if there is one. This comes before the
 * rest is drawn: the masks go by the overlays that were drawn last.
 */
function revealWith(
  stages: Stages,
  subject: Subject,
  maskOf: number | undefined,
) {
  const { graph, plugins } = subject.chosen;
  const overlay = maskOf === undefined ? undefined : overlaysOf(graph)[maskOf];
  if (maskOf === undefined || !overlay) return null;
  const chosen = { graph: inputOf(graph, maskOf), plugins };
  const given = overlay.range ? draw(stages, { ...subject, chosen }) : null;
  return (image: WorkingTexture) => {
    const { pool, develop } = stages;
    const picture = pool.take();
    develop.reveal(image, given?.picture ?? image, picture, maskOf);
    return {
      picture,
      free: () => {
        pool.release(picture);
        given?.free();
      },
    };
  };
}

export type Showing = ReturnType<typeof createShowing>;

/** What makes a picture on the GPU into what the page is given. */
export const createShowing = (root: TgpuRoot) => ({
  count: createCounting(root),
  present: createPresentStage(root),
});

/** Draws a frame. All that the GPU has to do is asked of it at once. */
export function createFrameDrawing(
  stages: Stages,
  { count, present }: Showing,
) {
  const { pool, memory } = stages;
  return async (
    { subject, area }: Plan,
    options: RenderOptions,
  ): Promise<Omit<Frame, "isRough">> => {
    const { whole, area: drawn } = subject.placement;
    const isKept = !options.once;
    pool.resize(drawn.width, drawn.height);
    const reveal = revealWith(stages, subject, options.maskOf);
    const drawing = draw(stages, subject, isKept);
    const counting = count(drawing.picture, drawn, options);
    const revealed = reveal?.(drawing.picture);
    const shown = revealed ?? drawing;
    const bitmap = present(shown.picture, drawn, area);
    revealed?.free();
    drawing.free();
    if (isKept) memory.settle();
    else pool.clear();
    return { bitmap, area, whole, ...(await counting) };
  };
}

/**
 * Draws a frame from a larger drawing, which is made in bands. A picture to put
 * them in comes first, and is shown once all of them are there.
 */
export function createFineDrawing(
  root: TgpuRoot,
  stages: Stages,
  { count, present }: Showing,
  limits: PictureLimits,
) {
  const reduce = lazily(() => createReduceStage(root));
  // Those of the usual drawings stay ready, for when a slider moves.
  const pool = createTexturePool(root, limits);
  return {
    begin: ({ area: { width, height } }: FinePlan) => {
      const target = createWorkingTexture(root, [width, height]);
      return { target, destroy: () => target.destroy() };
    },
    drawBand: (
      target: WorkingTexture,
      { area, ratio }: FinePlan,
      { shown, plan: { subject } }: Band,
    ) => {
      const { area: drawn } = subject.placement;
      pool.resize(drawn.width, drawn.height);
      const { picture, free } = draw({ ...stages, pool }, subject);
      reduce()(picture, target, { ...{ drawn, area, shown, ratio } });
      free();
    },
    show: async (
      target: WorkingTexture,
      { area, whole }: FinePlan,
      options: RenderOptions,
    ): Promise<Frame> => {
      const counting = count(target, area, options);
      const bitmap = present(target, area, area);
      const isRough = false;
      return { ...{ bitmap, area, whole, isRough }, ...(await counting) };
    },
    /** They are large, and not needed between drawings. */
    clear: pool.clear,
  };
}
