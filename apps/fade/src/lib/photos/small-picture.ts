import type { FileItem } from "./fs";
import { PhotoReader } from "@shikanime-studio/images/reader";
import { Effect } from "effect";

/** As large as a screen shows it, where a whole photo would be too much. */
export const SmallLongEdge = 1024;

/** A photo as the camera made it, small. */
export const smallPicture = Effect.fnUntraced(function* ({
  read,
  mimeType,
}: FileItem) {
  const reader = yield* PhotoReader;
  return yield* reader.thumbnail(
    { file: yield* read, mimeType },
    SmallLongEdge,
  );
});
