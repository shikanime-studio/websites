import type { ExifTagEntry } from "../codec/exif/exif";
import type { ImageSource } from "../codec/source";
import type { UnreadablePhoto } from "../errors";
import * as WorkerService from "@shikanime-studio/std/worker-service";
import { Context, Effect, Layer } from "effect";
import { ReaderRpcs } from "./contract";

type Picked = ImageSource & { readonly file: File };
type NotRead = UnreadablePhoto | WorkerService.ServiceLost;

/**
 * Reads what a camera put in photos, in a worker of its own. It takes no GPU,
 * and a list full of thumbnails keeps no drawing waiting.
 */
export class PhotoReader extends Context.Service<
  PhotoReader,
  {
    readonly exif: (
      source: Picked,
    ) => Effect.Effect<readonly ExifTagEntry[], NotRead>;
    /** A small WebP of the photo as the camera made it. */
    readonly thumbnail: (
      source: Picked,
      longEdge: number,
    ) => Effect.Effect<Blob, NotRead>;
  }
>()("@shikanime-studio/images/reader/PhotoReader") {
  static readonly make = (spawn: WorkerService.Options["spawn"]) =>
    Effect.map(
      // Most of the time goes to decoding, which browsers do side by side. How
      // many photos are read at once is up to who asks.
      WorkerService.connect(ReaderRpcs, { spawn, atOnce: Infinity }),
      (ask) =>
        PhotoReader.of({
          exif: (source) => ask((reader) => reader.exif(source)),
          thumbnail: (source, longEdge) =>
            ask((reader) => reader.thumbnail({ ...source, longEdge })),
        }),
    );

  static readonly layer = (spawn: WorkerService.Options["spawn"]) =>
    Layer.effect(PhotoReader, PhotoReader.make(spawn));
}
