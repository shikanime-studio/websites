import type { Size } from "@shikanime-studio/images";
import type { FileItem } from "./fs";
import type { Stage, Zoom, ZoomAction } from "./zoom";
import { Effect, Result, Stream } from "effect";
import { family, keepAlive, make, writable } from "effect/reactivity/Atom";
import { readPictures } from "../backdrops/picture-atoms";
import { PAGE_POLICY } from "../config";
import { editedSizeAtom } from "../crop/crop-atoms";
import { shownEditsAtom } from "../edits/edits-atoms";
import { readDrawnPeople } from "../people/people-atoms";
import { drawnWithAtom } from "../plugins/plugin-atoms";
import { followedBy } from "./drawing-atoms";
import { selectedDrawingAtom, selectedItemAtom } from "./gallery-atoms";
import { leaveOutSlow, openPhotoAtom } from "./photo-atoms";
import { engineRuntime } from "./photo-engine";
import { viewportAtom } from "./viewport-atoms";
import {
  fitScale,
  isWhole,
  onPage,
  placeOf,
  reduceZoom,
  viewOf,
  wholeOf,
} from "./zoom";

const stageAtom = make((get): Stage | null => {
  const size = get(editedSizeAtom);
  const viewport = get(viewportAtom);
  if (!size || !viewport?.width || !viewport.height) return null;
  return { size, viewport, ratio: viewport.ratio };
});

const keptZoomAtom = keepAlive(
  make<{
    readonly zoom: Zoom | null;
    /** The photo that was only moved, and not enlarged. */
    readonly movedOf: string | null;
  }>({ zoom: null, movedOf: null }),
);

/**
 * Kept from photo to photo, to compare the same spot in each. One that was only
 * moved leaves the others in the middle.
 */
const chosenZoomAtom = make((get): Zoom | null => {
  const { zoom, movedOf } = get(keptZoomAtom);
  if (movedOf === null || movedOf === get(selectedItemAtom)?.name) return zoom;
  return null;
});

export const zoomActionAtom = writable(
  () => null,
  (ctx, action: ZoomAction) => {
    const stage = ctx.get(stageAtom);
    if (!stage) return;
    const zoom = reduceZoom(ctx.get(chosenZoomAtom), action, stage);
    const isMoved = zoom?.scale === fitScale(stage);
    const movedOf = isMoved ? (ctx.get(selectedItemAtom)?.name ?? null) : null;
    ctx.set(keptZoomAtom, { zoom, movedOf });
  },
);

/** How large the photo is on screen: 1 is full size. */
export const shownScaleAtom = make((get) => {
  const stage = get(stageAtom);
  return stage && (get(chosenZoomAtom)?.scale ?? fitScale(stage));
});

/** Whether the photo is larger than when all of it shows. */
export const isEnlargedAtom = make((get) => {
  const stage = get(stageAtom);
  return stage !== null && (get(shownScaleAtom) ?? 0) > fitScale(stage);
});

/** The height of the whole photo on screen, also of what is cut off. */
export const shownHeightAtom = make((get) => {
  const photo = get(selectedDrawingAtom);
  return (photo?.height ?? 0) * (get(shownScaleAtom) ?? 0);
});

/** Where the photo lies when zoomed in or moved, and what of it to draw. */
export const closeUpAtom = make((get) => {
  const zoom = get(chosenZoomAtom);
  const stage = get(stageAtom);
  // Another photo may fit where the last one did not.
  if (!zoom || !stage || isWhole(zoom, stage)) return null;
  const place = placeOf(zoom, stage);
  return {
    ...{ place, scale: zoom.scale, ratio: stage.ratio },
    view: viewOf(place, zoom.scale, stage.viewport),
  };
});

/** Where the photo lies, zoomed in or not. */
export const shownPlaceAtom = make((get) => {
  const stage = get(stageAtom);
  const closeUp = get(closeUpAtom);
  if (closeUp || !stage) return closeUp;
  return { place: placeOf(wholeOf(stage), stage), ratio: stage.ratio };
});

/** How large the whole photo is on the page, in its pixels. */
export const shownSizeAtom = make((get): Size | null => {
  const shown = get(shownPlaceAtom);
  if (!shown) return null;
  const { width, height } = onPage(shown.place, shown.ratio);
  return { width, height };
});

const logFailure = (error: unknown) =>
  Effect.logError("Could not draw the photo up close:", error);

/**
 * What is in view of a photo that is zoomed in, as sharp as the screen can
 * show it. It follows the photo as a whole, which shows until this is there.
 */
export const closeUpFrameAtom = family((item: FileItem) =>
  engineRuntime.atom((get) =>
    Effect.gen(function* () {
      const { photo, key } = yield* get.result(openPhotoAtom(item));
      const wanted = make((read) => {
        const shown = read(shownEditsAtom);
        const closeUp = read(closeUpAtom);
        if (!closeUp || shown?.key !== key) return null;
        return {
          overlays: shown.overlays,
          people: readDrawnPeople(read, item, shown.overlays),
          options: {
            // The view says how large it is.
            ...{ longEdge: PAGE_POLICY.edge.finest, view: closeUp.view },
            finest: PAGE_POLICY.edge.finest,
            maskOf: shown.maskOf,
            pictures: readPictures(read, shown.overlays),
            ...read(drawnWithAtom),
          },
        };
      });
      return get.stream(wanted).pipe(
        Stream.filter((drawing) => drawing !== null),
        Stream.changes,
        Stream.map(({ overlays, options }) => ({ overlays, options })),
        followedBy(get.registry, item, "closeUp", photo.frames),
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
        // Without it, the photo as a whole shows instead.
        Stream.map(Result.getOrNull),
      );
    }).pipe(Stream.unwrap, Stream.tapError(logFailure)),
  ),
);
