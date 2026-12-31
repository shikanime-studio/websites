import type { FileEntry, Vfs, WriteError } from "@shikanime-studio/vfs";
import { contentsOf } from "@shikanime-studio/vfs";
import { Effect } from "effect";
import { createFree } from "./drive-export";
import { folderIn } from "./drive-sync";

/** For photos that are done, apart from those that they were made from. */
export const FinishedFolder = "Finished";

/**
 * Puts a finished photo in the folder of a shared project. It takes the place of
 * `before`, the one that was sent last time, and of nothing else: a photo of
 * someone else that has the name stays.
 */
export const sendFinished = Effect.fnUntraced(function* (
  drive: typeof Vfs.Service,
  before: string | undefined,
  name: string,
  file: Blob,
): Effect.fn.Return<FileEntry, WriteError> {
  if (before !== undefined) {
    const replaced = yield* drive
      .replace(before, contentsOf(file))
      // Someone removed it since, so there is nothing to replace.
      .pipe(Effect.catchTag("NotFound", () => Effect.succeed(null)));
    if (replaced) return replaced;
  }
  const folder = yield* folderIn(drive, drive.root, FinishedFolder);
  return yield* createFree(drive, folder, name, file);
});
