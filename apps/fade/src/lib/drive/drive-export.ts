import type { Vfs } from "@shikanime-studio/vfs";
import { contentsOf, freeName } from "@shikanime-studio/vfs";
import { Effect } from "effect";
import { plainName } from "../projects/place";
import { folderIn, Home } from "./drive-sync";

/** Apart from the photos, so that they do not show up between them. */
const Exports = "Exports";
/** Another device may take the same name in the meantime. */
const Attempts = 5;

/** Whether the next photo would meet this as well. */
export const stopsAll = ({ _tag }: { readonly _tag: string }): boolean =>
  _tag === "Denied" ||
  _tag === "Full" ||
  _tag === "StudioFull" ||
  _tag === "Unavailable";

/** Makes a file in a folder, under this name or one like it that is free. */
export const createFree = Effect.fnUntraced(function* (
  drive: typeof Vfs.Service,
  folder: string,
  name: string,
  file: Blob,
) {
  const save = Effect.gen(function* () {
    const entries = yield* Effect.catchTag(
      drive.list(folder),
      "Unavailable",
      () => Effect.succeed([]),
    );
    const taken = new Set(entries.map(({ name }) => name));
    const free = freeName(plainName(name), taken);
    return yield* drive.create({
      ...{ folder, name: free },
      ...contentsOf(file),
    });
  });
  return yield* Effect.retry(save, {
    times: Attempts,
    while: ({ _tag }) => _tag === "NameTaken",
  });
});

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
  return yield* createFree(drive, exports, name, file);
});
