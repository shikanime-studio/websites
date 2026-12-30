import type { FnContext } from "effect/reactivity/Atom";
import type { FileItem } from "../photos/fs";
import { Effect } from "effect";
import { family } from "effect/reactivity/Atom";
import { editsRuntime } from "../edits/edit-session";
import { replaceDraft, systemStamp } from "../edits/edits";
import { activeEditsAtom } from "../edits/edits-atoms";
import { changeOne } from "../edits/together-atoms";
import { FromFileLabel, openSteps } from "./layered-file";

export interface TakenSteps {
  /** The name of the photo that the steps were made for. */
  readonly photo: string;
  readonly madeFor: "this photo" | "another photo";
}

/**
 * Gives the photo on screen the steps that are in a TIFF, as a version of its
 * own. Each photo has its own answer, which is nothing when its edits have not
 * loaded.
 */
export const stepsFromFileAtom = family((item: FileItem) =>
  editsRuntime.fn(
    Effect.fnUntraced(function* (file: File, { registry }: FnContext) {
      const active = registry.get(activeEditsAtom);
      if (!active) return null;
      const { photo, graph } = yield* openSteps(file);
      yield* changeOne(
        active.key,
        (edits) => replaceDraft(edits, graph, FromFileLabel, systemStamp),
        registry,
      );
      const taken: TakenSteps = {
        photo,
        madeFor: photo === item.name ? "this photo" : "another photo",
      };
      return taken;
    }),
  ),
);
