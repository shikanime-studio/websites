import type { PreviewFile } from "../../file-source";
import type { Viewer } from "../../viewers";
import { mediaTypeOf } from "../../media-type";
import { ownViewers, viewerOf } from "../../viewers";
import { NoPreview } from "./NoPreview";

interface FilePreviewProps {
  file: PreviewFile;
  /** What can show a file, the first that takes it. */
  viewers?: readonly Viewer[];
}

/**
 * A file as large as there is room for. One that no viewer takes says that it
 * cannot be shown.
 */
export function FilePreview({ file, viewers = ownViewers }: FilePreviewProps) {
  const type = mediaTypeOf(file.name, file.type);
  const viewer = viewerOf(viewers, type);
  if (!viewer) return <NoPreview type={type} />;
  return <viewer.Show file={file} type={type} />;
}
