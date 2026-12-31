import type { FileItem } from "../../lib/photos/fs";
import { useAtomSuspense } from "@effect/atom-react";
import { StudioPicture } from "@shikanime-studio/design";
import { FileIcon, mediaTypeOf } from "@shikanime-studio/preview";
import { thumbnailAtom } from "../../lib/photos/photo-atoms";

/** What a file looks like, small, in a square. */
export function Thumbnail({ fileItem }: { fileItem: FileItem }) {
  const url = useAtomSuspense(thumbnailAtom(fileItem)).value;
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
      className="h-full w-full object-cover"
      fallback={icon}
      width={80}
      height={80}
    />
  ) : (
    icon
  );
}
