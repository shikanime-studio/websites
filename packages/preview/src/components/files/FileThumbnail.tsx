import type { PreviewFile } from "../../file-source";
import { useAtomValue } from "@effect/atom-react";
import { getOrElse } from "effect/reactivity/AsyncResult";
import { useState } from "react";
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
  const url = getOrElse(
    useAtomValue(previewUrlAtom(file.source, type)),
    () => null,
  );
  // Which address could not be shown, so that another one gets its chance.
  const [failed, setFailed] = useState<string | null>(null);
  if (!url || failed === url) return icon;
  const onError = () => setFailed(url);
  const className = "h-full w-full object-cover";
  return isVideo ? (
    // Its first frame. The time makes Safari draw one.
    <video
      aria-hidden
      className={className}
      muted
      onError={onError}
      playsInline
      preload="metadata"
      src={`${url}#t=0.001`}
      tabIndex={-1}
    />
  ) : (
    <img
      alt=""
      className={className}
      decoding="async"
      loading="lazy"
      onError={onError}
      src={url}
    />
  );
}
