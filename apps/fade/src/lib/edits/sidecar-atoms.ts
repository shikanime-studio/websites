import type { WriteMarksFailure } from "@shikanime-studio/images";
import type { ReadError, WriteError } from "@shikanime-studio/vfs";
import type { KeyValueStoreError } from "effect/persistence/KeyValueStore";
import type { AtomRegistry } from "effect/reactivity/AtomRegistry";
import type { PutBack } from "../photos/change-file";
import type { FileItem } from "../photos/fs";
import type { NotWritten } from "../photos/sidecar";
import type { PhotoInPlace } from "../photos/write-access";
import type { Origin, ProjectPlace } from "../projects/project-place";
import type { PhotoEdits } from "./edits";
import type { EditsTooNew, EditsUnreadable } from "./written-edits";
import { withRoom } from "@shikanime-studio/images";
import { Effect, Result, Stream } from "effect";
import { keepAlive, make } from "effect/reactivity/Atom";
import { toStream } from "effect/reactivity/AtomRegistry";
import { PAGE_POLICY } from "../config";
import { drawPhoto } from "../export/draw-photo";
import { settledOptionsAtom } from "../export/export-atoms";
import { editedKeysAtom } from "../library/edited-atoms";
import { isPhoto, isSidecar } from "../photos/fs";
import { galleryFilesAtom } from "../photos/gallery-files-atom";
import { fileAtom } from "../photos/photo-atoms";
import { inTurn, readSidecar, writeSidecar } from "../photos/sidecar";
import {
  allowedAtom,
  askToWrite,
  homeOf,
  mayWrite,
} from "../photos/write-access";
import { isHandle } from "../projects/place";
import { isProjectPlace } from "../projects/project-place";
import { listProjects } from "../projects/projects-store";
import { openPlaceAtom } from "../ui-atoms";
import { editsRuntime } from "./edit-session";
import { isSaved } from "./edits";
import { activeEditsAtom } from "./edits-atoms";
import { isUntouched, sameEdits } from "./edits-merge";
import { EditsStore } from "./edits-store";
import { editsHere, takeEdits } from "./exchange-edits";
import { editsInSidecar, notesWith } from "./sidecar-edits";
import { storedAtom } from "./stored-atoms";
import { newestOf } from "./written-edits";

/**
 * Saves each photo of the open project with its edits in a TIFF beside it, by
 * itself. The edits are in that file too, so that they go where the photos go.
 * The browser's own copy has them at once, and stays the one that Fade works
 * with: a folder may be away, or not allow it, and drawing a TIFF takes seconds.
 */

export type EditsFailure =
  | ReadError
  | WriteError
  | WriteMarksFailure
  | PutBack
  | KeyValueStoreError
  | Effect.Error<ReturnType<typeof drawPhoto>>
  | EditsTooNew
  | EditsUnreadable;

export const editsNotWrittenAtom = keepAlive(
  make<ReadonlyMap<string, NotWritten<EditsFailure>>>(new Map()),
);

/** A photo in a folder of this computer, and what stands beside it. */
interface Kept extends PhotoInPlace {
  /** Which can be the JPEG that goes with the RAW that `item` is. */
  readonly photo: FileItem;
  readonly origin: Origin;
}

/** Photos of the open project whose folder may not be changed. */
export const blockedEditsAtom = keepAlive(make<readonly Kept[]>([]));

const keptIn = (
  place: ProjectPlace,
  items: readonly FileItem[],
): readonly Kept[] =>
  items.flatMap((item) =>
    [item, ...item.sidecars].filter(isPhoto).flatMap((photo) => {
      const { kept, origin } = homeOf(place, photo) ?? {};
      return origin && isHandle(kept) ? [{ place, item, photo, origin }] : [];
    }),
  );

const ownerOf = ({ place, origin }: Kept) => ({
  project: place.project.id,
  fileName: origin.fileName,
});

const isBlank = (edits: PhotoEdits) => isUntouched(edits) && isSaved(edits);

/** What a file and this device both had, so that it is not written again. */
type Settled = Map<string, PhotoEdits>;

/** Takes over what the file has. An unknown project is one of elsewhere. */
const take = Effect.fnUntraced(function* (
  kept: Kept,
  projects: ReadonlySet<string>,
  settled: Settled,
  registry: AtomRegistry,
) {
  const { place, item, photo, origin } = kept;
  const packet = yield* readSidecar(place, item, origin);
  if (!packet) return;
  const { mine, fromElsewhere } = yield* Effect.fromResult(
    editsInSidecar(packet, ownerOf(kept), (id) => projects.has(id)),
  );
  if (mine) {
    yield* takeEdits(photo.key, mine, registry);
    settled.set(photo.key, mine);
    return;
  }
  if (!fromElsewhere) return;
  const here = yield* editsHere(photo.key, registry);
  if (!here || isBlank(here)) {
    yield* takeEdits(photo.key, fromElsewhere, registry);
  }
});

/** The photo with its newest steps, in the colors and light of the exports. */
const drawBeside = (
  registry: AtomRegistry,
  photo: FileItem,
  edits: PhotoEdits,
  packet: Uint8Array,
) => {
  const { space, range, headroom } = registry.get(settledOptionsAtom);
  return drawPhoto(registry, photo, newestOf(edits).draft, {
    ...{ type: "image/tiff", quality: 1 },
    ...{ space, range, headroom, packet },
  });
};

