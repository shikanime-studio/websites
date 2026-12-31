import type { PreviewFile } from "../../file-source";
import { useAtomValue } from "@effect/atom-react";
import {
  markOf,
  StudioPicture,
  StudioPictureLoading,
  usePicture,
} from "@shikanime-studio/design";
import * as AsyncResult from "effect/reactivity/AsyncResult";
import { kindOf, mediaTypeOf } from "../../media-type";
import { previewUrlAtom } from "../../preview-atoms";
import { FileIcon } from "./FileIcon";

/** The file as a small picture, or an icon where there is none. */
export function FileThumbnail({ file }: { file: PreviewFile }) {
  const type = mediaTypeOf(file.name, file.type);
  const kind = kindOf(type);
  const icon = (
    <span className="flex h-full w-full items-center justify-center">
      <FileIcon className="h-8 w-8 opacity-60" type={type} />
    </span>
  );
  if (kind !== "image" && kind !== "raw" && kind !== "video") return icon;
  return (
    <Picture file={file} type={type} isVideo={kind === "video"} icon={icon} />
  );
}

interface PictureProps {
  file: PreviewFile;
  type: string | undefined;
  isVideo: boolean;
  icon: React.ReactNode;
}

function Picture({ file, type, isVideo, icon }: PictureProps) {
  const result = useAtomValue(previewUrlAtom(file.source, type));
  if (AsyncResult.isInitial(result)) return <StudioPictureLoading />;
  if (AsyncResult.isFailure(result)) return icon;
  const { value: url } = result;
  return isVideo ? (
    <FirstFrame key={url} icon={icon} url={url} />
  ) : (
    <StudioPicture
      alt=""
      className="h-full w-full object-cover"
      decoding="async"
      fallback={icon}
      loading="lazy"
      src={url}
    />
  );
}

/** What a video begins with. */
function FirstFrame({ url, icon }: { url: string; icon: React.ReactNode }) {
  const { picture, onLoad, onError } = usePicture(url);
  if (picture._tag === "Failed") return icon;
  return (
    <span
      className="studio-picture h-full w-full"
      data-picture={markOf(picture)}
    >
      <video
        aria-hidden
        className="relative h-full w-full object-cover"
        muted
        onError={onError}
        // Safari on a phone never tells that the frame itself is there.
        onLoadedMetadata={onLoad}
        playsInline
        preload="metadata"
        // The time makes Safari draw one.
        src={`${url}#t=0.001`}
        tabIndex={-1}
      />
    </span>
  );
}
