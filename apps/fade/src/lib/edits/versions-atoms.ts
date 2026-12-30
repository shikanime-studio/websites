import type { AssistantRun } from "../assistant/assistant-runs";
import type { PhotoEdits } from "./edits";
import { Equal } from "effect";
import { make, withEquality } from "effect/reactivity/Atom";
import { latestRun } from "../assistant/assistant-runs";
import { activeEditsAtom } from "./edits-atoms";

export type SavedEdits = Omit<PhotoEdits, "draft">;

export interface ShownVersions {
  /** All but the draft, which is another one with each move of a slider. */
  readonly edits: SavedEdits;
  /** What an assistant did last, if that can still be undone. */
  readonly run: AssistantRun | null;
}

function savedOf({ draft: _, ...edits }: PhotoEdits): SavedEdits {
  return edits;
}

/** Whether each part is the very same one: what is in it never changes. */
function hasSameParts(a: SavedEdits, b: SavedEdits): boolean {
  const [before, after] = [
    new Map(Object.entries(a)),
    new Map(Object.entries(b)),
  ];
  return (
    before.size === after.size &&
    [...before].every(([key, part]) => after.get(key) === part)
  );
}

/**
 * The versions of the photo on screen; `null` until they have loaded. It stays
 * the same while a slider moves, so that a long list is not drawn anew for
 * every step of a finger.
 */
export const shownVersionsAtom = make((get): ShownVersions | null => {
  const active = get(activeEditsAtom);
  if (!active) return null;
  const { edits } = active;
  return { edits: savedOf(edits), run: latestRun(edits) };
}).pipe(
  withEquality<ShownVersions | null>(
    (a, b) =>
      a === b ||
      (a !== null &&
        b !== null &&
        hasSameParts(a.edits, b.edits) &&
        Equal.equals(a.run, b.run)),
  ),
);