/** Answers with the photo when its folder may not be changed. */
const put = Effect.fnUntraced(function* (
  kept: Kept,
  settled: Settled,
  registry: AtomRegistry,
) {
  const { place, item, photo, origin } = kept;
  const edits = yield* editsHere(photo.key, registry);
  const last = settled.get(photo.key);
  if (!edits || (last ? sameEdits(edits, last) : isBlank(edits))) return null;
  if (!(yield* mayWrite(kept))) {
    // Within some seconds of a click the browser lets a page ask.
    if (navigator.userActivation?.isActive) {
      yield* askToWrite(registry, [kept], { isAgain: false });
    }
    if (!(yield* mayWrite(kept))) return kept;
  }
  const before = yield* readSidecar(place, item, origin);
  const packet = yield* Effect.fromResult(
    Result.flatMap(notesWith(before, ownerOf(kept), edits), withRoom),
  );
  const tiff = yield* drawBeside(registry, photo, edits, packet);
  yield* writeSidecar(place, item, origin, tiff);
  settled.set(photo.key, edits);
  // A browser no longer reads a file that changed since it was opened.
  for (const file of item.sidecars.filter(isSidecar)) {
    registry.refresh(fileAtom(file));
  }
  return null;
});

/** Runs one for each photo, and notes what went wrong with single ones. */
const forEach = <A>(
  photos: readonly Kept[],
  registry: AtomRegistry,
  concurrency: number,
  run: (kept: Kept) => Effect.Effect<A, EditsFailure, EditsStore>,
) =>
  Effect.forEach(
    photos,
    (kept) => {
      const { key, name } = kept.photo;
      const note = (error: EditsFailure | null) =>
        Effect.sync(() => {
          const before = registry.get(editsNotWrittenAtom);
          if (!error && !before.has(key)) return;
          const after = new Map(before);
          if (error) after.set(key, { name, error });
          else after.delete(key);
          registry.set(editsNotWrittenAtom, after);
        });
      return run(kept).pipe(
        Effect.tap(note(null)),
        Effect.catch((error) =>
          Effect.logWarning(
            `The edits of ${name} are not beside it:`,
            error,
          ).pipe(Effect.andThen(note(error)), Effect.as(null)),
        ),
      );
    },
    { concurrency },
  );

const editedKeyAtom = make((get) => get(activeEditsAtom)?.key);

/** Waits until edits are stored, and answers with whose they are. */
const storedAfter = (registry: AtomRegistry, last: number) =>
  toStream(registry, storedAtom).pipe(
    Stream.filter(({ count }) => count !== last),
    Stream.debounce(PAGE_POLICY.rest.sidecars),
    // Or until someone goes on to another photo.
    Stream.merge(
      toStream(registry, editedKeyAtom).pipe(
        Stream.drop(1),
        Stream.filter(() => registry.get(storedAtom).count !== last),
      ),
    ),
    Stream.runHead,
    Effect.map(() => {
      const { lastOf } = registry.get(storedAtom);
      const later = [...lastOf].filter(([, count]) => count > last);
      return new Set(later.map(([key]) => key));
    }),
  );

/** Does so for as long as something mounts this. */
export const keepBesideAtom = editsRuntime.atom((get) => {
  const { registry } = get;
  const place = get(openPlaceAtom);
  const items = get(galleryFilesAtom);
  // Again for each folder that is allowed.
  get(allowedAtom);
  const photos = isProjectPlace(place) ? keptIn(place, items) : [];

  return Effect.gen(function* () {
    // The page is being drawn when this starts, and must not change meanwhile.
    yield* Effect.yieldNow;
    registry.set(editsNotWrittenAtom, new Map());
    registry.set(blockedEditsAtom, []);
    if (photos.length === 0) return;
    const settled: Settled = new Map();
    const projects = new Set((yield* listProjects).map(({ id }) => id));
    const beside = photos.filter(({ item }) => item.sidecars.some(isSidecar));
    let last = registry.get(storedAtom).count;
    yield* forEach(beside, registry, 4, (kept) =>
      take(kept, projects, settled, registry),
    );
    if (registry.get(storedAtom).count !== last) {
      registry.set(editedKeysAtom, "again");
    }

    const store = yield* EditsStore;
    let keys = yield* store.keys;
    for (;;) {
      last = registry.get(storedAtom).count;
      const stored = photos.filter(({ photo }) => keys.has(photo.key));
      // One by one: a RAW and its JPEG share the file beside them.
      const tried = yield* inTurn(
        forEach(stored, registry, 1, (kept) => put(kept, settled, registry)),
      );
      const blocked = tried.filter((kept) => kept !== null);
      registry.update(blockedEditsAtom, (before) => [
        ...before.filter(({ photo }) => !keys.has(photo.key)),
        ...blocked,
      ]);
      keys = yield* storedAfter(registry, last);
    }
  }).pipe(
    Effect.catch((error) =>
      Effect.logWarning("Edits are not beside the photos:", error),
    ),
  );
});
