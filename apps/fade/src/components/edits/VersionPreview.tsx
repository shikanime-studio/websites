import type { FileItem } from "../../lib/photos/fs";
import { useAtomValue } from "@effect/atom-react";
import { useRef } from "react";
import { useSeen } from "../../hooks/useSeen";
import { selectedItemAtom } from "../../lib/photos/gallery-atoms";
import { versionPreviewAtom } from "../../lib/photos/step-preview-atoms";
import { NoPicture, SmallPhoto } from "./SmallPhoto";

/** The photo as it was in a version, drawn once that is scrolled to. */
export function VersionPreview({ id }: { id: string }) {
  const ref = useRef<HTMLSpanElement>(null);
  const isSeen = useSeen(ref);
  const item = useAtomValue(selectedItemAtom);
  return (
    <span
      ref={ref}
      data-version-preview
      className="flex h-12 w-12 shrink-0 items-center justify-center bg-black text-white"
    >
      {isSeen && item ? <Drawn item={item} id={id} /> : <NoPicture />}
    </span>
  );
}

function Drawn({ item, id }: { item: FileItem; id: string }) {
  return <SmallPhoto drawn={useAtomValue(versionPreviewAtom(item, id))} />;
}
