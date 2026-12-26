import type { Histogram } from "@shikanime-studio/images";
import type { OpenPhoto } from "@shikanime-studio/images/worker";
import type { FileItem } from "./fs";
import { PhotoEngine } from "@shikanime-studio/images/worker";
import { Effect, Stream } from "effect";
import { family, make } from "effect/reactivity/Atom";
import { shownEditsAtom } from "./edits-atoms";
import { photoKey } from "./edits-store";
import { scanDirectory } from "./fs";
import { engineRuntime } from "./photo-engine";

/**
 * Derived resources, one atom per key.
 *
 * `Atom.family` is Effect's own cache: an atom is created once per key and
 * dropped once nothing references it (WeakRef + FinalizationRegistry), so a
 * re-render reuses the running query instead of restarting it, and a closed
 * directory can be collected. A load that fails resolves to nothing: a broken
 * preview hides one thumbnail, it does not fail the editor. The atoms own
 * when a resource exists; the photo engine owns how it is made.
 */

/** File handle -> File. */
export const fileAtom = family((item: FileItem) =>
  make(
    Effect.tryPromise(() => item.handle.getFile()).pipe(
      Effect.orElseSucceed(() => null),
    ),
  ),
);

/** Camera metadata for the info panel. */
export const exifAtom = family((item: FileItem) =>
  engineRuntime.atom((get) =>
    Effect.gen(function* () {
      const file = yield* get.result(fileAtom(item));
      if (!file) return [];
      const engine = yield* PhotoEngine;
      return yield* engine.exif({ file, mimeType: item.mimeType });
    }).pipe(Effect.orElseSucceed(() => [])),
  ),
);

/** What is on screen: the size of the whole photo, and its latest frame. */
export interface Drawing {
  readonly width: number;
  readonly height: number;
  readonly lens: OpenPhoto["lens"];
  readonly export: OpenPhoto["export"];
  readonly bitmap: ImageBitmap;
  readonly histogram: Histogram | null;
}

/** Enough pixels to fill the window, and no more. */
export const windowLongEdge = () =>
  Math.ceil(
    Math.max(window.innerWidth, window.innerHeight) * window.devicePixelRatio,
  );

/** A photo on the GPU, for as long as something shows it. */
export const openPhotoAtom = family((item: FileItem) =>
  engineRuntime.atom(
    Effect.gen(function* () {
      const file = yield* Effect.tryPromise(() => item.handle.getFile());
      const engine = yield* PhotoEngine;
      const photo = yield* engine.open({ file, mimeType: item.mimeType });
      return { photo, key: photoKey(file) };
    }),
  ),
);

/**
 * A photo drawn with its edits, again after each of them. Fails when it cannot be drawn, such as without
 * WebGPU, or in a format the browser cannot decode.
 */
export const drawingAtom = family((item: FileItem) =>
  engineRuntime.atom((get) =>
    Effect.gen(function* () {
      const { photo, key } = yield* get.result(openPhotoAtom(item));
      const { width, height, lens, frames } = photo;
      return get.stream(shownEditsAtom).pipe(
        // The edits of this photo, once they have loaded.
        Stream.filter((shown) => shown?.key === key),
        Stream.map((shown) => shown!),
        Stream.changes,
        Stream.map(({ overlays, maskOf }) => ({
          overlays,
          options: { longEdge: windowLongEdge(), histogram: true, maskOf },
        })),
        frames,
        Stream.map(
          (frame): Drawing => ({
            ...{ width, height, lens, ...frame },
            export: photo.export,
          }),
        ),
      );
    }).pipe(
      Stream.unwrap,
      Stream.tapError((error) =>
        Effect.logError("Could not draw the photo:", error),
      ),
    ),
  ),
);

/** The photo as the camera made it, scaled down, as an object URL. */
const thumbnailAtoms = family((item: FileItem) =>
  family((longEdge: number) =>
    engineRuntime.atom((get) =>
      Effect.gen(function* () {
        const file = yield* get.result(fileAtom(item));
        const { mimeType } = item;
        if (!file || !mimeType?.startsWith("image/")) return null;
        const engine = yield* PhotoEngine;
        const blob = yield* engine.thumbnail({ file, mimeType }, longEdge);
        return yield* Effect.acquireRelease(
          Effect.sync(() => URL.createObjectURL(blob)),
          (url) => Effect.sync(() => URL.revokeObjectURL(url)),
        );
      }).pipe(Effect.orElseSucceed(() => null)),
    ),
  ),
);

export const thumbnailAtom = (item: FileItem, longEdge: number) =>
  thumbnailAtoms(item)(longEdge);

/** Directory handle -> the gallery listing. */
export const galleryAtom = family((handle: FileSystemDirectoryHandle | null) =>
  make(
    handle
      ? scanDirectory(handle).pipe(
          Effect.tapError((error) =>
            Effect.logError("Could not list the folder:", error),
          ),
          Effect.orElseSucceed((): readonly FileItem[] => []),
        )
      : Effect.succeed<readonly FileItem[]>([]),
  ),
);
