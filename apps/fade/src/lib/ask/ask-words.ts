import type { RenderPlugin } from "@shikanime-studio/images";
import type { PhotoEdits } from "../edits/edits";
import { crop, lens, makeup, skin, whiten } from "@shikanime-studio/images";
import { moduleToolId } from "../assistant/module-tools";
import { partIn } from "../edits/photo-parts";
import { heldSettings } from "../edits/transactions";
import { OnScreen } from "./ask-work";

/**
 * What a model is told of the photo, in English, as models know that best. What
 * Fade is, and how to edit there, its tools say themselves: the same to any
 * assistant.
 */

/** Meant for a part of a face: on a whole photo they would do harm. */
const ForParts: ReadonlySet<string> = new Set([skin.id, whiten.id, makeup.id]);

/** A model on a device has little room, and gets lost among many sliders. */
export const MostSliders = 8;

/** The modules that a small model does something sensible with. */
export const askable = (
  modules: ReadonlyArray<RenderPlugin>,
): ReadonlyArray<RenderPlugin> =>
  modules.filter(
    ({ id, kind, params }) =>
      kind !== "patch" &&
      !ForParts.has(id) &&
      Object.keys(params).length <= MostSliders,
  );

/** Said when the last ask was about another one. */
export const AnotherPhoto =
  "Another photo is on screen now than when the person wrote before.";

/** What the tools call the photo that is there, as its name stays private. */
export const ThisPhoto = `The photo on screen is "${OnScreen}".`;

/** Said when the person added pictures to their words. */
export const OnlyShown =
  "The pictures that come with these words are not in Fade, and can't be edited there.";

/** Where the sliders of the whole photo are, as far as they were moved. */
export function situationOf(
  { draft }: Pick<PhotoEdits, "draft">,
  modules: ReadonlyArray<RenderPlugin>,
): string {
  // A photo has one crop and one lens, each in a step of its own.
  const parts = {
    [crop.id]: partIn(draft, "crop"),
    [lens.id]: partIn(draft, "lens"),
  };
  const moved = modules.flatMap((module) => {
    const values = Object.entries(
      parts[module.id] ?? heldSettings(draft, module),
    ).filter(([param]) => param in module.params);
    return values.length === 0
      ? []
      : [
          `${moduleToolId(module)}: ${values
            .map(([param, value]) => `${param} ${Number(value.toFixed(3))}`)
            .join(", ")}`,
        ];
  });
  return moved.length === 0
    ? "All sliders are where they do nothing."
    : `The sliders that were moved are at ${moved.join("; ")}.`;
}
