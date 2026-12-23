import type { CropParams, ModuleSettings, Spot } from "@shikanime-studio/images";
import type {
  Layer,
  LayerPatch,
  NewLayerKind,
  PhotoEdits,
} from "./edits";
import { crop as cropPlugin } from "@shikanime-studio/images";
import { keepAlive, make, writable } from "effect/reactivity/Atom";
import { withoutCut } from "./crop";
import {
  addLayer,
  commit,
  forkFrom,
  globalLayer,
  GlobalLayerId,
  patchLayer,
  removeLayer,
  restore,
  setModules,
  setParam,
  setSpots,
  switchFork,
  systemStamp,
  visibleOverlays,
} from "./edits";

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
  (get): readonly Layer[] =>
    get(activeEditsAtom)?.edits.draft ?? [globalLayer],
);

/** The overlay the panel edits: the global one if the selection is gone. */
export const selectedLayerAtom = make((get): Layer => {
  const stack = get(stackAtom);
  const id = get(selectedLayerIdAtom);
  return stack.find((layer) => layer.id === id) ?? stack[0] ?? globalLayer;
});

export const overlaysAtom = make((get) => visibleOverlays(get(stackAtom)));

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
  const drawn = get(stackAtom).filter(({ visible }) => visible);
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

export type EditAction =
  | {
      readonly _tag: "adjust";
      readonly module: string;
      readonly param: string;
      readonly value: number;
    }
  | { readonly _tag: "crop"; readonly patch: Partial<CropParams> }
  | { readonly _tag: "heal"; readonly spots: readonly Spot[] }
  | { readonly _tag: "applyModules"; readonly modules: ModuleSettings }
  | {
      readonly _tag: "patchLayer";
      readonly id: string;
      readonly patch: LayerPatch;
    }
  | { readonly _tag: "addLayer"; readonly kind: NewLayerKind }
  | { readonly _tag: "removeLayer"; readonly id: string }
  | { readonly _tag: "selectLayer"; readonly id: string }
  | { readonly _tag: "restore"; readonly version: string }
  | { readonly _tag: "fork"; readonly version: string }
  | { readonly _tag: "switchFork"; readonly fork: string }
  | { readonly _tag: "commit" };

function reduce(
  edits: PhotoEdits,
  layer: Layer,
  action: Exclude<EditAction, { _tag: "selectLayer" }>,
): PhotoEdits {
  switch (action._tag) {
    case "adjust":
      return setParam(
        edits,
        layer.id,
        action.module,
        action.param,
        action.value,
      );
    case "crop":
      // A photo has one crop, whichever overlay is being edited.
      return Object.entries(action.patch).reduce(
        (all, [param, value]) =>
          setParam(all, GlobalLayerId, cropPlugin.id, param, value),
        edits,
      );
    case "heal":
      return setSpots(edits, action.spots);
    case "applyModules":
      return setModules(edits, layer.id, action.modules);
    case "patchLayer":
      return patchLayer(edits, action.id, action.patch);
    case "addLayer":
      return addLayer(edits, action.kind, systemStamp);
    case "removeLayer":
      return removeLayer(edits, action.id);
    case "restore":
      return restore(edits, action.version, systemStamp);
    case "fork":
      return forkFrom(edits, action.version, systemStamp);
    case "switchFork":
      return switchFork(edits, action.fork, systemStamp);
    case "commit":
      return commit(edits, systemStamp);
  }
}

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
    const edits = reduce(active.edits, ctx.get(selectedLayerAtom), action);
    if (edits === active.edits) return;
    ctx.set(activeEditsAtom, { ...active, edits });
    const added = edits.draft.at(-1);
    if (action._tag === "addLayer" && added) {
      ctx.set(selectedLayerIdAtom, added.id);
    }
  },
);
