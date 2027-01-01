import type { FnContext } from "effect/reactivity/Atom";
import type { CurveId } from "../edits/curve-picks";
import type { Graph } from "../edits/edit-graph";
import type { Point } from "../photos/zoom";
import { inputOf, paramValues, rangeOf } from "@shikanime-studio/images";
import { Effect } from "effect";
import { make } from "effect/reactivity/Atom";
import { PAGE_POLICY } from "../config";
import {
  curveOf,
  graphBefore,
  guardsOf,
  meanColor,
  pickPoint,
  placeOnCurve,
  plotCurveOf,
} from "../edits/curve-picks";
import { drawnGraph, drawnPlaceOf, filterSteps } from "../edits/edit-graph";
import {
  chosenPointAtom,
  editActionAtom,
  editedLayerAtom,
  isFramingAtom,
  pickModeAtom,
  selectedLayerAtom,
  stackAtom,
} from "../edits/edits-atoms";
import { selectedItemAtom } from "../photos/gallery-atoms";
import { openPhotoAtom } from "../photos/photo-atoms";
import { engineRuntime } from "../photos/photo-engine";
import { pluginsAtom } from "../plugins/plugin-atoms";
import { workspaceAtom } from "../workspace/workspace-atoms";
import { hasSteps } from "../workspace/workspaces";
import { colorsNear } from "./color-picks";

/** Whether pointing at the photo picks colors for the chosen step. */
export const isPickingAtom = make((get) => {
  const layer = get(selectedLayerAtom);
  const isBusy = !hasSteps(get(workspaceAtom)) || get(isFramingAtom);
  const mode = get(pickModeAtom);
  if (isBusy || !layer?.visible || mode === null) return false;
  return layer.range !== undefined;
});

const visibleSteps = (graph: Graph) =>
  filterSteps(graph, (step) => step.visible);

function pixelsOf(bitmap: ImageBitmap): Uint8ClampedArray {
  const { width, height } = bitmap;
  const context = new OffscreenCanvas(width, height).getContext("2d")!;
  context.drawImage(bitmap, 0, 0);
  bitmap.close();
  return context.getImageData(0, 0, width, height).data;
}

export interface Pick {
  /** Where, as fractions of the frame. */
  readonly places: readonly Point[];
  /** Whether to add to the range, whatever the button says. */
  readonly isAdding: boolean;
}

export interface CurvePick {
  readonly places: readonly Point[];
  readonly curve: CurveId;
}

/** The colors at these places, of what an overlay is given to change. */
const colorsBefore = Effect.fnUntraced(function* (
  get: FnContext,
  graph: Graph,
  place: number,
  places: readonly Point[],
) {
  const item = get(selectedItemAtom);
  if (!item || place < 0) return [];
  const { photo } = yield* get.result(openPhotoAtom(item));
  const { bitmap } = yield* photo.render({
    overlays: inputOf(drawnGraph(graph), place),
    options: { longEdge: PAGE_POLICY.edge.colors },
  });
  const size = { width: bitmap.width, height: bitmap.height };
  return colorsNear(pixelsOf(bitmap), size, places);
}, Effect.scoped);

/** Take these colors for the range of the chosen step. */
const pickRange = Effect.fnUntraced(function* (get: FnContext, pick: Pick) {
  const layer = get(selectedLayerAtom);
  if (!layer?.range) return;
  const { id } = layer;
  const visible = visibleSteps(get(stackAtom));
  const place = drawnPlaceOf(visible, id);
  const isAdding = pick.isAdding || get(pickModeAtom) === "add";
  const colors = yield* colorsBefore(get, visible, place, pick.places);
  const now = get(selectedLayerAtom);
  // Another step may be chosen by now, or this one be for all colors again.
  if (colors.length === 0 || now?.id !== id || !now.range) return;
  const { softness, inverted } = now.range;
  const range = isAdding
    ? rangeOf(colors, now.range)
    : { ...rangeOf(colors), softness, inverted };
  get.set(editActionAtom, { _tag: "patchLayer", id, patch: { range } });
});

/** The color at these places of what a module of the edited step is given. */
export const colorGiven = Effect.fnUntraced(function* (
  get: FnContext,
  module: string,
  places: readonly Point[],
) {
  const layer = get(editedLayerAtom);
  const plugins = get(pluginsAtom);
  const at = plugins.findIndex(({ id }) => id === module);
  const plugin = plugins[at];
  if (!layer || !plugin) return null;
  const earlier = new Set(plugins.slice(0, at).map(({ id }) => id));
  const visible = visibleSteps(get(stackAtom));
  const before = graphBefore(visible, layer.id, (one) => earlier.has(one));
  const color = meanColor(
    yield* colorsBefore(get, before.graph, before.place, places),
  );
  const now = get(editedLayerAtom);
  // Another step may be chosen by now.
  if (!color || now?.id !== layer.id) return null;
  return { color, plugin, values: paramValues(plugin, now.modules) };
});

/** Put a point for these colors on a curve of the edited step. */
const pickForCurve = Effect.fnUntraced(function* (
  get: FnContext,
  { places, curve }: CurvePick,
) {
  const given = yield* colorGiven(get, curve.module, places);
  const control = given && curveOf(given.plugin, curve);
  if (!control) return;
  const { color, plugin, values } = given;
  const x = placeOnCurve(control, color);
  // A gray has no hue. The words under the curve ask for a color again.
  if (x === null) return get.set(chosenPointAtom, null);
  const picked = pickPoint(
    (now) => plotCurveOf(plugin, control, now),
    values,
    x,
    guardsOf(control),
  );
  if (!picked) return;
  for (const [param, value] of Object.entries(picked.changes)) {
    get.set(editActionAtom, {
      ...{ _tag: "adjust", module: plugin.id, param, value },
    });
  }
  get.set(chosenPointAtom, { curve, slot: picked.slot });
});

/** Says in the log that a color could not be read. */
export const logUnread = Effect.tapError((error: unknown) =>
  Effect.logError("Could not read the colors of the photo:", error),
);

/**
 * Take the colors at these places for the range of the chosen step. They are
 * read from what that is given to change, and not from what is on screen, where
 * it may have changed them already.
 */
export const pickColorsAtom = engineRuntime.fn((pick: Pick, get) =>
  pickRange(get, pick).pipe(logUnread),
);

/** The same for a point on a curve. */
export const pickForCurveAtom = engineRuntime.fn((pick: CurvePick, get) =>
  pickForCurve(get, pick).pipe(logUnread),
);
