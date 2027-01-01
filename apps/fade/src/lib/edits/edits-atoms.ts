import type { Writable } from "effect/reactivity/Atom";
import type { Chosen } from "../ui-atoms";
import type { CurveId } from "./curve-picks";
import type { DraftCommand, EditCommand } from "./edit-commands";
import type { Branch, Graph, Layer, Step } from "./edit-graph";
import type { PhotoEdits } from "./edits";
import type { PresetLook } from "./preset-step";
import { Duration, Effect, Equal, Option, Result } from "effect";
import {
  family,
  keepAlive,
  make,
  withEquality,
  writable,
} from "effect/reactivity/Atom";
import { PAGE_POLICY } from "../config";
import { withoutCut } from "../crop/crop";
import { findPlugin } from "../plugins/plugins";
import { lookWith } from "../presets/look-of-photo";
import { watched } from "../troubleshooting/watch";
import { chosenAtom } from "../ui-atoms";
import { run } from "./edit-commands";
import {
  drawnGraph,
  drawnPlaceOf,
  filterSteps,
  graphUpTo,
  isMasked,
  isSplit,
  layersIn,
  nodeOf,
  placesIn,
  stepsIn,
} from "./edit-graph";
import {
  commit,
  commitAs,
  freeName,
  globalLayer,
  GlobalLayerId,
  shownVersion,
  systemStamp,
} from "./edits";
import { holderOf, isCropStep, isPhotoPart } from "./photo-parts";
import { presetLookOf, presetStepOf, withPreset } from "./preset-step";
import { subjectOf } from "./subjects";
import { isForAll, withIds } from "./together";
import { editedStep, lastForPhoto, stepFor } from "./transactions";

export interface ActiveEdits {
  readonly key: string;
  readonly edits: PhotoEdits;
  /** What storage holds, so loading a photo does not save it again. */
  readonly saved: PhotoEdits;
}

/** The edits of the photo on screen; `null` until they have loaded. */
export const activeEditsAtom = keepAlive(make<ActiveEdits | null>(null));

const versionsAtom = make((get) => get(activeEditsAtom)?.edits.versions);

/** What the draft is known by once it is a version, and until then to the list. */
export const draftIdAtom = keepAlive(
  make((get) => {
    get(versionsAtom);
    return crypto.randomUUID();
  }),
);

/**
 * What was worked on last, and on which photo. Nothing after undoing: what is
 * done next goes on from there, whatever it is.
 */
export const lastSubjectAtom = keepAlive(
  make<{ readonly key: string; readonly subject: string } | null>(null),
);

const selectedIdAtom = keepAlive(make<string | null>(null));

export const stackAtom = make(
  (get): Graph => get(activeEditsAtom)?.edits.draft ?? [globalLayer],
);

/**
 * What is chosen in the graph: an overlay, a split, or a branch with nothing in
 * it yet. The last step for the whole photo if nothing is, or the choice is gone.
 */
export const selectedNodeAtom = make((get): Step | Branch => {
  const [graph, id] = [get(stackAtom), get(selectedIdAtom)];
  return (id === null ? undefined : nodeOf(graph, id)) ?? lastForPhoto(graph);
});

/** The overlay that is chosen, if it is one. */
export const selectedLayerAtom = make((get): Layer | null => {
  const node = get(selectedNodeAtom);
  return "modules" in node ? node : null;
});

/** The overlay that the tools change, which may be another: see `transactions.ts`. */
export const editedLayerAtom = make((get): Layer | null => {
  const chosen = get(selectedLayerAtom);
  return chosen && editedStep(get(stackAtom), chosen);
});

/** Whether edits have loaded, and whether an overlay is chosen in them. */
export const isLoadingEditsAtom = make((get) => get(activeEditsAtom) === null);
export const hasLayerAtom = make((get) => get(selectedLayerAtom) !== null);

/** The step of the photo's preset, if it has one. */
export const presetStepAtom = make(
  (get): Layer | null => presetStepOf(get(stackAtom)) ?? null,
);

/**
 * What a pointer or the keyboard rests on, to see it on the photo: a preset,
 * none of them, or the one that the photo has.
 */
