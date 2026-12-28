import type { FileItem } from "../../lib/photos/fs";
import { useAtomValue } from "@effect/atom-react";
import * as AsyncResult from "effect/reactivity/AsyncResult";
import { onPage } from "../../lib/photos/zoom";
import { closeUpAtom, closeUpFrameAtom } from "../../lib/photos/zoom-atoms";
import { PhotoCanvas } from "./PhotoCanvas";

interface CloseUpProps {
  fileItem: FileItem;
  /** All of the photo, as large as the window. */
  bitmap: ImageBitmap;
}

/** All of the photo, enlarged, with what is in view drawn sharply over it. */
export function CloseUp({ fileItem, bitmap }: CloseUpProps) {
  const closeUp = useAtomValue(closeUpAtom);
  const frame = useAtomValue(closeUpFrameAtom(fileItem));
  if (!closeUp) return null;
  const { place, scale, ratio } = closeUp;
  const sharp = AsyncResult.getOrElse(frame, () => null);
  const across = sharp && place.width / sharp.whole.width;
  const down = sharp && place.height / sharp.whole.height;

  return (
    <div className="absolute" style={onPage(place, ratio)}>
      <PhotoCanvas
        bitmap={bitmap}
        label={fileItem.name}
        className="h-full w-full max-w-none"
      />
      {sharp && across && down && (
        <PhotoCanvas
          bitmap={sharp.bitmap}
          className="absolute max-w-none"
          style={{
            ...onPage(
              {
                left: sharp.area.left * across,
                top: sharp.area.top * down,
                width: sharp.area.width * across,
                height: sharp.area.height * down,
              },
              ratio,
            ),
            // Above full size, show the pixels as they are.
            imageRendering: scale > 1 ? "pixelated" : "auto",
          }}
        />
      )}
    </div>
  );
}
