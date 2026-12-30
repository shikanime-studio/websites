import type { FnContext } from "effect/reactivity/Atom";
import type { CurveId } from "../edits/curve-picks";
import type { Graph } from "../edits/edit-graph";
import type { Point } from "../photos/zoom";
import {
  inputOf,
  paramsOf,
  paramValues,
  rangeOf,
} from "@shikanime-studio/images";
import { Effect } from "effect";
import { make } from "effect/reactivity/Atom";
import {
  curveOf,
  graphAfter,
  graphBefore,
  guardsOf,
  meanColor,
  pickPoint,
  placeOnCurve,
  plotCurveOf,
} from "../edits/curve-picks";
import { drawnGraph, filterSteps, layersIn } from "../edits/edit-graph";
import {
  chosenPointAtom,
  editActionAtom,
  isFramingAtom,
  pickModeAtom,
  selectedLayerAtom,
  stackAtom,
} from "../edits/edits-atoms";
import { staysIn } from "../edits/transactions";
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
  return typeof mode === "object" || layer.range !== undefined;
});

const visibleSteps = (graph: Graph) =>
  filterSteps(graph, (step) => step.visible);

/** Large enough to tell colors apart, and small enough to even out noise. */
const PickLongEdge = 1024;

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
    options: { longEdge: PickLongEdge },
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
  const place = layersIn(visible).findIndex((one) => one.id === id);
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

/** Put a point for these colors on a curve of the chosen step. */
const pickForCurve = Effect.fnUntraced(function* (
  get: FnContext,
  { places }: Pick,
  curve: CurveId,
) {
  const layer = get(selectedLayerAtom);
  const plugins = get(pluginsAtom);
  const at = plugins.findIndex(({ id }) => id === curve.module);
  const plugin = plugins[at];
  const control = plugin && curveOf(plugin, curve);
  if (!layer || !control) return;
  const { id } = layer;
  const earlier = new Set(plugins.slice(0, at).map((one) => one.id));
  const visible = visibleSteps(get(stackAtom));
  const [param] = paramsOf(control);
  // What is done to the whole photo gets a step of its own, after this one.
  const before =
    param !== undefined && staysIn(layer, plugin, param)
      ? graphBefore(visible, id, (module) => earlier.has(module))
      : graphAfter(visible, id);
  const color = meanColor(
    yield* colorsBefore(get, before.graph, before.place, places),
  );
  const x = color && placeOnCurve(control, color);
  const now = get(selectedLayerAtom);
  if (now?.id !== id) return;
  // A gray has no hue. The words under the curve ask for a color again.
  if (x === null) return get.set(chosenPointAtom, null);
  const picked = pickPoint(
    (values) => plotCurveOf(plugin, control, values),
    paramValues(plugin, now.modules),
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
  // A new step is chosen now, which put the pipette down.
  get.set(pickModeAtom, curve);
});

/**
 * Take the colors at these places for the range of the chosen step, or for a
 * curve. They are read from what that is given to change, and not from what is
 * on screen, where it may have changed them already.
 */
export const pickColorsAtom = engineRuntime.fn((pick: Pick, get) => {
  const mode = get(pickModeAtom);
  return (
    typeof mode === "object" && mode
      ? pickForCurve(get, pick, mode)
      : pickRange(get, pick)
  ).pipe(
    Effect.tapError((error) =>
      Effect.logError("Could not read the colors of the photo:", error),
    ),
  );
});
