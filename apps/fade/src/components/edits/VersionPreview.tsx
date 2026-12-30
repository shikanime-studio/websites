import type { Version } from "../../lib/edits/edits";
import type { FileItem } from "../../lib/photos/fs";
import { useAtomValue } from "@effect/atom-react";
import { useRef } from "react";
import { useLook } from "../../hooks/edits/useLook";
import { useSeen } from "../../hooks/useSeen";
import { selectedItemAtom } from "../../lib/photos/gallery-atoms";
import { versionPreviewAtom } from "../../lib/photos/step-preview-atoms";
import { NoPicture, SmallPhoto } from "./SmallPhoto";

interface VersionPreviewProps {
  readonly version: Version;
}

/** The photo as it was in a version, drawn once that is scrolled to. */
export function VersionPreview({
  version: { id, stack },
}: VersionPreviewProps) {
  const ref = useRef<HTMLSpanElement>(null);
  const isSeen = useSeen(ref);
  const item = useAtomValue(selectedItemAtom);
  const handlers = useLook({ graph: stack });
  return (
    <span
      ref={ref}
      data-version-preview
      {...handlers}
      className="flex h-12 w-12 shrink-0 items-center justify-center bg-black text-white"
    >
      {isSeen && item ? <Drawn item={item} id={id} /> : <NoPicture />}
    </span>
  );
}

function Drawn({ item, id }: { item: FileItem; id: string }) {
  return <SmallPhoto drawn={useAtomValue(versionPreviewAtom(item, id))} />;
}
