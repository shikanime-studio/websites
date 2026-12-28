import type { ViewerProps } from "../../viewer-props";
import { FileIcon } from "../files/FileIcon";
import { Media } from "./Media";

/** A sound, with an icon in place of a picture. */
export function AudioViewer({ file, type }: ViewerProps) {
  return (
    <Media file={file} type={type}>
      {(url, onError) => (
        <div className="flex w-full max-w-md flex-col items-center gap-6">
          <FileIcon type={type} className="h-32 w-32 opacity-30" />
          <audio
            key={url}
            aria-label={file.name}
            className="w-full"
            controls
            onError={onError}
            src={url}
          >
            <track kind="captions" />
          </audio>
        </div>
      )}
    </Media>
  );
}
