import type { FileItem } from "./fs";
import { PhotoReader } from "@shikanime-studio/images/reader";
import { Effect } from "effect";
import { PAGE_POLICY } from "../config";

/** A photo as the camera made it, small. */
export const smallPicture = Effect.fnUntraced(function* ({
  read,
  mimeType,
}: FileItem) {
  const reader = yield* PhotoReader;
  return yield* reader.thumbnail(
    { file: yield* read, mimeType },
    PAGE_POLICY.edge.small,
  );
});
