import type { AtomRegistry } from "effect/reactivity/AtomRegistry";
import { Effect, Fiber, Option, Stream } from "effect";
import { runtime } from "effect/reactivity/Atom";
import { toStream } from "effect/reactivity/AtomRegistry";
import { commit, createEdits, systemStamp } from "./edits";
import { activeEditsAtom } from "./edits-atoms";
import { EditsStore, photoKey } from "./edits-store";
import { galleryViewAtom } from "./gallery-atoms";
import { fileAtom } from "./photo-atoms";
import { editsSavedAtom } from "./ui-atoms";

/** A drag of a slider is one version: it is recorded once it rests this long. */
const RestDelay = "500 millis";

/**
 * Put the edits of a photo on screen, and save them as they change. Leaving the
 * photo, which closes the scope, or the page saves at once.
 */
export const editPhoto = Effect.fnUntraced(function* (
  file: File,
  registry: AtomRegistry,
) {
  const store = yield* EditsStore;
  const key = photoKey(file);
  const activeHere = () => {
    const active = registry.get(activeEditsAtom);
    return active?.key === key ? active : null;
  };

  /** Record a version, and hand it to the store before anything can pause. */
  const save = Effect.suspend(() => {
    const active = activeHere();
    if (!active || active.edits === active.saved) return Effect.void;
    const edits = commit(active.edits, systemStamp);
    registry.set(activeEditsAtom, { key, edits, saved: edits });
    return Effect.andThen(
      store.save(key, edits),
      Effect.sync(() => registry.update(editsSavedAtom, (count) => count + 1)),
    );
  }).pipe(
    Effect.catch((error) =>
      Effect.logError("Could not save the edits:", error),
    ),
    Effect.uninterruptible,
  );

  const stored = yield* store.load(key).pipe(
    Effect.tapError((error) =>
      Effect.logError("Could not load the edits:", error),
    ),
    Effect.orElseSucceed(Option.none),
  );
  const edits = Option.getOrElse(stored, () => createEdits(systemStamp));
  yield* Effect.acquireRelease(
    Effect.sync(() =>
      registry.set(activeEditsAtom, { key, edits, saved: edits }),
    ),
    () =>
      Effect.gen(function* () {
        // Started first, so that it has its edits when they leave the screen.
        const saving = yield* Effect.forkChild(save, {
          startImmediately: true,
        });
        if (activeHere()) registry.set(activeEditsAtom, null);
        yield* Fiber.join(saving);
      }),
  );

  yield* Effect.acquireRelease(
    Effect.sync(() => {
      const saveNow = () => void Effect.runFork(save);
      window.addEventListener("pagehide", saveNow);
      return saveNow;
    }),
    (saveNow) =>
      Effect.sync(() => window.removeEventListener("pagehide", saveNow)),
  );
  yield* toStream(registry, activeEditsAtom).pipe(
    Stream.debounce(RestDelay),
    Stream.runForEach(() => save),
  );
});

/** Shared with what else reads or writes edits, which must take turns. */
export const editsRuntime = runtime(EditsStore.layer);

/** Edits the selected photo for as long as something mounts this. */
export const editSessionAtom = editsRuntime.atom((get) =>
  Effect.gen(function* () {
    const { selectedFile } = yield* get.result(galleryViewAtom);
    if (!selectedFile) return;
    const file = yield* get.result(fileAtom(selectedFile));
    if (file) yield* editPhoto(file, get.registry);
  }),
);
