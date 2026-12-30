import type { UnreadablePhoto } from "../../errors";
import type { ImageSource } from "../source";
import type { ExifTagEntry } from "./exif";
import { Effect } from "effect";
import { createImageDataView } from "../img";

/** Every EXIF tag in the file; none for a format that has no EXIF. */
export const readExif = (
  source: ImageSource,
): Effect.Effect<ExifTagEntry[], UnreadablePhoto> =>
  Effect.map(
    createImageDataView(source),
    (view) => view?.getExif()?.getTagEntries() ?? [],
  );
