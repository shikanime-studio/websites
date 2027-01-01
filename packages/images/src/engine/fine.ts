import type { Chosen } from "./chosen-plugins";
import type { Area } from "./part";
import type { Size } from "./passes/framing";
import type { Plan } from "./planner";
import type { RenderPlugin } from "./plugin";
import type { LoadedPhoto, RenderOptions } from "./render-engine";
import { overlaysOf } from "./graph/graph";
import { clampArea, reachOf, scaleSize } from "./part";
import { planOf } from "./planner";
import { isActive } from "./plugin";

/**
 * Drawing for the screen what a file will show. Some effects go by pixels, such
 * as one that sorts them, so a small drawing of the photo isn't what its file
 * looks like from afar. They are drawn as large as the photo is, and what comes
 * of that is scaled down. That is done in bands, as all of it at once takes more
 * memory than a phone has.
 */

/** Some rows or columns of what is shown, and the larger drawing for them. */
export interface Band {
  /** In the pixels that are shown, from the corner of all that is. */
  readonly shown: Area;
  readonly plan: Plan;
}

export interface FinePlan {
  /** What is shown, as in a drawing that is no larger. */
  readonly area: Area;
  readonly whole: Size;
  /** Pixels drawn for each that is shown. */
  readonly ratio: Size;
  readonly bands: readonly Band[];
}

/** What to go by, apart from the graph. */
export interface FineOptions extends Pick<RenderOptions, "finest" | "maskOf"> {
  /** About how many pixels are drawn at once. */
  readonly bandPixels: number;
  readonly largestSide: number;
}

/** Whether a drawing looks another way when it is made smaller. */
export const goesByPixels = ({ graph, plugins }: Chosen): boolean =>
  overlaysOf(graph).some(
    ({ modules, opacity }) =>
      opacity > 0 &&
      plugins.some(
        (plugin: RenderPlugin) =>
          plugin.kind === "pass" &&
          !plugin.looksAlike &&
          isActive(plugin, modules),
      ),
  );

/** From `from` to `to` in steps of at most `step`. */
function stepsOf(length: number, step: number) {
  const count = Math.ceil(length / step);
  return Array.from({ length: count }, (_, index) => {
    const from = index * step;
    return { from, length: Math.min(step, length - from) };
  });
}

/** Of what is shown, the rows or the columns that are drawn at once. */
function bandsOf(
  area: Area,
  whole: Size,
  { ratio, reach }: Readonly<Record<"ratio" | "reach", Size>>,
  bandPixels: number,
): readonly Area[] {
  // One that looks along all of a column can't be drawn in rows.
  const isInRows = reach.height !== Infinity || reach.width === Infinity;
  const [along, across] = isInRows
    ? (["height", "width"] as const)
    : (["width", "height"] as const);
  if (reach[along] === Infinity) return [{ ...area, left: 0, top: 0 }];
  const wide = Math.min(
    area[across] * ratio[across] + 2 * reach[across],
    whole[across] * ratio[across],
  );
  // What is around a band is drawn for nothing, so that is no more than half.
  const room = Math.max(bandPixels / wide - 2 * reach[along], 2 * reach[along]);
  const step = Math.max(1, Math.floor(room / ratio[along]));
  return stepsOf(area[along], step).map(({ from, length }) =>
    isInRows
      ? { left: 0, top: from, width: area.width, height: length }
      : { left: from, top: 0, width: length, height: area.height },
  );
}

/**
 * How to draw a plan as it will be in a file, or nothing where the plan is that
 * already. A photo that is enlarged is drawn smaller than it is shown.
 */
export function finePlanOf(
  photo: LoadedPhoto,
  chosen: Chosen,
  { subject, area }: Plan,
  { finest, maskOf, bandPixels, largestSide }: FineOptions,
): FinePlan | null {
  if (finest === undefined || maskOf !== undefined) return null;
  const { frame, whole, scale } = subject.placement;
  const side = Math.min(finest, largestSide);
  const fine = Math.min(
    1,
    side / Math.max(frame.size.width, frame.size.height),
  );
  const isThere = scale <= 1 && fine <= scale;
  if (isThere || scale === fine || !goesByPixels(chosen)) return null;
  const drawn = scaleSize(frame.size, fine);
  const ratio = {
    width: drawn.width / whole.width,
    height: drawn.height / whole.height,
  };
  const reach = reachOf(chosen.graph, chosen.plugins, {
    photo: { width: photo.width * fine, height: photo.height * fine },
    scale: fine,
  });
  const bands = bandsOf(area, whole, { ratio, reach }, bandPixels);
  return {
    ...{ area, whole, ratio },
    bands: bands.map((shown) => {
      // A pixel that is enlarged is also made of those beside it.
      const view = clampArea(
        {
          left: (area.left + shown.left) * ratio.width - 1,
          top: (area.top + shown.top) * ratio.height - 1,
          width: shown.width * ratio.width + 2,
          height: shown.height * ratio.height + 2,
        },
        drawn,
      );
      const extent = { longEdge: side, view: { ...view, scale: fine } };
      return { shown, plan: planOf(photo, chosen, extent, largestSide) };
    }),
  };
}
