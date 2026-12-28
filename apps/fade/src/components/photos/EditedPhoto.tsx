import type { FileItem } from "../../lib/photos/fs";
import { useAtomValue } from "@effect/atom-react";
import { useModal } from "../../hooks/useModal";
import { isCroppingAtom } from "../../lib/edits/edits-atoms";
import { CroppingPhoto } from "../crop/CroppingPhoto";
import { ZoomablePhoto } from "./ZoomablePhoto";

interface EditedPhotoProps {
  fileItem: FileItem;
  bitmap: ImageBitmap;
}

/** To crop, or else to look at from closer by. */
export function EditedPhoto({ fileItem, bitmap }: EditedPhotoProps) {
  const isCropping = useAtomValue(isCroppingAtom);
  const { setModal } = useModal();
  if (isCropping) return <CroppingPhoto fileItem={fileItem} bitmap={bitmap} />;
  return (
    <ZoomablePhoto
      fileItem={fileItem}
      bitmap={bitmap}
      onDoubleClick={() => setModal("fullscreen")}
    />
  );
}
