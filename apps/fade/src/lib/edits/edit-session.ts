import type { AtomRegistry } from "effect/reactivity/AtomRegistry";
import { Effect, Fiber, Option, Stream } from "effect";
import { runtime } from "effect/reactivity/Atom";
import { toStream } from "effect/reactivity/AtomRegistry";
import { PAGE_POLICY } from "../config";
import { editsKeyOf } from "../photos/fs";
import { galleryViewAtom } from "../photos/gallery-atoms";
import { editsSavedAtom } from "../ui-atoms";
import { commit, createEdits, systemStamp } from "./edits";
import { activeEditsAtom, shownUpToAtom } from "./edits-atoms";
import { mergeEdits, sameHistory, withKept } from "./edits-merge";
import { EditsStore } from "./edits-store";
import { noteStored } from "./stored-atoms";

/** The edits on screen, if they are those of this photo. */
const activeOf = (registry: AtomRegistry, key: string) => {
  const active = registry.get(activeEditsAtom);
  return active?.key === key ? active : null;
};

/** Record a version, and hand it to the store before anything can pause. */
const saveIn = (
  store: typeof EditsStore.Service,
  registry: AtomRegistry,
  key: string,
) =>
  Effect.suspend(() => {
    const active = activeOf(registry, key);
    if (!active || active.edits === active.saved) return Effect.void;
    const edits = commit(active.edits, systemStamp);
    registry.set(activeEditsAtom, { key, edits, saved: edits });
    return Effect.andThen(
      store.save(key, edits),
      Effect.sync(() => {
        registry.update(editsSavedAtom, (count) => count + 1);
        noteStored(registry, key);
      }),
    );
  }).pipe(
    Effect.catch((error) =>
      Effect.logError("Could not save the edits:", error),
    ),
    Effect.uninterruptible,
  );

/** What was kept of a photo, or a first version for one without edits. */
const editsIn = (store: typeof EditsStore.Service, key: string) =>
  store.load(key).pipe(
    Effect.tapError((error) =>
      Effect.logError("Could not load the edits:", error),
    ),
    Effect.orElseSucceed(Option.none),
    Effect.map(Option.getOrElse(() => createEdits(systemStamp))),
  );

/**
 * Takes in what another window saved of this photo, so that both go on from the
 * same. What is not saved here yet stays, and is saved with it.
 */
const takeSaved = Effect.fnUntraced(function* (
  store: typeof EditsStore.Service,
  registry: AtomRegistry,
  key: string,
) {
  const stored = yield* Effect.orElseSucceed(store.load(key), Option.none);
  const active = activeOf(registry, key);
  if (!active || Option.isNone(stored)) return;
  // Nothing new: do not cut short what the user is doing.
  if (withKept(active.saved, stored.value, systemStamp) === active.saved) {
    return;
  }
  const edits = mergeEdits(active.edits, stored.value, systemStamp);
  const isKept = sameHistory(edits, stored.value);
  const saved = isKept ? edits : active.saved;
  registry.set(activeEditsAtom, { key, edits, saved });
});

/** Takes the edits off the screen, and waits until they are saved. */
const leave = Effect.fnUntraced(function* (
  registry: AtomRegistry,
  key: string,
  save: Effect.Effect<void>,
) {
  // Started first, so that it has its edits when they leave the screen.
  const saving = yield* Effect.forkChild(save, { startImmediately: true });
  if (activeOf(registry, key)) registry.set(activeEditsAtom, null);
  registry.set(shownUpToAtom, null);
  yield* Fiber.join(saving);
});

const saveAsPageCloses = (save: Effect.Effect<void>) =>
  Effect.acquireRelease(
    Effect.sync(() => {
      const saveNow = () => void Effect.runFork(save);
      window.addEventListener("pagehide", saveNow);
      return saveNow;
    }),
    (saveNow) =>
      Effect.sync(() => window.removeEventListener("pagehide", saveNow)),
  );

/**
 * Put the edits of a photo on screen, and save them as they change. Leaving the
 * photo, which closes the scope, or the page saves at once.
 */
export const editPhoto = Effect.fnUntraced(function* (
  key: string,
  registry: AtomRegistry,
) {
  const store = yield* EditsStore;
  const save = saveIn(store, registry, key);
  const edits = yield* editsIn(store, key);
  yield* Effect.acquireRelease(
    Effect.sync(() =>
      registry.set(activeEditsAtom, { key, edits, saved: edits }),
    ),
    () => leave(registry, key, save),
  );
  yield* saveAsPageCloses(save);
  yield* store.savedElsewhere.pipe(
    Stream.filter((saved) => saved === key),
    Stream.runForEach(() => takeSaved(store, registry, key)),
    Effect.forkScoped,
  );
  yield* toStream(registry, activeEditsAtom).pipe(
    Stream.debounce(PAGE_POLICY.rest.edits),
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
    const key = yield* Effect.option(editsKeyOf(selectedFile));
    if (Option.isSome(key)) yield* editPhoto(key.value, get.registry);
  }),
);
