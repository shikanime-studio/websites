import type { FileItem } from "../lib/fs";
import { useAtomSuspense } from "@effect/atom-react";
import { useObjectUrl } from "../hooks/useObjectUrl";
import { fileAtom } from "../lib/photo-atoms";
import { UnsupportedFile } from "./UnsupportedFile";

/** What is not a photo: the browser shows it if it can. */
export function FileViewer({ fileItem }: { fileItem: FileItem }) {
  const file = useAtomSuspense(fileAtom(fileItem)).value;
  const { url } = useObjectUrl(file);

  if (!url) return null;

  return fileItem.mimeType?.startsWith("video/") ? (
    <video
      key={url}
      src={url}
      className="animate-fade-in max-h-full max-w-full rounded-lg shadow-2xl"
      controls
      autoPlay
      loop
    >
      <track kind="captions" />
    </video>
  ) : (
    <object
      data={url}
      type={fileItem.mimeType}
      className="animate-fade-in h-full w-full rounded-lg object-contain shadow-2xl"
    >
      <UnsupportedFile mimeType={fileItem.mimeType} />
    </object>
  );
}
