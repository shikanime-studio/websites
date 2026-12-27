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
 * are there. Never replaces one: answers with the name that was free.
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
    const taken = new Set((yield* drive.list(exports)).map(({ name }) => name));
    const free = freeName(plainName(name), taken);
    const { name: saved } = yield* drive.create({
      ...{ folder: exports, name: free },
      ...contentsOf(file),
    });
    return saved;
  });
  return yield* Effect.retry(save, {
    times: Attempts,
    while: ({ _tag }) => _tag === "NameTaken",
  });
});
