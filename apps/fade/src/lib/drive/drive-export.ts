import type { Vfs } from "@shikanime-studio/vfs";
import { contentsOf, freeName } from "@shikanime-studio/vfs";
import { Effect } from "effect";
import { plainName } from "../projects/place";
import { folderIn, Home } from "./drive-sync";

/** Apart from the photos, so that they do not show up between them. */
const Exports = "Exports";
/** Another device may take the same name in the meantime. */
const Attempts = 5;

/**
 * Puts an exported photo in the drive, beside the photos of `folder` when they
 * are there. Never replaces one: answers with the file, under a name that was
 * free. Without a network that is told when it is sent.
 */
export const saveExport = Effect.fnUntraced(function* (
  drive: typeof Vfs.Service,
  folder: string | null,
  name: string,
  file: Blob,
) {
  const parent = folder ?? (yield* folderIn(drive, drive.root, Home));
  const exports = yield* folderIn(drive, parent, Exports);
  const save = Effect.gen(function* () {
    const entries = yield* Effect.catchTag(
      drive.list(exports),
      "Unavailable",
      () => Effect.succeed([]),
    );
    const taken = new Set(entries.map(({ name }) => name));
    const free = freeName(plainName(name), taken);
    return yield* drive.create({
      ...{ folder: exports, name: free },
      ...contentsOf(file),
    });
  });
  return yield* Effect.retry(save, {
    times: Attempts,
    while: ({ _tag }) => _tag === "NameTaken",
  });
});
