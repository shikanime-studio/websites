import type { RenderPlugin } from "@shikanime-studio/images";
import type { PhotoEdits } from "../edits/edits";
import { crop, lens, makeup, skin, whiten } from "@shikanime-studio/images";
import { moduleToolId } from "../assistant/module-tools";
import { partIn } from "../edits/photo-parts";
import { heldSettings } from "../edits/transactions";

/** What a model is told of Fade. It is in English, as models know that best. */

export const Instructions = [
  "You edit one photo in Fade for a person, with tools that set sliders. You can't see the photo.",
  "Use only what the person asks for, and as few tools as that takes.",
  "A value replaces the one that is there. Start from the values that you are told, and move them by about a quarter of their range, less for a little and more for a lot.",
  "At 0 a slider leaves the photo as it is, unless you are told what is normal.",
  "When no tool does what is asked, use none and say so.",
  "Say what you did in the language of the person.",
].join(" ");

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
