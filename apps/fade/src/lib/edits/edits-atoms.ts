import type { EditCommand } from "./edit-commands";
import type { Branch, Graph, Layer, Step } from "./edit-graph";
import type { PhotoEdits } from "./edits";
import { Effect, Equal, Result } from "effect";
import {
  family,
  keepAlive,
  make,
  withEquality,
  writable,
} from "effect/reactivity/Atom";
import { withoutCut } from "../crop/crop";
import { findPlugin } from "../plugins/plugins";
import { run } from "./edit-commands";
import {
  drawnGraph,
  filterSteps,
  layersIn,
  nodeOf,
  placesIn,
} from "./edit-graph";
import {
  globalLayer,
  GlobalLayerId,
  globalLayerOf,
  systemStamp,
} from "./edits";

export interface ActiveEdits {
  readonly key: string;
  readonly edits: PhotoEdits;
  /** What storage holds, so loading a photo does not save it again. */
  readonly saved: PhotoEdits;
}

/** The edits of the photo on screen; `null` until they have loaded. */
export const activeEditsAtom = keepAlive(make<ActiveEdits | null>(null));

const selectedIdAtom = keepAlive(make(GlobalLayerId));

export const stackAtom = make(
  (get): Graph =>
    get(activeEditsAtom)?.edits.draft ?? [globalLayer],
);

/**
 * What is chosen in the graph: an overlay, a split, or a branch with nothing in
 * it yet. The first overlay if the choice is gone.
 */
export const selectedNodeAtom = make((get): Step | Branch => {
  const graph = get(stackAtom);
  return nodeOf(graph, get(selectedIdAtom)) ?? graph[0] ?? globalLayer;
});

/** The overlay the panel edits, if one is chosen. */
export const selectedLayerAtom = make((get): Layer | null => {
  const node = get(selectedNodeAtom);
  return "modules" in node ? node : null;
});

/** Whether edits have loaded, and whether an overlay is chosen in them. */
export const isLoadingEditsAtom = make((get) => get(activeEditsAtom) === null);
export const hasLayerAtom = make((get) => get(selectedLayerAtom) !== null);

/**
 * The settings of one module, and the overlay that it changes: the lens is that
 * of the whole photo, and all else is for the chosen one. It stays the same
 * while other modules change, so that one slider does not draw all others anew.
 */
export const moduleLayerAtom = family((module: string) =>
  make((get) => {
    const isWhole = findPlugin(module)?.kind === "lens";
    const layer = isWhole
      ? globalLayerOf(get(stackAtom))
      : get(selectedLayerAtom);
    if (!layer) return null;
    const { [module]: settings = {} } = layer.modules;
    return { id: layer.id, name: layer.name, settings };
  }).pipe(withEquality(Equal.equals)),
);

export const overlaysAtom = make((get) => drawnGraph(get(stackAtom)));

/** Whether the photo is shown with what is cut off, to change that. */
export const isCroppingAtom = keepAlive(make(false));

/** Whether a click on the photo heals a spot. */
export const isRetouchingAtom = keepAlive(make(false));

/** What picking a color from the photo does to the range, while it is on. */
export type PickMode = "replace" | "add";
export const pickModeAtom = keepAlive(make<PickMode | null>(null));

/** Whether the photo shows what the selected overlay covers. */
export const isMaskShownAtom = keepAlive(make(false));

/** Which of the overlays that are drawn to show the mask of. */
const shownMaskAtom = make((get): number | undefined => {
  const layer = get(selectedLayerAtom);
  if (!layer) return undefined;
  const { id, mask, modules, range } = layer;
  // Until it changes the photo, painting or picking would show nothing.
  const isBlank =
    (mask.kind === "brush" || range !== undefined) &&
    Object.keys(modules).length === 0;
  if ((mask.kind === "all" && !range) || get(isCroppingAtom)) return undefined;
  if (get(isRetouchingAtom)) return undefined;
  if (!isBlank && !get(isMaskShownAtom)) return undefined;
  const visible = filterSteps(get(stackAtom), (step) => step.visible);
  const drawn = layersIn(visible);
  const index = drawn.findIndex((layer) => layer.id === id);
  return index < 0 ? undefined : index;
});

/** What to draw, and of which photo; `null` until its edits have loaded. */
export const shownEditsAtom = make((get) => {
  const active = get(activeEditsAtom);
  if (!active) return null;
  const overlays = get(overlaysAtom);
  return {
    key: active.key,
    maskOf: get(shownMaskAtom),
    overlays: get(isCroppingAtom) ? withoutCut(overlays) : overlays,
  };
});

/** A command that need not say which overlay it is for. */
type ForSelected<C> = C extends { layer: string }
  ? Omit<C, "layer"> & { readonly layer?: string }
  : C;

/** What the panel does: a command, for the selected overlay unless it says. */
export type EditAction =
  | ForSelected<EditCommand>
  | { readonly _tag: "select"; readonly id: string };

/** The command, or null if it is for an overlay and none is chosen. */
function toCommand(
  action: Exclude<EditAction, { _tag: "select" }>,
  selected: Layer | null,
): EditCommand | null {
  if (action._tag !== "adjust" && action._tag !== "applyModules") return action;
  const layer = action.layer ?? selected?.id;
  return layer === undefined ? null : { ...action, layer };
}

/** What to choose after a change: what is new, or what was before the rest. */
function chosenAfter(before: Graph, after: Graph, chosen: string): string {
  const known = new Set(placesIn(before));
  const added = placesIn(after).filter((id) => !known.has(id));
  const isNode = (id: string) => nodeOf(after, id) !== undefined;
  const fresh = added.find(isNode);
  if (fresh !== undefined) return fresh;
  if (isNode(chosen)) return chosen;
  const places = placesIn(before);
  const earlier = places.slice(0, places.indexOf(chosen)).reverse();
  return earlier.find(isNode) ?? chosen;
}

const ChangesGraph: ReadonlySet<EditAction["_tag"]> = new Set([
  "addLayer",
  "addSplit",
  "addBranch",
  "removeStep",
  "removeBranch",
  "joinSplit",
]);

/** Every edit goes through here. Edits made before a photo loads are ignored. */
export const editActionAtom = writable(
  (get) => get(activeEditsAtom),
  (ctx, action: EditAction) => {
    if (action._tag === "select") {
      ctx.set(selectedIdAtom, action.id);
      ctx.set(pickModeAtom, null);
      return;
    }
    const active = ctx.get(activeEditsAtom);
    const command = toCommand(action, ctx.get(selectedLayerAtom));
    if (!active || !command) return;
    const result = run(active.edits, command, systemStamp);
    if (Result.isFailure(result)) {
      // The panel only offers what can be done, so this is a mistake in it.
      Effect.runFork(Effect.logError("An edit was refused:", result.failure));
      return;
    }
    const edits = result.success;
    if (edits === active.edits) return;
    const { id } = ctx.get(selectedNodeAtom);
    ctx.set(activeEditsAtom, { ...active, edits });
    if (ChangesGraph.has(action._tag)) {
      const { draft } = active.edits;
      ctx.set(selectedIdAtom, chosenAfter(draft, edits.draft, id));
      ctx.set(pickModeAtom, null);
    }
  },
);
