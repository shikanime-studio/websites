import type { FileItem } from "../../lib/photos/fs";
import { EmptyState } from "@astryxdesign/core/EmptyState";
import { Link } from "@astryxdesign/core/Link";
import { Text } from "@astryxdesign/core/Text";
import { useAtomSuspense, useAtomValue } from "@effect/atom-react";
import { StudioPicture, WarningIcon } from "@shikanime-studio/design";
import { sectionAddress } from "@shikanime-studio/design/settings";
import { NoPreview } from "@shikanime-studio/preview";
import { useIsPhone } from "../../hooks/useIsPhone";
import { useWorkspaceSearch } from "../../hooks/workspace/useWorkspace";
import { useWords } from "../../i18n/messages";
import { fileTroubleAtom, troubleKeys } from "../../lib/photos/file-trouble";
import { hasNoGpuAtom } from "../../lib/photos/gallery-atoms";
import { plainPhotoAtom } from "../../lib/photos/photo-atoms";
import { workspaceAtom } from "../../lib/workspace/workspace-atoms";
import { Needing } from "../attention/Needing";
import { PhotoTrouble } from "../troubles/PhotoTrouble";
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
  // On a phone with a tool open, the photo needs the room more.
  const hasTool = useAtomValue(workspaceAtom) !== undefined;
  const hasZoom = !(useIsPhone() && hasTool) && hasNoGpu;
  if (!url) return <UnseenPhoto fileItem={fileItem} />;

  return (
    <figure className="m-0 flex h-full flex-col items-center justify-center gap-4">
      <PhotoTrouble fileItem={fileItem} />
      <StudioPicture
        src={url}
        alt={fileItem.name}
        className="min-h-0 max-w-full object-contain"
      />
      {hasZoom && (
        <Needing of="edits">
          {(off) => <ZoomControls offBecause={off["aria-describedby"]} />}
        </Needing>
      )}
      {!hasNoGpu && (
        <figcaption className="max-w-md text-center">
          <Text type="label">{why}</Text>{" "}
          <Link
            href={sectionAddress("/settings", search, "troubleshooting")}
            type="label"
          >
            {t("trouble")}
          </Link>
        </figcaption>
      )}
    </figure>
  );
}

/** Nothing of it can be shown, so the reason stands in its place. */
function UnseenPhoto({ fileItem }: { fileItem: FileItem }) {
  const t = useWords();
  const trouble = useAtomValue(fileTroubleAtom(fileItem));
  if (!trouble) return <NoPreview type={fileItem.mimeType} />;
  const { what, help } = troubleKeys[trouble];
  return (
    <>
      <PhotoTrouble fileItem={fileItem} isToldThere />
      <EmptyState
        description={t(help)}
        icon={<WarningIcon />}
        title={t(what, { name: fileItem.name })}
      />
    </>
  );
}
