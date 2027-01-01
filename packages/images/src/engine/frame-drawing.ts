import type { TgpuRoot } from "typegpu";
import type { Stages, Subject } from "./painting";
import type { Plan } from "./planner";
import type { WorkingTexture } from "./plugin";
import type { Frame, RenderOptions } from "./render-engine";
import { createGlCounting } from "./gl/counting";
import { createGlPresentStage } from "./gl/present";
import { glOf } from "./gl/root";
import { inputOf, overlaysOf } from "./graph/graph";
import { lazily } from "./lazily";
import { draw } from "./painting";
import { createPresentStage } from "./passes/present";
import { createHistogramStage } from "./scopes/histogram";
import { createScopesStage } from "./scopes/scopes";

/** Drawing for the screen. */

type Seen = Pick<Frame, "histogram" | "scopes">;

type Counting = (
  image: WorkingTexture,
  area: Subject["placement"]["area"],
  options: RenderOptions,
) => Promise<Seen>;

/** Counts what is asked of a picture. The answers come after the drawing. */
function createCounting(root: TgpuRoot): Counting {
  if (glOf(root)) return createGlCounting(root);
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

/** Draws a frame. All that the GPU has to do is asked of it at once. */
export function createFrameDrawing(root: TgpuRoot, stages: Stages) {
  const count = createCounting(root);
  const present = glOf(root)
    ? createGlPresentStage(root)
    : createPresentStage(root);
  const { pool, memory } = stages;
  return async (
    { subject, area }: Plan,
    options: RenderOptions,
  ): Promise<Frame> => {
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
