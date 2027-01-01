import type {
  CropParams,
  Graph,
  Histogram,
  Scopes,
} from "@shikanime-studio/images";
import type { OpenPhoto } from "@shikanime-studio/images/worker";
import type { Failure } from "effect/reactivity/Atom";
import type { AtomRegistry } from "effect/reactivity/AtomRegistry";
import type { knownPeopleAtom } from "../people/people-atoms";
import type { Place } from "../projects/place";
import type { FileItem } from "./fs";
import { addedIn, EffectTooSlow } from "@shikanime-studio/images";
import { PhotoReader } from "@shikanime-studio/images/reader";
import { Effect, Result, Stream } from "effect";
import * as AsyncResult from "effect/reactivity/AsyncResult";
import { family, make, setIdleTTL } from "effect/reactivity/Atom";
import { getResult } from "effect/reactivity/AtomRegistry";
import { awaitPictures, readPictures } from "../backdrops/picture-atoms";
import { PAGE_POLICY } from "../config";
import { croppedPicture, spareFor } from "../crop/cropped-picture";
import { storedCropAtom } from "../crop/stored-crop-atoms";
import { shownEditsAtom } from "../edits/edits-atoms";
import { noteDrawing, slowEffectsAtom } from "../effects/slow-effects";
import { neededPeopleAtom, readDrawnPeople } from "../people/people-atoms";
import { drawnWithAtom } from "../plugins/plugin-atoms";
import { shownScopesAtom } from "../scopes/scope-atoms";
import { kindsFor } from "../scopes/scopes";
import { watched } from "../troubleshooting/watch";
import { followedBy } from "./drawing-atoms";
import { scanPlace } from "./fs";
import { loadedPhotoAtom } from "./loaded-photo-atom";
import { inTurn } from "./nearby-atoms";
import { engineRuntime } from "./photo-engine";
import { onThisScreen, roomToDrawAtom } from "./viewport-atoms";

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
      const reader = yield* PhotoReader;
      return yield* reader.exif({ file, mimeType: item.mimeType });
    }).pipe(Effect.orElseSucceed(() => [])),
  ),
);

type Exported = ReturnType<OpenPhoto["export"]>;
type PictureFailure = Effect.Error<ReturnType<typeof awaitPictures>>;
type FindFailure = Failure<ReturnType<typeof knownPeopleAtom>>;

/** A photo as Fade uses it. An export waits until its masks can be drawn. */
export interface ShownPhoto extends Omit<OpenPhoto, "export" | "setPeople"> {
  readonly export: (
    ...args: Parameters<OpenPhoto["export"]>
  ) => Effect.Effect<
    Blob,
    Effect.Error<Exported> | FindFailure | PictureFailure
  >;
}

/** What is on screen: the size of the whole photo, and its latest frame. */
export interface Drawing {
  readonly width: number;
  readonly height: number;
  readonly lens: OpenPhoto["lens"];
  readonly shortfall: OpenPhoto["shortfall"];
  readonly export: ShownPhoto["export"];
  readonly bitmap: ImageBitmap;
  /** Whether one that looks more like the file follows. */
  readonly isRough: boolean;
  readonly histogram: Histogram | null;
  readonly scopes: Scopes | null;
}

/**
 * A photo on the GPU, for as long as something shows it. It is drawn and
 * exported with the plugins that are on then, but `frames` is told which. Those
 * do not wait for the people in it either.
 */
export const openPhotoAtom = family((item: FileItem) =>
  engineRuntime.atom((get) =>
    Effect.gen(function* () {
      const { photo: loaded, key } = yield* get.result(loadedPhotoAtom(item));
      const drawnWith = Effect.sync(() => get.registry.get(drawnWithAtom));
      const knowing = (overlays: Graph) => {
        const needed = neededPeopleAtom(item, overlays);
        return needed ? getResult(get.registry, needed) : Effect.void;
      };
      const photo: ShownPhoto = {
        ...loaded,
        render: Effect.fnUntraced(function* ({ overlays, options }) {
          // Without them it is drawn as it is on screen until they are found.
          yield* Effect.ignore(knowing(overlays), { log: true });
          const pictures = yield* awaitPictures(get.registry, overlays).pipe(
            Effect.orElseSucceed(() => ({})),
          );
          const finest = PAGE_POLICY.edge.finestSmall;
          const asked = {
            ...{ ...(yield* drawnWith), pictures, finest },
            ...options,
          };
          return yield* loaded.render({ overlays, options: asked });
        }, Effect.scoped),
        export: Effect.fnUntraced(function* (overlays, options) {
          // First, as finding people takes long, and one that is missing ends it.
          const pictures = yield* awaitPictures(get.registry, overlays);
          yield* knowing(overlays);
          const asked = { ...(yield* drawnWith), pictures, ...options };
          return yield* loaded.export(overlays, asked);
        }, Effect.scoped),
      };
      return { photo, key };
    }),
  ),
);

