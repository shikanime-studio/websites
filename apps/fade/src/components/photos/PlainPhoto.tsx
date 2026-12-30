import type { FileItem } from "../../lib/photos/fs";
import { Link } from "@astryxdesign/core/Link";
import { Text } from "@astryxdesign/core/Text";
import { useAtomSuspense, useAtomValue } from "@effect/atom-react";
import { NoPreview } from "@shikanime-studio/preview";
import { useId } from "react";
import { useWorkspaceSearch } from "../../hooks/workspace/useWorkspace";
import { useWords } from "../../i18n/messages";
import { hasNoGpuAtom } from "../../lib/photos/gallery-atoms";
import { plainPhotoAtom } from "../../lib/photos/photo-atoms";
import { ZoomControls } from "./ZoomControls";

interface PlainPhotoProps {
  fileItem: FileItem;
  /** Why there are no edits to see. */
  why: string;
}

/** Without a GPU, or on one that fails, the photo can still be looked at. */
export function PlainPhoto({ fileItem, why }: PlainPhotoProps) {
  const t = useWords();
  const url = useAtomSuspense(plainPhotoAtom(fileItem)).value;
  const hasNoGpu = useAtomValue(hasNoGpuAtom);
  const search = useWorkspaceSearch();
  const reason = useId();
  if (!url) return <NoPreview type={fileItem.mimeType} />;

  return (
    <figure className="m-0 flex h-full flex-col items-center justify-center gap-4">
      <img
        src={url}
        alt={fileItem.name}
        className="min-h-0 max-w-full object-contain"
      />
      {hasNoGpu && <ZoomControls offBecause={reason} />}
      <figcaption className="text-center">
        <span id={reason}>
          <Text type="label">{why}</Text>
        </span>{" "}
        <Link href={`/settings${search}#compatibility`} type="label">
          {t("compat.see")}
        </Link>
      </figcaption>
    </figure>
  );
}
