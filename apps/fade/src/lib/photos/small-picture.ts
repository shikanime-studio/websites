import type { FileItem } from "./fs";
import { PhotoEngine } from "@shikanime-studio/images/worker";
import { Effect } from "effect";

/** As large as a screen shows it, where a whole photo would be too much. */
export const SmallLongEdge = 1024;

/** A photo as the camera made it, small. */
export const smallPicture = Effect.fnUntraced(function* ({
  read,
  mimeType,
}: FileItem) {
  const engine = yield* PhotoEngine;
  return yield* engine.thumbnail(
    { file: yield* read, mimeType },
    SmallLongEdge,
  );
});
