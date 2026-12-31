import type { Result } from "effect";
import type { AtomRegistry } from "effect/reactivity/AtomRegistry";
import type { PhotoEdits } from "./edits";
import { Effect, Option, Semaphore } from "effect";
import { editsSavedAtom } from "../ui-atoms";
import { createEdits, shownVersion, systemStamp } from "./edits";
import { activeEditsAtom } from "./edits-atoms";
import { EditsStore } from "./edits-store";
import { noteStored } from "./stored-atoms";

/** Two changes of a stored photo at once would each lose the other. */
const oneAtATime = Semaphore.makeUnsafe(1);

/**
 * Change the edits of a photo, which may be the one on screen or become it
 * meanwhile. Answers with its edits, also when they are as they were.
 */
export const changeEdits = <E>(
  key: string,
  change: (edits: PhotoEdits) => Result.Result<PhotoEdits, E>,
  registry: AtomRegistry,
) =>
  Effect.gen(function* () {
    const store = yield* EditsStore;
    const activeHere = () => {
      const active = registry.get(activeEditsAtom);
      return active?.key === key ? active : null;
    };
    /** The session of the photo on screen saves what is changed here. */
    const changeOnScreen = Effect.suspend(() => {
      const active = activeHere();
      if (!active) return Effect.succeed(null);
      return Effect.map(Effect.fromResult(change(active.edits)), (edits) => {
        if (edits !== active.edits) {
          registry.set(activeEditsAtom, { ...active, edits });
        }
        return edits;
      });
    });

    const shown = yield* changeOnScreen;
    if (shown) return shown;
    const stored = yield* store.load(key);
    const opened = yield* changeOnScreen;
    if (opened) return opened;
    const before = Option.getOrElse(stored, () => createEdits(systemStamp));
    const edits = yield* Effect.fromResult(change(before));
    if (edits === before) return edits;
    yield* store.save(key, edits);
    registry.update(editsSavedAtom, (count) => count + 1);
    noteStored(registry, key);
    // It may have been opened before this was saved, and not have it.
    const { id } = shownVersion(edits);
    const active = activeHere();
    const hasIt =
      active?.edits.fork === edits.fork &&
      active.edits.shown === edits.shown &&
      active.edits.versions.some((version) => version.id === id);
    return active && !hasIt ? ((yield* changeOnScreen) ?? edits) : edits;
  }).pipe(Semaphore.withPermit(oneAtATime));