export type PointedPreset = PresetLook | "none" | "given";
export const pointedPresetAtom = make<PointedPreset | null>(null);

/** The preset whose settings the sliders show with those of the chosen step. */
const pointedLayerAtom = make((get): Layer | null => {
  const pointed = get(pointedPresetAtom);
  if (pointed === null || pointed === "none") return null;
  if (pointed === "given") return get(presetStepAtom);
  return { ...globalLayer, modules: presetLookOf(pointed.modules) };
});

/** Where the sliders are while a preset is pointed at. Nothing is changed. */
function shownSettings(layer: Layer, module: string, tried: Layer | null) {
  const { [module]: own = {} } = layer.modules;
  // A mask has a part of the photo, and a preset is for all of it.
  return tried && !isMasked(layer) ? lookWith(module, own, tried) : own;
}

/**
 * The settings of one module, and the overlay that it changes: the lens is that
 * of the whole photo, and all else is for the edited one. It stays the
 * same while other modules change, so that one slider does not draw all others anew.
 * What is `shown` differs from its settings while a preset is pointed at.
 */
export const moduleLayerAtom = family((module: string) =>
  make((get) => {
    const isWhole = findPlugin(module)?.kind === "lens";
    const edited = get(editedLayerAtom);
    const layer = isWhole
      ? (holderOf(get(stackAtom), "lens") ?? globalLayer)
      : edited;
    if (!layer) return null;
    const { [module]: settings = {} } = layer.modules;
    const { id, picture } = layer;
    const shown = shownSettings(layer, module, get(pointedLayerAtom));
    const { [module]: names = {} } = layer.names ?? {};
    return { id, picture, settings, shown, names };
  }).pipe(withEquality(Equal.equals)),
);

export const overlaysAtom = make((get) => {
  const pointed = get(pointedPresetAtom);
  const graph = get(stackAtom);
  if (pointed === null || pointed === "given") return drawnGraph(graph);
  return drawnGraph(withPreset(graph, pointed === "none" ? null : pointed));
});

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

/** What picking a color from the photo does to the range of the step. */
export type PickMode = "replace" | "add";
export const pickModeAtom = keepAlive(make<PickMode | null>(null));

/** A step of the graph on screen, or a graph of its own, such as a version's. */
export type Look = { readonly step: string } | { readonly graph: Graph };

/** Whose small picture a mouse rests on, to see it on the photo itself. */
export const lookAtom = make<Look | null>(null);

/** The node that the graph starts from: the photo, which is no step. */
export const PhotoNodeId = "photo";

const lastWantedAtom = keepAlive(make<string | null>(null));

/**
 * The last node of the graph that the photo is shown with, if not all of them.
 * The steps after it stay as they are. Any edit and any choice of a step ends
 * that. A tool in hand needs all of them on the photo.
 */
export const shownUpToAtom = writable(
  (get): string | null =>
    get(isFramingAtom) || get(pickModeAtom) !== null
      ? null
      : get(lastWantedAtom),
  (ctx, last: string | null) => {
    if (last !== null) ctx.set(pickModeAtom, null);
    ctx.set(lastWantedAtom, last);
  },
);

/** What the photo is shown with in place of all edits. The first node has none. */
const lookedGraphAtom = make((get): Graph | null => {
  const last = get(shownUpToAtom);
  const look = get(lookAtom) ?? (last === null ? null : { step: last });
  if (!look) return null;
  return "graph" in look
    ? look.graph
    : (graphUpTo(get(stackAtom), look.step) ?? []);
});

/** The edits that are on the photo now. What is pointed at goes first. */
export const shownOverlaysAtom = make((get) => {
  const pointed = get(pointedPresetAtom);
  if (pointed !== null && pointed !== "given") return get(overlaysAtom);
  const looked = get(lookedGraphAtom);
  return looked ? drawnGraph(looked) : get(overlaysAtom);
});

/** The point of a curve that was last taken hold of. */
export const chosenPointAtom = make<{
  readonly curve: CurveId;
  readonly slot: number;
} | null>(null);

/**
 * Whether what is drawn over the photo is in sight: shapes, spots and masks.
 * Who takes the tool for spots has to see them, and can still put them away.
 */
