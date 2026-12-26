import type { FileItem } from "../lib/fs";
import { useAtomSuspense } from "@effect/atom-react";
import { FileIcon, mediaTypeOf } from "@shikanime-studio/preview";
import { Image } from "@unpic/react";
import { thumbnailAtom } from "../lib/photo-atoms";

/** Covers a square of 80 pixels, or a third of a phone, on dense screens too. */
const LongEdge = 240;

/** What a file looks like, small, in a square. */
export function Thumbnail({ fileItem }: { fileItem: FileItem }) {
  const url = useAtomSuspense(thumbnailAtom(fileItem, LongEdge)).value;
  return url && fileItem.mimeType?.startsWith("image/") ? (
    <Image
      src={url}
      alt={fileItem.handle.name}
      className="h-full w-full object-cover"
      layout="constrained"
      width={80}
      height={80}
      background="auto"
    />
  ) : (
    <div className="flex h-full w-full items-center justify-center">
      <FileIcon type={mediaTypeOf(fileItem.handle.name, fileItem.mimeType)} className="h-8 w-8 opacity-50" />
    </div>
  );
}
