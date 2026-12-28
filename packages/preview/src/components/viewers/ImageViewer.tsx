import type { ViewerProps } from "../../viewer-props";
import { Media } from "./Media";

/** A photo, by the JPEG inside it where it is RAW. */
export function ImageViewer({ file, type }: ViewerProps) {
  return (
    <Media file={file} type={type}>
      {(url, onError) => (
        <img
          key={url}
          alt={file.name}
          className="animate-fade-in max-h-full max-w-full object-contain"
          onError={onError}
          src={url}
        />
      )}
    </Media>
  );
}
