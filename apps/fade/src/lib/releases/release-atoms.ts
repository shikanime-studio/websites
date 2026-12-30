import type { ExportOptions } from "@shikanime-studio/images";
import type { FnContext } from "effect/reactivity/Atom";
import type { FileItem } from "../photos/fs";
import type {
  Difference,
  Release,
  ReleasedPhoto,
  ReleaseLink,
} from "./releases";
import { Clock, Effect, Schema, Semaphore } from "effect";
import { family, fn, make } from "effect/reactivity/Atom";
import { editsRuntime } from "../edits/edit-session";
import { replaceDraft, systemStamp } from "../edits/edits";
import { changeAll } from "../edits/together-atoms";
import { drawPhoto } from "../export/draw-photo";
import { saveItems } from "../export/export-atoms";
import { galleryFilesAtom } from "../photos/gallery-atoms";
import { openedProjectAtom } from "../projects/project-atoms";
import { asReleased, releasesChangedAtom } from "./release-export";
import {
  differenceBetween,
  openLinks,
  renameRelease,
  versionLabel,
} from "./releases";
import { changeRelease, listReleases } from "./releases-store";

/** The releases of the open project, and what can be done with one. */

export interface ListedRelease {
  readonly release: Release;
  /** From the one before; null for the first. */
  readonly difference: Difference | null;
  /** Those that still give its photos. */
  readonly links: readonly ReleaseLink[];
}

/** The latest first. */
export const releasesAtom = make((get) =>
  Effect.gen(function* () {
    get(releasesChangedAtom);
    const project = get(openedProjectAtom);
    const now = yield* Clock.currentTimeMillis;
    const releases = project ? yield* listReleases(project.id) : [];
    return releases.map((release, index): ListedRelease => {
      const before = releases[index + 1];
      const difference = before ? differenceBetween(before, release) : null;
      return { release, difference, links: openLinks(release, now) };
    });
  }),
);

/** The files of the open project, by the ids that releases know them by. */
export const releasableAtom = make(
  (get): ReadonlyMap<string, FileItem> =>
    new Map(get(galleryFilesAtom).map((item) => [item.id, item])),
);

export const itemsOf = (
  files: ReadonlyMap<string, FileItem>,
  { photos }: Release,
): readonly FileItem[] => photos.flatMap(({ id }) => files.get(id) ?? []);

const PictureOptions: ExportOptions = {
  type: "image/jpeg",
  quality: 0.85,
  longEdge: 480,
};

/** Each fills the graphics card, which the photo on screen needs as well. */
const oneAtATime = Semaphore.makeUnsafe(1);

/** What a photo looked like in a release, as an address; null when it can't be drawn. */
export const releasePictureAtom = family((photo: ReleasedPhoto) =>
  make((get) =>
    Effect.gen(function* () {
      const item = get(releasableAtom).get(photo.id);
      if (!item) return null;
      const file = yield* drawPhoto(
        ...[get.registry, item, photo.graph, PictureOptions],
      ).pipe(Semaphore.withPermit(oneAtATime));
      return yield* Effect.acquireRelease(
        Effect.sync(() => URL.createObjectURL(file)),
        (url) => Effect.sync(() => URL.revokeObjectURL(url)),
      );
    }).pipe(
      Effect.catch((error) =>
        Effect.as(Effect.logWarning("Could not draw a release:", error), null),
      ),
    ),
  ),
);

/** None of its photos is in the project any more. */
export class ReleaseEmpty extends Schema.TaggedError<ReleaseEmpty>()(
  "ReleaseEmpty",
  {},
) {}

/**
 * Gives the photos of a release the edits that they had in it, as one version
 * each. All versions since then stay.
 */
export const takeBackAtom = editsRuntime.fn(
  Effect.fnUntraced(function* (release: Release, { registry }: FnContext) {
    const graphs = new Map(release.photos.map(({ id, graph }) => [id, graph]));
    const items = itemsOf(registry.get(releasableAtom), release);
    if (items.length === 0) return yield* new ReleaseEmpty();
    const graphOf = new Map(items.map(({ id, key }) => [key, graphs.get(id)]));
    const { failed } = yield* changeAll(
      items,
      (edits, key) => {
        const graph = graphOf.get(key);
        return graph
          ? replaceDraft(edits, graph, versionLabel(release), systemStamp)
          : edits;
      },
      registry,
    );
    return items.length - failed;
  }),
);

/** Saves the photos of a release as they were. Run it in the click. */
export const exportReleaseAtom = editsRuntime.fn(
  Effect.fnUntraced(function* (release: Release, { registry }: FnContext) {
    const items = itemsOf(registry.get(releasableAtom), release);
    const options = release.exports.at(-1);
    if (items.length === 0 || !options) return yield* new ReleaseEmpty();
    return yield* saveItems(registry, items, options, asReleased(release));
  }),
);

export const renameReleaseAtom = fn(
  Effect.fnUntraced(function* (
    { release, name }: { release: Release; name: string },
    { registry }: FnContext,
  ) {
    yield* changeRelease(release, (now) => renameRelease(now, name));
    registry.update(releasesChangedAtom, (count) => count + 1);
  }),
);
