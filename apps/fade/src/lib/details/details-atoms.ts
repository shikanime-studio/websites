import type { Details } from "@shikanime-studio/images";
import type { AtomRegistry } from "effect/reactivity/AtomRegistry";
import type { Failure } from "../failures";
import type { FileItem } from "../photos/fs";
import type { ProjectPlace } from "../projects/project-place";
import type { DrawSmall } from "../ratings/write-files";
import type { ChangeDetails } from "./changes";
import { NoDetails } from "@shikanime-studio/images";
import { PhotoReader } from "@shikanime-studio/images/reader";
import { Denied } from "@shikanime-studio/vfs";
import { Cause, Effect, Exit } from "effect";
import { family, keepAlive, make } from "effect/reactivity/Atom";
import { getResult } from "effect/reactivity/AtomRegistry";
import { aimedFilesAtom } from "../photos/aimed-atom";
import { selectedItemAtom } from "../photos/gallery-atoms";
import { fileAtom } from "../photos/photo-atoms";
import { engineRuntime } from "../photos/photo-engine";
import { inTurn } from "../photos/sidecar";
import { smallPicture } from "../photos/small-picture";
import { askToWrite, homeOf, mayWrite } from "../photos/write-access";
import { isProjectPlace } from "../projects/project-place";
import { findingAtom } from "../ratings/found-atoms";
import { openPlaceAtom } from "../ui-atoms";
import { readAllDetails, writeDetails } from "./write-details";

/** The details of photos, which are only in their files. */

const placeAtom = make((get): ProjectPlace | null => {
  const place = get(openPlaceAtom);
  return isProjectPlace(place) ? place : null;
});

/** What a photo says. Nothing for one that can't be read. */
export const detailsAtom = family((item: FileItem) =>
  engineRuntime.atom((get) => {
    const place = get(placeAtom);
    // Again when something wrote the file.
    get(fileAtom(item));
    return readAllDetails(place, item).pipe(
      Effect.tapError((error) =>
        Effect.logWarning(`Could not read what ${item.name} says:`, error),
      ),
      Effect.orElseSucceed((): Details => NoDetails),
    );
  }),
);

/** Whether Fade can write in the folder of a photo at all. */
export const canWriteAtom = family((item: FileItem) =>
  make((get) => {
    const place = get(placeAtom);
    return place !== null && homeOf(place, item) !== null;
  }),
);

const drawSmall = Effect.map(
  PhotoReader,
  (reader): DrawSmall =>
    (item) =>
      Effect.provideService(smallPicture(item), PhotoReader, reader),
);

/** At once in the click, as a browser lets nobody ask long after it. */
const allow = Effect.fnUntraced(function* (
  registry: AtomRegistry,
  place: ProjectPlace,
  items: readonly FileItem[],
) {
  const photos = items.map((item) => ({ place, item }));
  const all = yield* Effect.forEach(photos, (photo) =>
    Effect.map(mayWrite(photo), (may) => ({ photo, may })),
  );
  const closed = all.filter(({ may }) => !may).map(({ photo }) => photo);
  yield* askToWrite(registry, closed, { isAgain: true });
});

const writeOne = Effect.fnUntraced(function* (
  registry: AtomRegistry,
  place: ProjectPlace,
  item: FileItem,
  change: ChangeDetails,
) {
  if (!(yield* mayWrite({ place, item }))) return yield* new Denied();
  const draw = yield* drawSmall;
  yield* writeDetails({ place, item, draw }, change).pipe(
    // Also after one of two files was written, and the other was not.
    Effect.ensuring(
      Effect.sync(() => {
        // A browser no longer reads a file that changed since it was opened.
        for (const file of [item, ...item.sidecars]) {
          registry.refresh(fileAtom(file));
        }
        registry.refresh(detailsAtom(item));
      }),
    ),
  );
});

interface ToChange {
  readonly change: ChangeDetails;
  /** Photos in the order of their dates may have to move. */
  readonly isDate: boolean;
}

/** Photos that stayed as they were, and why the first of them did. */
export interface Unchanged {
  readonly items: readonly FileItem[];
  readonly cause: Cause.Cause<Failure>;
}

const writeAll = Effect.fnUntraced(function* (
  registry: AtomRegistry,
  items: readonly FileItem[],
  change: ChangeDetails,
): Effect.fn.Return<Unchanged | null, never, PhotoReader> {
  const place = registry.get(placeAtom);
  if (!place) return { items, cause: Cause.fail(new Denied()) };
  yield* allow(registry, place, items);
  const exits = yield* Effect.forEach(items, (item) =>
    Effect.exit(inTurn(writeOne(registry, place, item, change))),
  );
  const first = exits.find(Exit.isFailure);
  if (!first) return null;
  const unchanged = items.filter((_, i) => {
    const exit = exits[i];
    return exit && Exit.isFailure(exit);
  });
  return { items: unchanged, cause: first.cause };
});

/**
 * Writes a change into each photo that is aimed at. One that fails does not
 * stop the others. It ends once the photo on screen was read again.
 */
export const changeDetailsAtom = keepAlive(
  engineRuntime.fn(
    Effect.fnUntraced(function* ({ change, isDate }: ToChange, { registry }) {
      const items = registry.get(aimedFilesAtom);
      const unchanged = yield* writeAll(registry, items, change);
      if (isDate) registry.refresh(findingAtom);
      const shown = registry.get(selectedItemAtom);
      if (shown) {
        yield* getResult(registry, detailsAtom(shown), {
          suspendOnWaiting: true,
        });
      }
      return unchanged;
    }),
    { concurrent: true },
  ),
);

/** What a photo says, once all that someone changed is in its file. */
export const settledDetails = Effect.fnUntraced(function* (
  registry: AtomRegistry,
  item: FileItem,
) {
  if (registry.get(changeDetailsAtom).waiting) {
    yield* Effect.exit(
      getResult(registry, changeDetailsAtom, { suspendOnWaiting: true }),
    );
  }
  return yield* getResult(registry, detailsAtom(item), {
    suspendOnWaiting: true,
  });
});
