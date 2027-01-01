import type { AssistantRun } from "../assistant/assistant-runs";
import type { Graph } from "./edit-graph";
import type { PhotoEdits } from "./edits";
import type { ActiveEdits } from "./edits-atoms";
import { Equal } from "effect";
import { make, withEquality } from "effect/reactivity/Atom";
import { latestRun } from "../assistant/assistant-runs";
import { commitAs, shownVersion, systemStamp } from "./edits";
import { activeEditsAtom, draftIdAtom } from "./edits-atoms";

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

/** What is on screen and rested: a slider that moves is not waited for. */
interface Rested {
  readonly edits: PhotoEdits;
  readonly draftId: string;
}

/** The draft as it was saved last, if that goes on from what is shown now. */
function restedDraft({ edits, saved }: ActiveEdits): Graph {
  const isSamePlace =
    edits.versions === saved.versions &&
    edits.fork === saved.fork &&
    edits.shown === saved.shown;
  return isSamePlace ? saved.draft : shownVersion(edits).stack;
}

const restedAtom = make((get): Rested | null => {
  const active = get(activeEditsAtom);
  if (!active) return null;
  const edits = { ...active.edits, draft: restedDraft(active) };
  return { edits, draftId: get(draftIdAtom) };
}).pipe(
  withEquality<Rested | null>(
    (a, b) =>
      a === b ||
      (a !== null &&
        b !== null &&
        a.draftId === b.draftId &&
        a.edits.draft === b.edits.draft &&
        hasSameParts(savedOf(a.edits), savedOf(b.edits))),
  ),
);

/**
 * The versions, with the draft as the last of them: to who looks at the list,
 * it is the one that they are working on.
 */
const listedAtom = make((get): SavedEdits | null => {
  const rested = get(restedAtom);
  return rested && savedOf(commitAs(rested.edits, rested.draftId, systemStamp));
});

const runAtom = make((get) => {
  const active = get(activeEditsAtom);
  return active && latestRun(active.edits);
}).pipe(withEquality<AssistantRun | null>(Equal.equals));

/**
 * The versions of the photo on screen; `null` until they have loaded. It stays
 * the same while a slider moves, so that a long list is not drawn anew for
 * every step of a finger.
 */
export const shownVersionsAtom = make((get): ShownVersions | null => {
  const edits = get(listedAtom);
  return edits && { edits, run: get(runAtom) };
});
