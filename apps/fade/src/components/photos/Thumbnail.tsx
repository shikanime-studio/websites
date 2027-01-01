import type { FileItem } from "../../lib/photos/fs";
import { useAtomSuspense, useAtomValue } from "@effect/atom-react";
import { StudioPicture } from "@shikanime-studio/design";
import { FileIcon, mediaTypeOf } from "@shikanime-studio/preview";
import { getOrElse } from "effect/reactivity/AsyncResult";
import { storedCropAtom } from "../../lib/crop/stored-crop-atoms";
import { editedThumbnailAtom } from "../../lib/photos/edited-thumbnail-atoms";
import { thumbnailAtom } from "../../lib/photos/photo-atoms";
import { PhotoCanvas } from "./PhotoCanvas";

/** What a file looks like, small, in a square: with its edits, once drawn. */
export function Thumbnail({ fileItem }: { fileItem: FileItem }) {
  return (
    <span className="relative block h-full w-full">
      <AsTaken fileItem={fileItem} />
      <WithEdits fileItem={fileItem} />
    </span>
  );
}

/** It fills the square, but a cropped photo shows all that is left of it. */
const useFit = (fileItem: FileItem) =>
  useAtomValue(storedCropAtom(fileItem)) ? "object-contain" : "object-cover";

/** Lies over the photo as it was taken, which has its name. */
function WithEdits({ fileItem }: { fileItem: FileItem }) {
  const drawn = useAtomValue(editedThumbnailAtom(fileItem));
  const bitmap = getOrElse(drawn, () => null);
  const fit = useFit(fileItem);
  return (
    bitmap && (
      <PhotoCanvas
        bitmap={bitmap}
        className={`bg-body absolute inset-0 h-full w-full ${fit}`}
      />
    )
  );
}

function AsTaken({ fileItem }: { fileItem: FileItem }) {
  const url = useAtomSuspense(thumbnailAtom(fileItem)).value;
  const fit = useFit(fileItem);
  const icon = (
    <div className="flex h-full w-full items-center justify-center">
      <FileIcon
        type={mediaTypeOf(fileItem.name, fileItem.mimeType)}
        className="h-8 w-8 opacity-50"
      />
    </div>
  );
  return url && fileItem.mimeType?.startsWith("image/") ? (
    <StudioPicture
      src={url}
      alt={fileItem.name}
      className={`h-full w-full ${fit}`}
      fallback={icon}
      width={80}
      height={80}
    />
  ) : (
    icon
  );
}
