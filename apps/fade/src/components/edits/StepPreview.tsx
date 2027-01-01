import type { ReactNode } from "react";
import type { FileItem } from "../../lib/photos/fs";
import { useAtomValue } from "@effect/atom-react";
import { useLook } from "../../hooks/edits/useLook";
import { usePhotoFit } from "../../hooks/photos/usePhotoFit";
import { selectedItemAtom } from "../../lib/photos/gallery-atoms";
import { stepPreviewAtom } from "../../lib/photos/step-preview-atoms";
import { NoPicture, SmallPhoto } from "./SmallPhoto";

/** The photo with every step up to this one, and a mark in its corner. */
export function StepPreview({
  id,
  children,
}: {
  id: string;
  children?: ReactNode;
}) {
  const item = useAtomValue(selectedItemAtom);
  const handlers = useLook({ step: id });
  return (
    <span
      data-step-preview
      {...handlers}
      className="relative flex h-full w-12 shrink-0 items-center justify-center bg-body text-secondary"
    >
      {item ? <Drawn item={item} id={id} /> : <NoPicture />}
      {children && (
        <span className="absolute right-0 bottom-0 origin-bottom-right scale-50">
          {children}
        </span>
      )}
    </span>
  );
}

function Drawn({ item, id }: { item: FileItem; id: string }) {
  const drawn = useAtomValue(stepPreviewAtom(item, id));
  return <SmallPhoto drawn={drawn} fit={usePhotoFit(item)} />;
}
