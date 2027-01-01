import type { AtomRegistry } from "effect/reactivity/AtomRegistry";
import type { FileItem } from "../photos/fs";
import type { Place } from "../projects/place";
import type { PhotoEdits } from "./edits";
import type { WaitingEdits } from "./edits-atoms";
import { Effect, Result, Semaphore, Stream } from "effect";
import { keepAlive, make } from "effect/reactivity/Atom";
import { toStream } from "effect/reactivity/AtomRegistry";
import { PAGE_POLICY } from "../config";
import { isPhoto } from "../photos/chosen-atoms";
import { editsKeyOf } from "../photos/fs";
import { isSamePlace } from "../projects/place";
import { openPlaceAtom } from "../ui-atoms";
import { changeEdits } from "./change-edits";
import { editsRuntime } from "./edit-session";
import { commit, shownVersion, showVersion, systemStamp } from "./edits";
import { waitingEditsAtom } from "./edits-atoms";
import { replay } from "./together";

/** What one photo went from, and to: two of its versions. */
interface PhotoChange {
  readonly key: string;
  readonly before: string;
  readonly after: string;
}

/** One change to several photos, which is undone as one. */
interface SharedChange {
  readonly place: Place | null;
  readonly photos: readonly PhotoChange[];
}

const doneAtom = keepAlive(make<readonly SharedChange[]>([]));
/** Those that were undone, the last one last, until something else is done. */
const undoneAtom = keepAlive(make<readonly SharedChange[]>([]));

const lastOf = (changesAtom: typeof doneAtom) =>
  make((get) => {
    const place = get(openPlaceAtom);
    return (
      get(changesAtom)
        .filter((change) => isSamePlace(change.place, place))
        .at(-1) ?? null
    );
  });

/** The last change to several of these photos that was not undone. */
export const lastSharedChangeAtom = lastOf(doneAtom);
/** The last of them that was. */
export const lastUndoneAtom = lastOf(undoneAtom);

/** What came of the last change to several photos, or of undoing it. */
export interface SharedResult {
  readonly kind: "changed" | "undone" | "redone";
  readonly count: number;
  /** How many it was meant for. */
  readonly of: number;
}

export const sharedResultAtom = keepAlive(make<SharedResult | null>(null));

/** Whether photos are being changed that are not all on screen. */
export const isChangingAllAtom = keepAlive(make(false));

const changedFrom = (key: string, from: PhotoEdits, to: PhotoEdits) => {
  const [before, after] = [shownVersion(from).id, shownVersion(to).id];
  return before === after ? null : { key, before, after };
};

/** Change a photo by one version, and answer with it if there is one. */
export const changeOne = Effect.fnUntraced(function* (
  key: string,
  change: (edits: PhotoEdits) => PhotoEdits,
  registry: AtomRegistry,
) {
  const made: { change: PhotoChange | null } = { change: null };
  yield* changeEdits(
    key,
    (edits) => {
      const before = commit(edits, systemStamp);
      const after = commit(change(before), systemStamp);
      made.change = changedFrom(key, before, after);
      return Result.succeed(made.change ? after : edits);
    },
    registry,
  );
  return made.change;
});

/** One at a time, so that undoing finds all that came before it. */
const oneAtATime = Semaphore.makeUnsafe(1);

const takeTurns =
  (registry: AtomRegistry) =>
  <A, E, R>(effect: Effect.Effect<A, E, R>) =>
    Effect.suspend(() => {
      registry.set(isChangingAllAtom, true);
      return effect;
    }).pipe(
      Effect.ensuring(
        Effect.sync(() => registry.set(isChangingAllAtom, false)),
      ),
      Semaphore.withPermit(oneAtATime),
    );

const note = (
  registry: AtomRegistry,
  photos: readonly PhotoChange[],
  of: number,
) => {
  const place = registry.get(openPlaceAtom);
  if (photos.length > 0) {
    registry.update(doneAtom, (done) => [...done, { place, photos }]);
    registry.set(undoneAtom, []);
  }
  registry.set(sharedResultAtom, { kind: "changed", count: photos.length, of });
};

/** Do this to each photo. Those that cannot be read or saved are counted. */
const changeEach = Effect.fnUntraced(function* (
  items: readonly FileItem[],
  change: (key: string) => (edits: PhotoEdits) => PhotoEdits,
  registry: AtomRegistry,
) {
  const results = yield* Effect.forEach(items, (item) =>
    editsKeyOf(item).pipe(
      Effect.flatMap((key) => changeOne(key, change(key), registry)),
      Effect.map((changed) => ({ changed, isFailed: false })),
      Effect.catch((error) =>
        Effect.as(Effect.logError("Could not change a photo:", error), {
          changed: null,
          isFailed: true,
        }),
      ),
    ),
  );
  return {
    photos: results.flatMap(({ changed }) => (changed ? [changed] : [])),
    failed: results.filter(({ isFailed }) => isFailed).length,
  };
});