export const areMarksShownAtom: Writable<boolean> = keepAlive(
  writable(
    (get) =>
      get(isRetouchingAtom) ||
      Option.getOrElse(get.self<boolean>(), () => true),
    (ctx, areShown: boolean) => {
      // Only what has been read hears of the tool.
      ctx.get(areMarksShownAtom);
      ctx.setSelf(areShown);
    },
  ),
);

const isMaskKeptAtom = keepAlive(make(false));

/**
 * Whether the photo shows what the selected overlay covers. It is a mark like
 * the others: it goes and comes back with them, and who asks for it gets them.
 */
export const isMaskShownAtom = writable(
  (get) => get(areMarksShownAtom) && get(isMaskKeptAtom),
  (ctx, isShown: boolean) => {
    if (isShown) ctx.set(areMarksShownAtom, true);
    ctx.set(isMaskKeptAtom, isShown);
  },
);

/** The step that the pointer rests on, to show what it covers. */
export const pointedStepAtom = make<string | null>(null);

/** The step that was changed since it was chosen, also if to nothing again. */
const triedStepAtom = keepAlive(make<string | null>(null));

/** The chosen step, if it changes nothing yet: there is nothing to see of it. */
const blankStepAtom = make((get): Layer | null => {
  const layer = get(selectedLayerAtom);
  // A slider that only passes its middle is no reason to say so again.
  return layer &&
    Object.keys(layer.modules).length === 0 &&
    get(triedStepAtom) !== layer.id
    ? layer
    : null;
});

/** Whether the brush is over the photo. */
export const isBrushOverPhotoAtom = make(false);

const lastGlanceAtom = make<{ readonly id: string } | null>(null);

/** The step whose area is shown for a moment: nothing points at it. */
export const glancedStepAtom = writable(
  (get): string | null => {
    const last = get(lastGlanceAtom);
    if (!last) return null;
    const timer = setTimeout(
      () => get.setSelf(null),
      Duration.toMillis(PAGE_POLICY.kept.glance),
    );
    get.addFinalizer(() => clearTimeout(timer));
    return last.id;
  },
  (ctx, id: string | null) =>
    ctx.set(lastGlanceAtom, id === null ? null : { id }),
);

/** Whether a step is chosen that changes a part of the photo. */
export const hasMaskAtom = make((get) => {
  const layer = get(selectedLayerAtom);
  return layer !== null && isMasked(layer);
});

/** The overlay whose mask is asked for. The one that is pointed at goes first. */
const revealedLayerAtom = make((get): Layer | null => {
  const pointed = get(areMarksShownAtom)
    ? (get(pointedStepAtom) ?? get(glancedStepAtom))
    : null;
  const step = pointed === null ? undefined : nodeOf(get(stackAtom), pointed);
  if (step && "modules" in step && isMasked(step)) return step;
  const layer = get(selectedLayerAtom);
  if (!layer || !isMasked(layer)) return null;
  // What is painted has no other mark, until the step does something.
  const isPainted =
    get(isBrushOverPhotoAtom) &&
    layer.mask.kind === "brush" &&
    get(blankStepAtom) !== null;
  return isPainted || get(isMaskShownAtom) ? layer : null;
});

/** Which of the overlays that are drawn to show the mask of. */
const shownMaskAtom = make((get): number | undefined => {
  const revealed = get(revealedLayerAtom);
  const isElsewhere = get(lookedGraphAtom) !== null;
  if (!revealed || get(isFramingAtom) || isElsewhere) return undefined;
  const index = drawnPlaceOf(get(stackAtom), revealed.id);
  return index < 0 ? undefined : index;
});

/** What to draw, and of which photo; `null` until its edits have loaded. */
export const shownEditsAtom = make((get) => {
  const active = get(activeEditsAtom);
  if (!active) return null;
  const overlays = get(shownOverlaysAtom);
  return {
    key: active.key,
    maskOf: get(shownMaskAtom),
    overlays: get(isCroppingAtom) ? withoutCut(overlays) : overlays,
  };
});

type Adjust = Extract<EditCommand, { _tag: "adjust" }>;
type NamePoint = Extract<EditCommand, { _tag: "namePoint" }>;

/**
 * What the panel does: a command, or something that has to find its step first.
 * Without a `layer`, that follows from the chosen one: see `transactions.ts`.
 */
