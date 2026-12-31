import type { ViewerProps } from "../../viewer-props";
import { usePicture } from "@shikanime-studio/design";
import { Loading } from "./Loading";
import { Media } from "./Media";

/** A photo, by the JPEG inside it where it is RAW. */
export function ImageViewer({ file, type }: ViewerProps) {
  return (
    <Media file={file} type={type}>
      {(url, onError) => (
        <Photo key={url} file={file} onError={onError} url={url} />
      )}
    </Media>
  );
}

/** It keeps its own size: a press beside it closes the window around it. */
function Photo({
  file,
  url,
  onError,
}: Pick<ViewerProps, "file"> & { url: string; onError: () => void }) {
  const { picture, ref, onLoad } = usePicture(url);
  const isLoading = picture._tag === "Loading";
  return (
    <>
      {isLoading && <Loading file={file} />}
      {/* eslint-disable-next-line studio/loading-picture -- As above. */}
      <img
        alt={file.name}
        className="animate-fade-in max-h-full max-w-full object-contain"
        hidden={isLoading}
        onError={onError}
        onLoad={onLoad}
        ref={ref}
        src={url}
      />
    </>
  );
}
