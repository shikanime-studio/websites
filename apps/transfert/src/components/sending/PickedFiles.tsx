import { PreviewGallery, PreviewLightbox } from "@shikanime-studio/preview";
import { useMemo, useState } from "react";

interface PickedFilesProps {
  picked: readonly File[];
  /** Leaves one of them out, while that can still be done. */
  onRemove?: (index: number) => void;
}

/** The files that were chosen, each of which can be looked at. */
export function PickedFiles({ picked, onRemove }: PickedFilesProps) {
  const [open, setOpen] = useState<number | null>(null);
  const files = useMemo(
    () =>
      picked.map((source) => ({
        name: source.name,
        size: source.size,
        type: source.type,
        source,
      })),
    [picked],
  );
  if (files.length === 0) return null;
  return (
    <>
      <PreviewGallery
        columns={3}
        files={files}
        onOpen={setOpen}
        onRemove={onRemove}
      />
      <PreviewLightbox files={files} onOpen={setOpen} open={open} />
    </>
  );
}
