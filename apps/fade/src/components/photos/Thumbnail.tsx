import type { FileItem } from "../../lib/photos/fs";
import { useAtomSuspense, useAtomValue } from "@effect/atom-react";
import { StudioPicture } from "@shikanime-studio/design";
import { FileIcon, mediaTypeOf } from "@shikanime-studio/preview";
import { storedCropAtom } from "../../lib/crop/stored-crop-atoms";
import { thumbnailAtom } from "../../lib/photos/photo-atoms";

/**
 * What a file looks like, small, in a square. It fills the square, but a photo
 * that was cropped shows all that is left of it.
 */
export function Thumbnail({ fileItem }: { fileItem: FileItem }) {
  const url = useAtomSuspense(thumbnailAtom(fileItem)).value;
  const isCropped = Boolean(useAtomValue(storedCropAtom(fileItem)));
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
      className={`h-full w-full ${isCropped ? "object-contain" : "object-cover"}`}
      fallback={icon}
      width={80}
      height={80}
    />
  ) : (
    icon
  );
}