export type EditAction =
  | Exclude<EditCommand, Adjust | NamePoint>
  | (Omit<Adjust, "layer"> & { readonly layer?: string })
  | (Omit<NamePoint, "layer"> & { readonly layer?: string })
  | { readonly _tag: "rename"; readonly id: string; readonly name: string }
  | { readonly _tag: "select"; readonly id: string };

/** Call a step what someone typed, or that with a number if it is taken. */
function renaming(
  graph: Graph,
  id: string,
  wanted: string,
): readonly EditCommand[] {
  const step = stepsIn(graph).find((one) => one.id === id);
  const others = filterSteps(graph, (one) => one.id !== id);
  // What is in a split is not among the others, but has its names too.
  const inside = step && isSplit(step) ? step.branches : [];
  const name = freeName(
    [...others, ...inside.flatMap(({ steps }) => steps)],
    wanted.trim(),
  );
  if (!step || name === "" || name === step.name) return [];
  const _tag = isSplit(step) ? "patchSplit" : "patchLayer";
  return [{ _tag, id, patch: { name } }];
}

/** The commands for this, or none if it is for an overlay and none is chosen. */
function toCommands(
  action: Exclude<EditAction, { _tag: "select" }>,
  graph: Graph,
  selected: Layer | null,
): readonly EditCommand[] {
  switch (action._tag) {
    case "rename":
      return renaming(graph, action.id, action.name);
    case "adjust":
    case "namePoint": {
      const layer =
        action.layer ?? (selected && stepFor(graph, selected, action.module));
      return layer === null ? [] : [{ ...action, layer }];
    }
    default:
      return [action];
  }
}

/**
 * What to choose after a change: what is new, or what was before the rest. A
 * step stays in hand when the photo is cropped or healed meanwhile.
 */
function chosenAfter(before: Graph, after: Graph, chosen: string): string {
  const known = new Set(placesIn(before));
  const added = placesIn(after).filter((id) => !known.has(id));
  const isNode = (id: string) => nodeOf(after, id) !== undefined;
  const fresh = added.find(isNode);
  const isForPart = layersIn(after).some(
    (layer) => layer.id === fresh && isPhotoPart(layer),
  );
  if (isForPart && isNode(chosen)) return chosen;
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
 * What the other photos do for this. A step that this photo had from before is
 * added to those without it, so that its slider works in all of them.
 */
function forOthers(draft: Graph, command: DraftCommand): DraftCommand[] {
  const isForStep =
    command._tag === "adjust" ||
    command._tag === "namePoint" ||
    command._tag === "applyModules";
  if (!isForStep) return [command];
  const { layer: id } = command;
  const step = layersIn(draft).find((layer) => layer.id === id);
  if (!step || id === GlobalLayerId || isMasked(step)) return [command];
  const { name } = step;
  return [{ _tag: "addLayer", kind: "whole", id, name }, command];
}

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
  const shared =
    chosen && isForAll(command)
      ? { chosen, commands: forOthers(edits.draft, command) }
      : null;
  if (open && open.chosen === shared?.chosen) {
    const commands = [...open.commands, ...shared.commands];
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
              commands: shared.commands,
            },
          ]
        : []),
    ],
  };
}

/**
 * Those that show other edits, rather than change them. A preset is not chosen
 * either: what is moved next would go with it once another takes its place.
 */
const KeepsChosen: ReadonlySet<EditAction["_tag"]> = new Set([
  "showVersion",
  "fork",
  "switchFork",
  "applyPreset",
]);

const samePlaces = (before: Graph, after: Graph): boolean =>
  Equal.equals(new Set(placesIn(before)), new Set(placesIn(after)));

/** Whether a command is for the draft, which has to be a version for it. */
const isOfDraft = (command: EditCommand, draft: string): boolean =>
  "version" in command && command.version === draft;

/**
 * The edits with a version of their own before this command, if it goes on to
 * something else. What comes in one go, as from a button, is one version.
 */
