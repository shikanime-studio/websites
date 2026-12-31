import type { FileItem } from "../../lib/photos/fs";
import { useAtomSuspense } from "@effect/atom-react";
import { FileIcon, mediaTypeOf } from "@shikanime-studio/preview";
import { thumbnailAtom } from "../../lib/photos/photo-atoms";

/** What a file looks like, small, in a square. */
export function Thumbnail({ fileItem }: { fileItem: FileItem }) {
  const url = useAtomSuspense(thumbnailAtom(fileItem)).value;
  return url && fileItem.mimeType?.startsWith("image/") ? (
    <img
      src={url}
      alt={fileItem.name}
      className="h-full w-full object-cover"
      width={80}
      height={80}
    />
  ) : (
    <div className="flex h-full w-full items-center justify-center">
      <FileIcon
        type={mediaTypeOf(fileItem.name, fileItem.mimeType)}
        className="h-8 w-8 opacity-50"
      />
    </div>
  );
}
