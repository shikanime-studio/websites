import type { Chosen } from "../ui-atoms";
import type { DraftCommand, EditCommand } from "./edit-commands";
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
import { watched } from "../troubleshooting/watch";
import { chosenAtom, isEditingTogetherAtom } from "../ui-atoms";
import { run } from "./edit-commands";
import {
  drawnGraph,
  filterSteps,
  layersIn,
  nodeOf,
  placesIn,
} from "./edit-graph";
import {
  commit,
  globalLayer,
  GlobalLayerId,
  globalLayerOf,
  shownVersion,
  systemStamp,
} from "./edits";
import { isForAll, withIds } from "./together";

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
  (get): Graph => get(activeEditsAtom)?.edits.draft ?? [globalLayer],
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
    const { id, name, picture } = layer;
    return { id, name, picture, settings };
  }).pipe(withEquality(Equal.equals)),
);

export const overlaysAtom = make((get) => drawnGraph(get(stackAtom)));

/** Whether the photo is shown with what is cut off, to change that. */
export const isCroppingAtom = keepAlive(make(false));

/** Whether a click on the photo heals a spot. */
export const isRetouchingAtom = keepAlive(make(false));

/** Whether a stroke over the photo bends it. */
export const isReshapingAtom = keepAlive(make(false));

/** Whether a tool for the whole photo is in hand, which goes before a mask's. */
export const isFramingAtom = make(
  (get) => get(isCroppingAtom) || get(isRetouchingAtom) || get(isReshapingAtom),
);

/** What picking a color from the photo does to the range, while it is on. */
export type PickMode = "replace" | "add";
export const pickModeAtom = keepAlive(make<PickMode | null>(null));

/** Whether the photo shows what the selected overlay covers. */
export const isMaskShownAtom = keepAlive(make(false));

/** The step that the pointer rests on, to show what it covers. */
export const pointedStepAtom = make<string | null>(null);

/** The step that was changed since it was chosen, also if to nothing again. */
const triedStepAtom = keepAlive(make<string | null>(null));

/** Whether a step is for a part of the photo, and not for all of it. */
const isLimited = ({ mask, range }: Layer) =>
  mask.kind !== "all" || range !== undefined;

/** The overlay whose mask is asked for. The one that is pointed at goes first. */
const revealedLayerAtom = make((get): Layer | null => {
  const pointed = get(pointedStepAtom);
  const step = pointed === null ? undefined : nodeOf(get(stackAtom), pointed);
  if (step && "modules" in step && isLimited(step)) return step;
  const layer = get(selectedLayerAtom);
  if (!layer || !isLimited(layer)) return null;
  // Until it changes the photo, there would be nothing to see of it. A slider
  // that only passes its middle is no reason to show it again.
  const isBlank =
    Object.keys(layer.modules).length === 0 && get(triedStepAtom) !== layer.id;
  return isBlank || get(isMaskShownAtom) ? layer : null;
});

/** Which of the overlays that are drawn to show the mask of. */
const shownMaskAtom = make((get): number | undefined => {
  const revealed = get(revealedLayerAtom);
  if (!revealed || get(isFramingAtom)) return undefined;
  const { id } = revealed;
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

/** Edits of the photo on screen that the others chosen with it are to have. */
export interface WaitingEdits {
  readonly key: string;
  readonly chosen: Chosen;
  /** The version of the photo on screen that they started from. */
  readonly before: string;
  /** The one with all of them, once something else was done to the photo. */
  readonly after?: string;
  readonly commands: readonly DraftCommand[];
}

/** Those that rest for a moment, so that a drag of a slider goes as one. */
export const waitingEditsAtom = keepAlive(make<readonly WaitingEdits[]>([]));

/**
 * Note a command for the other photos. A list of commands starts and ends with
 * a version, so that all photos can go back to where they were. Answers with
 * the edits to run it on, and what waits once it has run.
 */
function noteForOthers(
  waiting: readonly WaitingEdits[],
  { key, edits }: ActiveEdits,
  command: EditCommand,
  chosen: Chosen | null,
): { base: PhotoEdits; waiting: readonly WaitingEdits[] } {
  const last = waiting.at(-1);
  const open = last?.key === key && last.after === undefined ? last : null;
  const shared = chosen && isForAll(command) ? { chosen, command } : null;
  if (open && open.chosen === shared?.chosen) {
    const commands = [...open.commands, shared.command];
    return {
      base: edits,
      waiting: [...waiting.slice(0, -1), { ...open, commands }],
    };
  }
  if (!open && !shared) return { base: edits, waiting };
  const base = commit(edits, systemStamp);
  const { id } = shownVersion(base);
  return {
    base,
    waiting: [
      ...(open ? [...waiting.slice(0, -1), { ...open, after: id }] : waiting),
      ...(shared
        ? [
            {
              key,
              before: id,
              chosen: shared.chosen,
              commands: [shared.command],
            },
          ]
        : []),
    ],
  };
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
      ctx.set(triedStepAtom, null);
      ctx.set(pickModeAtom, null);
      return;
    }
    const active = ctx.get(activeEditsAtom);
    const asked = toCommand(action, ctx.get(selectedLayerAtom));
    if (!active || !asked) return;
    const command = withIds(asked, systemStamp);
    const chosen = ctx.get(chosenAtom);
    const { base, waiting } = noteForOthers(
      ctx.get(waitingEditsAtom),
      active,
      command,
      chosen.size > 1 && ctx.get(isEditingTogetherAtom) ? chosen : null,
    );
    const result = run(base, command, systemStamp);
    if (Result.isFailure(result)) {
      // The panel only offers what can be done, so this is a mistake in it.
      Effect.runFork(
        watched(Effect.logError("An edit was refused:", result.failure)),
      );
      return;
    }
    const edits = result.success;
    if (edits === active.edits) return;
    ctx.set(waitingEditsAtom, waiting);
    const { id } = ctx.get(selectedNodeAtom);
    ctx.set(activeEditsAtom, { ...active, edits });
    if (command._tag === "adjust") ctx.set(triedStepAtom, command.layer);
    if (ChangesGraph.has(action._tag)) {
      const { draft } = active.edits;
      ctx.set(selectedIdAtom, chosenAfter(draft, edits.draft, id));
      ctx.set(pickModeAtom, null);
    }
  },
);
