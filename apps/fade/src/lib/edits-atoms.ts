import type { EditCommand } from "./edit-commands";
import type { Graph, Layer } from "./edit-graph";
import type { PhotoEdits } from "./edits";
import { Effect, Result } from "effect";
import { keepAlive, make, writable } from "effect/reactivity/Atom";
import { withoutCut } from "./crop";
import { run } from "./edit-commands";
import { drawnGraph, filterSteps, layersIn } from "./edit-graph";
import { globalLayer, GlobalLayerId, systemStamp } from "./edits";

export interface ActiveEdits {
  readonly key: string;
  readonly edits: PhotoEdits;
  /** What storage holds, so loading a photo does not save it again. */
  readonly saved: PhotoEdits;
}

/** The edits of the photo on screen; `null` until they have loaded. */
export const activeEditsAtom = keepAlive(make<ActiveEdits | null>(null));

const selectedLayerIdAtom = keepAlive(make(GlobalLayerId));

const stackAtom = make(
  (get): Graph =>
    get(activeEditsAtom)?.edits.draft ?? [globalLayer],
);

/** The overlay the panel edits: the global one if the selection is gone. */
export const selectedLayerAtom = make((get): Layer => {
  const layers = layersIn(get(stackAtom));
  const id = get(selectedLayerIdAtom);
  return layers.find((layer) => layer.id === id) ?? layers[0] ?? globalLayer;
});

export const overlaysAtom = make((get) => drawnGraph(get(stackAtom)));

/** Whether the photo is shown with what is cut off, to change that. */
export const isCroppingAtom = keepAlive(make(false));

/** Whether a click on the photo heals a spot. */
export const isRetouchingAtom = keepAlive(make(false));

/** Whether the mask of the selected overlay shows as a red veil. */
export const isMaskShownAtom = keepAlive(make(false));

/** Which of the overlays that are drawn to show the mask of. */
const shownMaskAtom = make((get): number | undefined => {
  const { id, mask, modules } = get(selectedLayerAtom);
  // Until it changes the photo, painting would otherwise show nothing.
  const isBlank = mask.kind === "brush" && Object.keys(modules).length === 0;
  if (mask.kind === "all" || get(isCroppingAtom)) return undefined;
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

/** A command without the overlay it is for. */
type ForSelected<C> = C extends unknown ? Omit<C, "layer"> : never;

/** What the panel does: a command, for the selected overlay unless it says. */
export type EditAction =
  | Exclude<EditCommand, { layer: string }>
  | ForSelected<Extract<EditCommand, { layer: string }>>
  | { readonly _tag: "selectLayer"; readonly id: string };

const toCommand = (
  action: Exclude<EditAction, { _tag: "selectLayer" }>,
  layer: string,
): EditCommand =>
  action._tag === "adjust" || action._tag === "applyModules"
    ? { ...action, layer }
    : action;

/** Every edit goes through here. Edits made before a photo loads are ignored. */
export const editActionAtom = writable(
  (get) => get(activeEditsAtom),
  (ctx, action: EditAction) => {
    if (action._tag === "selectLayer") {
      ctx.set(selectedLayerIdAtom, action.id);
      return;
    }
    const active = ctx.get(activeEditsAtom);
    if (!active) return;
    const command = toCommand(action, ctx.get(selectedLayerAtom).id);
    const result = run(active.edits, command, systemStamp);
    if (Result.isFailure(result)) {
      // The panel only offers what can be done, so this is a mistake in it.
      Effect.runFork(Effect.logError("An edit was refused:", result.failure));
      return;
    }
    const edits = result.success;
    if (edits === active.edits) return;
    ctx.set(activeEditsAtom, { ...active, edits });
    const before = new Set(layersIn(active.edits.draft).map(({ id }) => id));
    const added = layersIn(edits.draft).find(({ id }) => !before.has(id));
    if (action._tag === "addLayer" && added) {
      ctx.set(selectedLayerIdAtom, added.id);
    }
  },
);
