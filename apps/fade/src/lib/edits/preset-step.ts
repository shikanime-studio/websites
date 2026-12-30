import type { ModuleSettings } from "@shikanime-studio/images";
import type { Graph, Layer } from "./edit-graph";
import type { PhotoEdits } from "./edits";
import { findPlugin } from "../plugins/plugins";
import { insertAfter, layersIn, mapSteps } from "./edit-graph";
import {
  freeName,
  globalLayer,
  GlobalLayerId,
  lookOf,
  removeStep,
} from "./edits";

/**
 * The preset of a photo: a step for all of it, right after the global one, so
 * that what was done by hand stays as it was. There is one at a time. How
 * strong it is, is the opacity of that step.
 */

/** Settings that suit any photo, whatever its crop and its lens. */
export const presetLookOf = (modules: ModuleSettings): ModuleSettings =>
  Object.fromEntries(
    Object.entries(lookOf(modules)).filter(
      ([id]) => findPlugin(id)?.kind !== "lens",
    ),
  );

export const presetStepOf = (graph: Graph): Layer | undefined =>
  layersIn(graph).find(({ preset }) => preset !== undefined);

interface NewPreset {
  readonly id: string;
  readonly name: string;
  readonly modules: ModuleSettings;
}

/** The step of a preset, in place of the one that was there. */
function placed(graph: Graph, given: NewPreset, stepId: string): Graph {
  const { id: preset, name, modules } = given;
  const own = { name, preset, modules: presetLookOf(modules) };
  const before = presetStepOf(graph);
  if (!before) {
    return insertAfter(
      graph,
      [{ ...globalLayer, id: stepId, ...own }],
      GlobalLayerId,
    );
  }
  return mapSteps(graph, (step) =>
    step.id === before.id
      ? { ...step, visible: true, opacity: 1, ...own }
      : step,
  );
}

/** The photo without its preset. */
export function takePreset(edits: PhotoEdits): PhotoEdits {
  const step = presetStepOf(edits.draft);
  return step ? removeStep(edits, step.id) : edits;
}

/** Give the photo a preset, in place of the one that it has. */
export const givePreset = (
  edits: PhotoEdits,
  { name, ...given }: NewPreset,
  stepId: string,
): PhotoEdits => ({
  ...edits,
  draft: placed(
    edits.draft,
    { ...given, name: freeName(takePreset(edits).draft, name) },
    stepId,
  ),
});

/** What the photo would be with a preset, or without the one it has. */
export function withPreset(
  graph: Graph,
  preset: { readonly modules: ModuleSettings } | null,
): Graph {
  if (preset) {
    const { modules } = preset;
    const shown = { id: "shown", name: "shown", modules };
    return placed(graph, shown, "shown");
  }
  const id = presetStepOf(graph)?.id;
  return mapSteps(graph, (step) =>
    step.id === id ? { ...step, visible: false } : step,
  );
}
