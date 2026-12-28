import type { ViewerProps } from "../../viewer-props";
import { Media } from "./Media";

/** A video, which starts by itself. */
export function VideoViewer({ file, type }: ViewerProps) {
  return (
    <Media file={file} type={type}>
      {(url, onError) => (
        <video
          key={url}
          aria-label={file.name}
          autoPlay
          className="animate-fade-in max-h-full max-w-full object-contain"
          controls
          loop
          onError={onError}
          playsInline
          src={url}
        >
          <track kind="captions" />
        </video>
      )}
    </Media>
  );
}
