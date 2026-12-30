import type { ExportOptions } from "@shikanime-studio/images";
import type { AtomRegistry } from "effect/reactivity/AtomRegistry";
import type { DatabaseFailed } from "../database";
import type { EditsStore } from "../edits/edits-store";
import type { FileItem } from "../photos/fs";
import type { Batch, Release, ReleasedPhoto, ReleaseLink } from "./releases";
import { Effect, Option, Result } from "effect";
import { keepAlive, make } from "effect/reactivity/Atom";
import { changeEdits } from "../edits/change-edits";
import { commit, systemStamp } from "../edits/edits";
import { noteExport } from "../edits/exports";
import { drawPhoto } from "../export/draw-photo";
import { editsKeyOf } from "../photos/fs";
import { isProjectPlace } from "../projects/project-place";
import { openPlaceAtom } from "../ui-atoms";
import { withExport, withLink } from "./releases";
import { changeRelease, keepRelease } from "./releases-store";

/** Exporting photos of a project, which keeps them as a release. */

/** Another one each time that releases changed. */
export const releasesChangedAtom = keepAlive(make(0));

/** The release that the last export was kept as. */
export const keptReleaseAtom = keepAlive(make<Release | null>(null));

/** The steps that a photo has now. They become a version, to note this on. */
const graphNow = Effect.fnUntraced(function* (
  registry: AtomRegistry,
  item: FileItem,
) {
  const edits = yield* changeEdits(
    yield* editsKeyOf(item),
    (edits) => Result.succeed(commit(edits, systemStamp)),
    registry,
  );
  return edits.draft;
});

/** The steps to draw photos with, and what becomes of what was exported. */
export interface ReleaseSource {
  readonly graphOf: (
    registry: AtomRegistry,
    item: FileItem,
  ) => ReturnType<typeof graphNow>;
  readonly keep: (
    project: string,
    batch: Batch,
  ) => Effect.Effect<Release | null, DatabaseFailed>;
}

/** The photos as they look now, for a release of their own. */
export const asTheyAre: ReleaseSource = {
  graphOf: graphNow,
  keep: keepRelease,
};

/** The photos as they looked in a release, which stays the one it is. */
export function asReleased(release: Release): ReleaseSource {
  const graphs = new Map(release.photos.map(({ id, graph }) => [id, graph]));
  return {
    graphOf: (registry, item) => {
      const graph = graphs.get(item.id);
      return graph ? Effect.succeed(graph) : graphNow(registry, item);
    },
    keep: (_, { options }) =>
      Effect.map(
        changeRelease(release, (now) => withExport(now, options)),
        Option.getOrNull,
      ),
  };
}

/** Draws a photo as a file, and notes what it was drawn with. */
export type Draw = (options: ExportOptions) => ReturnType<typeof drawWith>;

export const drawWith = Effect.fnUntraced(function* (
  registry: AtomRegistry,
  item: FileItem,
  { graphOf }: ReleaseSource,
  note: (drawn: Drawn) => void,
  options: ExportOptions,
) {
  // Read once, so that what is kept is what was drawn.
  const graph = yield* graphOf(registry, item);
  // What is edited while it is drawn comes later than this.
  const at = Date.now();
  const file = yield* drawPhoto(registry, item, graph, options);
  note({ photo: { id: item.id, name: item.name, graph }, options, at });
  return file;
});

export interface Drawn {
  readonly photo: ReleasedPhoto;
  readonly options: ExportOptions;
  /** When it had these steps. */
  readonly at: number;
}

/**
 * Marks the version that arrived somewhere as a file. An export is not lost
 * when that can't be saved.
 */
const markArrived = (
  registry: AtomRegistry,
  item: FileItem,
  { photo: { graph }, at }: Drawn,
) =>
  editsKeyOf(item).pipe(
    Effect.flatMap((key) =>
      changeEdits(
        key,
        (edits) => Result.succeed(noteExport(edits, graph, at)),
        registry,
      ),
    ),
    Effect.catch((error) =>
      Effect.logWarning("Could not mark what was exported:", error),
    ),
  );

/**
 * Keeps what was drawn as a release of a project. The photos have arrived by
 * then, so when it can't be kept that is only logged.
 */
export const keepDrawn = Effect.fnUntraced(function* (
  registry: AtomRegistry,
  project: string,
  arrived: readonly Drawn[],
  source: ReleaseSource,
  link?: ReleaseLink,
) {
  const last = arrived.at(-1);
  if (!last) return null;
  const photos = arrived.map(({ photo }) => photo);
  const batch = { photos, options: last.options };
  const kept = yield* source.keep(project, batch).pipe(
    Effect.tap((release) =>
      release && link
        ? changeRelease(release, (now) => withLink(now, link))
        : Effect.void,
    ),
    Effect.catch((error) =>
      Effect.as(Effect.logWarning("Could not keep the release:", error), null),
    ),
  );
  registry.set(keptReleaseAtom, kept);
  registry.update(releasesChangedAtom, (count) => count + 1);
  return kept;
});

/** Exports one photo, by way of what it is drawn with. */
export type ExportOne = <A, E, R>(
  item: FileItem,
  save: (draw: Draw) => Effect.Effect<A, E, R>,
) => Effect.Effect<A, E, EditsStore | R>;

/**
 * Runs an export, and keeps the photos that arrived as a release of the open
 * project. One that was stopped is no release. An export is not lost when its
 * release can't be kept.
 */
export const releasing = <A, E, R>(
  registry: AtomRegistry,
  run: (exportOne: ExportOne) => Effect.Effect<A, E, R>,
  source: ReleaseSource = asTheyAre,
) =>
  Effect.gen(function* () {
    registry.set(keptReleaseAtom, null);
    const place = registry.get(openPlaceAtom);
    const project = isProjectPlace(place) ? place.project : null;
    const arrived: Drawn[] = [];
    const exportOne: ExportOne = (item, save) =>
      Effect.suspend(() => {
        const drawn: Drawn[] = [];
        const draw: Draw = (options) =>
          drawWith(registry, item, source, (one) => drawn.push(one), options);
        return Effect.tap(save(draw), () => {
          const last = drawn.at(-1);
          if (!last) return Effect.void;
          arrived.push(last);
          return markArrived(registry, item, last);
        });
      });
    const result = yield* run(exportOne);
    if (project) yield* keepDrawn(registry, project.id, arrived, source);
    return result;
  });
