import type { FileItem } from "../../lib/photos/fs";
import { useAtomSuspense } from "@effect/atom-react";
import { FilePreview } from "@shikanime-studio/preview";
import { fileAtom } from "../../lib/photos/photo-atoms";

/** What is not a photo: a video, a sound or a text, if it can be shown. */
export function FileViewer({ fileItem }: { fileItem: FileItem }) {
  const source = useAtomSuspense(fileAtom(fileItem)).value;
  if (!source) return null;
  const { name, size } = source;
  const type = fileItem.mimeType;
  return <FilePreview file={{ name, size, type, source }} />;
}
