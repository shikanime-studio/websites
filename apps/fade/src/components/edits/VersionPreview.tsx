import type { Version } from "../../lib/edits/edits";
import type { FileItem } from "../../lib/photos/fs";
import { useAtomValue } from "@effect/atom-react";
import { Pin } from "lucide-react";
import { useRef } from "react";
import { useLook } from "../../hooks/edits/useLook";
import { usePhotoFit } from "../../hooks/photos/usePhotoFit";
import { useSeen } from "../../hooks/useSeen";
import { selectedItemAtom } from "../../lib/photos/gallery-atoms";
import { versionPreviewAtom } from "../../lib/photos/step-preview-atoms";
import { NoPicture, SmallPhoto } from "./SmallPhoto";

interface VersionPreviewProps {
  readonly version: Version;
  readonly isPinned: boolean;
}

/** The photo as it was in a version, drawn once that is scrolled to. */
export function VersionPreview({
  version: { id, stack },
  isPinned,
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
      className="relative flex h-12 w-12 shrink-0 items-center justify-center bg-body text-secondary"
    >
      {isSeen && item ? <Drawn item={item} id={id} /> : <NoPicture />}
      {isPinned && (
        <span
          data-pin-mark
          className="bg-accent-bg text-on-accent absolute top-0 left-0 p-0.5"
        >
          <Pin aria-hidden className="h-3.5 w-3.5 fill-current" />
        </span>
      )}
    </span>
  );
}

function Drawn({ item, id }: { item: FileItem; id: string }) {
  const drawn = useAtomValue(versionPreviewAtom(item, id));
  return <SmallPhoto drawn={drawn} fit={usePhotoFit(item)} />;
}
