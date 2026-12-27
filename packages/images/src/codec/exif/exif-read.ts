import type { UnreadablePhoto } from "../../errors";
import type { ExifTagEntry } from "./exif";
import type { ImageSource } from "../source";
import { Effect } from "effect";
import { createImageDataView } from "../img";
import { RafDataView } from "../raf/raf";

/** Every EXIF tag in the file; none for a format that has no EXIF. */
export const readExif = (
  source: ImageSource,
): Effect.Effect<ExifTagEntry[], UnreadablePhoto> =>
  Effect.map(createImageDataView(source), (view) => {
    // A RAW file keeps its EXIF inside the embedded JPEG.
    const image = view instanceof RafDataView ? view.getJpegImage() : view;
    return image?.getExif()?.getTagEntries() ?? [];
  });
