import type { AtomRegistry } from "effect/reactivity/AtomRegistry";
import type { PhotoEdits } from "../edits/edits";
import type { FileItem } from "../photos/fs";
import { smallTiff } from "@shikanime-studio/images";
import { Effect } from "effect";
import { PAGE_POLICY } from "../config";
import { newestOf } from "../edits/written-edits";
import { drawPhoto } from "../export/draw-photo";
import { smallPicture } from "../photos/small-picture";

/** The TIFF of a photo for the box: small, as many people share its room. */

type Packet = Uint8Array<ArrayBuffer>;

const asMade = (photo: FileItem, packet: Packet) =>
  Effect.flatMap(smallPicture(photo), (picture) => smallTiff(picture, packet));

const withEdits = (
  registry: AtomRegistry,
  photo: FileItem,
  edits: PhotoEdits,
  packet: Packet,
) =>
  drawPhoto(registry, photo, newestOf(edits).draft, {
    ...{ type: "image/tiff", quality: 1, depth: 8 },
    ...{ longEdge: PAGE_POLICY.edge.small, packet },
  });

/** Edits get there from a device that can't draw them too. */
export const drawForBox = (
  registry: AtomRegistry,
  photo: FileItem,
  edits: PhotoEdits | undefined,
  packet: Packet,
) =>
  edits
    ? withEdits(registry, photo, edits, packet).pipe(
        Effect.catchTag("NoGpu", () => asMade(photo, packet)),
      )
    : asMade(photo, packet);
