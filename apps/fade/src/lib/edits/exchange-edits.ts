import type { AtomRegistry } from "effect/reactivity/AtomRegistry";
import type { PhotoEdits } from "./edits";
import type { ActiveEdits } from "./edits-atoms";
import { Effect, Option } from "effect";
import { isSaved, systemStamp } from "./edits";
import { activeEditsAtom } from "./edits-atoms";
import { addEdits } from "./edits-merge";
import { EditsStore } from "./edits-store";
import { noteStored } from "./stored-atoms";

/** The edits of a photo here, and those of it that are kept elsewhere too. */

const editsOn = (registry: AtomRegistry, key: string) => {
  const active = registry.get(activeEditsAtom);
  return active?.key === key ? active : null;
};

/** What this device holds. The session of the photo on screen has the latest. */
export const editsHere = Effect.fnUntraced(function* (
  key: string,
  registry: AtomRegistry,
) {
  const active = editsOn(registry, key);
  if (active) return active.saved;
  const store = yield* EditsStore;
  return Option.getOrUndefined(yield* store.load(key));
});

/** What was done here since it was saved goes on from what there is now. */
function withAll(
  { edits, saved }: ActiveEdits,
  all: PhotoEdits,
  theirs: PhotoEdits,
): PhotoEdits {
  if (edits === saved) return all;
  // The draft became a version, and only once: this has to go on from that one.
  return isSaved(saved)
    ? addEdits(edits, theirs, systemStamp)
    : { ...all, draft: edits.draft };
}

/** Adds the edits of another device to those here. Answers with all of them. */
export const takeEdits = Effect.fnUntraced(function* (
  key: string,
  theirs: PhotoEdits,
  registry: AtomRegistry,
) {
  const store = yield* EditsStore;
  /** The session of the photo on screen saves what is changed here. */
  const takeOnScreen = () => {
    const active = editsOn(registry, key);
    if (!active) return undefined;
    const all = addEdits(active.saved, theirs, systemStamp);
    // Nothing new: do not cut short what the user is doing.
    if (all !== active.saved) {
      registry.set(activeEditsAtom, {
        ...active,
        edits: withAll(active, all, theirs),
      });
    }
    return all;
  };
  const shown = takeOnScreen();
  if (shown) return shown;
  const mine = Option.getOrUndefined(yield* store.load(key));
  const opened = takeOnScreen();
  if (opened) return opened;
  if (!mine) {
    yield* store.save(key, theirs);
    noteStored(registry, key);
    return takeOnScreen() ?? theirs;
  }
  const all = addEdits(mine, theirs, systemStamp);
  if (all !== mine) {
    yield* store.save(key, all);
    noteStored(registry, key);
  }
  // It was opened before this was saved, and does not have it.
  return takeOnScreen() ?? all;
});
