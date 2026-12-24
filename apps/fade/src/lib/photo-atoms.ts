import type { Histogram } from "@shikanime-studio/images";
import type { OpenPhoto } from "@shikanime-studio/images/worker";
import type { FileItem } from "./fs";
import { Effect } from "effect";
import { family, make } from "effect/reactivity/Atom";
import { scanDirectory } from "./fs";
import { photoEngine } from "./photo-engine";

/**
 * Derived resources, one atom per key.
 *
 * `Atom.family` is Effect's own cache: an atom is created once per key and
 * dropped once nothing references it (WeakRef + FinalizationRegistry), so a
 * re-render reuses the running query instead of restarting it, and a closed
 * directory can be collected. A load that fails resolves to `null`: a broken
 * preview hides one thumbnail, it does not fail the editor. The atoms own
 * when a resource exists; the photo engine owns how it is made.
 */

const settledNull = Effect.succeed(null);

/** File handle -> File. */
export const fileAtom = family((item: FileItem | null) =>
  make(
    item
      ? Effect.tryPromise(() => item.handle.getFile()).pipe(
          Effect.orElseSucceed(() => null),
        )
      : settledNull,
  ),
);

/** Camera metadata for the info panel. */
export const exifAtom = family((item: FileItem | null) =>
  make((get) =>
    Effect.gen(function* () {
      const file = yield* get.result(fileAtom(item));
      if (!file) return null;
      return yield* Effect.tryPromise(() =>
        photoEngine().exif(file, item?.mimeType),
      );
    }).pipe(Effect.orElseSucceed(() => null)),
  ),
);

/**
 * A photo ready to be drawn, closed again once nothing shows it. `null` when
 * it cannot be: no WebGPU, or a format the browser cannot decode.
 */
export const openPhotoAtom = family((item: FileItem) =>
  make((get) =>
    Effect.gen(function* () {
      const file = yield* get.result(fileAtom(item));
      if (!file) return null;
      return yield* Effect.acquireRelease(
        Effect.tryPromise(() => photoEngine().open(file, item.mimeType)),
        (photo) =>
          Effect.tryPromise(async () => photo?.close()).pipe(Effect.ignore),
      );
    }).pipe(
      Effect.tapError((error) =>
        Effect.sync(() => console.error("Could not open the photo:", error)),
      ),
      Effect.orElseSucceed(() => null),
    ),
  ),
);

/** What is on screen: the photo, and its latest frame once there is one. */
export interface Drawing {
  readonly photo: OpenPhoto;
  readonly bitmap: ImageBitmap | null;
  readonly histogram: Histogram | null;
}

export const drawingAtom = make<Drawing | null>(null);

/** The photo as the camera made it, scaled down, as an object URL. */
const thumbnailAtoms = family((item: FileItem) =>
  family((longEdge: number) =>
    make((get) =>
      Effect.gen(function* () {
        const file = yield* get.result(fileAtom(item));
        if (!file || !item.mimeType?.startsWith("image/")) return null;
        const blob = yield* Effect.tryPromise(() =>
          photoEngine().thumbnail(file, item.mimeType, longEdge),
        );
        if (!blob) return null;
        const url = URL.createObjectURL(blob);
        get.addFinalizer(() => URL.revokeObjectURL(url));
        return url;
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
      ? Effect.tryPromise(() => scanDirectory(handle)).pipe(
          Effect.orElseSucceed(() => []),
        )
      : Effect.succeed([] as Array<FileItem>),
  ),
);
