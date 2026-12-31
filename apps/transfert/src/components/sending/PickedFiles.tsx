import type { ChosenFile } from "../../lib/boites/picking";
import { useAtomValue } from "@effect/atom-react";
import { PreviewGallery, PreviewLightbox } from "@shikanime-studio/preview";
import { useMemo, useState } from "react";
import { shownAtom } from "../../lib/boites/picking";

interface PickedFilesProps {
  picked: readonly ChosenFile[];
  /** Leaves one of them out, while that can still be done. */
  onRemove?: (index: number) => void;
}

/** The files that were chosen, each of which can be looked at. */
export function PickedFiles({ picked, onRemove }: PickedFilesProps) {
  const [open, setOpen] = useState<number | null>(null);
  const files = useAtomValue(useMemo(() => shownAtom(picked), [picked]));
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
