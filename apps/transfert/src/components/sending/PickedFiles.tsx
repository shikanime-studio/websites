import { PreviewGallery, PreviewLightbox } from "@shikanime-studio/preview";
import { useMemo, useState } from "react";

/** The files that were chosen, each of which can be looked at. */
export function PickedFiles({ picked }: { picked: readonly File[] }) {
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
      <PreviewGallery files={files} onOpen={setOpen} />
      <PreviewLightbox files={files} onOpen={setOpen} open={open} />
    </>
  );
}
