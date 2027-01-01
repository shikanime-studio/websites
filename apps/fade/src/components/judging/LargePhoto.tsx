import type { FileItem } from "../../lib/photos/fs";
import { useAtomSuspense, useAtomValue } from "@effect/atom-react";
import { StudioPicture, WarningIcon } from "@shikanime-studio/design";
import { Part } from "@shikanime-studio/foundation/loading/part";
import { FileIcon, mediaTypeOf } from "@shikanime-studio/preview";
import { isSuccess } from "effect/reactivity/AsyncResult";
import { Closeness, closeSpotAtom } from "../../lib/judging/close-atoms";
import { plainPhotoAtom, thumbnailAtom } from "../../lib/photos/photo-atoms";

/**
 * All of a photo as the camera made it, like in the grid. The small picture of
 * the grid stands there until it is loaded. Up close it shows the same spot as
 * the photos beside it.
 */
export function LargePhoto({ fileItem }: { fileItem: FileItem }) {
  const large = useAtomValue(plainPhotoAtom(fileItem));
  return (
    <span className="flex h-full w-full items-center justify-center overflow-hidden">
      {isSuccess(large) ? (
        <Picture fileItem={fileItem} url={large.value} />
      ) : (
        <Part failed={<WarningIcon />}>
          <Small fileItem={fileItem} />
        </Part>
      )}
    </span>
  );
}

function Small({ fileItem }: { fileItem: FileItem }) {
  const url = useAtomSuspense(thumbnailAtom(fileItem)).value;
  return <Picture fileItem={fileItem} url={url} />;
}

function Picture({
  fileItem,
  url,
}: {
  fileItem: FileItem;
  url: string | null;
}) {
  const spot = useAtomValue(closeSpotAtom);
  const icon = (
    <FileIcon
      type={mediaTypeOf(fileItem.name, fileItem.mimeType)}
      className="h-16 w-16 opacity-50"
    />
  );
  if (!url) return icon;
  return (
    <StudioPicture
      src={url}
      alt={fileItem.name}
      draggable={false}
      className="h-full w-full object-contain select-none"
      fallback={
        <span className="flex h-full w-full items-center justify-center">
          {icon}
        </span>
      }
      style={
        spot
          ? {
              transform: `scale(${Closeness})`,
              transformOrigin: `${spot.x * 100}% ${spot.y * 100}%`,
            }
          : undefined
      }
    />
  );
}

/** Has photos loaded by the time that they come up. */
export function Ahead({ files }: { files: readonly FileItem[] }) {
  return files.map((file) => <Loading key={file.key} fileItem={file} />);
}

function Loading({ fileItem }: { fileItem: FileItem }) {
  useAtomValue(plainPhotoAtom(fileItem));
  return null;
}
