import type { Writable } from "effect/reactivity/Atom";
import { keepAlive, make, writable } from "effect/reactivity/Atom";
import { isReshapingAtom, isRetouchingAtom } from "../edits/edits-atoms";
import { isPaintingAtom } from "../masks/brush-atoms";
import { isPickingAtom } from "../masks/range-atoms";
import { isEditingAtom } from "../workspace/workspace-atoms";

/** What a drag on the photo does, where it does not only move it. */
export type PhotoTool = TakenTool | EditTool;
/** What lies over the others: moving the photo, and pulling at its colors. */
export type TakenTool = "hand" | "pull";
type EditTool = "heal" | "reshape" | "pick" | "paint";

/** What works on the photo. Each of them puts the others away. */
export const editToolAtom = make((get): EditTool | null => {
  if (get(isRetouchingAtom)) return "heal";
  if (get(isReshapingAtom)) return "reshape";
  if (get(isPickingAtom)) return "pick";
  return get(isPaintingAtom) ? "paint" : null;
});

/**
 * What was taken in the bar over the photo, whatever else is in use. Who takes
 * another tool, puts one away or leaves Edit is done with it.
 */
export const takenToolAtom: Writable<TakenTool | null> = keepAlive(
  writable(
    (get): TakenTool | null => {
      get(editToolAtom);
      get(isEditingAtom);
      return null;
    },
    (ctx, tool: TakenTool | null) => {
      // Only what has been read hears of the other tools.
      ctx.get(takenToolAtom);
      ctx.setSelf(ctx.get(isEditingAtom) ? tool : null);
    },
  ),
);

/** Whether a key is held down that lends the hand until it is let go. */
export const isHandLentAtom = make(false);

/** The tool in use. Under what was taken, the other one waits. */
export const photoToolAtom = make((get): PhotoTool | null =>
  get(isHandLentAtom) ? "hand" : (get(takenToolAtom) ?? get(editToolAtom)),
);
