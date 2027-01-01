import type { AtomRegistry } from "effect/reactivity/AtomRegistry";
import type { PhotoEdits } from "./edits";
import { Effect, Fiber, Option, Stream } from "effect";
import { runtime } from "effect/reactivity/Atom";
import { toStream } from "effect/reactivity/AtomRegistry";
import { PAGE_POLICY } from "../config";
import { editsKeyOf } from "../photos/fs";
import { galleryViewAtom } from "../photos/gallery-atoms";
import { editsSavedAtom } from "../ui-atoms";
import { commitAs, createEdits, onOwnLine, systemStamp } from "./edits";
import {
  activeEditsAtom,
  draftIdAtom,
  lastSubjectAtom,
  shownUpToAtom,
} from "./edits-atoms";
import { EditsStore } from "./edits-store";
import { noteStored } from "./stored-atoms";
import { beginTrail, followTrail } from "./trail-atoms";

/** The edits on screen, if they are those of this photo. */
const activeOf = (registry: AtomRegistry, key: string) => {
  const active = registry.get(activeEditsAtom);
  return active?.key === key ? active : null;
};

/** What is done to edits as they are saved. */
type Settling = (edits: PhotoEdits, registry: AtomRegistry) => PhotoEdits;

/** Keeps them as they are, which is a version only later. */
const asDraft: Settling = (edits) => onOwnLine(edits, systemStamp);

const asVersion: Settling = (edits, registry) =>
  commitAs(edits, registry.get(draftIdAtom), systemStamp);

/** Hands the edits to the store before anything can pause. */
const saveIn = (
  store: typeof EditsStore.Service,
  registry: AtomRegistry,
  key: string,
  settle: Settling,
) =>
  Effect.suspend(() => {
    const active = activeOf(registry, key);
    if (!active) return Effect.void;
    const edits = settle(active.edits, registry);
    if (edits === active.saved) return Effect.void;
    registry.set(activeEditsAtom, { key, edits, saved: edits });
    followTrail(registry, key, edits);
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
 * Put the edits of a photo on screen, and save them as they change. They become
 * a version when nothing happens for long, and at once when the photo, which
 * closes the scope, or the page is left.
 */
export const editPhoto = Effect.fnUntraced(function* (
  key: string,
  registry: AtomRegistry,
) {
  const store = yield* EditsStore;
  const saveDraft = saveIn(store, registry, key, asDraft);
  const saveVersion = saveIn(store, registry, key, asVersion);
  const edits = yield* editsIn(store, key);
  yield* Effect.acquireRelease(
    Effect.sync(() => {
      registry.set(activeEditsAtom, { key, edits, saved: edits });
      registry.set(lastSubjectAtom, null);
      beginTrail(registry, key, edits);
    }),
    () => leave(registry, key, saveVersion),
  );
  yield* saveAsPageCloses(saveVersion);
  const changes = toStream(registry, activeEditsAtom);
  yield* Effect.all(
    [
      Stream.runForEach(
        Stream.debounce(changes, PAGE_POLICY.rest.edits),
        () => saveDraft,
      ),
      Stream.runForEach(
        Stream.debounce(changes, PAGE_POLICY.rest.version),
        () => saveVersion,
      ),
    ],
    { concurrency: "unbounded" },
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
