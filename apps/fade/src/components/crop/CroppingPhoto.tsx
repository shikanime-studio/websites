import type { FileItem } from "../../lib/photos/fs";
import { useAtomSet, useAtomValue } from "@effect/atom-react";
import { useHotkey } from "@tanstack/react-hotkeys";
import { cropAtom, cropRatioAtom } from "../../lib/crop/crop-atoms";
import { editActionAtom } from "../../lib/edits/edits-atoms";
import { frameToolAtom } from "../../lib/workspace/workspace-atoms";
import { PhotoCanvas } from "../photos/PhotoCanvas";
import { CropFrame } from "./CropFrame";

interface CroppingPhotoProps {
  fileItem: FileItem;
  bitmap: ImageBitmap;
}

/** The photo with what is cut off, and a frame around the rest. */
export function CroppingPhoto({ fileItem, bitmap }: CroppingPhotoProps) {
  const crop = useAtomValue(cropAtom);
  const ratio = useAtomValue(cropRatioAtom);
  const dispatch = useAtomSet(editActionAtom);
  const holdFrameTool = useAtomSet(frameToolAtom);
  useHotkey("Escape", () => holdFrameTool(null), {
    ignoreInputs: true,
    // Letting go of what is dragged takes the same key.
    conflictBehavior: "allow",
  });
  return (
    <div className="relative h-full w-full">
      <PhotoCanvas
        bitmap={bitmap}
        label={fileItem.name}
        className="h-full w-full object-contain"
      />
      <CropFrame
        size={bitmap}
        crop={crop}
        ratio={ratio}
        onChange={(patch) => dispatch({ _tag: "crop", patch })}
      />
    </div>
  );
}
