import type { Size } from "@shikanime-studio/images";
import type { FileItem } from "./fs";
import type { Stage, Zoom, ZoomAction } from "./zoom";
import { Effect, Result, Stream } from "effect";
import { family, keepAlive, make, writable } from "effect/reactivity/Atom";
import { readPictures } from "../backdrops/picture-atoms";
import { editedSizeAtom } from "../crop/crop-atoms";
import { shownEditsAtom } from "../edits/edits-atoms";
import { usesPeople } from "../people/people";
import { drawnPeopleAtom } from "../people/people-atoms";
import { drawnWithAtom } from "../plugins/plugin-atoms";
import { selectedDrawingAtom } from "./gallery-atoms";
import { leaveOutSlow, openPhotoAtom, windowLongEdge } from "./photo-atoms";
import { engineRuntime } from "./photo-engine";
import { fitScale, placeOf, reduceZoom, viewOf } from "./zoom";

/** The space the photo is shown in, in pixels of the screen. */
export const viewportAtom = make<(Size & { readonly ratio: number }) | null>(
  null,
);

const stageAtom = make((get): Stage | null => {
  const size = get(editedSizeAtom);
  const viewport = get(viewportAtom);
  if (!size || !viewport?.width || !viewport.height) return null;
  return { size, viewport, ratio: viewport.ratio };
});

/** Kept from photo to photo, to compare the same spot in each. */
const chosenZoomAtom = keepAlive(make<Zoom | null>(null));

export const zoomActionAtom = writable(
  () => null,
  (ctx, action: ZoomAction) => {
    const stage = ctx.get(stageAtom);
    if (!stage) return;
    ctx.set(chosenZoomAtom, reduceZoom(ctx.get(chosenZoomAtom), action, stage));
  },
);

/** How large the photo is on screen: 1 is full size. */
export const shownScaleAtom = make((get) => {
  const stage = get(stageAtom);
  return stage && (get(chosenZoomAtom)?.scale ?? fitScale(stage));
});

/** The height of the whole photo on screen, also of what is cut off. */
export const shownHeightAtom = make((get) => {
  const photo = get(selectedDrawingAtom);
  return (photo?.height ?? 0) * (get(shownScaleAtom) ?? 0);
});

/** Where the photo lies when zoomed in, and what of it to draw. */
export const closeUpAtom = make((get) => {
  const zoom = get(chosenZoomAtom);
  const stage = get(stageAtom);
  // Another photo may fit where the last one did not.
  if (!zoom || !stage || zoom.scale <= fitScale(stage)) return null;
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
  const whole = { scale: fitScale(stage), x: 0.5, y: 0.5 };
  return { place: placeOf(whole, stage), ratio: stage.ratio };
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
          people: usesPeople(shown.overlays)
            ? read(drawnPeopleAtom(item))
            : null,
          options: {
            ...{ longEdge: windowLongEdge(), view: closeUp.view },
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
        photo.frames,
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
