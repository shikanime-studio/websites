import type { UnreadablePhoto } from "../errors";
import type { ImageSource } from "./source";
import { Effect } from "effect";
import { RafDataView } from "./raf/raf";
import { readBytes } from "./source";

/** `null` for a file that is not a RAW one. */
export const createRawImageDataView = ({
  file,
  mimeType,
}: ImageSource): Effect.Effect<
  RafDataView<ArrayBuffer> | null,
  UnreadablePhoto
> =>
  mimeType === "image/x-fujifilm-raf"
    ? Effect.map(readBytes(file), (bytes) => new RafDataView(bytes))
    : Effect.succeed(null);