/** Give the chosen photos the edits of the one on screen that wait for them. */
const settleOne = Effect.fnUntraced(function* (
  { key, chosen, before, after, commands }: WaitingEdits,
  registry: AtomRegistry,
) {
  const shown =
    after ??
    shownVersion(
      yield* changeEdits(
        key,
        (edits) => Result.succeed(commit(edits, systemStamp)),
        registry,
      ),
    ).id;
  const items = [...chosen.values()].filter(isPhoto);
  // The one on screen has them already.
  const { photos } = yield* changeEach(
    items,
    (other) => (edits) =>
      other === key ? edits : replay(edits, commands, systemStamp),
    registry,
  );
  const own = before === shown ? [] : [{ key, before, after: shown }];
  note(registry, [...own, ...photos], items.length);
});

/** Not to be stopped, as it takes them all out of the line first. */
const settle = (registry: AtomRegistry) =>
  Effect.suspend(() => {
    const waiting = registry.get(waitingEditsAtom);
    if (waiting.length > 0) registry.set(waitingEditsAtom, []);
    return Effect.forEach(
      waiting,
      (edits) =>
        Effect.catch(settleOne(edits, registry), (error) =>
          Effect.logError("Could not change the chosen photos:", error),
        ),
      { discard: true },
    );
  }).pipe(Effect.uninterruptible);

/** Hands out the edits that still wait, for who is about to read them. */
export const settleEdits = (registry: AtomRegistry) =>
  Effect.suspend(() =>
    registry.get(waitingEditsAtom).length > 0 || registry.get(isChangingAllAtom)
      ? takeTurns(registry)(settle(registry))
      : Effect.void,
  );

/**
 * Change photos together, as one thing to undo. Once it has started, it can't be
 * stopped: the photos that were saved by then would have nothing to undo them.
 */
export const changeAll = (
  items: readonly FileItem[],
  change: (edits: PhotoEdits, key: string) => PhotoEdits,
  registry: AtomRegistry,
  /** How many it was meant for, when some of them may not be among these. */
  of?: number,
) =>
  Effect.gen(function* () {
    yield* settle(registry);
    const { photos, failed } = yield* changeEach(
      items,
      (key) => (edits) => change(edits, key),
      registry,
    );
    if (of !== undefined || items.length > 1) {
      note(registry, photos, of ?? items.length);
    }
    return { failed };
  }).pipe(Effect.uninterruptible, takeTurns(registry));

const Ways = {
  undone: { lastAtom: lastSharedChangeAtom, from: doneAtom, to: undoneAtom },
  redone: { lastAtom: lastUndoneAtom, from: undoneAtom, to: doneAtom },
} as const;

/** One photo of a change, which is left as it is if it was edited since. */
const goOne = (
  { key, before, after }: PhotoChange,
  kind: keyof typeof Ways,
  registry: AtomRegistry,
) => {
  const [here, there] = kind === "undone" ? [after, before] : [before, after];
  return changeOne(
    key,
    (edits) =>
      shownVersion(edits).id === here
        ? showVersion(edits, there, systemStamp)
        : edits,
    registry,
  ).pipe(
    Effect.catch((error) =>
      Effect.as(Effect.logError("Could not undo a change:", error), null),
    ),
  );
};

const goAll = (registry: AtomRegistry, kind: keyof typeof Ways) =>
  Effect.gen(function* () {
    yield* settle(registry);
    const { lastAtom, from, to } = Ways[kind];
    const last = registry.get(lastAtom);
    if (!last) return;
    registry.update(from, (changes) => changes.filter((one) => one !== last));
    const gone = yield* Effect.forEach(last.photos, (photo) =>
      goOne(photo, kind, registry),
    );
    registry.update(to, (changes) => [...changes, last]);
    registry.set(sharedResultAtom, {
      kind,
      count: gone.filter((change) => change !== null).length,
      of: last.photos.length,
    });
  }).pipe(takeTurns(registry));

/** Undo the last change. */
export const undoAll = (registry: AtomRegistry) => goAll(registry, "undone");

export const undoAllAtom = editsRuntime.fn((_: void, get) =>
  undoAll(get.registry),
);

/** Do again what was undone last. */
export const redoAll = (registry: AtomRegistry) => goAll(registry, "redone");

export const redoAllAtom = editsRuntime.fn((_: void, get) =>
  redoAll(get.registry),
);

/** Hands edits to the chosen photos, for as long as something mounts this. */
export const editTogetherAtom = editsRuntime.atom((get) =>
  Effect.gen(function* () {
    const { registry } = get;
    yield* Effect.acquireRelease(
      Effect.sync(() => {
        const askToStay = (event: BeforeUnloadEvent) => {
          const isBusy =
            registry.get(isChangingAllAtom) ||
            registry.get(waitingEditsAtom).length > 0;
          if (isBusy) event.preventDefault();
        };
        window.addEventListener("beforeunload", askToStay);
        return askToStay;
      }),
      (askToStay) =>
        Effect.sync(() =>
          window.removeEventListener("beforeunload", askToStay),
        ),
    );
    yield* toStream(registry, waitingEditsAtom).pipe(
      Stream.debounce(PAGE_POLICY.rest.edits),
      Stream.filter((waiting) => waiting.length > 0),
      Stream.runForEach(() => takeTurns(registry)(settle(registry))),
    );
  }),
);