const logFailure = (error: unknown) =>
  Effect.logError("Could not draw the photo:", error);

/** An effect that does not end is left out from now on. */
export const leaveOutSlow = (registry: AtomRegistry, error: unknown) =>
  Effect.sync(() => {
    if (!(error instanceof EffectTooSlow)) return;
    registry.set(slowEffectsAtom, { ids: error.effects, isSlow: true });
  });

/** What came of each drawing. One that failed leaves the next a chance. */
const drawnAtom = family((item: FileItem) =>
  engineRuntime.atom((get) =>
    Effect.gen(function* () {
      const { photo, key } = yield* get.result(openPhotoAtom(item));
      const { width, height, lens, shortfall, frames } = photo;
      const wanted = make((read) => {
        const shown = read(shownEditsAtom);
        // The edits of this photo, once they have loaded.
        if (shown?.key !== key) return null;
        const { overlays, maskOf } = shown;
        const scopes = kindsFor(read(shownScopesAtom));
        // Once they are found, it is drawn again.
        const people = readDrawnPeople(read, item, overlays);
        const pictures = readPictures(read, overlays);
        const options = { maskOf, scopes, pictures, ...read(drawnWithAtom) };
        return { overlays, people, options, within: read(roomToDrawAtom) };
      });
      return get.stream(wanted).pipe(
        Stream.filter((drawing) => drawing !== null),
        Stream.changes,
        Stream.map(({ overlays, options, within }) => ({
          overlays,
          options: {
            longEdge: Math.max(within.width, within.height),
            ...{ within, finest: PAGE_POLICY.edge.finest, histogram: true },
            ...options,
          },
        })),
        Stream.tap(({ overlays, options }) =>
          Effect.sync(() => noteDrawing(addedIn(overlays, options.added))),
        ),
        followedBy(get.registry, item, "whole", frames),
        Stream.tap(() => Effect.sync(() => noteDrawing([]))),
        Stream.tap(
          Result.match({
            onSuccess: () => Effect.void,
            onFailure: (error) =>
              Effect.andThen(
                leaveOutSlow(get.registry, error),
                logFailure(error),
              ),
          }),
        ),
        Stream.map(
          Result.map((frame): Drawing => ({
            ...{ width, height, lens, shortfall, ...frame },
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

/**
 * The photo as the camera made it and as it is cropped, scaled down, as an
 * object URL. Its other edits would need the GPU for each photo of a list.
 */
const smallPhoto = Effect.fnUntraced(function* (
  { read, mimeType }: FileItem,
  longEdge: number,
  crop: CropParams | null,
) {
  if (!mimeType?.startsWith("image/")) return null;
  const file = yield* read;
  const reader = yield* PhotoReader;
  const edge = Math.round(longEdge * (crop ? spareFor(crop) : 1));
  const whole = yield* reader.thumbnail({ file, mimeType }, edge);
  const blob = crop ? yield* croppedPicture(whole, crop) : whole;
  return yield* Effect.acquireRelease(
    Effect.sync(() => URL.createObjectURL(blob)),
    (url) => Effect.sync(() => URL.revokeObjectURL(url)),
  );
});

/**
 * What a photo looks like in a list, or why that can't be told. The nearest to
 * the screen come first. It is made again when its crop changes.
 */
export const madeThumbnailAtom = family((item: FileItem) =>
  engineRuntime
    .atom((get) => {
      const crop = get(storedCropAtom(item));
      // This starts again once that is known.
      if (crop === undefined) return Effect.never;
      return smallPhoto(
        item,
        onThisScreen(PAGE_POLICY.edge.thumbnail),
        crop,
      ).pipe(inTurn(item, get.registry));
    })
    .pipe(setIdleTTL(PAGE_POLICY.kept.thumbnails)),
);

/** The same, and nothing for a photo that can't be read. */
export const thumbnailAtom = family((item: FileItem) =>
  make((get) => {
    const made = get(madeThumbnailAtom(item));
    return AsyncResult.isFailure(made) ? AsyncResult.success(null) : made;
  }),
);

/** The photo on screen where it can't be drawn. It waits for no other. */
export const plainPhotoAtom = family((item: FileItem) =>
  engineRuntime.atom((get) => {
    const crop = get(storedCropAtom(item));
    if (crop === undefined) return Effect.never;
    return smallPhoto(item, PAGE_POLICY.edge.plain, crop).pipe(
      Effect.orElseSucceed(() => null),
    );
  }),
);

/** What is in a place, or why it cannot be listed. */
export const listingAtom = family((place: Place) =>
  make(
    scanPlace(place.vfs, place).pipe(
      Effect.tapError((error) =>
        Effect.logError("Could not list the folder:", error),
      ),
      watched,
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
