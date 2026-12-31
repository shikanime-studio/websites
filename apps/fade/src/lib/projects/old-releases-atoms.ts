import type { AtomRegistry } from "effect/reactivity/AtomRegistry";
import type { FileItem } from "../photos/fs";
import type { OldRelease } from "./old-releases";
import { Effect, Result } from "effect";
import { changeEdits } from "../edits/change-edits";
import { editsRuntime } from "../edits/edit-session";
import { systemStamp } from "../edits/edits";
import { keepLook } from "../edits/kept-looks";
import { editsKeyOf } from "../photos/fs";
import { galleryFilesAtom } from "../photos/gallery-files-atom";
import { listOldReleases, takeFromOldRelease } from "./old-releases";
import { openedProjectAtom } from "./project-atoms";

/** Gives a photo the look of one release. Tells whether it has it now. */
const keepOn = (
  registry: AtomRegistry,
  item: FileItem,
  { number, name, createdAt }: OldRelease,
  { graph }: OldRelease["photos"][number],
) =>
  editsKeyOf(item).pipe(
    Effect.flatMap((key) =>
      changeEdits(
        key,
        (edits) =>
          Result.succeed(
            keepLook(
              edits,
              {
                ...{ graph, label: `Release ${number}`, note: name ?? "" },
                exportedAt: createdAt,
              },
              systemStamp,
            ),
          ),
        registry,
      ),
    ),
    Effect.as(true),
    // It stays where it is, for the next time that the project is opened.
    Effect.catch((error) =>
      Effect.as(
        Effect.logWarning("Could not keep the look of a release:", error),
        false,
      ),
    ),
  );

/**
 * Turns what was exported from the open project before into pinned versions, for
 * as long as something mounts this. A photo that left the project has no
 * versions to put them with, so what was kept of it stays there.
 */
export const keepOldReleasesAtom = editsRuntime.atom((get) => {
  const project = get(openedProjectAtom);
  const files = new Map(get(galleryFilesAtom).map((item) => [item.id, item]));
  return Effect.gen(function* () {
    if (!project || files.size === 0) return;
    for (const { key, release } of yield* listOldReleases(project.id)) {
      const taken = new Set<string>();
      for (const photo of release.photos) {
        const item = files.get(photo.id);
        if (item && (yield* keepOn(get.registry, item, release, photo))) {
          taken.add(photo.id);
        }
      }
      if (taken.size > 0) yield* takeFromOldRelease(key, taken);
    }
  }).pipe(Effect.ignore({ log: true }));
});