const startedAtom = make((get) => {
  const active = get(activeEditsAtom);
  const last = get(lastSubjectAtom);
  const draft = get(draftIdAtom);
  return (command: EditCommand): ActiveEdits | null => {
    if (!active) return null;
    const subject = subjectOf(command);
    const isElsewhere =
      subject !== null &&
      last?.key === active.key &&
      last.subject !== subject &&
      active.edits === active.saved;
    return isElsewhere || isOfDraft(command, draft)
      ? { ...active, edits: commitAs(active.edits, draft, systemStamp) }
      : active;
  };
});

/** Runs one command on the photo on screen. */
const runCommandAtom = writable(
  () => null,
  (ctx, asked: EditCommand) => {
    const command = withIds(asked, systemStamp);
    // It shows already, and is not to become a version for that.
    if (
      command._tag === "showVersion" &&
      command.version === ctx.get(draftIdAtom)
    ) {
      return;
    }
    const active = ctx.get(startedAtom)(command);
    if (!active) return;
    const chosen = ctx.get(chosenAtom);
    const { base, waiting } = noteForOthers(
      ctx.get(waitingEditsAtom),
      active,
      command,
      chosen.size > 1 ? chosen : null,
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
    const subject = subjectOf(command);
    if (subject !== null) {
      ctx.set(lastSubjectAtom, { key: active.key, subject });
    }
    if (command._tag === "adjust") ctx.set(triedStepAtom, command.layer);
    // From a step that takes no edits, the one that did is what to go on with.
    const { id: edited } = ctx.get(editedLayerAtom) ?? {};
    if (
      command._tag === "adjust" &&
      command.layer === edited &&
      edited !== id
    ) {
      ctx.set(selectedIdAtom, edited);
    }
    const { draft } = active.edits;
    if (KeepsChosen.has(command._tag) || samePlaces(draft, edits.draft)) return;
    ctx.set(selectedIdAtom, chosenAfter(draft, edits.draft, id));
    ctx.set(pickModeAtom, null);
  },
);

/**
 * The step whose area a command sets or changes. Not one that starts with a
 * range: the color to pick for it must be seen as it is.
 */
function areaSetBy(command: EditCommand, chosen: string): string | null {
  switch (command._tag) {
    case "patchLayer":
      return command.patch.mask || command.patch.range ? command.id : null;
    case "addLayer":
      return command.kind === "range" ? null : chosen;
    case "placeLayer":
      return command.area === "range" ? null : chosen;
    default:
      return null;
  }
}

/** Whether a command gives a step a part of the photo, to place it there. */
const placesArea = (command: EditCommand): boolean =>
  (command._tag === "addLayer" && command.kind !== "whole") ||
  (command._tag === "placeLayer" && command.area !== "whole");

/**
 * Shows for a moment where a step works once that has changed, if there is
 * nothing else to see of it.
 */
const glanceAfterAtom = writable(
  () => null,
  (ctx, command: EditCommand) => {
    if (placesArea(command)) ctx.set(areMarksShownAtom, true);
    const blank = ctx.get(blankStepAtom);
    if (blank && areaSetBy(command, blank.id) === blank.id) {
      ctx.set(glancedStepAtom, blank.id);
    }
  },
);

/** Whether the frame of the crop stays: any other edit is seen without it. */
const keepsCrop = (action: EditAction, graph: Graph): boolean =>
  action._tag === "crop" ||
  (action._tag === "select" &&
    layersIn(graph).some(
      (layer) => layer.id === action.id && isCropStep(layer),
    ));

/** Every edit goes through here. Edits made before a photo loads are ignored. */
export const editActionAtom = writable(
  (get) => get(activeEditsAtom),
  (ctx, action: EditAction) => {
    ctx.set(shownUpToAtom, null);
    if (!keepsCrop(action, ctx.get(stackAtom))) ctx.set(isCroppingAtom, false);
    if (action._tag === "select") {
      ctx.set(selectedIdAtom, action.id);
      ctx.set(triedStepAtom, null);
      ctx.set(pickModeAtom, null);
      return;
    }
    if (!ctx.get(activeEditsAtom)) return;
    const wanted = toCommands(
      action,
      ctx.get(stackAtom),
      ctx.get(selectedLayerAtom),
    );
    for (const command of wanted) {
      ctx.set(runCommandAtom, command);
      ctx.set(glanceAfterAtom, command);
    }
  },
);
