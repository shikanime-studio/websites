import type { Histogram, Scopes } from "@shikanime-studio/images";
import type { OpenPhoto } from "@shikanime-studio/images/worker";
import type { Place } from "../projects/place";
import type { FileItem } from "./fs";
import { PhotoEngine } from "@shikanime-studio/images/worker";
import { Effect, Result, Stream } from "effect";
import * as AsyncResult from "effect/reactivity/AsyncResult";
import { family, make, setIdleTTL } from "effect/reactivity/Atom";
import { shownEditsAtom } from "../edits/edits-atoms";
import { photoKey } from "../edits/edits-store";
import { pluginIdsAtom } from "../plugins/plugin-atoms";
import { shownScopesAtom } from "../scopes/scope-atoms";
import { kindsFor } from "../scopes/scopes";
import { scanPlace } from "./fs";
import { inTurn } from "./nearby-atoms";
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

/** The file itself, or nothing when it is gone. */
export const fileAtom = family((item: FileItem) =>
  make(item.read.pipe(Effect.orElseSucceed(() => null))),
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
  readonly scopes: Scopes | null;
}

/** Enough pixels to fill the window, and no more. */
export const windowLongEdge = () =>
  Math.ceil(
    Math.max(window.innerWidth, window.innerHeight) * window.devicePixelRatio,
  );

/**
 * A photo on the GPU, for as long as something shows it. It is drawn and
 * exported with the plugins that are on then, but `frames` is told which.
 */
export const openPhotoAtom = family((item: FileItem) =>
  engineRuntime.atom((get) =>
    Effect.gen(function* () {
      const file = yield* item.read;
      const key = item.isKeyFixed ? item.key : photoKey(file);
      const engine = yield* PhotoEngine;
      const opened = yield* engine.open({ file, mimeType: item.mimeType });
      const plugins = Effect.sync(() => get.registry.get(pluginIdsAtom));
      const photo: OpenPhoto = {
        ...opened,
        render: ({ overlays, options }) =>
          Effect.flatMap(plugins, (plugins) =>
            opened.render({ overlays, options: { plugins, ...options } }),
          ),
        export: (overlays, options) =>
          Effect.flatMap(plugins, (plugins) =>
            opened.export(overlays, { plugins, ...options }),
          ),
      };
      return { photo, key };
    }),
  ),
);

const logFailure = (error: unknown) =>
  Effect.logError("Could not draw the photo:", error);

/** What came of each drawing. One that failed leaves the next a chance. */
const drawnAtom = family((item: FileItem) =>
  engineRuntime.atom((get) =>
    Effect.gen(function* () {
      const { photo, key } = yield* get.result(openPhotoAtom(item));
      const { width, height, lens, frames } = photo;
      const wanted = make((read) => {
        const shown = read(shownEditsAtom);
        // The edits of this photo, once they have loaded.
        if (shown?.key !== key) return null;
        const { overlays, maskOf } = shown;
        const scopes = kindsFor(read(shownScopesAtom));
        return { overlays, maskOf, scopes, plugins: read(pluginIdsAtom) };
      });
      return get.stream(wanted).pipe(
        Stream.filter((drawing) => drawing !== null),
        Stream.changes,
        Stream.map(({ overlays, ...options }) => ({
          overlays,
          options: { longEdge: windowLongEdge(), histogram: true, ...options },
        })),
        frames,
        Stream.tap(
          Result.match({
            onSuccess: () => Effect.void,
            onFailure: logFailure,
          }),
        ),
        Stream.map(
          Result.map((frame): Drawing => ({
            ...{ width, height, lens, ...frame },
            export: photo.export,
          })),
        ),
      );
    }).pipe(Stream.unwrap, Stream.tapError(logFailure)),
  ),
);

/**
 * A photo drawn with its edits, again after each of them. Fails while it
 * cannot be drawn, such as without WebGPU, or in a format the browser cannot
 * decode.
 */
export const drawingAtom = family((item: FileItem) =>
  make((get) =>
    AsyncResult.flatMap(
      get(drawnAtom(item)),
      Result.match({
        onSuccess: (drawing) => AsyncResult.success(drawing),
        onFailure: (error) => AsyncResult.fail(error),
      }),
    ),
  ),
);

/** The photo as the camera made it, scaled down, as an object URL. */
const smallPhoto = Effect.fnUntraced(function* (
  { read, mimeType }: FileItem,
  longEdge: number,
) {
  if (!mimeType?.startsWith("image/")) return null;
  const file = yield* read;
  const engine = yield* PhotoEngine;
  const blob = yield* engine.thumbnail({ file, mimeType }, longEdge);
  return yield* Effect.acquireRelease(
    Effect.sync(() => URL.createObjectURL(blob)),
    (url) => Effect.sync(() => URL.revokeObjectURL(url)),
  );
});

/** Covers a square of 80 pixels, or a third of a phone, on dense screens too. */
const ThumbnailLongEdge = 240;

/** For who scrolls back. Thumbnails are small, and take long to make. */
const ThumbnailRest = "5 minutes";

/** What a photo looks like in a list. The nearest to the screen come first. */
export const thumbnailAtom = family((item: FileItem) =>
  engineRuntime
    .atom((get) =>
      smallPhoto(item, ThumbnailLongEdge).pipe(
        inTurn(item, get.registry),
        Effect.orElseSucceed(() => null),
      ),
    )
    .pipe(setIdleTTL(ThumbnailRest)),
);

const PlainLongEdge = 2048;

/** The photo on screen where it can't be drawn. It waits for no other. */
export const plainPhotoAtom = family((item: FileItem) =>
  engineRuntime.atom(
    smallPhoto(item, PlainLongEdge).pipe(Effect.orElseSucceed(() => null)),
  ),
);

/** What is in a place, or why it cannot be listed. */
export const listingAtom = family((place: Place) =>
  make(
    scanPlace(place.vfs, place.keyOf).pipe(
      Effect.tapError((error) =>
        Effect.logError("Could not list the folder:", error),
      ),
    ),
  ),
);

/** The same, and nothing when it cannot be listed. */
export const galleryAtom = family((place: Place | null) =>
  make((get) =>
    place
      ? get
          .result(listingAtom(place))
          .pipe(Effect.orElseSucceed((): readonly FileItem[] => []))
      : Effect.succeed<readonly FileItem[]>([]),
  ),
);
