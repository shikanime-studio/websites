import type { PhotoEdits, Stamp } from "./edits";
import { Equal } from "effect";
import { commit, currentFork, history, shownVersion } from "./edits";

/**
 * What undo and redo go along: where the edits of a photo were each time they
 * rested. Going back only changes the draft and what is shown, so every version
 * stays, and no step of it makes one.
 */
type Place = Pick<PhotoEdits, "fork" | "shown" | "draft">;

export interface Trail {
  /** The latest one last. */
  readonly past: readonly Place[];
  readonly now: Place;
  /** The next one first. */
  readonly next: readonly Place[];
}

const placeOf = ({ fork, shown, draft }: PhotoEdits): Place => ({
  ...{ fork, draft },
  ...(shown !== undefined && { shown }),
});

const isSame = (a: Place, b: Place): boolean =>
  a.fork === b.fork &&
  a.shown === b.shown &&
  (a.draft === b.draft || Equal.equals(a.draft, b.draft));

/** Starts with the versions that led here, so that a reload can be undone past. */
export function startTrail(edits: PhotoEdits): Trail {
  const versions = history(edits);
  const shown = shownVersion(edits);
  const before = versions
    .slice(versions.indexOf(shown) + 1)
    .map(({ id, stack }): Place => ({
      ...{ fork: edits.fork, draft: stack },
      // To go on from a place on the way to an older version starts a fork.
      ...(edits.shown !== undefined && { shown: id }),
    }))
    .reverse();
  const now = placeOf(edits);
  const isDraft = !Equal.equals(edits.draft, shown.stack);
  const past = isDraft ? [...before, { ...now, draft: shown.stack }] : before;
  return { past, now, next: [] };
}

/** With where the edits are now. Only a change ends what can be redone. */
export function follow(trail: Trail, edits: PhotoEdits): Trail {
  const now = placeOf(edits);
  return isSame(trail.now, now)
    ? trail
    : { past: [...trail.past, trail.now], now, next: [] };
}

export const canGo = ({ past, next }: Trail, way: Way): boolean =>
  (way === "back" ? past : next).length > 0;

export type Way = "back" | "forth";

function step({ past, now, next }: Trail, way: Way): Trail | null {
  if (way === "back") {
    const before = past.at(-1);
    return before
      ? { past: past.slice(0, -1), now: before, next: [now, ...next] }
      : null;
  }
  const [after, ...others] = next;
  return after ? { past: [...past, now], now: after, next: others } : null;
}

/** Puts a place back. What is no version yet becomes one if its line is left. */
function restore(
  edits: PhotoEdits,
  { fork, shown, draft }: Place,
  stamp: Stamp,
): PhotoEdits {
  const isOnLine = edits.fork === fork && edits.shown === shown;
  const { shown: _, ...others } = isOnLine ? edits : commit(edits, stamp);
  // Another device may have settled the lines since.
  if (!others.forks.some(({ id }) => id === fork)) return { ...others, draft };
  const { head } = currentFork({ ...others, fork });
  return {
    ...others,
    ...(shown !== undefined && shown !== head && { shown }),
    ...{ fork, draft },
  };
}

/** One step back or forth, or nothing where the trail ends. */
export function go(
  trail: Trail,
  edits: PhotoEdits,
  way: Way,
  stamp: Stamp,
): { readonly trail: Trail; readonly edits: PhotoEdits } | null {
  const after = step(follow(trail, edits), way);
  if (!after) return null;
  const restored = restore(edits, after.now, stamp);
  return { edits: restored, trail: { ...after, now: placeOf(restored) } };
}
