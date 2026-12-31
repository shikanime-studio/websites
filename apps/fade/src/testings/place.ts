import type { Place } from "../lib/projects/place";
import { contentsOf, makeMemory } from "@shikanime-studio/vfs";
import { Effect } from "effect";

/** A place that holds these files, for tests. */
export const memoryPlace = (
  files: Iterable<readonly [name: string, content: BlobPart]>,
): Promise<Place> =>
  Effect.gen(function* () {
    const vfs = yield* makeMemory;
    for (const [name, content] of files) {
      const contents = contentsOf(new Blob([content]));
      yield* vfs.create({ folder: vfs.root, name, ...contents });
    }
    return { name: "shoot", vfs, kept: "browser", isOwn: true } as const;
  }).pipe(Effect.runPromise);
