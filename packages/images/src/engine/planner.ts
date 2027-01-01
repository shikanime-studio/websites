import type { AddedEffect } from "./added/added-effect";
import type { Chosen } from "./chosen-plugins";
import type { Graph } from "./graph/graph";
import type { Subject } from "./painting";
import type { Area } from "./part";
import type { Framing, Size } from "./passes/framing";
import type { PassPlugin, RenderPlugin } from "./plugin";
import type { DrawnWith, LoadedPhoto, RenderOptions } from "./render-engine";
import { toRenderPlugin } from "./added/added-effect";
import { choosePlugins } from "./chosen-plugins";
import { fitSize } from "./graph/plan";
import { clampArea, growArea, inSteps, reachOf, scaleSize } from "./part";
import { framingOf } from "./passes/framing";
import { compareStages } from "./plugin";

/** What to draw a graph with, and how large. */

/** One that is being written is another effect after every change. */
const AddedKept = 32;

/** An effect arrives anew with every drawing, and is only made once. */
function createAddedPlugins() {
  const made = new Map<string, PassPlugin>();
  return (effect: AddedEffect): PassPlugin => {
    const key = JSON.stringify(effect);
    const plugin = made.get(key) ?? toRenderPlugin(effect);
    // The last one used goes last, and the first one goes.
    made.delete(key);
    made.set(key, plugin);
    for (const old of made.keys()) {
      if (made.size <= AddedKept) break;
      made.delete(old);
    }
    return plugin;
  };
}

export function createChooser(installed: readonly RenderPlugin[]) {
  const pluginOf = createAddedPlugins();
  const isInstalled = ({ declaration }: AddedEffect) =>
    installed.some(({ id }) => id === declaration.id);
  return (asked: Graph, { added = [], plugins }: DrawnWith): Chosen => {
    const others = added.filter((effect) => !isInstalled(effect));
    const all = [...installed, ...others.map(pluginOf)].sort(compareStages);
    return choosePlugins(asked, all, plugins);
  };
}

/** How much of a frame is asked for. */
export type Extent = Pick<RenderOptions, "longEdge" | "view" | "within">;

/** All of the frame, at the scale of the view or as large as it may be. */
function wholeOf(
  { size }: Framing,
  { view, longEdge, within }: Extent,
  largestSide: number,
): Size {
  if (view) return scaleSize(size, view.scale);
  const longest = Math.min(longEdge, largestSide);
  if (!within) return fitSize(size.width, size.height, longest);
  const scale = Math.min(
    ...[1, longest / Math.max(size.width, size.height)],
    ...[within.width / size.width, within.height / size.height],
  );
  return scaleSize(size, scale);
}

/** A drawing, and the part of it that is asked for. */
export interface Plan {
  readonly subject: Subject;
  readonly area: Area;
}

/** Where to draw, which is more than is seen: what is around changes it. */
export function planOf(
  photo: LoadedPhoto,
  chosen: Chosen,
  extent: Extent,
  largestSide: number,
): Plan {
  const { graph, plugins } = chosen;
  const frame = framingOf(graph, plugins, photo);
  const whole = wholeOf(frame, extent, largestSide);
  const seen = extent.view ?? { left: 0, top: 0, ...whole };
  const area = clampArea(seen, whole);
  const scale = whole.width / frame.size.width;
  const drawnPhoto = {
    width: photo.width * scale,
    height: photo.height * scale,
  };
  const reach = reachOf(graph, plugins, { photo: drawnPhoto, scale });
  const drawn = growArea(area, inSteps(reach), whole);
  const placement = { frame, whole, area: drawn, scale, drawnPhoto };
  return { subject: { photo, chosen, placement }, area };
}
